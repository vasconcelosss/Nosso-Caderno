import { ADESIVOS } from '../biblioteca/adesivos.js'

/** Tamanho "de fábrica" de cada página. Tudo é guardado nesta medida e a tela só
 *  amplia ou reduz — por isso nada sai do lugar em outro aparelho. */
export const LARGURA = 600
export const ALTURA = 800

/** UUID v4 que também funciona em http://192.168… (onde crypto.randomUUID não existe). */
export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16))
  return formatar(b)
}
function formatar(b) {
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
/** Mesmo texto → mesmo ID. Evita importar duas vezes as fotos que vêm com o projeto. */
export function uuidDe(texto) {
  const b = new Uint8Array(16)
  for (let k = 0; k < 4; k++) {
    let h = 2166136261 ^ (k * 0x9e3779b1)
    for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i) + k; h = Math.imul(h, 16777619) }
    h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13
    for (let j = 0; j < 4; j++) b[k * 4 + j] = (h >>> (j * 8)) & 255
  }
  return formatar(b)
}
export const semente = () => 1 + Math.floor(Math.random() * 1e6)

/** Marca dos arquivos que vieram do caderno de papel (pasta caderno-original/). */
export const DO_ORIGINAL = 'caderno-original/'
const CICLO = ['azul', 'lilas', 'amarelo', 'rosa']

export const novaPagina = (fundo = {}) => ({ id: uuid(), fundo: { tipo: 'papel', papel: 'creme', cor: null, arquivoId: null, ...fundo }, elementos: [] })

export const papelReal = (c) => c.arquivos.some((a) => a.origem?.startsWith(`${DO_ORIGINAL}papel-`))

/** Folha em branco para a posição `i`, seguindo a ordem de cores do caderno de papel. */
export function paginaEmBranco(c, i) {
  const papeis = new Map(c.arquivos.filter((a) => a.origem?.startsWith(`${DO_ORIGINAL}papel-`)).map((a) => [a.origem.slice(DO_ORIGINAL.length + 6, -5), a.id]))
  if (papeis.size < 8) return novaPagina()
  const corDe = (p) => c.arquivos.find((a) => a.id === p?.fundo.arquivoId)?.origem?.match(/(?:papel|pagina)-(azul|lilas|amarelo|rosa)-/)?.[1]
  let k = -1
  for (let j = i - 1; j >= 0 && k < 0; j--) {
    const cor = CICLO.indexOf(corDe(c.paginas[j]))
    if (cor >= 0) k = cor + Math.floor(i / 2) - Math.floor(j / 2)
  }
  const chave = `${CICLO[Math.max(0, k) % 4]}-${i % 2 ? 'd' : 'e'}`
  return novaPagina({ tipo: 'imagem', arquivoId: papeis.get(chave) })
}

const elemento = (tipo, o) => ({ id: uuid(), tipo, conteudo: '', arquivoId: null, x: 0, y: 0, largura: 100, altura: 100, rotacao: 0, estilos: {}, ...o })

export const novoTexto = (o = {}, estilos = {}) => elemento('texto', { largura: 260, altura: 60, ...o, estilos: { fonte: 'Caveat', tamanho: 30, cor: '#4c302d', alinhamento: 'left', negrito: false, papel: 'nenhum', semente: semente(), ...estilos } })

export function novoAdesivo(id, o = {}, estilos = {}) {
  const a = ADESIVOS.get(id)
  const k = a.estica ? 1 : Math.min(1, 110 / Math.max(a.w, a.h))
  return elemento(a.tipo, { conteudo: id, largura: Math.round(a.w * k), altura: Math.round(a.h * k), ...o, estilos: { cor: a.cor, ...estilos } })
}
export function novoAdesivoProprio(arquivo, o = {}) {
  // Os recortes do caderno de papel entram no tamanho real; os outros, num tamanho médio.
  const k = arquivo.origem?.startsWith(DO_ORIGINAL) ? Math.min(.5, 420 / Math.max(arquivo.largura, arquivo.altura)) : 140 / Math.max(arquivo.largura, arquivo.altura)
  return elemento('adesivo', { arquivoId: arquivo.id, largura: Math.round(arquivo.largura * k), altura: Math.round(arquivo.altura * k), ...o })
}

/** Espaço da moldura em volta da foto: [cima, direita, baixo, esquerda]. */
export const MOLDURAS = {
  polaroid: { nome: 'Polaroid', borda: [13, 13, 50, 13] },
  branca: { nome: 'Borda branca', borda: [10, 10, 10, 10] },
  rasgada: { nome: 'Rasgada', borda: [14, 14, 14, 14] },
  cantoneiras: { nome: 'Cantoneiras', borda: [6, 6, 6, 6] },
  nenhuma: { nome: 'Sem moldura', borda: [0, 0, 0, 0] },
}
export const borda = (el) => (MOLDURAS[el.estilos.moldura] || MOLDURAS.nenhuma).borda

export function novaFoto(arquivo, o = {}, estilos = {}) {
  const el = elemento('fotografia', { arquivoId: arquivo.id, rotacao: Math.round((Math.random() * 8 - 4) * 10) / 10, ...o, estilos: { moldura: 'polaroid', fita: false, corFita: '#dcc59c', zoom: 1, posX: 50, posY: 50, giro: 0, semente: semente(), ...estilos } })
  const k = 230 / Math.max(arquivo.largura || 1, arquivo.altura || 1); const b = borda(el)
  el.largura = Math.round((arquivo.largura || 1) * k + b[1] + b[3])
  el.altura = Math.round((arquivo.altura || 1) * k + b[0] + b[2])
  return el
}

