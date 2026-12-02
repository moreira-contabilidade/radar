/* Radar Moreira · acessos dos clientes
   - Página do cliente: tela de entrada (empresa, nome, senha) e troca da senha temporária.
   - Site da equipe: painel "Acessos dos clientes" para criar acessos e gerar senhas temporárias.
   O servidor é um Apps Script (endereço em acessos-config.json). Sem endereço, nada é bloqueado. */
(function () {
  const H = document.documentElement;
  const CLIENTE = !!window.MODO_CLIENTE || /\/cliente(\.html)?$/i.test(location.pathname) || /[?&]cliente/.test(location.search);
  const LINK_CLIENTE = 'https://moreira-contabilidade.github.io/radar/cliente.html';
  const WA = '5594991198085';
  const K_TOKEN = 'radar_acesso_token', K_QUEM = 'radar_acesso_quem', K_ADM = 'radar_acessos_chave';
  const LS = {
    get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
    set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
    del: k => { try { localStorage.removeItem(k) } catch (e) {} }
  };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const OLHO = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>';
  let URL_API = '';

  const css = document.createElement('style');
  css.textContent = `
html.trancado body>*:not(.acgate):not(.acovl){visibility:hidden}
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
.acbtn{background:#A6841F;border:0;color:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.acovl{position:fixed;inset:0;background:rgba(29,46,70,.55);z-index:70;display:flex;justify-content:center;align-items:flex-start;padding:24px 16px;overflow:auto}
.acpan{background:#fff;border-radius:16px;max-width:760px;width:100%;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.25);color:#1D2E46;box-sizing:border-box}
.acpan h3{margin:0 0 4px}.acpan .acmut{color:#5A6A82;font-size:14px;margin:0 0 14px;line-height:1.45}
.achd{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.acx{border:0;background:#EEF2F8;border-radius:999px;width:34px;height:34px;font-size:18px;cursor:pointer;color:#1D2E46;flex:none}
.acform{display:grid;grid-template-columns:1fr 1fr 170px auto;gap:10px;align-items:end;background:#F2F5F9;border-radius:12px;padding:14px;margin-bottom:16px}
.acform label{font-size:13px;font-weight:600;display:block}
.acform input,.acchave input{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:10px 11px;border:1px solid #C9D3E0;border-radius:10px;font:inherit;font-size:15px}
.acform button,.acchave button,.acres button,.acrow button{border-radius:10px;padding:10px 14px;font:inherit;font-weight:600;cursor:pointer;border:1px solid #C9D3E0;background:#fff;color:#1D2E46}
.acform button.p,.acchave button.p,.acres button.p{background:#1D2E46;color:#fff;border-color:#1D2E46}
.acerr{color:#B42318;font-weight:600;font-size:14px;margin:0 0 10px}
.acres{border:2px solid #A6841F;border-radius:12px;padding:14px;margin-bottom:16px;background:#FFFBEF}
.acres .acsenha{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:24px;letter-spacing:2px;font-weight:700;margin:4px 0 10px}
.acres .acbt{display:flex;gap:8px;flex-wrap:wrap}
.acbusca{width:100%;box-sizing:border-box;padding:10px 11px;border:1px solid #C9D3E0;border-radius:10px;font:inherit;font-size:15px;margin-bottom:10px}
.aclist{display:flex;flex-direction:column;gap:8px}
.acrow{display:flex;justify-content:space-between;align-items:center;gap:10px;border:1px solid #D5DDE8;border-radius:12px;padding:10px 12px;flex-wrap:wrap}
.acrow .acq b{display:block}.acrow .acq small{color:#5A6A82}
.acrow .acac{display:flex;gap:6px;flex-wrap:wrap}.acrow button{padding:7px 10px;font-size:13px}
.acst{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 8px;margin-left:6px;vertical-align:1px}
.acst.ag{background:#FFF1C2;color:#7A5B00}.acst.at{background:#DDF3E4;color:#18663A}.acst.bl{background:#FDE2E0;color:#9B1C13}
.acchave{display:flex;gap:10px;align-items:end}.acchave label{flex:1;font-size:13px;font-weight:600}
@media(max-width:700px){.acform{grid-template-columns:1fr}.acchave{flex-direction:column;align-items:stretch}}
`;
  document.head.appendChild(css);

  async function api(body) {
    const r = await fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('rede');
    return r.json();
  }
  const cfg = fetch('acessos-config.json?v=' + Date.now(), { cache: 'no-store' })
    .then(r => r.ok ? r.json() : {}).then(c => { URL_API = (c && c.script) || '' }).catch(() => { URL_API = '' });

  function olho(box) {
    box.querySelectorAll('.acver').forEach(b => b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password' });
  }

  /* ================= CLIENTE ================= */
  function abrir() { H.classList.remove('trancado'); const g = document.querySelector('.acgate'); if (g) g.remove() }

  function botaoSair(quem) {
    const tb = document.querySelector('.topbar'); if (!tb || tb.querySelector('.acsair')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'acsair';
    b.textContent = 'Sair' + (quem && quem.nome ? ' (' + quem.nome.split(' ')[0] + ')' : '');
    b.onclick = async () => { const t = LS.get(K_TOKEN); LS.del(K_TOKEN); LS.del(K_QUEM); try { if (t) await api({ acao: 'sair', token: t }) } catch (e) {} location.reload() };
    tb.appendChild(b);
  }

  function telaLogin(msg) {
    let g = document.querySelector('.acgate'); if (!g) { g = document.createElement('div'); g.className = 'acgate'; document.body.appendChild(g) }
    const ult = (() => { try { return JSON.parse(LS.get(K_QUEM) || '{}') } catch (e) { return {} } })();
    g.innerHTML = `<form class="chbox" autocomplete="on">
      <img class="aclogo" src="brand/moreira_horizontal_azul_1000w.png" alt="Moreira Contabilidade">
      <h3>Área do cliente</h3><p class="acsub">Entre com os dados que a Moreira enviou para você.</p>
      <label>Nome da empresa<input name="empresa" required autocomplete="organization" value="${esc(ult.empresa || '')}"></label>
      <label>Seu nome<input name="nome" required autocomplete="name" value="${esc(ult.nome || '')}"></label>
      <label>Senha<span class="acpw"><input name="senha" type="password" required autocomplete="current-password"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label>
      <p class="cherr" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p>
      <div class="chbtns"><button type="submit" class="chok">Entrar</button></div>
      <div class="aclinks"><a href="https://wa.me/${WA}?text=${encodeURIComponent('Olá, Moreira! Esqueci minha senha da área do cliente.')}" target="_blank" rel="noopener">Esqueci minha senha</a></div>
    </form>`;
    olho(g);
    const f = g.querySelector('form'); (ult.empresa ? f.senha : f.empresa).focus();
    f.onsubmit = async e => {
      e.preventDefault(); const er = g.querySelector('.cherr'); er.hidden = true; const ok = g.querySelector('.chok'); ok.disabled = true; ok.textContent = 'Conferindo...';
      let r; try { r = await api({ acao: 'login', empresa: f.empresa.value, nome: f.nome.value, senha: f.senha.value }) } catch (x) { r = { ok: false, erro: 'Sem conexão com o servidor. Verifique a internet e tente de novo.' } }
      ok.disabled = false; ok.textContent = 'Entrar';
      if (!r.ok) { er.textContent = r.erro || 'Não foi possível entrar.'; er.hidden = false; return }
      LS.set(K_TOKEN, r.token); LS.set(K_QUEM, JSON.stringify({ empresa: r.empresa, nome: r.nome }));
      if (r.trocar) telaTroca(r); else { abrir(); botaoSair(r) }
    };
  }

  function telaTroca(quem) {
    let g = document.querySelector('.acgate'); if (!g) { g = document.createElement('div'); g.className = 'acgate'; document.body.appendChild(g) }
    g.innerHTML = `<form class="chbox" autocomplete="on">
      <img class="aclogo" src="brand/moreira_horizontal_azul_1000w.png" alt="Moreira Contabilidade">
      <h3>Crie a sua senha</h3><p class="acsub">Olá, ${esc((quem.nome || '').split(' ')[0])}! Você entrou com uma senha temporária. Agora escolha uma senha só sua, com pelo menos 6 caracteres.</p>
      <label>Nova senha<span class="acpw"><input name="nova" type="password" required minlength="6" autocomplete="new-password"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label>
      <label>Repita a nova senha<span class="acpw"><input name="conf" type="password" required minlength="6" autocomplete="new-password"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label>
      <p class="cherr" hidden></p>
      <div class="chbtns"><button type="submit" class="chok">Salvar e entrar</button></div>
    </form>`;
    olho(g);
    const f = g.querySelector('form'); f.nova.focus();
    f.onsubmit = async e => {
      e.preventDefault(); const er = g.querySelector('.cherr'); er.hidden = true;
      if (f.nova.value.length < 6) { er.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; er.hidden = false; return }
      if (f.nova.value !== f.conf.value) { er.textContent = 'As duas senhas não são iguais.'; er.hidden = false; return }
      const ok = g.querySelector('.chok'); ok.disabled = true; ok.textContent = 'Salvando...';
      let r; try { r = await api({ acao: 'trocar', token: LS.get(K_TOKEN), nova: f.nova.value }) } catch (x) { r = { ok: false, erro: 'Sem conexão com o servidor. Tente de novo.' } }
      ok.disabled = false; ok.textContent = 'Salvar e entrar';
      if (!r.ok) { if (/Sessão/.test(r.erro || '')) { LS.del(K_TOKEN); telaLogin(r.erro); return } er.textContent = r.erro || 'Não foi possível salvar.'; er.hidden = false; return }
      abrir(); botaoSair(quem);
    };
  }

  async function iniciarCliente() {
    H.classList.add('trancado');
    await cfg;
    if (!URL_API) { abrir(); return }            // acesso ainda não configurado: página aberta
    const pronto = () => new Promise(r => document.readyState !== 'loading' ? r() : document.addEventListener('DOMContentLoaded', r, { once: true }));
    await pronto();
    const t = LS.get(K_TOKEN);
    if (!t) { telaLogin(); return }
    let r;
    try { const x = await fetch(URL_API + '?acao=sessao&token=' + encodeURIComponent(t) + '&t=' + Date.now(), { cache: 'no-store' }); r = await x.json() }
    catch (e) { const q = (() => { try { return JSON.parse(LS.get(K_QUEM) || '{}') } catch (x) { return {} } })(); abrir(); botaoSair(q); return } // sem internet: mantém quem já entrou
    if (!r.ok) { LS.del(K_TOKEN); telaLogin(r.erro); return }
    if (r.trocar) { telaTroca(r); return }
    abrir(); botaoSair(r);
  }

  /* ================= EQUIPE ================= */
  function msgCliente(it, senha) {
    return `Olá, ${it.nome.split(' ')[0]}! Seu acesso à área do cliente da Moreira Contabilidade está pronto.\n\nLink: ${LINK_CLIENTE}\nEmpresa: ${it.empresa}\nNome: ${it.nome}\nSenha temporária: ${senha}\n\nNo primeiro acesso, você vai criar a sua própria senha.\nDúvidas? (94) 99119-8085`;
  }
  const dh = iso => { if (!iso) return 'nunca entrou'; try { const d = new Date(iso); return 'último acesso ' + d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) } catch (e) { return '' } };

  function painel() {
    const o = document.createElement('div'); o.className = 'acovl';
    o.innerHTML = `<div class="acpan" role="dialog" aria-label="Acessos dos clientes"><div class="achd"><div><h3>Acessos dos clientes</h3>
      <p class="acmut">Escolha quem pode entrar na página do cliente. O sistema gera uma senha temporária, e o cliente cria a própria senha no primeiro acesso.</p></div>
      <button type="button" class="acx" aria-label="Fechar">×</button></div><div class="accorpo"></div></div>`;
    document.body.appendChild(o);
    o.querySelector('.acx').onclick = () => o.remove();
    o.addEventListener('click', e => { if (e.target === o) o.remove() });
    const corpo = o.querySelector('.accorpo');
    let itens = [], ultimo = null, busca = '';

    const chave = () => LS.get(K_ADM) || '';

    function telaChave(msg) {
      corpo.innerHTML = `${msg ? `<p class="acerr">${esc(msg)}</p>` : ''}<form class="acchave"><label>Chave da equipe (aparece no Apps Script ao executar "configurar")<span class="acpw"><input name="k" type="password" required><button type="button" class="acver" aria-label="Mostrar chave">${OLHO}</button></span></label><button class="p" type="submit">Entrar</button></form>`;
      olho(corpo);
      const f = corpo.querySelector('form'); f.k.focus();
      f.onsubmit = e => { e.preventDefault(); LS.set(K_ADM, f.k.value.trim()); carregar() };
    }

    async function carregar() {
      if (!URL_API) { corpo.innerHTML = '<p class="acerr">Falta ligar o servidor de acessos.</p><p class="acmut">Siga o passo a passo do arquivo apps-script/acessos.gs no GitHub e coloque o endereço do Apps Script em acessos-config.json.</p>'; return }
      if (!chave()) { telaChave(); return }
      corpo.innerHTML = '<p class="acmut">Carregando...</p>';
      let r; try { r = await api({ acao: 'admin_listar', chave: chave() }) } catch (e) { corpo.innerHTML = '<p class="acerr">Sem conexão com o servidor de acessos. Tente de novo.</p>'; return }
      if (!r.ok) { LS.del(K_ADM); telaChave(r.erro); return }
      itens = r.itens || []; desenhar();
    }

    function desenhar(erro) {
      const q = busca.toLowerCase();
      const lista = itens.filter(i => !q || (i.empresa + ' ' + i.nome).toLowerCase().includes(q));
      corpo.innerHTML = `
        <form class="acform" autocomplete="off">
          <label>Nome da empresa<input name="empresa" required maxlength="120" placeholder="Ex.: Mercadinho Bom Preço"></label>
          <label>Quem vai acessar<input name="nome" required maxlength="120" placeholder="Ex.: Maria Souza"></label>
          <label>WhatsApp (opcional)<input name="whatsapp" inputmode="tel" placeholder="(94) 99999-9999"></label>
          <button class="p" type="submit">Criar acesso</button>
        </form>
        ${erro ? `<p class="acerr">${esc(erro)}</p>` : ''}
        ${ultimo ? `<div class="acres"><b>Senha temporária de ${esc(ultimo.item.nome)} · ${esc(ultimo.item.empresa)}</b>
          <div class="acsenha">${esc(ultimo.senha)}</div>
          <p class="acmut" style="margin:0 0 10px">Envie agora para o cliente. Por segurança, esta senha não aparece de novo depois que você fechar a janela.</p>
          <div class="acbt"><button type="button" class="p" data-a="wa">Enviar no WhatsApp</button><button type="button" data-a="copiar">Copiar mensagem</button></div></div>` : ''}
        <input class="acbusca" type="search" placeholder="Buscar empresa ou pessoa (${itens.length} acesso${itens.length === 1 ? '' : 's'})" value="${esc(busca)}">
        <div class="aclist">${lista.length ? lista.map(i => `<div class="acrow" data-id="${esc(i.id)}">
          <div class="acq"><b>${esc(i.nome)}<span class="acst ${!i.ativo ? 'bl' : i.trocar ? 'ag' : 'at'}">${!i.ativo ? 'Bloqueado' : i.trocar ? 'Aguardando 1º acesso' : 'Ativo'}</span></b><small>${esc(i.empresa)} · ${esc(dh(i.ultimo_acesso))}</small></div>
          <div class="acac"><button type="button" data-a="reset">Nova senha</button><button type="button" data-a="ativo">${i.ativo ? 'Bloquear' : 'Liberar'}</button><button type="button" data-a="del">Excluir</button></div></div>`).join('')
          : `<p class="acmut">${itens.length ? 'Nada encontrado.' : 'Nenhum acesso criado ainda.'}</p>`}</div>`;

      const f = corpo.querySelector('.acform');
      f.onsubmit = async e => {
        e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; b.textContent = 'Criando...';
        let r; try { r = await api({ acao: 'admin_criar', chave: chave(), empresa: f.empresa.value, nome: f.nome.value, whatsapp: f.whatsapp.value }) } catch (x) { r = { ok: false, erro: 'Sem conexão com o servidor.' } }
        if (!r.ok) { desenhar(r.erro); return }
        itens.push(r.item); itens.sort((a, b) => (a.empresa + a.nome).localeCompare(b.empresa + b.nome, 'pt-BR')); ultimo = r; desenhar();
      };
      const bu = corpo.querySelector('.acbusca'); bu.oninput = () => { busca = bu.value; const p = bu.selectionStart; desenhar(); const n = corpo.querySelector('.acbusca'); n.focus(); n.setSelectionRange(p, p) };
      if (ultimo) {
        const txt = msgCliente(ultimo.item, ultimo.senha);
        corpo.querySelector('[data-a="wa"]').onclick = () => { const tel = (ultimo.item.whatsapp || '').replace(/\D/g, ''); const n = tel ? (tel.length <= 11 ? '55' + tel : tel) : ''; window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(txt), '_blank', 'noopener') };
        corpo.querySelector('[data-a="copiar"]').onclick = async e => { try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Copiado!' } catch (x) { e.target.textContent = 'Não foi possível copiar' } };
      }
      corpo.querySelectorAll('.acrow button').forEach(b => b.onclick = async () => {
        const id = b.closest('.acrow').dataset.id; const it = itens.find(x => x.id === id); const a = b.dataset.a;
        if (a === 'del' && !confirm(`Excluir o acesso de ${it.nome} (${it.empresa})? A pessoa não conseguirá mais entrar.`)) return;
        if (a === 'reset' && !confirm(`Gerar nova senha temporária para ${it.nome}? A senha atual deixa de funcionar.`)) return;
        b.disabled = true;
        let r; try {
          r = await api(a === 'del' ? { acao: 'admin_excluir', chave: chave(), id } : a === 'reset' ? { acao: 'admin_resetar', chave: chave(), id } : { acao: 'admin_ativo', chave: chave(), id, ativo: !it.ativo })
        } catch (x) { r = { ok: false, erro: 'Sem conexão com o servidor.' } }
        if (!r.ok) { desenhar(r.erro); return }
        if (a === 'del') itens = itens.filter(x => x.id !== id); else Object.assign(it, r.item);
        if (a === 'reset') ultimo = r; else if (a === 'del' && ultimo && ultimo.item.id === id) ultimo = null;
        desenhar();
      });
    }
    carregar();
  }

  async function iniciarEquipe() {
    const pronto = () => new Promise(r => document.readyState !== 'loading' ? r() : document.addEventListener('DOMContentLoaded', r, { once: true }));
    await pronto();
    const tb = document.querySelector('.topbar'); if (!tb) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'acbtn'; b.textContent = '🔑 Acessos dos clientes';
    b.onclick = async () => { await cfg; painel() };
    tb.appendChild(b);
  }

  if (CLIENTE) iniciarCliente(); else iniciarEquipe();
})();
