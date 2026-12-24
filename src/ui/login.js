import { supabase } from '../dados/supabase.js'

/** Mostra o bilhete de entrada até a pessoa entrar. Devolve o usuário. */
export function pedirLogin() {
  return new Promise((ok) => {
    const f = document.createElement('form')
    f.className = 'entrada'
    f.innerHTML = `<div class="entrada-papel"><h1>Nosso caderno</h1><p>Entre para abrir o caderno.</p>
      <label>E-mail<input name="email" type="email" autocomplete="username" required></label>
      <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
      <p class="entrada-erro" role="alert"></p><button class="botao principal">Entrar</button></div>`
    const erro = f.querySelector('.entrada-erro'), botao = f.querySelector('button')
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); erro.textContent = ''; botao.disabled = true; botao.textContent = 'Entrando…'
      const { data, error } = await supabase.auth.signInWithPassword({ email: f.email.value.trim(), password: f.senha.value })
      botao.disabled = false; botao.textContent = 'Entrar'
      if (error) { erro.textContent = error.status === 400 ? 'E-mail ou senha não conferem.' : error.status === 429 ? 'Muitas tentativas. Espere um minuto e tente de novo.' : 'Não consegui falar com o servidor. Verifique a internet e tente de novo.'; return }
      f.remove(); ok(data.user)
    })
    document.body.append(f); f.email.focus()
  })
}
