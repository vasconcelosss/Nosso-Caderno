// Ajudantes para desenhar em SVG. Cada desenho vira uma imagem (data URI), então
// os filtros de "traço tremido" são calculados uma vez só e não pesam na virada.
export const uri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`

const canais = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Clareia (k > 0) ou escurece (k < 0) uma cor. */
export function tom(hex, k) {
  const alvo = k > 0 ? 255 : 0
  return '#' + canais(hex).map((c) => Math.round(c + (alvo - c) * Math.abs(k)).toString(16).padStart(2, '0')).join('')
}

/** Sorteio repetível: a mesma semente sempre dá o mesmo desenho. */
export function sorteio(semente) {
  let s = (semente >>> 0) || 1
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
