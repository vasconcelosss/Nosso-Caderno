// Virada de página em 3D. A folha é cortada em tiras verticais encadeadas: cada
// tira gira um pouco em relação à anterior, e o papel curva como papel de verdade.
// Frente e verso são cópias das páginas reais, então fotos, textos e adesivos
// viajam presos na folha, exatamente onde estão.
import { LARGURA } from '../estado/modelos.js'

const div = (classe) => { const d = document.createElement('div'); d.className = classe; return d }
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const RAD = Math.PI / 180

/**
 * @param {HTMLElement} cena  onde a folha entra (tem a perspectiva)
 * @param {HTMLElement} frente  página da direita (a que sai)
 * @param {HTMLElement} verso   página da esquerda seguinte (a que chega)
 * @param {1|-1} sentido  1 = para frente, -1 = para trás
 */
export function criarFolha(cena, frente, verso, sentido) {
  const n = innerWidth < 760 ? 8 : 12
  const w = LARGURA / n
  const folha = div('folha'), sombraE = div('sombra-projetada esquerda'), sombraD = div('sombra-projetada direita')
  const tiras = []
  let pai = folha
  for (let i = 0; i < n; i++) {
    const tira = div('tira')
    tira.style.width = `${w}px`; tira.style.left = i ? `${w}px` : `${LARGURA}px`
    const faces = [[frente, i * w, 'face'], [verso, LARGURA - (i + 1) * w, 'face verso']].map(([pagina, recorte, classe]) => {
      const face = div(classe), copia = pagina.cloneNode(true), luz = div('luz')
      // 1px de sobra esconde a emenda entre as tiras.
      face.style.width = `${w + (i < n - 1 ? 1 : 0)}px`
      copia.style.left = `${-recorte + (classe !== 'face' && i < n - 1 ? 1 : 0)}px`
      face.append(copia, luz)
      return { face, luz }
    })
    tira.append(faces[0].face, faces[1].face)
    pai.append(tira); tiras.push({ tira, frente: faces[0].luz, verso: faces[1].luz }); pai = tira
  }
  cena.append(sombraE, sombraD, folha)

  function mostrarEm(p) {
    const seno = Math.sin(Math.PI * p), cosseno = Math.cos(Math.PI * p)
    const angulos = tiras.map((_, i) => {
      const u = (i + .5) / n
      // A borda solta sai na frente e chega atrasada, arrastando o ar.
      const curva = seno * (62 * cosseno - 34 * sentido) * u ** 1.25
      return Math.min(180, Math.max(0, 180 * p + curva))
    })
    let antes = 0, ponta = 0
    const luz = (a) => {
      const s = Math.sin(a * RAD)
      return { frente: .05 * s + .3 * s * s, verso: .34 * s * s + .1 * s }
    }
    tiras.forEach((t, i) => {
      const a = angulos[i]
      t.tira.style.transform = `rotateY(${-(a - antes)}deg)`
      antes = a; ponta += Math.cos(a * RAD) * w
      const a0 = i ? (a + angulos[i - 1]) / 2 : a, a1 = i < n - 1 ? (a + angulos[i + 1]) / 2 : a
      const l0 = luz(a0), l1 = luz(a1)
      t.frente.style.background = `linear-gradient(90deg, rgba(60,30,20,${l0.frente}), rgba(60,30,20,${l1.frente}))`
      t.verso.style.background = `linear-gradient(270deg, rgba(60,30,20,${l0.verso}), rgba(60,30,20,${l1.verso}))`
    })
    // Sombra que a folha faz nas páginas de baixo.
    const alcance = Math.abs(ponta) / LARGURA
    const forte = seno ** .7
    sombraD.style.opacity = ponta > 0 ? forte : forte * .35
    sombraD.style.transform = `scaleX(${Math.min(1, (ponta > 0 ? alcance : 0) + .22 * seno + .001)})`
    sombraE.style.opacity = ponta < 0 ? forte : forte * .25
    sombraE.style.transform = `scaleX(${Math.min(1, (ponta < 0 ? alcance : 0) + .2 * seno + .001)})`
  }

  const remover = () => { folha.remove(); sombraE.remove(); sombraD.remove() }
  return { mostrarEm, remover, animar: (de, para, ms) => animar(mostrarEm, de, para, ms) }
}

export function animar(passo, de, para, ms) {
  if (reduzido()) ms = Math.min(ms, 1)
  return new Promise((ok) => {
    const t0 = performance.now()
    const quadro = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms))
      const e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
      passo(de + (para - de) * e)
      if (k < 1) requestAnimationFrame(quadro); else ok()
    }
    passo(de); requestAnimationFrame(quadro)
  })
}
