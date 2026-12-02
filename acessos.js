/* Radar Moreira · acessos dos clientes
   - Página do cliente: tela de entrada (empresa, usuário e senha).
   - O cadastro é feito pela equipe na página "Acessos dos Clientes" do Claude; a cada hora os acessos
     são publicados em acessos.json (só códigos embaralhados, nada de nome ou senha em texto aberto).
   - Enquanto acessos.json não tiver nenhum usuário, a página do cliente continua aberta. */
(function () {
  const H = document.documentElement;
  const CLIENTE = !!window.MODO_CLIENTE || /\/cliente(\.html)?$/i.test(location.pathname) || /[?&]cliente/.test(location.search);
  const CADASTRO = 'https://claude.ai/artifact/Jg7FU9u5sKCyZNRibk4eFw';
  const WA = '5594991198085';
  const K_SESS = 'radar_acesso', ITER = 100000;
  const LS = {
    get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
    set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
    del: k => { try { localStorage.removeItem(k) } catch (e) {} }
  };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const limpa = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const norm = s => limpa(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const OLHO = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>';
  const pronto = () => new Promise(r => document.readyState !== 'loading' ? r() : document.addEventListener('DOMContentLoaded', r, { once: true }));

  const css = document.createElement('style');
  css.textContent = `
html.trancado body>*:not(.acgate){visibility:hidden}
.acgate{position:fixed;inset:0;z-index:80;background:#1D2E46;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}
.acgate .chbox{max-width:400px}
.acgate .aclogo{display:block;height:34px;width:auto;margin:0 auto 18px}
.acgate h3{text-align:center}.acgate p.acsub{text-align:center}
.acgate .chok{width:100%;padding:12px 16px;font-size:16px}
.acgate .chbtns{flex-direction:column;align-items:stretch}
.aclinks{text-align:center;margin-top:14px;font-size:14px}.aclinks a{color:#355380;font-weight:600}
.acpw{position:relative;display:block}.acpw input{padding-right:46px!important}
.acver{position:absolute;right:6px;top:50%;transform:translateY(-38%);border:0;background:none;color:#355380;cursor:pointer;padding:6px}
.acsair{background:none;border:1px solid rgba(255,255,255,.45);color:#fff;border-radius:999px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}
.accard{background:#fff;border:1px solid #D5DDE8;border-radius:14px;padding:20px 22px;color:#1D2E46;max-width:760px}
.accard h3{margin:0 0 6px;font-size:19px}.accard p{margin:0 0 12px;color:#41516A;font-size:15px;line-height:1.5}
.accard ol{margin:0 0 16px;padding-left:20px;color:#41516A;font-size:15px;line-height:1.6}
.accard a.acgo{display:inline-block;background:#355380;color:#fff;text-decoration:none;font-weight:700;border-radius:10px;padding:12px 18px}
.accard .acnum{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 16px}
.accard .acnum span{background:#F2F4F7;border-radius:10px;padding:8px 12px;font-size:14px}.accard .acnum b{font-size:18px;margin-right:4px}
`;
  document.head.appendChild(css);

  async function lerLista() {
    const r = await fetch('acessos.json?v=' + Date.now(), { cache: 'no-store' });
    if (r.status === 404) return { usuarios: [] };
    if (!r.ok) throw new Error('rede');
    const j = await r.json();
    return { usuarios: Array.isArray(j.usuarios) ? j.usuarios : [] };
  }
  async function chave(empresa, nome) {
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('radar|' + norm(empresa) + '|' + norm(nome))));
  }
  async function resumo(senha, sal) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: ITER }, k, 256));
  }

  /* ================= CLIENTE ================= */
  function abrir() { H.classList.remove('trancado'); const g = document.querySelector('.acgate'); if (g) g.remove() }
  const sess = () => { try { return JSON.parse(LS.get(K_SESS) || 'null') } catch (e) { return null } };

  function botaoSair(q) {
    const tb = document.querySelector('.topbar'); if (!tb || tb.querySelector('.acsair')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'acsair';
    b.textContent = 'Sair' + (q && q.nome ? ' (' + q.nome.split(' ')[0] + ')' : '');
    b.onclick = () => { const s = sess(); LS.set(K_SESS, JSON.stringify({ empresa: s && s.empresa, nome: s && s.nome })); location.reload() };
    tb.appendChild(b);
  }

  function telaLogin(lista, msg) {
    let g = document.querySelector('.acgate'); if (!g) { g = document.createElement('div'); g.className = 'acgate'; document.body.appendChild(g) }
    const ult = sess() || {};
    g.innerHTML = `<form class="chbox" autocomplete="on">
      <img class="aclogo" src="brand/moreira_horizontal_azul_1000w.png" alt="Moreira Contabilidade">
      <h3>Área do cliente</h3><p class="acsub">Entre com os dados que a Moreira enviou para você.</p>
      <label>Empresa<input name="empresa" required autocomplete="organization" value="${esc(ult.empresa || '')}"></label>
      <label>Usuário<input name="nome" required autocomplete="username" value="${esc(ult.nome || '')}"></label>
      <label>Senha<span class="acpw"><input name="senha" type="password" required autocomplete="current-password" autocapitalize="characters"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label>
      <p class="cherr" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p>
      <div class="chbtns"><button type="submit" class="chok">Entrar</button></div>
      <div class="aclinks"><a href="https://wa.me/${WA}?text=${encodeURIComponent('Olá, Moreira! Esqueci minha senha da área do cliente.')}" target="_blank" rel="noopener">Esqueci minha senha</a></div>
    </form>`;
    g.querySelector('.acver').onclick = () => { const i = g.querySelector('[name=senha]'); i.type = i.type === 'password' ? 'text' : 'password' };
    const f = g.querySelector('form'); (ult.empresa ? f.senha : f.empresa).focus();
    f.onsubmit = async e => {
      e.preventDefault(); const er = g.querySelector('.cherr'); er.hidden = true; const ok = g.querySelector('.chok'); ok.disabled = true; ok.textContent = 'Conferindo...';
      let achou = null;
      try {
        const k = await chave(f.empresa.value, f.nome.value);
        const u = lista.usuarios.find(x => x.k === k);
        if (u) { const h = await resumo(f.senha.value.toUpperCase().replace(/\s/g, ''), u.s); if (h === u.h) achou = { k, h } }
      } catch (x) { ok.disabled = false; ok.textContent = 'Entrar'; er.textContent = 'Este navegador não conseguiu conferir a senha. Tente pelo Chrome ou Safari atualizado.'; er.hidden = false; return }
      ok.disabled = false; ok.textContent = 'Entrar';
      if (!achou) { er.textContent = 'Empresa, usuário ou senha não conferem. Confira a mensagem que a Moreira enviou.'; er.hidden = false; return }
      const q = { empresa: limpa(f.empresa.value), nome: limpa(f.nome.value), k: achou.k, h: achou.h };
      LS.set(K_SESS, JSON.stringify(q)); abrir(); botaoSair(q);
    };
  }

  async function iniciarCliente() {
    H.classList.add('trancado');
    let lista;
    try { lista = await lerLista() } catch (e) { await pronto(); const s = sess(); abrir(); if (s && s.h) botaoSair(s); return } // sem internet: não tranca
    await pronto();
    if (!lista.usuarios.length) { abrir(); return }          // nenhum acesso publicado ainda: página aberta
    const s = sess();
    if (s && s.k && lista.usuarios.some(u => u.k === s.k && u.h === s.h)) { abrir(); botaoSair(s); return }
    telaLogin(lista, s && s.h ? 'Sua senha mudou ou o acesso foi bloqueado. Entre de novo ou fale com a Moreira.' : '');
  }

  /* ================= EQUIPE ================= */
  async function iniciarEquipe() {
    await pronto();
    const host = document.getElementById('acessosSec'); if (!host) return;
    let n = null; try { n = (await lerLista()).usuarios.length } catch (e) {}
    host.innerHTML = `<p class="tajuda">Aqui a equipe escolhe quem pode entrar na <b>página do cliente</b>, com <b>empresa, usuário e senha</b>.</p>
      <div class="accard"><h3>🔑 Cadastro de acessos</h3>
      <p>O cadastro fica numa página da Moreira dentro do Claude, igual ao Notas de Serviço. Lá você cria o acesso e a senha aparece na hora para mandar ao cliente pelo WhatsApp.</p>
      ${n !== null ? `<div class="acnum"><span><b>${n}</b>${n === 1 ? 'acesso liberado' : 'acessos liberados'} no site</span>${n ? '' : '<span>Enquanto não houver nenhum acesso, a página do cliente fica aberta para todos.</span>'}</div>` : ''}
      <ol><li>Clique no botão abaixo e entre com a conta da Moreira no Claude.</li><li>Preencha <b>empresa</b> e <b>usuário</b> e clique em <b>Criar acesso e gerar senha</b>.</li><li>Envie a senha pelo botão <b>Enviar no WhatsApp</b>. O acesso começa a funcionar em até 1 hora.</li></ol>
      <a class="acgo" href="${CADASTRO}" target="_blank" rel="noopener">Abrir o cadastro de acessos ↗</a></div>`;
  }

  if (CLIENTE) iniciarCliente(); else iniciarEquipe();
})();
