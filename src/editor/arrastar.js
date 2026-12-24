// Arrastar coisas dos painéis para as páginas (mouse, caneta e dedo).
// No toque, segurar um instante começa o arrasto; deslizar continua rolando a lista.
export function arrastavel(no, { imagem, iniciar, mover, soltar, clicar }) {
  no.addEventListener('dragstart', (e) => e.preventDefault())
  no.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('[data-nao-arrasta]')) return
    const x0 = e.clientX, y0 = e.clientY; let fantasma = null, cancelado = false
    const comecar = (x, y) => {
      fantasma = document.createElement('div'); fantasma.className = 'fantasma'
      const copia = imagem(); fantasma.append(copia); document.body.append(fantasma)
      document.body.classList.add('arrastando-do-painel'); iniciar?.(); levar(x, y)
    }
    const levar = (x, y) => { fantasma.style.transform = `translate(${x}px, ${y}px)`; mover?.(x, y) }
    const espera = e.pointerType === 'touch' ? setTimeout(() => { if (!cancelado) { navigator.vibrate?.(10); comecar(x0, y0) } }, 260) : null
    const andar = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      if (fantasma) return levar(ev.clientX, ev.clientY)
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > (espera ? 9 : 5)) { if (espera) { cancelado = true; clearTimeout(espera) } else comecar(ev.clientX, ev.clientY) }
    }
    const travar = (ev) => { if (fantasma) ev.preventDefault() }
    const acabar = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      clearTimeout(espera)
      removeEventListener('pointermove', andar); removeEventListener('pointerup', acabar); removeEventListener('pointercancel', acabar); no.removeEventListener('touchmove', travar)
      document.body.classList.remove('arrastando-do-painel')
      if (fantasma) { fantasma.remove(); if (ev.type === 'pointerup') soltar(ev.clientX, ev.clientY); evitarClique(no) }
    }
    addEventListener('pointermove', andar); addEventListener('pointerup', acabar); addEventListener('pointercancel', acabar)
    no.addEventListener('touchmove', travar, { passive: false })
  })
  no.addEventListener('contextmenu', (e) => e.preventDefault())
  if (clicar) no.addEventListener('click', (e) => { if (!e.target.closest('[data-nao-arrasta]') && !no._semClique) clicar(e) })
}
function evitarClique(no) { no._semClique = true; setTimeout(() => { no._semClique = false }, 60) }
