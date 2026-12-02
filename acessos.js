/* Radar Moreira · acessos dos clientes (empresa, usuário e senha)
   Usa o mesmo armazenamento do quadradinho "Cliente vê esta notícia" (endereço em vis-config.json).
   Registros (nada em texto aberto):
     ai-<conta>-<parte>-<dados cifrados>  empresa, usuário e WhatsApp (cifrados, em partes curtas)
     ac-<conta>-<t|d>-<chave>-<sal>-<h>   credencial: t = senha temporária, d = senha definitiva do cliente
   cliente:true = ativo; cliente:false = desativado. Vale o registro mais recente de cada conta. */
(function () {
  const H = document.documentElement;
  const CLIENTE = !!window.MODO_CLIENTE || /\/cliente(\.html)?$/i.test(location.pathname) || /[?&]cliente/.test(location.search);
  const LINK = 'https://moreira-contabilidade.github.io/radar/cliente.html';
  const WA = '5594991198085', ITER = 100000;
  const K_SESS = 'radar_acesso2';
  const LS = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} }, del: k => { try { localStorage.removeItem(k) } catch (e) {} } };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const limpa = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const norm = s => limpa(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const enc = s => new TextEncoder().encode(s);
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const unhex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
  const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
  const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc(s)));
  const ALF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const pronto = () => new Promise(r => document.readyState !== 'loading' ? r() : document.addEventListener('DOMContentLoaded', r, { once: true }));
  const OLHO = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>';

  function gerarSenha() { let s = ''; while (s.length < 8) for (const v of crypto.getRandomValues(new Uint8Array(16))) if (v < 248 && s.length < 8) s += ALF[v % 31]; return s }
  const senhaN = s => String(s || '').replace(/\s/g, '');
  const chaveDe = async (empresa, nome) => (await sha('radar|' + norm(empresa) + '|' + norm(nome))).slice(0, 16);
  async function pbkdf(senha, sal, bits) {
    const k = await crypto.subtle.importKey('raw', enc(senha), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc(sal), iterations: ITER }, k, bits));
  }
  const resumo = async (senha, sal) => hex(await pbkdf(senha, sal, 256)).slice(0, 24);
  async function credencial(aid, tipo, k, senha) { const s = rnd(4); return `ac-${aid}-${tipo}-${k}-${s}-${await resumo(tipo === 't' ? senha.toUpperCase() : senha, s)}` }

  /* ---------- armazenamento ---------- */
  let URL_API = '', fila = Promise.resolve();
  const cfg = fetch('vis-config.json?v=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).then(c => { URL_API = (c && c.script) || '' }).catch(() => {});
  async function ler() { await cfg; if (!URL_API) throw new Error('sem'); const r = await fetch(URL_API + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('rede'); const j = await r.json(); return (j && j.itens) || {} }
  function gravar(id, val) {
    const p = fila.then(async () => {
      await cfg; const r = await fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ id, cliente: val }) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text(); let j = null; try { j = JSON.parse(txt) } catch (e) { throw new Error('resposta: ' + txt.slice(0, 120)) }
      if (!j || !j.itens) throw new Error('resposta: ' + txt.slice(0, 120));
      if (!j.itens[id] || j.itens[id].cliente !== val) throw new Error('não gravou (' + id.length + ' car.) ' + (j.erro || j.error || '') + ' ' + txt.slice(0, 80));
      return j.itens;
    });
    fila = p.catch(() => {}); return p;
  }
  // organiza os registros
  function contas(itens) {
    const C = {};
    for (const [id, v] of Object.entries(itens)) {
      const em = (v && v.em) || '', on = !!(v && v.cliente);
      let m;
      if ((m = id.match(/^ai-([0-9a-f]{6})-([0-9]{2})-([0-9a-f]+)$/))) { const c = C[m[1]] ||= { aid: m[1], cred: [] }; (c.partes ||= []).push({ id, n: +m[2], dado: m[3], on, em }) }
      else if ((m = id.match(/^ac-([0-9a-f]{6})-([td])-([0-9a-f]{16})-([0-9a-f]{8})-([0-9a-f]{24})$/))) { const c = C[m[1]] ||= { aid: m[1], cred: [] }; c.cred.push({ id, tipo: m[2], k: m[3], s: m[4], h: m[5], on, em }) }
    }
    for (const c of Object.values(C)) {
      if (c.partes) { const p = c.partes.sort((a, b) => a.n - b.n); c.info = { ids: p.map(x => x.id), dado: p.map(x => x.dado).join(''), on: p.every(x => x.on), em: p[0].em } }
      const at = c.cred.filter(x => x.on).sort((a, b) => b.em.localeCompare(a.em)); c.atual = at[0] || null; c.velhas = at.slice(1) }
    return { C };
  }

  const css = document.createElement('style');
  css.textContent = `
html.trancado body>*:not(.acgate){visibility:hidden}
.acgate{position:fixed;inset:0;z-index:80;background:#1D2E46;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}
.acgate .chbox{max-width:400px}.acgate .aclogo{display:block;height:34px;width:auto;margin:0 auto 18px}
.acgate h3,.acgate p.acsub{text-align:center}.acgate .chok{width:100%;padding:12px 16px;font-size:16px}.acgate .chbtns{flex-direction:column;align-items:stretch}
.aclinks{text-align:center;margin-top:14px;font-size:14px}.aclinks a{color:#355380;font-weight:600}
.acpw{position:relative;display:block}.acpw input{padding-right:46px!important}
.acver{position:absolute;right:6px;top:50%;transform:translateY(-38%);border:0;background:none;color:#355380;cursor:pointer;padding:6px}
.acsair{background:none;border:1px solid rgba(255,255,255,.45);color:#fff;border-radius:999px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}
.acgrade{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:16px;align-items:start;margin-top:6px}
.accard{background:#fff;border:1px solid #D5DDE8;border-radius:14px;padding:16px 18px;color:#1D2E46}
.accard h3{margin:0 0 4px;font-size:17px}.acexp{margin:0 0 10px;font-size:13.5px;color:#5A6A82;line-height:1.45}
.acform label{display:block;font-size:11.5px;color:#5A6A82;text-transform:uppercase;letter-spacing:.05em;margin:10px 0 0;font-weight:600}
.acform input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:10px 12px;border:1px solid #C9D3E0;border-radius:10px;font:inherit;font-size:15px;background:#fff;color:#1D2E46}
.acform button{width:100%;margin-top:14px;padding:12px}
.accard button,.acac button{border-radius:10px;padding:9px 14px;font:inherit;font-weight:600;font-size:14px;cursor:pointer;border:1px solid #688BC0;background:#fff;color:#1D2E46}
.accard button.p,.acres a.p{background:#355380;color:#fff;border:1px solid #355380;border-radius:10px;padding:9px 14px;font-weight:600;font-size:14px;text-decoration:none;display:inline-block}
.acerr{color:#9B1C13;background:#FDE2E0;border-radius:8px;padding:8px 12px;font-weight:600;font-size:14px;margin:10px 0 0}
.acres{border:2px solid #A6841F;border-radius:12px;padding:14px;margin-top:14px;background:#FFFBEF}
.acres small{display:block;color:#5A6A82;font-size:13px}
.acres .acsenha{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:26px;letter-spacing:2px;font-weight:700;margin:6px 0 8px;user-select:all}
.acres .acbt{display:flex;gap:8px;flex-wrap:wrap}
.ackpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}
.ackpi{background:#fff;border:1px solid #D5DDE8;border-radius:14px;padding:12px 14px;text-align:left;cursor:pointer;font:inherit;color:#1D2E46}
.ackpi span{display:block;font-size:11px;color:#5A6A82;text-transform:uppercase;letter-spacing:.06em}.ackpi b{display:block;font-size:26px;line-height:1.2}
.ackpi.on{outline:2px solid #688BC0;background:#F2F4F7}
.acbusca{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #C9D3E0;border-radius:10px;font:inherit;font-size:15px;margin-bottom:10px;background:#fff;color:#1D2E46}
.actab{background:#fff;border:1px solid #D5DDE8;border-radius:14px;overflow:auto;max-height:70vh}
.actab table{border-collapse:collapse;width:100%;min-width:560px}
.actab th{background:#1D2E46;color:#fff;text-align:left;font-weight:600;font-size:12px;padding:10px;position:sticky;top:0;white-space:nowrap}
.actab td{padding:9px 10px;border-bottom:1px solid #E3E7ED;vertical-align:middle;font-size:14px;color:#1D2E46}
.actab td small{display:block;color:#848688;font-size:12px}.actab tr.inat td{opacity:.6}.acvazio{text-align:center;color:#848688;padding:26px!important}
#acessosSec .acac{white-space:nowrap}#acessosSec .acac>div{display:flex;gap:4px;justify-content:flex-end;align-items:center}#acessosSec .acac button{padding:4px 8px;font-size:12px;margin:0;line-height:1.3;border-radius:8px}.acac span{font-size:13px}
.acst{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap}
.acst.ag{background:#FFF1C2;color:#7A5B00}.acst.at{background:#E3E7ED;color:#1D2E46}.acst.bl{background:#F9ECEC;color:#591B1B}
@media(max-width:900px){.acgrade{grid-template-columns:minmax(0,1fr)}.ackpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
  document.head.appendChild(css);

  /* ================= CLIENTE ================= */
  const sess = () => { try { return JSON.parse(LS.get(K_SESS) || 'null') } catch (e) { return null } };
  function abrir() { H.classList.remove('trancado'); const g = document.querySelector('.acgate'); if (g) g.remove() }
  function botaoSair(q) {
    const tb = document.querySelector('.topbar'); if (!tb || tb.querySelector('.acsair')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'acsair';
    b.textContent = 'Sair' + (q && q.nome ? ' (' + q.nome.split(' ')[0] + ')' : '');
    b.onclick = () => { LS.set(K_SESS, JSON.stringify({ empresa: q.empresa, nome: q.nome })); location.reload() };
    tb.appendChild(b);
  }
  function caixa() { let g = document.querySelector('.acgate'); if (!g) { g = document.createElement('div'); g.className = 'acgate'; document.body.appendChild(g) } return g }
  function olho(g) { g.querySelectorAll('.acver').forEach(b => b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password' }) }

  function telaLogin(msg) {
    const g = caixa(), ult = sess() || {};
    g.innerHTML = `<form class="chbox" autocomplete="on"><img class="aclogo" src="brand/moreira_horizontal_azul_1000w.png" alt="Moreira Contabilidade">
      <h3>Área do cliente</h3><p class="acsub">Entre com os dados que a Moreira enviou para você.</p>
      <label>Empresa<input name="empresa" required autocomplete="organization" value="${esc(ult.empresa || '')}"></label>
      <label>Usuário<input name="nome" required autocomplete="username" value="${esc(ult.nome || '')}"></label>
      <label>Senha<span class="acpw"><input name="senha" type="password" required autocomplete="current-password"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label>
      <p class="cherr" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p><div class="chbtns"><button type="submit" class="chok">Entrar</button></div>
      <div class="aclinks"><a href="https://wa.me/${WA}?text=${encodeURIComponent('Olá, Moreira! Esqueci minha senha da área do cliente.')}" target="_blank" rel="noopener">Esqueci minha senha</a></div></form>`;
    olho(g); const f = g.querySelector('form'); (ult.empresa ? f.senha : f.empresa).focus();
    f.onsubmit = async e => {
      e.preventDefault(); const er = g.querySelector('.cherr'); er.hidden = true; const ok = g.querySelector('.chok'); ok.disabled = true; ok.textContent = 'Conferindo...';
      const fim = t => { ok.disabled = false; ok.textContent = 'Entrar'; if (t) { er.textContent = t; er.hidden = false } };
      let achou = null;
      try {
        const { C } = contas(await ler()), k = await chaveDe(f.empresa.value, f.nome.value), sn = senhaN(f.senha.value);
        for (const c of Object.values(C)) {
          const a = c.atual; if (!a || a.k !== k || !(c.info && c.info.on)) continue;
          if (await resumo(a.tipo === 't' ? sn.toUpperCase() : sn, a.s) === a.h) { achou = { c, a }; break }
        }
      } catch (x) { return fim('Não foi possível conferir agora. Verifique a internet e tente de novo.') }
      if (!achou) return fim('Empresa, usuário ou senha não conferem. Confira a mensagem que a Moreira enviou.');
      fim();
      const q = { empresa: limpa(f.empresa.value), nome: limpa(f.nome.value), aid: achou.c.aid, id: achou.a.id, k: achou.a.k };
      if (achou.a.tipo === 't') return telaTroca(q, achou.c);
      LS.set(K_SESS, JSON.stringify(q)); abrir(); botaoSair(q);
    };
  }

  function telaTroca(q, c) {
    const g = caixa();
    g.innerHTML = `<form class="chbox" autocomplete="on"><img class="aclogo" src="brand/moreira_horizontal_azul_1000w.png" alt="Moreira Contabilidade">
      <h3>Crie a sua senha</h3><p class="acsub">Olá, ${esc(q.nome.split(' ')[0])}! Você entrou com a senha temporária. Agora escolha uma senha só sua, com pelo menos 6 caracteres.</p>
      <label>Nova senha<span class="acpw"><input name="nova" type="password" required minlength="6" autocomplete="new-password"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label>
      <label>Repita a nova senha<span class="acpw"><input name="conf" type="password" required minlength="6" autocomplete="new-password"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label>
      <p class="cherr" hidden></p><div class="chbtns"><button type="submit" class="chok">Salvar e entrar</button></div></form>`;
    olho(g); const f = g.querySelector('form'); f.nova.focus();
    f.onsubmit = async e => {
      e.preventDefault(); const er = g.querySelector('.cherr'); er.hidden = true; const nova = senhaN(f.nova.value);
      if (nova.length < 6) { er.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; er.hidden = false; return }
      if (nova !== senhaN(f.conf.value)) { er.textContent = 'As duas senhas não são iguais.'; er.hidden = false; return }
      const ok = g.querySelector('.chok'); ok.disabled = true; ok.textContent = 'Salvando...';
      try {
        const id = await credencial(q.aid, 'd', q.k, nova);
        await gravar(id, true);
        for (const x of [c.atual, ...c.velhas]) if (x) await gravar(x.id, false).catch(() => {});
        q.id = id; LS.set(K_SESS, JSON.stringify(q)); abrir(); botaoSair(q);
      } catch (x) { ok.disabled = false; ok.textContent = 'Salvar e entrar'; er.textContent = 'Não foi possível salvar agora. Tente de novo.'; er.hidden = false }
    };
  }

  // prévia aberta pela equipe dentro do site da equipe (iframe do mesmo endereço): não pede senha
  function previaEquipe() {
    if (!/[?&]previa=1/.test(location.search) || window.parent === window) return false;
    try { return window.parent.location.origin === location.origin && !/cliente/.test(window.parent.location.pathname) } catch (e) { return false }
  }

  async function iniciarCliente() {
    if (previaEquipe()) return;
    H.classList.add('trancado');
    const s = sess();
    let C;
    try { C = contas(await ler()).C }
    catch (e) {                                              // sem internet: só entra quem já criou a senha neste aparelho
      await pronto();
      if (s && s.id) { abrir(); botaoSair(s); return }
      return telaLogin('Sem conexão com a internet. Conecte-se e tente de novo.');
    }
    await pronto();
    const ativos = Object.values(C).filter(c => c.atual && c.info && c.info.on);
    if (s && s.id && ativos.some(c => c.atual.id === s.id && c.atual.tipo === 'd')) { abrir(); botaoSair(s); return }
    telaLogin(s && s.id ? 'Sua senha mudou ou o acesso foi bloqueado. Entre de novo ou fale com a Moreira.' : '');
  }

  /* ================= EQUIPE ================= */
  async function chaveEquipe(senha, sal) {
    const bits = await pbkdf(senha, 'eq|' + sal, 256);
    return crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  async function cifrar(K, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, K, enc(JSON.stringify(obj))); return hex(iv) + hex(ct) }
  async function decifrar(K, h) { try { const b = unhex(h); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, K, b.slice(12)); return JSON.parse(new TextDecoder().decode(pt)) } catch (e) { return null } }

  function msgCliente(it, senha) {
    const p = it.nome.split(' ')[0];
    return [
      `Olá, ${p}! Tudo bem? 😊`,
      ``,
      `Aqui é da *Moreira Contabilidade*. Criamos o seu acesso ao *Radar Moreira*, a nossa área do cliente.`,
      ``,
      `No Radar você acompanha, em linguagem simples, as novidades de impostos e de Departamento Pessoal que afetam a sua empresa, os prazos de pagamento e de entrega de declarações, o dia do pagamento dos salários e os feriados da sua cidade.`,
      ``,
      `*Seus dados de acesso*`,
      `🔗 Link: ${LINK}`,
      `🏢 Empresa: ${it.empresa}`,
      `👤 Usuário: ${it.nome}`,
      `🔑 Senha temporária: ${senha}`,
      ``,
      `*Como funciona o primeiro acesso*`,
      `1. Abra o link acima no celular ou no computador.`,
      `2. Digite a empresa, o usuário e a senha temporária exatamente como estão aqui.`,
      `3. Em seguida, o sistema pede para você criar a sua própria senha, com pelo menos 6 letras ou números. Anote em um lugar seguro.`,
      `4. Pronto! Nas próximas vezes, o aparelho já lembra o seu acesso. Você só vai digitar a senha de novo se clicar em "Sair" ou trocar de celular.`,
      ``,
      `*Receba os avisos do Radar no celular*`,
      `Com esse acesso você também pode receber uma notificação sempre que sair uma novidade importante ou um prazo estiver chegando:`,
      `📱 *Android:* ao abrir o link, toque em "Baixar o aplicativo". O Radar Moreira vira um ícone na tela do celular. Depois toque em "Ativar avisos no celular" e permita as notificações.`,
      `🍎 *iPhone:* abra o link no Safari, toque em Compartilhar (o quadrado com a seta) e depois em "Adicionar à Tela de Início". Abra o Radar pelo novo ícone e toque em "Ativar avisos no celular".`,
      `💻 *Computador:* abra o link no navegador e, quando aparecer o pedido, clique em "Permitir" notificações.`,
      ``,
      `*Importante*`,
      `• Este acesso é pessoal: não compartilhe a sua senha.`,
      `• Outras pessoas da sua empresa só recebem acesso com a autorização do responsável pela empresa. Basta o responsável nos pedir pelo WhatsApp, informando o nome e o telefone de quem vai usar.`,
      `• A senha temporária serve só para o primeiro acesso. Se esquecer a sua senha, é só nos chamar que geramos uma nova.`,
      ``,
      `Qualquer dúvida, fale com a nossa equipe no WhatsApp (94) 99119-8085.`,
      ``,
      `Atenciosamente,`,
      `Equipe Moreira Contabilidade`
    ].join('\n');
  }
  const dt = iso => { if (!iso) return ''; try { return new Date(iso).toLocaleDateString('pt-BR') } catch (e) { return '' } };

  function painel(host) {
    host.innerHTML = `<p class="tajuda">Escolha quem pode entrar na <b>página do cliente</b>. Cadastre a empresa, o usuário e o WhatsApp: o sistema gera uma <b>senha temporária</b>, e o cliente cria a própria senha no primeiro acesso.</p><div class="accorpo"></div>`;
    const corpo = host.querySelector('.accorpo');
    let K = null, L = [], filtro = 'todos', busca = '', conf = null, ultimo = null, erro = '';

    async function carregar() {
      corpo.innerHTML = '<p class="acexp">Carregando o cadastro...</p>';
      let itens; try { itens = await ler() } catch (e) { corpo.innerHTML = '<p class="acerr">Sem conexão com o cadastro. Atualize a página.</p>'; return }
      const r = contas(itens);
      K = await chaveEquipe('moreira-radar-acessos', 'fixa');
      L = [];
      for (const c of Object.values(r.C)) {
        if (!c.info || !c.info.on) continue;
        const d = await decifrar(K, c.info.dado); if (!d) continue;
        L.push({ aid: c.aid, empresa: d[0], nome: d[1], whats: d[2] || '', criado: c.info.em, c, st: !c.atual ? 'bl' : c.atual.tipo === 't' ? 'ag' : 'at' });
      }
      L.sort((a, b) => (a.empresa + a.nome).localeCompare(b.empresa + b.nome, 'pt-BR'));
      desenhar();
    }

    function desenhar() {
      const ST = { at: 'Ativo', ag: 'Aguardando 1º acesso', bl: 'Bloqueado' };
      const n = { todos: L.length, at: L.filter(i => i.st === 'at').length, ag: L.filter(i => i.st === 'ag').length, bl: L.filter(i => i.st === 'bl').length };
      const q = norm(busca), lista = L.filter(i => (filtro === 'todos' || i.st === filtro) && (!q || norm(i.empresa + ' ' + i.nome).includes(q)));
      corpo.innerHTML = `<div class="acgrade"><div class="accard"><h3>Novo acesso</h3>
        <p class="acexp">O sistema gera uma senha temporária. Passe para o cliente; ele cria a senha dele no primeiro acesso. <b>Outros usuários da mesma empresa: só com autorização do responsável pela empresa.</b></p>
        <form class="acform" autocomplete="off">
          <label>Nome da empresa<input name="empresa" required maxlength="80" placeholder="Ex.: Mercadinho Bom Preço"></label>
          <label>Usuário (nome de quem vai acessar)<input name="nome" required maxlength="80" placeholder="Ex.: Maria Souza"></label>
          <label>WhatsApp<input name="whats" inputmode="tel" maxlength="20" placeholder="(94) 99999-9999"></label>
          <button class="p" type="submit">Criar acesso</button></form>
        ${erro ? `<p class="acerr">${esc(erro)}</p>` : ''}
        ${ultimo ? `<div class="acres"><b>Senha temporária de ${esc(ultimo.nome)}</b><small>${esc(ultimo.empresa)}</small><div class="acsenha">${esc(ultimo.senha)}</div>
          <p class="acexp">Envie agora para o cliente. Por segurança, ela não aparece de novo depois que você sair da página.</p>
          <div class="acbt"><a class="p" target="_blank" rel="noopener" href="https://wa.me/${(() => { const t = (ultimo.whats || '').replace(/\D/g, ''); return t ? (t.length <= 11 ? '55' + t : t) : '' })()}?text=${encodeURIComponent(msgCliente(ultimo, ultimo.senha))}">Enviar no WhatsApp</a><button type="button" data-r="copiar">Copiar mensagem</button></div></div>` : ''}
        </div><div style="min-width:0">
        <div class="ackpis">${[['todos', 'Acessos'], ['at', 'Ativos'], ['ag', 'Aguardando 1º acesso'], ['bl', 'Bloqueados']].map(([f, r]) => `<button type="button" class="ackpi ${filtro === f ? 'on' : ''}" data-f="${f}"><span>${r}</span><b>${n[f]}</b></button>`).join('')}</div>
        <input class="acbusca" type="search" placeholder="Buscar empresa ou usuário…" aria-label="Buscar acesso" value="${esc(busca)}">
        <div class="actab"><table><thead><tr><th>Usuário · empresa</th><th>Situação</th><th>Criado em</th><th style="text-align:right">Ações</th></tr></thead><tbody>
        ${lista.length ? lista.map(i => `<tr data-aid="${esc(i.aid)}" class="${i.st === 'bl' ? 'inat' : ''}"><td><b>${esc(i.nome)}</b><small>${esc(i.empresa)}${i.whats ? ' · ' + esc(i.whats) : ''}</small></td>
          <td><span class="acst ${i.st}">${ST[i.st]}</span></td><td>${esc(dt(i.criado))}</td>
          <td class="acac"><div>${conf && conf.aid === i.aid ? `<span>${conf.a === 'del' ? 'Excluir?' : 'Gerar nova senha?'}</span> <button type="button" data-a="sim">Sim</button> <button type="button" data-a="nao">Não</button>`
            : `<button type="button" data-a="reset">Redefinir senha</button> <button type="button" data-a="ativo">${i.st === 'bl' ? 'Liberar' : 'Bloquear'}</button> <button type="button" data-a="del">Excluir</button>`}</div></td></tr>`).join('')
          : `<tr><td colspan="4" class="acvazio">${L.length ? 'Nenhum acesso nesse filtro.' : 'Nenhum acesso criado ainda. Use o formulário ao lado para cadastrar o primeiro.'}</td></tr>`}
        </tbody></table></div></div></div>`;
      const f = corpo.querySelector('.acform');
      f.onsubmit = async e => {
        e.preventDefault(); erro = '';
        const empresa = limpa(f.empresa.value), nome = limpa(f.nome.value), whats = limpa(f.whats.value).slice(0, 20);
        if (!empresa || !nome) { erro = 'Preencha a empresa e o usuário.'; return desenhar() }
        if (L.some(i => norm(i.empresa) === norm(empresa) && norm(i.nome) === norm(nome))) { erro = 'Esse usuário já existe nessa empresa. Use "Redefinir senha" na lista.'; return desenhar() }
        const b = f.querySelector('button'); b.disabled = true; b.textContent = 'Criando...';
        try {
          const aid = rnd(3), senha = gerarSenha(), k = await chaveDe(empresa, nome);
          const dado = await cifrar(K, [empresa, nome, whats]); const partes = dado.match(/.{1,40}/g);
          for (let i = 0; i < partes.length; i++) await gravar(`ai-${aid}-${String(i).padStart(2, '0')}-${partes[i]}`, true);
          await gravar(await credencial(aid, 't', k, senha), true);
          ultimo = { empresa, nome, whats, senha }; await carregar();
        } catch (x) { erro = 'Não foi possível salvar agora. Tente de novo. (detalhe: ' + (x && x.message || x) + ')'; desenhar() }
      };
      corpo.querySelectorAll('.ackpi').forEach(x => x.onclick = () => { filtro = x.dataset.f; desenhar() });
      const bu = corpo.querySelector('.acbusca'); bu.oninput = () => { busca = bu.value; const p = bu.selectionStart; desenhar(); const y = corpo.querySelector('.acbusca'); y.focus(); y.setSelectionRange(p, p) };
      const cp = corpo.querySelector('[data-r="copiar"]'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(msgCliente(ultimo, ultimo.senha)); cp.textContent = 'Copiado!' } catch (x) { cp.textContent = 'Selecione a senha e copie' } };
      corpo.querySelectorAll('.acac button').forEach(b => b.onclick = async () => {
        const aid = b.closest('tr').dataset.aid, it = L.find(x => x.aid === aid); let a = b.dataset.a;
        if (a === 'del' || a === 'reset') { conf = { aid, a }; return desenhar() }
        if (a === 'nao') { conf = null; return desenhar() }
        if (a === 'sim') { a = conf.a; conf = null }
        b.disabled = true;
        try {
          const vivas = it.c.cred.filter(x => x.on);
          if (a === 'del') { for (const x of vivas) await gravar(x.id, false); for (const x of it.c.info.ids) await gravar(x, false) }
          else if (a === 'ativo') {
            if (it.st === 'bl') { const ult = it.c.cred.sort((p, q) => q.em.localeCompare(p.em))[0]; if (ult) await gravar(ult.id, true) }
            else for (const x of vivas) await gravar(x.id, false);
          } else if (a === 'reset') {
            const senha = gerarSenha(), k = await chaveDe(it.empresa, it.nome);
            await gravar(await credencial(aid, 't', k, senha), true);
            for (const x of vivas) await gravar(x.id, false);
            ultimo = { empresa: it.empresa, nome: it.nome, whats: it.whats, senha };
          }
          await carregar();
        } catch (x) { erro = 'Não foi possível salvar agora. Tente de novo. (detalhe: ' + (x && x.message || x) + ')'; desenhar() }
      });
    }
    carregar();
  }

  async function iniciarEquipe() {
    await pronto();
    const host = document.getElementById('acessosSec'); if (!host) return;
    let feito = false;
    const ver = () => { if (!feito && H.dataset.tab === 'acessos') { feito = true; painel(host) } };
    new MutationObserver(ver).observe(H, { attributes: true, attributeFilter: ['data-tab'] }); ver();
  }

  if (CLIENTE) iniciarCliente(); else iniciarEquipe();
})();
