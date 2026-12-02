/**
 * Radar Moreira · Acessos dos clientes
 * Guarda quem pode entrar na página do cliente (empresa + nome + senha).
 * As senhas NUNCA ficam em texto aberto: só um "resumo" embaralhado (hash).
 *
 * Como instalar (uma vez só, uns 3 minutos):
 *  1. Abra script.google.com > Novo projeto (ou, numa planilha, Extensões > Apps Script).
 *  2. Apague TUDO o que estiver lá (inclusive "function myFunction") e cole este arquivo inteiro. Salvar.
 *  3. Botão azul Implantar (ou Implementar) > Nova implantação > engrenagem > App da Web.
 *     Executar como: Eu · Quem pode acessar: Qualquer pessoa · Implantar · Autorizar acesso.
 *     Copie o endereço que termina em /exec e mande para o Claude.
 *  Pronto. Na primeira vez que abrir a aba Acessos no site da equipe, a senha que você criar vira a senha da equipe.
 *  (Para trocar a senha da equipe depois: aqui no Apps Script, execute a função "novaChaveEquipe".)
 */

const ABA = 'acessos';
const COLS = ['id', 'empresa', 'nome', 'empresa_n', 'nome_n', 'whatsapp', 'hash', 'sal', 'trocar', 'ativo',
  'criado_em', 'ultimo_acesso', 'token_hash', 'token_exp', 'falhas', 'bloqueio_ate'];
const SESSAO_DIAS = 0;   // 0 = o cliente continua conectado até clicar em Sair (ou a equipe bloquear / gerar nova senha)
const MAX_FALHAS = 5;
const BLOQUEIO_MIN = 15;

/* ---------- instalação ---------- */
function configurar() {
  aba_();
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ADMIN_KEY')) p.setProperty('ADMIN_KEY', aleatorio_(24));
  Logger.log('CHAVE DA EQUIPE: ' + p.getProperty('ADMIN_KEY'));
}
function novaChaveEquipe() {
  const p = PropertiesService.getScriptProperties();
  p.setProperty('ADMIN_KEY', aleatorio_(24));
  Logger.log('NOVA CHAVE DA EQUIPE: ' + p.getProperty('ADMIN_KEY'));
}

