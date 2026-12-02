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
.acgrade{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:16px;align-items:start;margin-top:6px}
.accard{background:#fff;border:1px solid #D5DDE8;border-radius:14px;padding:16px 18px;color:#1D2E46}
.accard h3{margin:0 0 4px;font-size:17px}.acexp{margin:0 0 10px;font-size:13.5px;color:#5A6A82;line-height:1.45}
.acform label{display:block;font-size:11.5px;color:#5A6A82;text-transform:uppercase;letter-spacing:.05em;margin:10px 0 0;font-weight:600}
.acform input,.acchave input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:10px 12px;border:1px solid #C9D3E0;border-radius:10px;font:inherit;font-size:15px;background:#fff;color:#1D2E46}
.acform button{width:100%;margin-top:14px;padding:12px}
.accard button,.acac button,.acchave button{border-radius:10px;padding:9px 14px;font:inherit;font-weight:600;font-size:14px;cursor:pointer;border:1px solid #688BC0;background:#fff;color:#1D2E46}
.accard button.p,.acchave button.p{background:#355380;color:#fff;border-color:#355380}
.acchave{display:flex;gap:10px;align-items:end}.acchave label{flex:1}
.acerr{color:#9B1C13;background:#FDE2E0;border-radius:8px;padding:8px 12px;font-weight:600;font-size:14px;margin:0 0 10px}
.acres{border:2px solid #A6841F;border-radius:12px;padding:14px;margin-top:14px;background:#FFFBEF}
.acres small{display:block;color:#5A6A82;font-size:13px}
.acres .acsenha{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:26px;letter-spacing:2px;font-weight:700;margin:6px 0 8px}
.acres .acbt{display:flex;gap:8px;flex-wrap:wrap}
.ackpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}
.ackpi{background:#fff;border:1px solid #D5DDE8;border-radius:14px;padding:12px 14px;text-align:left;cursor:pointer;font:inherit;color:#1D2E46}
.ackpi span{display:block;font-size:11px;color:#5A6A82;text-transform:uppercase;letter-spacing:.06em}.ackpi b{display:block;font-size:26px;line-height:1.2}
.ackpi.on{outline:2px solid #688BC0;background:#F2F4F7}
.acbusca{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #C9D3E0;border-radius:10px;font:inherit;font-size:15px;margin-bottom:10px;background:#fff;color:#1D2E46}
.actab{background:#fff;border:1px solid #D5DDE8;border-radius:14px;overflow:auto;max-height:70vh}
.actab table{border-collapse:collapse;width:100%;min-width:560px}
.actab th{background:#1D2E46;color:#fff;text-align:left;font-weight:600;font-size:12px;letter-spacing:.03em;padding:10px 10px;position:sticky;top:0;white-space:nowrap}
.actab td{padding:9px 10px;border-bottom:1px solid #E3E7ED;vertical-align:middle;font-size:14px;color:#1D2E46}
.actab td small{display:block;color:#848688;font-size:12px}
.actab tr.inat td{opacity:.6}.acvazio{text-align:center;color:#848688;padding:26px!important}
#acessosSec .acac{white-space:nowrap}#acessosSec .acac>div{display:flex;gap:4px;justify-content:flex-end;align-items:center;flex-wrap:nowrap}#acessosSec .acac button{padding:4px 8px;font-size:12px;margin:0;min-height:0;line-height:1.3;border-radius:8px}.acac span{font-size:13px}
.acst{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap}
.acst.ag{background:#FFF1C2;color:#7A5B00}.acst.at{background:#E3E7ED;color:#1D2E46}.acst.bl{background:#F9ECEC;color:#591B1B}
@media(max-width:900px){.acgrade{grid-template-columns:minmax(0,1fr)}.ackpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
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
  const dh = iso => { if (!iso) return 'ainda não'; try { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) } catch (e) { return '' } };

  function painel(host) {
    host.innerHTML = `<p class="tajuda">Escolha quem pode entrar na <b>página do cliente</b>. Cadastre a empresa e a pessoa: o sistema gera uma <b>senha temporária</b> para você enviar, e o cliente cria a própria senha no primeiro acesso. Depois disso ele continua conectado, sem prazo.</p><div class="accorpo"></div>`;
    const corpo = host.querySelector('.accorpo');
    let itens = [], ultimo = null, busca = '', filtro = 'todos', conf = null, erroForm = '';
    const chave = () => LS.get(K_ADM) || '';

    function telaChave(msg) {
      corpo.innerHTML = `<div class="accard" style="max-width:520px">${msg ? `<p class="acerr">${esc(msg)}</p>` : ''}<h3>Senha da equipe</h3><p class="acexp">Digite a senha da equipe. Ela fica guardada neste aparelho. <b>Primeira vez?</b> Crie agora uma senha com pelo menos 6 caracteres: ela vira a senha da equipe para todos.</p><form class="acchave"><label><span class="acpw"><input name="k" type="password" required aria-label="Senha da equipe"><button type="button" class="acver" aria-label="Mostrar senha">${OLHO}</button></span></label><button class="p" type="submit">Entrar</button></form></div>`;
      olho(corpo);
      const f = corpo.querySelector('form');
      f.onsubmit = e => { e.preventDefault(); LS.set(K_ADM, f.k.value.trim()); carregar() };
    }

    async function carregar() {
      await cfg;
      if (!URL_API) { corpo.innerHTML = '<div class="accard" style="max-width:640px"><h3>Quase pronto: falta ligar o cadastro</h3><p class="acexp">Esta aba começa a funcionar depois de uma configuração feita <b>uma vez só</b> no Google. O passo a passo está no Claude. Quando terminar, mande o endereço para o Claude e esta tela vira o cadastro de acessos.</p></div>'; return }
      if (!chave()) { telaChave(); return }
      corpo.innerHTML = '<p class="acexp">Carregando o cadastro...</p>';
      let r; try { r = await api({ acao: 'admin_listar', chave: chave() }) } catch (e) { corpo.innerHTML = '<p class="acerr">Sem conexão com o servidor de acessos. Atualize a página.</p>'; return }
      if (!r.ok) { LS.del(K_ADM); telaChave(r.erro); return }
      itens = r.itens || []; desenhar();
    }
    const ordenar = () => itens.sort((a, b) => (a.empresa + a.nome).localeCompare(b.empresa + b.nome, 'pt-BR'));
    const st = i => !i.ativo ? ['bl', 'Bloqueado'] : i.trocar ? ['ag', 'Aguardando'] : ['at', 'Ativo'];

    function desenhar() {
      const n = { todos: itens.length, at: itens.filter(i => i.ativo && !i.trocar).length, ag: itens.filter(i => i.ativo && i.trocar).length, bl: itens.filter(i => !i.ativo).length };
      const q = busca.toLowerCase();
      const lista = itens.filter(i => (filtro === 'todos' || st(i)[0] === filtro) && (!q || (i.empresa + ' ' + i.nome).toLowerCase().includes(q)));
      corpo.innerHTML = `<div class="acgrade">
        <div class="accard">
          <h3>Cadastrar acesso</h3>
          <p class="acexp">Cliente novo? Informe a empresa e quem vai entrar. Cada pessoa tem a sua senha.</p>
          <form class="acform" autocomplete="off">
            <label>Nome da empresa<input name="empresa" required maxlength="120" placeholder="Ex.: Mercadinho Bom Preço"></label>
            <label>Quem vai acessar<input name="nome" required maxlength="120" placeholder="Ex.: Maria Souza"></label>
            <label>WhatsApp (opcional)<input name="whatsapp" inputmode="tel" placeholder="(94) 99999-9999"></label>
            <button class="p" type="submit">Criar acesso e gerar senha</button>
          </form>
          ${erroForm ? `<p class="acerr" style="margin-top:10px">${esc(erroForm)}</p>` : ''}
          ${ultimo ? `<div class="acres"><b>Senha temporária de ${esc(ultimo.item.nome)}</b><small>${esc(ultimo.item.empresa)}</small>
            <div class="acsenha">${esc(ultimo.senha)}</div>
            <p class="acexp">Envie agora para o cliente. Por segurança, ela não aparece de novo depois que você sair da página.</p>
            <div class="acbt"><button type="button" class="p" data-r="wa">Enviar no WhatsApp</button><button type="button" data-r="copiar">Copiar mensagem</button></div></div>` : ''}
        </div>
        <div style="min-width:0">
          <div class="ackpis">${[['todos', 'Acessos', n.todos], ['at', 'Ativos', n.at], ['ag', 'Aguardando 1º acesso', n.ag], ['bl', 'Bloqueados', n.bl]].map(([f, r, v]) => `<button type="button" class="ackpi ${filtro === f ? 'on' : ''}" data-f="${f}"><span>${r}</span><b>${v}</b></button>`).join('')}</div>
          <input class="acbusca" type="search" placeholder="Buscar empresa ou pessoa…" aria-label="Buscar acesso" value="${esc(busca)}">
          <div class="actab"><table><thead><tr><th>Quem acessa · empresa</th><th>Situação</th><th>Último acesso</th><th style="text-align:right">Ações</th></tr></thead><tbody>
          ${lista.length ? lista.map(i => { const s = st(i); return `<tr data-id="${esc(i.id)}" class="${i.ativo ? '' : 'inat'}">
            <td><b>${esc(i.nome)}</b><small>${esc(i.empresa)}${i.whatsapp ? ' · ' + esc(i.whatsapp) : ''}</small></td>
            <td><span class="acst ${s[0]}">${s[1]}</span></td><td style="white-space:nowrap">${esc(dh(i.ultimo_acesso))}</td>
            <td class="acac"><div>${conf && conf.id === i.id ? `<span>${conf.a === 'del' ? 'Excluir?' : 'Gerar nova senha?'}</span> <button type="button" data-a="sim">Sim</button> <button type="button" data-a="nao">Não</button>`
              : `<button type="button" data-a="reset">Nova senha</button> <button type="button" data-a="ativo">${i.ativo ? 'Bloquear' : 'Liberar'}</button> <button type="button" data-a="del">Excluir</button>`}</div></td></tr>` }).join('')
            : `<tr><td colspan="4" class="acvazio">${itens.length ? 'Nenhum acesso nesse filtro.' : 'Nenhum acesso criado ainda. Use o formulário ao lado para cadastrar o primeiro.'}</td></tr>`}
          </tbody></table></div>
        </div></div>`;

      const f = corpo.querySelector('.acform');
      f.onsubmit = async e => {
        e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; b.textContent = 'Criando...';
        let r; try { r = await api({ acao: 'admin_criar', chave: chave(), empresa: f.empresa.value, nome: f.nome.value, whatsapp: f.whatsapp.value }) } catch (x) { r = { ok: false, erro: 'Sem conexão com o servidor.' } }
        if (!r.ok) { erroForm = r.erro; desenhar(); const g = corpo.querySelector('.acform'); g.empresa.value = f.empresa.value; g.nome.value = f.nome.value; g.whatsapp.value = f.whatsapp.value; return }
        erroForm = ''; itens.push(r.item); ordenar(); ultimo = r; desenhar();
      };
      corpo.querySelectorAll('.ackpi').forEach(k => k.onclick = () => { filtro = k.dataset.f; desenhar() });
      const bu = corpo.querySelector('.acbusca'); bu.oninput = () => { busca = bu.value; const p = bu.selectionStart; desenhar(); const x = corpo.querySelector('.acbusca'); x.focus(); x.setSelectionRange(p, p) };
      if (ultimo) {
        const txt = msgCliente(ultimo.item, ultimo.senha);
        corpo.querySelector('[data-r="wa"]').onclick = () => { const tel = (ultimo.item.whatsapp || '').replace(/\D/g, ''); const nn = tel ? (tel.length <= 11 ? '55' + tel : tel) : ''; window.open('https://wa.me/' + nn + '?text=' + encodeURIComponent(txt), '_blank', 'noopener') };
        corpo.querySelector('[data-r="copiar"]').onclick = async e => { try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Copiado!' } catch (x) { e.target.textContent = 'Não foi possível copiar' } };
      }
      corpo.querySelectorAll('.acac button').forEach(b => b.onclick = async () => {
        const id = b.closest('tr').dataset.id; const it = itens.find(x => x.id === id); let a = b.dataset.a;
        if (a === 'del' || a === 'reset') { conf = { id, a }; desenhar(); return }
        if (a === 'nao') { conf = null; desenhar(); return }
        if (a === 'sim') { a = conf.a; conf = null }
        b.disabled = true;
        let r; try {
          r = await api(a === 'del' ? { acao: 'admin_excluir', chave: chave(), id } : a === 'reset' ? { acao: 'admin_resetar', chave: chave(), id } : { acao: 'admin_ativo', chave: chave(), id, ativo: !it.ativo })
        } catch (x) { r = { ok: false, erro: 'Sem conexão com o servidor.' } }
        if (!r.ok) { erroForm = r.erro; desenhar(); return }
        if (a === 'del') { itens = itens.filter(x => x.id !== id); if (ultimo && ultimo.item.id === id) ultimo = null } else Object.assign(it, r.item);
        if (a === 'reset') ultimo = r;
        desenhar();
      });
    }
    carregar();
  }

  async function iniciarEquipe() {
    const pronto = () => new Promise(r => document.readyState !== 'loading' ? r() : document.addEventListener('DOMContentLoaded', r, { once: true }));
    await pronto();
    const host = document.getElementById('acessosSec'); if (!host) return;
    let feito = false;
    const ver = () => { if (!feito && H.dataset.tab === 'acessos') { feito = true; painel(host) } };
    new MutationObserver(ver).observe(H, { attributes: true, attributeFilter: ['data-tab'] }); ver();
  }

  if (CLIENTE) iniciarCliente(); else iniciarEquipe();
})();