/** Foto que chega na página. No caderno de papel, todas vêm no mesmo formato das
 *  polaroids de verdade: a foto preenche a janela e dá para reenquadrar. */
export function fotoParaPagina(c, arquivo) {
  if (arquivo.origem?.startsWith(DO_ORIGINAL)) {
    const el = novaFoto(arquivo, { rotacao: 0 }, { moldura: 'nenhuma' }), k = 165 / arquivo.largura // largura das polaroids coladas
    return Object.assign(el, { largura: Math.round(arquivo.largura * k), altura: Math.round(arquivo.altura * k) })
  }
  if (!papelReal(c)) return novaFoto(arquivo)
  return Object.assign(novaFoto(arquivo, {}, { mesmoFormato: true }), { largura: 180, altura: 222 })
}

/** Centraliza um elemento num ponto da página. */
export const em = (el, x, y) => { el.x = Math.round(x - el.largura / 2); el.y = Math.round(y - el.altura / 2); return el }

/** Caderno inicial: os mesmos textos que já vinham na primeira versão. */
export function cadernoInicial() {
  const p1 = novaPagina(), p2 = novaPagina({ papel: 'pautado' }), p3 = novaPagina({ papel: 'rosa' }), p4 = novaPagina({ papel: 'envelhecido' })
  p1.elementos.push(
    novoTexto({ x: 76, y: 116, largura: 400, altura: 196, rotacao: -3, conteudo: 'Você faz tudo ser mais leve, mais feliz e mais especial. ♡' }, { tamanho: 38, papel: 'rasgado-creme', alinhamento: 'center' }),
    novoAdesivo('fita-rosa', { x: 208, y: 100, rotacao: -5 }),
    novoTexto({ x: 76, y: 440, largura: 360, altura: 52, conteudo: 'Coisas que amo em você:' }, { tamanho: 36, cor: '#7b2d3b' }),
    novoAdesivo('coracao-aquarela', { x: 440, y: 546, rotacao: 12 }),
  )
  p2.elementos.push(
    novoTexto({ x: 90, y: 78, largura: 330, altura: 78, conteudo: 'Eu e você…' }, { tamanho: 54, cor: '#7b2d3b', fonte: 'Dancing Script' }),
    novoAdesivo('coracao-tracado', { x: 440, y: 170, largura: 84, altura: 81, rotacao: 8 }),
  )
  return { id: uuid(), nome: 'Nosso Caderno', configuracoes: { dedicatoria: 'feito com amor', capa: '#7b2d3b' }, arquivos: [], paginas: [p1, p2, p3, p4] }
}

/** Monta as páginas do caderno de papel a partir de montagem.json. */
export function paginasDoOriginal(montagem, arquivos) {
  const id = (nome) => arquivos.find((a) => a.origem === `${DO_ORIGINAL}${nome}.webp`)?.id ?? null
  return montagem.paginas.map((p) => ({
    ...novaPagina({ tipo: 'imagem', arquivoId: id(p.fundo) }),
    elementos: p.elementos.map(({ arquivo, tipo, cartas, ...lugar }) => elemento(tipo, {
      ...lugar, arquivoId: id(arquivo),
      estilos: { ...(tipo === 'fotografia' ? { moldura: 'nenhuma', fita: false, corFita: '#dcc59c', zoom: 1, posX: 50, posY: 50, giro: 0 } : {}), ...(cartas ? { cartas: cartas.map(id).filter(Boolean) } : {}) },
    })),
  }))
}
/** A primeira montagem pôs a foto 24 antes da 20; a ordem certa é a do número das fotos. */
export function acertarOrdem(c) {
  if (c.configuracoes.ordemDasFotos) return
  const origem = new Map(c.arquivos.map((a) => [a.id, a.origem]))
  const nome = (p) => origem.get(p.fundo?.arquivoId)?.match(/pagina-\w+-(\d+[ed])\.webp$/)?.[1]
  const nomes = c.paginas.map(nome), i = nomes.indexOf('24e')
  if (i < 0) return
  c.configuracoes.ordemDasFotos = true
  // Se a pessoa já reorganizou essas páginas, fica do jeito dela.
  if (nomes.slice(i, i + 6).join() === '24e,24d,20e,20d,23e,23d') c.paginas.splice(i + 4, 0, ...c.paginas.splice(i, 2))
}
export const CAPA_ORIGINAL = '#a9c4d1'

/** Garante que dados vindos do banco ou do cache tenham tudo que o editor espera. */
export function normalizar(c) {
  const num = (v, p) => (Number.isFinite(v) ? v : p)
  c.configuracoes = { dedicatoria: '', capa: '#7b2d3b', ...c.configuracoes }
  c.arquivos ||= []
  c.paginas = (c.paginas || []).map((p) => ({ ...p, fundo: { ...novaPagina().fundo, ...p.fundo }, elementos: (p.elementos || []).map((e) => ({ ...e, x: num(e.x, 0), y: num(e.y, 0), largura: Math.max(10, num(e.largura, 100)), altura: Math.max(10, num(e.altura, 100)), rotacao: num(e.rotacao, 0), estilos: e.estilos || {} })) }))
  if (!c.paginas.length) c.paginas = [novaPagina(), novaPagina()]
  return c
}
