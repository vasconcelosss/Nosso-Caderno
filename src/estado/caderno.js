// Estado do caderno + histórico de desfazer/refazer. Toda mudança passa por
// `alterar`, que avisa a tela e o salvamento automático.
import { normalizar } from './modelos.js'

const ouvintes = new Set()
let estado = null
let passado = [], futuro = [], grupoAtual = null, horaDoGrupo = 0
const LIMITE = 120

export const caderno = () => estado
export const aoMudar = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn) }
const avisar = (motivo) => ouvintes.forEach((fn) => fn(motivo))

export function carregar(novo) {
  estado = normalizar(novo); passado = []; futuro = []; grupoAtual = null
  avisar('carregou')
}

/** `grupo` junta mudanças seguidas do mesmo tipo (digitar, arrastar um controle) num só "desfazer". */
export function alterar(fn, { grupo = null, historico = true } = {}) {
  const antes = historico ? JSON.stringify(estado) : null
  fn(estado)
  if (historico) {
    const agora = Date.now()
    if (JSON.stringify(estado) === antes) return
    if (!(grupo && grupo === grupoAtual && agora - horaDoGrupo < 1500)) {
      passado.push(antes)
      if (passado.length > LIMITE) passado.shift()
    }
    grupoAtual = grupo; horaDoGrupo = agora; futuro = []
  }
  avisar('mudou')
}

function trocar(de, para) {
  if (!de.length) return null
  para.push(JSON.stringify(estado))
  const antes = estado
  estado = JSON.parse(de.pop()); grupoAtual = null
  const ids = new Map(antes.paginas.map((p) => [p.id, JSON.stringify(p)]))
  let i = estado.paginas.findIndex((p) => ids.get(p.id) !== JSON.stringify(p))
  if (i < 0) i = antes.paginas.findIndex((p) => !estado.paginas.some((q) => q.id === p.id))
  avisar('historico')
  return i < 0 ? null : Math.min(i, estado.paginas.length - 1)
}
/** Devolvem o índice da página que mudou, para o caderno ir até ela. */
export const desfazer = () => trocar(passado, futuro)
export const refazer = () => trocar(futuro, passado)
export const podeDesfazer = () => passado.length > 0
export const podeRefazer = () => futuro.length > 0

export const pagina = (id) => estado.paginas.find((p) => p.id === id)
export const arquivo = (id) => estado.arquivos.find((a) => a.id === id)
export function achar(elementoId) {
  for (const p of estado.paginas) {
    const el = p.elementos.find((e) => e.id === elementoId)
    if (el) return { pagina: p, el, indice: p.elementos.indexOf(el) }
  }
  return null
}
export const usosDoArquivo = (id) => (estado.configuracoes.capaArquivo === id) + estado.paginas.reduce((n, p) => n + (p.fundo.arquivoId === id) + p.elementos.filter((e) => e.arquivoId === id || e.estilos.cartas?.includes(id)).length, 0)
