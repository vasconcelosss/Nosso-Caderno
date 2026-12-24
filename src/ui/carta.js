// Abre o envelope: a carta desliza para fora e pode ser lida folha por folha.
import { ICONES } from './icones.js'
import { achar, alterar, arquivo } from '../estado/caderno.js'
import { mostrar } from '../dados/arquivos.js'
import { escolherArquivos } from '../paineis/comum.js'
import { enviarImagens } from '../paineis/fotos.js'
import { confirmar } from './avisos.js'

const cartasDe = (id) => (achar(id)?.el.estilos.cartas || []).filter(arquivo)

/** Guarda uma ou mais folhas (fotos de cartas) dentro do elemento. */
export function guardarCarta(id, depois) {
  escolherArquivos(true, async (f) => {
    const novas = await enviarImagens(f)
    if (!novas.length || !achar(id)) return
    alterar(() => { const e = achar(id).el.estilos; e.cartas = [...new Set([...(e.cartas || []), ...novas.map((a) => a.id)])] })
    depois ? depois() : lerCarta(id)
  })
}

export function lerCarta(id) {
  if (document.querySelector('.carta') || !cartasDe(id).length) return
  let i = 0
  const d = document.createElement('dialog'); d.className = 'carta'; d.setAttribute('aria-label', 'Carta')
  d.innerHTML = `<button type="button" class="carta-fechar" aria-label="Guardar a carta">${ICONES.fechar}</button>
    <div class="carta-mesa" tabindex="0"><img class="carta-folha" alt="" draggable="false"></div>
    <footer><button type="button" class="carta-anterior" aria-label="Folha anterior">${ICONES.esquerda}</button><span role="status"></span><button type="button" class="carta-proxima" aria-label="Próxima folha">${ICONES.direita}</button>
    <i></i><button type="button" class="carta-mais">Pôr outra folha</button><button type="button" class="carta-tirar">Tirar esta</button></footer>`
  const q = (s) => d.querySelector(s), mesa = q('.carta-mesa')
  let folha = q('.carta-folha')
  const desenhar = (sentido = 0) => {
    const l = cartasDe(id); if (!l.length) return d.close()
    i = Math.min(l.length - 1, Math.max(0, i))
    const nova = folha.cloneNode(); nova.removeAttribute('src'); delete nova.dataset.arquivo; delete nova.dataset.buscando
    const a = arquivo(l[i]); nova.width = a.largura; nova.height = a.altura; nova.alt = a.nome
    nova.className = `carta-folha ${sentido > 0 ? 'vem-direita' : sentido < 0 ? 'vem-esquerda' : 'saindo-do-envelope'} ${a.altura > a.largura ? 'em-pe' : ''}`
    folha.replaceWith(nova); folha = nova; mostrar(nova, l[i]); mesa.classList.remove('perto')
    q('span').textContent = l.length > 1 ? `folha ${i + 1} de ${l.length}` : ''
    q('.carta-anterior').hidden = q('.carta-proxima').hidden = l.length < 2
    q('.carta-anterior').disabled = i === 0; q('.carta-proxima').disabled = i === l.length - 1
  }
  const ir = (n) => { const l = cartasDe(id).length; if (i + n < 0 || i + n >= l) return; i += n; desenhar(n) }
  q('.carta-anterior').onclick = () => ir(-1); q('.carta-proxima').onclick = () => ir(1)
  q('.carta-fechar').onclick = () => d.close()
  q('.carta-mais').onclick = () => guardarCarta(id, () => { i = cartasDe(id).length - 1; desenhar(1) })
  q('.carta-tirar').onclick = async () => {
    const qual = cartasDe(id)[i]
    if (!(await confirmar('Tirar esta folha do envelope?', 'Dá para trazer de volta com o desfazer.', 'Tirar'))) return
    alterar(() => { const e = achar(id).el.estilos; e.cartas = e.cartas.filter((x) => x !== qual); if (!e.cartas.length) delete e.cartas })
    desenhar()
  }
  // Tocar na folha aproxima; arrastar para o lado troca de folha.
  let x0 = null
  mesa.addEventListener('pointerdown', (e) => { x0 = e.clientX })
  mesa.addEventListener('click', (e) => {
    if (x0 === null) return // é o fim do toque que abriu o envelope
    const dx = e.clientX - x0; x0 = null
    if (e.target === mesa) return void d.close()
    if (Math.abs(dx) > 10) return
    const r = folha.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height
    mesa.classList.toggle('perto')
    if (mesa.classList.contains('perto')) { mesa.scrollLeft = px * folha.offsetWidth - mesa.clientWidth / 2; mesa.scrollTop = py * folha.offsetHeight - mesa.clientHeight / 2 }
  })
  let t0 = null
  mesa.addEventListener('touchstart', (e) => { t0 = e.touches.length === 1 && !mesa.classList.contains('perto') ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
  mesa.addEventListener('touchend', (e) => { if (!t0) return; const dx = e.changedTouches[0].clientX - t0[0], dy = e.changedTouches[0].clientY - t0[1]; t0 = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) ir(dx < 0 ? 1 : -1) })
  d.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'ArrowRight') ir(1); else if (e.key === 'ArrowLeft') ir(-1) })
  d.addEventListener('close', () => d.remove())
  document.body.append(d); d.showModal(); mesa.focus(); desenhar()
}
