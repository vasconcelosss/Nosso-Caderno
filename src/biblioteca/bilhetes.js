import { sorteio } from './svg.js'
import { aplicarPapel } from './papeis.js'

/** Papéis para bilhetes e cartas. `rasgo` = lados rasgados (cima, direita, baixo, esquerda). */
export const BILHETES = [
  { id: 'nenhum', nome: 'Sem papel' },
  { id: 'rasgado-creme', nome: 'Rasgado creme', papel: 'algodao', rasgo: [1, 1, 1, 1] },
  { id: 'rasgado-envelhecido', nome: 'Rasgado antigo', papel: 'envelhecido', rasgo: [1, 1, 1, 1] },
  { id: 'rasgado-rosa', nome: 'Rasgado rosa', papel: 'rosa', rasgo: [1, 1, 1, 1] },
  { id: 'rasgado-kraft', nome: 'Rasgado kraft', papel: 'kraft', rasgo: [1, 1, 1, 1] },
  { id: 'folha-pautada', nome: 'Folha pautada', papel: 'pautado', rasgo: [1, 0, 0, 0], esquerda: 74 },
  { id: 'folha-quadriculada', nome: 'Quadriculada', papel: 'quadriculado', rasgo: [0, 0, 1, 0] },
  { id: 'carta', nome: 'Papel de carta', papel: 'texturizado', rasgo: [0, 0, 0, 0], filete: true },
]
const porId = new Map(BILHETES.map((b) => [b.id, b]))
export const bilhete = (id) => porId.get(id) || BILHETES[0]

/** Contorno rasgado, em px, que acompanha o tamanho do papel sem esticar os "dentes". */
function contorno(w, h, semente, rasgo, recuo) {
  const r = sorteio(semente); const p = []
  const lado = (n, rasga, ponto) => {
    const passos = rasga ? Math.max(3, Math.round(n / 11)) : 1
    let onda = r() * 3
    for (let i = 0; i < passos; i++) {
      onda = onda * .7 + r() * 2.6
      p.push(ponto((i / passos) * n + (i && rasga ? (r() - .5) * 5 : 0), rasga ? onda + r() * 2.2 + recuo * (.6 + r() * .9) : 0))
    }
  }
  lado(w, rasgo[0], (t, d) => [t, d]); lado(h, rasgo[1], (t, d) => [w - d, t])
  lado(w, rasgo[2], (t, d) => [w - t, h - d]); lado(h, rasgo[3], (t, d) => [d, h - t])
  return `polygon(${p.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`
}

/** Monta as duas camadas do papel: a fibra clara do rasgo e o papel por cima. */
export function vestirBilhete(fundo, id, w, h, semente = 1) {
  const b = bilhete(id)
  fundo.hidden = !b.papel
  if (!b.papel) return
  if (fundo.dataset.papel !== id) {
    fundo.dataset.papel = id
    fundo.innerHTML = '<div class="bilhete-fibra"></div><div class="bilhete-papel"></div>'
    aplicarPapel(fundo.lastChild, b.papel)
    fundo.lastChild.classList.toggle('com-filete', !!b.filete)
    // Sobe as linhas para a escrita assentar nelas.
    if (id === 'folha-pautada') fundo.lastChild.style.backgroundPosition = '0 0, 0 -12px, 0 0'
  }
  fundo.firstChild.style.clipPath = contorno(w, h, semente, b.rasgo, 0)
  fundo.lastChild.style.clipPath = contorno(w, h, semente, b.rasgo, 2.6)
}
