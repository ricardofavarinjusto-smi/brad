/* BRad: cada pessoa troca a própria senha tocando no seu nome, no topo da tela. */
if (window.sbAuth) {
  const q = document.getElementById('quem'); if (q) { q.style.cursor = 'pointer'; q.title = 'Trocar minha senha'; }
  document.addEventListener('click', e => {
    if (!e.target.closest('#quem') || !eu.login) return;
    const d = document.createElement('dialog'); d.className = 'entdlg'; document.body.appendChild(d);
    d.innerHTML = `<form class="colwrap" method="dialog"><h2>Trocar minha senha</h2>
      <label style="display:grid;gap:4px;font-weight:700">Senha nova<span class="pwwrap"><input id="nsen1" type="password" autocomplete="new-password" minlength="${SENHA_MIN}" required></span></label>
      <label style="display:grid;gap:4px;font-weight:700">Repita a senha nova<span class="pwwrap"><input id="nsen2" type="password" autocomplete="new-password" required></span></label>
      <p class="msg err" id="nsenMsg" hidden></p>
      <div class="fa"><button type="button" class="btn" value="x" id="nsenX">Cancelar</button><button class="btn pri" id="nsenOk">Salvar</button></div></form>`;
    const fim = () => { d.close(); d.remove(); };
    d.querySelector('#nsenX').onclick = fim;
    d.querySelector('form').onsubmit = async ev => {
      ev.preventDefault(); const a = d.querySelector('#nsen1').value, b = d.querySelector('#nsen2').value, m = d.querySelector('#nsenMsg');
      if (a.length < SENHA_MIN) { m.hidden = false; m.textContent = `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`; return; }
      if (a !== b) { m.hidden = false; m.textContent = 'As duas senhas não são iguais.'; return; }
      const { error } = await sb.auth.updateUser({ password: a });
      if (error) { m.hidden = false; m.textContent = 'Não foi possível trocar: ' + error.message; return; }
      fim(); toast('Senha trocada');
    };
    d.showModal();
  });
}
