// Escrever nas linhas do papel do caderno: a letra assenta na pauta impressa.
import { arquivo } from '../estado/caderno.js'

/** Medido em cada papel (página de 600×800): 1ª linha inteira, distância entre linhas, começo e fim. */
const PAUTAS = {
  'azul-e': [142, 23.4, 27, 538], 'azul-d': [143, 23.17, 67, 576], 'lilas-e': [146, 23.46, 19, 541], 'lilas-d': [141, 23.23, 67, 575],
  'amarelo-e': [141.5, 23.37, 23, 535], 'amarelo-d': [139, 23.19, 68, 574], 'rosa-e': [148, 23.6, 35, 548], 'rosa-d': [139.5, 23.06, 62, 576],
}
const LINHAS = 26

export function pautaDe(pagina) {
  const m = arquivo(pagina?.fundo.arquivoId)?.origem?.match(/\/(?:papel|pagina)-(\w+?)-\d*([ed])\.webp$/), p = m && PAUTAS[`${m[1]}-${m[2]}`]
  return p && pagina.fundo.tipo === 'imagem' ? { inicio: p[0], passo: p[1], esquerda: p[2], direita: p[3] } : null
}
/** Encosta o texto na linha mais próxima (depois de mover ou de trocar de página). */
export function assentar(el, pagina) {
  const p = el.estilos.linhas && Math.abs(el.rotacao) < 2 ? pautaDe(pagina) : null
  if (!p) return
  const k = Math.min(LINHAS - 1, Math.max(0, Math.round((el.y + p.passo - p.inicio) / p.passo)))
  el.estilos.linhas = p.passo; el.y = Math.round((p.inicio + (k - 1) * p.passo) * 100) / 100
}
/** Lugar para começar a escrever: abaixo do que já foi escrito, ou perto do alto da folha. */
export function lugarNasLinhas(pagina) {
  const p = pautaDe(pagina); if (!p) return null
  const fim = Math.max(0, ...pagina.elementos.filter((e) => e.estilos.linhas).map((e) => e.y + e.altura))
  let k = Math.max(2, fim ? Math.round((fim - p.inicio) / p.passo) + 2 : 2); if (k > LINHAS - 2) k = 2
  return { x: p.esquerda + 45, y: Math.round((p.inicio + (k - 1) * p.passo) * 100) / 100, largura: p.direita - p.esquerda - 90, altura: p.passo, passo: p.passo }
}
