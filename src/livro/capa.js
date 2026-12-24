// Capa do caderno e a animação de abertura/fechamento. Fica isolada do resto:
// para usar outra abertura, basta trocar este arquivo mantendo `criarCapa`.
import { animar } from './virada.js'
import { urlAdesivo } from '../biblioteca/adesivos.js'
import { mostrar } from '../dados/arquivos.js'
import tecido from '../texturas/tecido.webp'

export const CORES_CAPA = [['#7b2d3b', 'Vinho'], ['#b97b7b', 'Rosa antigo'], ['#7a5540', 'Marrom'], ['#c2a07a', 'Bege'], ['#75826a', 'Sálvia'], ['#5d7387', 'Azul']]

export function criarCapa(cena) {
  const tampa = document.createElement('div')
  tampa.className = 'capa-tampa'
  tampa.innerHTML = `
    <div class="capa-face capa-frente" role="button" tabindex="0" aria-label="Abrir o caderno">
      <img class="capa-imagem" alt="" draggable="false" hidden>
      <div class="capa-lombada"></div><div class="capa-costura"></div>
      <img class="capa-ramo ramo-a" alt=""><img class="capa-ramo ramo-b" alt="">
      <div class="capa-etiqueta"><img class="etiqueta-fita" alt=""><strong></strong><span></span><img class="etiqueta-coracao" alt=""></div>
      <p class="capa-convite">toque para abrir</p><div class="luz"></div>
    </div>
    <div class="capa-face capa-dentro"><div class="capa-pagina"></div><div class="luz"></div></div>`
  const q = (s) => tampa.querySelector(s)
  const frente = q('.capa-frente'), dentro = q('.capa-pagina'), luzes = tampa.querySelectorAll('.luz')
  q('.ramo-a').src = urlAdesivo('ramo', '#d9c39a'); q('.ramo-b').src = urlAdesivo('ramo', '#d9c39a')
  q('.etiqueta-fita').src = urlAdesivo('fita-rosa', '#c98b8b', 120, 30)
  q('.etiqueta-coracao').src = urlAdesivo('coracao-aquarela', '#a84452')
  cena.append(tampa)

  /** p: 0 = fechada, 1 = aberta */
  function mostrarEm(p) {
    tampa.style.transform = `rotateY(${-180 * p}deg)`
    const s = Math.sin(Math.PI * p)
    luzes[0].style.opacity = .55 * s; luzes[1].style.opacity = .75 * s
    cena.style.setProperty('--sombra-capa', s.toFixed(3))
  }
  return {
    frente,
    atualizar(c) {
      cena.style.setProperty('--capa', c.configuracoes.capa)
      const id = c.configuracoes.capaArquivo, imagem = q('.capa-imagem')
      tampa.classList.toggle('com-imagem', !!id); imagem.hidden = !id
      if (id) mostrar(imagem, id)
      cena.style.setProperty('--tecido', `url("${tecido}")`)
      q('strong').textContent = c.nome; q('.capa-etiqueta span').textContent = c.configuracoes.dedicatoria
    },
    /** Página 1, que aparece colada no verso da capa enquanto ela abre. */
    colarPagina(no) { dentro.replaceChildren(no) },
    mostrarEm,
    visivel(v) { tampa.hidden = !v },
    animar: (de, para) => animar(mostrarEm, de, para, 1500),
  }
}
