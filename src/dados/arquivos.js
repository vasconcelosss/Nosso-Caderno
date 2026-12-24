// Imagens: importa, cria versões leves para a tela e resolve as URLs de exibição.
// O arquivo original é sempre guardado byte a byte, sem alteração.
import { lerImagem, gravarImagem, apagarImagem, idsDeImagens, todosEstados } from './idb.js'
import { uuid, uuidDe, DO_ORIGINAL } from '../estado/modelos.js'
import { caderno, arquivo as acharArquivo } from '../estado/caderno.js'

export const TIPOS = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' }
export const BUCKETS = { fotografia: 'fotografias', adesivo: 'adesivos', fundo: 'fundos' }
const LIMITE = { fotografia: 50, adesivo: 10, fundo: 50 }

const urls = new Map() // id → { exibicao, mini }
const buscando = new Map()
let baixarDaNuvem = null
export const usarNuvem = (fn) => { baixarDaNuvem = fn }

async function reduzir(bitmap, maximo, mime) {
  const k = Math.min(1, maximo / Math.max(bitmap.width, bitmap.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k))
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, c.width, c.height)
  return new Promise((ok) => c.toBlob(ok, mime === 'image/jpeg' ? 'image/jpeg' : 'image/webp', .86))
}
async function preparar(blob) {
  const bitmap = await createImageBitmap(blob)
  const { width: largura, height: altura } = bitmap
  const mini = Math.max(largura, altura) > 420 ? await reduzir(bitmap, 420, blob.type) : blob
  const exibicao = Math.max(largura, altura) > 1800 ? await reduzir(bitmap, 1600, blob.type) : null
  bitmap.close()
  return { registro: { original: blob, exibicao, mini, criadoEm: Date.now() }, largura, altura }
}

/** Valida e guarda uma imagem escolhida pela pessoa. Devolve o registro para o caderno. */
export async function importar(file, tipo = 'fotografia') {
  if (!TIPOS[file.type]) throw new Error(`“${file.name}” não é um formato aceito. Use JPG, PNG, WEBP, GIF ou AVIF.`)
  if (file.size > LIMITE[tipo] * 1024 * 1024) throw new Error(`“${file.name}” passa de ${LIMITE[tipo]} MB.`)
  let p
  try { p = await preparar(file) } catch { throw new Error(`Não consegui abrir “${file.name}”. O arquivo pode estar corrompido.`) }
  const id = uuid()
  await gravarImagem(id, p.registro)
  return { id, tipo, nome: file.name || 'imagem', mime: file.type, largura: p.largura, altura: p.altura, tamanho: file.size, origem: null }
}

/** Fotos da pasta fotos/ (vieram do FOTOS CADERNO.zip). Só existem no modo local/dev. */
export async function fotosIniciais(cadernoId, existentes) {
  const nomes = __FOTOS_INICIAIS__
  const tem = new Set(existentes.map((a) => a.origem))
  const faltam = nomes.filter((n) => !tem.has(`fotos/${n}`))
  const feitas = await emFila(faltam, 4, async (nome) => {
    const origem = `fotos/${nome}`
    const r = await fetch(new URL(origem, document.baseURI))
    if (!r.ok || !TIPOS[r.headers.get('content-type')?.split(';')[0]]) return null
    const blob = await r.blob()
    const p = await preparar(blob); const id = uuidDe(`${cadernoId}/${origem}`)
    await gravarImagem(id, p.registro)
    return { id, tipo: 'fotografia', nome, mime: blob.type, largura: p.largura, altura: p.altura, tamanho: blob.size, origem }
  })
  return feitas.filter(Boolean)
}

/** Recortes, papéis e cartas do caderno de papel. Como as fotos, só no modo local/dev. */
export async function pecasDoOriginal(cadernoId, existentes) {
  const nomes = Object.entries(__CADERNO_ORIGINAL__?.arquivos || {})
  const tem = new Set(existentes.map((a) => a.origem))
  const feitas = await emFila(nomes.filter(([n]) => !tem.has(`${DO_ORIGINAL}${n}.webp`)), 6, async ([nome, info]) => {
    const origem = `${DO_ORIGINAL}${nome}.webp`
    const r = await fetch(new URL(origem, document.baseURI))
    if (!r.ok || r.headers.get('content-type')?.split(';')[0] !== 'image/webp') throw new Error(`Não encontrei ${origem}`)
    const blob = await r.blob(), p = await preparar(blob), id = uuidDe(`${cadernoId}/${origem}`)
    await gravarImagem(id, p.registro)
    return { id, tipo: info.tipo, nome: info.rotulo, mime: 'image/webp', largura: p.largura, altura: p.altura, tamanho: blob.size, origem }
  })
  return feitas
}

export async function emFila(itens, n, fn) {
  const saida = []; let i = 0
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, async () => { while (i < itens.length) { const k = i++; saida[k] = await fn(itens[k], k) } }))
  return saida
}

let ativos = 0; const espera = []
async function vez(fn) {
  if (ativos >= 5) await new Promise((r) => espera.push(r))
  ativos++
  try { return await fn() } finally { ativos--; espera.shift()?.() }
}

export async function blobOriginal(id) { return (await lerImagem(id))?.original || null }

async function resolver(id) {
  let reg = await lerImagem(id)
  if (!reg) {
    const a = acharArquivo(id)
    if (!a || !baixarDaNuvem) return null
    const blob = await baixarDaNuvem(a, caderno().id)
    reg = (await preparar(blob.type === a.mime ? blob : new Blob([blob], { type: a.mime }))).registro
    await gravarImagem(id, reg).catch(() => {})
  }
  const mini = URL.createObjectURL(reg.mini)
  const u = { mini, exibicao: URL.createObjectURL(reg.exibicao || reg.original) }
  urls.set(id, u)
  return u
}

/** Coloca a imagem num <img>, buscando no cache ou na nuvem se preciso. */
export function mostrar(img, id, variante = 'exibicao') {
  if (img.dataset.arquivo === id + variante && (img.src || img.dataset.buscando)) return
  img.dataset.arquivo = id + variante
  img.decoding = 'sync'
  const pronta = urls.get(id)
  if (pronta) { img.src = pronta[variante]; return }
  img.removeAttribute('src'); img.dataset.buscando = '1'
  if (!buscando.has(id)) buscando.set(id, vez(() => resolver(id)).finally(() => buscando.delete(id)))
  buscando.get(id).then((u) => {
    if (img.dataset.arquivo !== id + variante) return
    if (u) img.src = u[variante]
    else img.classList.add('imagem-perdida')
  }, () => img.classList.add('imagem-perdida')).finally(() => { delete img.dataset.buscando })
}

/** Apaga do cache imagens que nenhum caderno deste aparelho usa há mais de um dia. */
export async function limparCache() {
  const texto = JSON.stringify(await todosEstados())
  for (const id of await idsDeImagens()) {
    if (texto.includes(id) || acharArquivo(id)) continue
    const reg = await lerImagem(id)
    if (Date.now() - (reg?.criadoEm || 0) > 864e5) await apagarImagem(id)
  }
}