/* ---------- entrada web ---------- */
function doGet(e) {
  const q = (e && e.parameter) || {};
  try {
    if (q.acao === 'sessao') return json_(sessao_(q.token));
    return json_({ ok: true, servico: 'acessos-radar' });
  } catch (err) { return json_({ ok: false, erro: 'Erro no servidor.' }); }
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return json_({ ok: false, erro: 'Pedido inválido.' }); }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    switch (b.acao) {
      case 'login': return json_(login_(b));
      case 'trocar': return json_(trocar_(b));
      case 'sair': return json_(sair_(b));
      case 'sessao': return json_(sessao_(b.token));
      case 'admin_listar': adm_(b); return json_({ ok: true, itens: listar_() });
      case 'admin_criar': adm_(b); return json_(criar_(b));
      case 'admin_resetar': adm_(b); return json_(resetar_(b.id));
      case 'admin_ativo': adm_(b); return json_(ativo_(b.id, !!b.ativo));
      case 'admin_excluir': adm_(b); return json_(excluir_(b.id));
      default: return json_({ ok: false, erro: 'Ação desconhecida.' });
    }
  } catch (err) {
    return json_({ ok: false, erro: err && err.publico ? err.message : 'Erro no servidor. Tente de novo.' });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

/* ---------- cliente ---------- */
function login_(b) {
  const en = norm_(b.empresa), nn = norm_(b.nome), senha = String(b.senha || '');
  const erroPadrao = { ok: false, erro: 'Empresa, nome ou senha não conferem.' };
  if (!en || !nn || !senha) return erroPadrao;
  const t = tabela_();
  const r = t.linhas.find(x => x.empresa_n === en && x.nome_n === nn);
  if (!r) return erroPadrao;
  const agora = Date.now();
  if (r.bloqueio_ate && Number(r.bloqueio_ate) > agora)
    return { ok: false, erro: 'Muitas tentativas. Espere ' + BLOQUEIO_MIN + ' minutos ou fale com a Moreira.' };
  if (!sim_(r.ativo)) return { ok: false, erro: 'Acesso desativado. Fale com a Moreira.' };
  if (hash_(senha, r.sal) !== r.hash) {
    const f = Number(r.falhas || 0) + 1;
    salvar_(t, r, { falhas: f, bloqueio_ate: f >= MAX_FALHAS ? agora + BLOQUEIO_MIN * 60000 : '' });
    return erroPadrao;
  }
  const token = aleatorio_(40);
  salvar_(t, r, { falhas: 0, bloqueio_ate: '', token_hash: hash_(token, 'tk'), token_exp: SESSAO_DIAS ? agora + SESSAO_DIAS * 864e5 : '', ultimo_acesso: new Date().toISOString() });
  return { ok: true, token: token, trocar: sim_(r.trocar), empresa: r.empresa, nome: r.nome };
}

function porToken_(t, token) {
  if (!token) return null;
  const h = hash_(String(token), 'tk');
  const r = t.linhas.find(x => x.token_hash === h);
  if (!r || (r.token_exp && Number(r.token_exp) < Date.now()) || !sim_(r.ativo)) return null;
  return r;
}

function sessao_(token) {
  const t = tabela_();
  const r = porToken_(t, token);
  if (!r) return { ok: false, erro: 'Sessão encerrada. Entre de novo.' };
  return { ok: true, trocar: sim_(r.trocar), empresa: r.empresa, nome: r.nome };
}

function trocar_(b) {
  const nova = String(b.nova || '');
  if (nova.length < 6) return { ok: false, erro: 'A senha precisa ter pelo menos 6 caracteres.' };
  const t = tabela_();
  const r = porToken_(t, b.token);
  if (!r) return { ok: false, erro: 'Sessão encerrada. Entre de novo.' };
  if (hash_(nova, r.sal) === r.hash) return { ok: false, erro: 'Escolha uma senha diferente da temporária.' };
  const sal = aleatorio_(16);
  salvar_(t, r, { sal: sal, hash: hash_(nova, sal), trocar: 'false' });
  return { ok: true };
}

function sair_(b) {
  const t = tabela_();
  const r = porToken_(t, b.token);
  if (r) salvar_(t, r, { token_hash: '', token_exp: '' });
  return { ok: true };
}

/* ---------- equipe ---------- */
function adm_(b) {
  const props = PropertiesService.getScriptProperties();
  let k = props.getProperty('ADMIN_KEY');
  // primeira vez: a senha que a equipe digitar no site vira a senha da equipe
  if (!k && String(b.chave || '').length >= 6) { props.setProperty('ADMIN_KEY', String(b.chave)); k = String(b.chave); }
  if (!k || String(b.chave || '') !== k) { const e = new Error('Senha da equipe errada.'); e.publico = true; throw e; }
}

function pub_(r) {
  return { id: r.id, empresa: r.empresa, nome: r.nome, whatsapp: r.whatsapp || '', trocar: sim_(r.trocar),
    ativo: sim_(r.ativo), criado_em: r.criado_em, ultimo_acesso: r.ultimo_acesso || '' };
}

function listar_() {
  return tabela_().linhas.map(pub_).sort((a, b) => (a.empresa + a.nome).localeCompare(b.empresa + b.nome, 'pt-BR'));
}

function criar_(b) {
  const empresa = limpa_(b.empresa), nome = limpa_(b.nome), whatsapp = String(b.whatsapp || '').replace(/\D/g, '');
  if (!empresa || !nome) return { ok: false, erro: 'Preencha empresa e nome.' };
  const t = tabela_();
  if (t.linhas.some(x => x.empresa_n === norm_(empresa) && x.nome_n === norm_(nome)))
    return { ok: false, erro: 'Já existe acesso para essa pessoa nessa empresa. Use "Nova senha".' };
  const senha = temporaria_(), sal = aleatorio_(16);
  const r = { id: aleatorio_(10), empresa: empresa, nome: nome, empresa_n: norm_(empresa), nome_n: norm_(nome), whatsapp: whatsapp,
    hash: hash_(senha, sal), sal: sal, trocar: 'true', ativo: 'true', criado_em: new Date().toISOString(), ultimo_acesso: '',
    token_hash: '', token_exp: '', falhas: 0, bloqueio_ate: '' };
  t.aba.appendRow(COLS.map(c => r[c]));
  return { ok: true, senha: senha, item: pub_(r) };
}

function resetar_(id) {
  const t = tabela_();
  const r = t.linhas.find(x => x.id === id);
  if (!r) return { ok: false, erro: 'Acesso não encontrado.' };
  const senha = temporaria_(), sal = aleatorio_(16);
  salvar_(t, r, { sal: sal, hash: hash_(senha, sal), trocar: 'true', token_hash: '', token_exp: '', falhas: 0, bloqueio_ate: '' });
  return { ok: true, senha: senha, item: pub_(r) };
}

function ativo_(id, ativo) {
  const t = tabela_();
  const r = t.linhas.find(x => x.id === id);
  if (!r) return { ok: false, erro: 'Acesso não encontrado.' };
  salvar_(t, r, ativo ? { ativo: 'true', falhas: 0, bloqueio_ate: '' } : { ativo: 'false', token_hash: '', token_exp: '' });
  return { ok: true, item: pub_(r) };
}

function excluir_(id) {
  const t = tabela_();
  const r = t.linhas.find(x => x.id === id);
  if (!r) return { ok: false, erro: 'Acesso não encontrado.' };
  t.aba.deleteRow(r._linha);
  return { ok: true };
}

/* ---------- planilha ---------- */
function planilha_() {
  // funciona colado numa planilha (Extensões > Apps Script) ou direto em script.google.com
  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (ss) return ss;
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  ss = SpreadsheetApp.create('Acessos Radar Moreira');
  p.setProperty('SHEET_ID', ss.getId());
  return ss;
}
function aba_() {
  const ss = planilha_();
  let a = ss.getSheetByName(ABA);
  if (!a) { a = ss.insertSheet(ABA); a.getRange(1, 1, a.getMaxRows(), COLS.length).setNumberFormat('@'); a.appendRow(COLS); a.setFrozenRows(1); }
  return a;
}
function tabela_() {
  const a = aba_();
  const v = a.getDataRange().getValues();
  const cab = v[0];
  const linhas = v.slice(1).map((l, i) => { const o = { _linha: i + 2 }; cab.forEach((c, j) => o[c] = l[j] === '' ? '' : String(l[j])); return o; })
    .filter(o => o.id);
  return { aba: a, cab: cab, linhas: linhas };
}
function salvar_(t, r, mud) {
  Object.keys(mud).forEach(k => {
    const j = t.cab.indexOf(k);
    if (j >= 0) { t.aba.getRange(r._linha, j + 1).setValue(mud[k]); r[k] = String(mud[k]); }
  });
}

/* ---------- utilidades ---------- */
function sim_(v) { return String(v).toLowerCase() === 'true'; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function limpa_(s) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 120); }
function norm_(s) { return limpa_(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function hash_(txt, sal) {
  let h = String(sal) + '|' + String(txt);
  for (let i = 0; i < 300; i++) {
    h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8)
      .map(x => ((x + 256) % 256).toString(16).padStart(2, '0')).join('');
  }
  return h;
}
function aleatorio_(n) {
  let s = '';
  while (s.length < n) s += Utilities.getUuid().replace(/-/g, '');
  return s.slice(0, n);
}
function temporaria_() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  while (s.length < 8) {
    const u = Utilities.getUuid().replace(/-/g, '');
    for (let i = 0; i + 1 < u.length && s.length < 8; i += 2) { const v = parseInt(u.substr(i, 2), 16); if (v < 248) s += A[v % 31]; }
  }
  return s;
}
