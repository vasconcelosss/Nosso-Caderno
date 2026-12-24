// Tradução entre o caderno do editor e as linhas do banco, mais leitura,
// gravação, atualização e exclusão no Supabase.
import { supabase } from './supabase.js'
import { BUCKETS, TIPOS } from './arquivos.js'

const caminho = (a, usuarioId, cadernoId) => `${usuarioId}/${cadernoId}/${a.id}.${TIPOS[a.mime] || 'jpeg'}`
const porId = (linhas) => Object.fromEntries(linhas.map((l) => [l.id, l]))

/** Caderno → linhas das tabelas. `semArquivos`: IDs cujo envio falhou (ficam para depois). */
export function paraLinhas(c, usuarioId, semArquivos = new Set()) {
  const ok = (id) => !id || !semArquivos.has(id)
  return {
    caderno: { id: c.id, nome: c.nome, configuracoes: c.configuracoes },
    arquivos: porId(c.arquivos.filter((a) => ok(a.id)).map((a, ordem) => ({ id: a.id, tipo: a.tipo, nome: a.nome, bucket: BUCKETS[a.tipo], caminho: caminho(a, usuarioId, c.id), mime: a.mime, largura: a.largura, altura: a.altura, tamanho: a.tamanho, origem: a.origem ?? null, ordem }))),
    paginas: porId(c.paginas.map((p, posicao) => ({ id: p.id, posicao, fundo_tipo: p.fundo.tipo, fundo_papel: p.fundo.papel, fundo_cor: p.fundo.cor ?? null, fundo_arquivo_id: ok(p.fundo.arquivoId) ? p.fundo.arquivoId ?? null : null, configuracoes: {} }))),
    elementos: porId(c.paginas.flatMap((p) => p.elementos.map((e, camada) => ({ id: e.id, pagina_id: p.id, tipo: e.tipo, conteudo: e.conteudo, arquivo_id: e.arquivoId ?? null, x: e.x, y: e.y, largura: e.largura, altura: e.altura, rotacao: e.rotacao, camada, estilos: e.estilos }))).filter((e) => ok(e.arquivo_id))),
  }
}

function paraCaderno(d) {
  const paginas = d.paginas.map((p) => ({ id: p.id, fundo: { tipo: p.fundo_tipo, papel: p.fundo_papel, cor: p.fundo_cor, arquivoId: p.fundo_arquivo_id }, elementos: [] }))
  const mapa = new Map(paginas.map((p) => [p.id, p]))
  for (const e of d.elementos) mapa.get(e.pagina_id)?.elementos.push({ id: e.id, tipo: e.tipo, conteudo: e.conteudo, arquivoId: e.arquivo_id, x: e.x, y: e.y, largura: e.largura, altura: e.altura, rotacao: e.rotacao, estilos: e.estilos })
  return {
    id: d.caderno.id, nome: d.caderno.nome, configuracoes: d.caderno.configuracoes, paginas,
    arquivos: d.arquivos.map((a) => ({ id: a.id, tipo: a.tipo, nome: a.nome, mime: a.mime, largura: a.largura, altura: a.altura, tamanho: a.tamanho, origem: a.origem })),
  }
}

// jsonb não guarda a ordem das chaves; por isso compara com chaves ordenadas.
const estavel = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x))

/** O que mudou desde a última sincronização, ou null se nada mudou. */
export function diferencas(antes, agora) {
  const m = { caderno: { id: agora.caderno.id } }
  let mudou = false
  if (!antes || estavel(antes.caderno) !== estavel(agora.caderno)) { m.caderno = agora.caderno; mudou = true }
  for (const t of ['arquivos', 'paginas', 'elementos']) {
    const a = antes?.[t] || {}, b = agora[t]
    m[t] = Object.values(b).filter((l) => !a[l.id] || estavel(a[l.id]) !== estavel(l))
    m[`excluir_${t}`] = Object.keys(a).filter((id) => !b[id])
    if (m[t].length || m[`excluir_${t}`].length) mudou = true
  }
  return mudou ? m : null
}

export class ErroDeRede extends Error {}
function conferir({ data, error, status }) {
  if (!error) return data
  if (!status || status >= 502 || /fetch|network/i.test(error.message || '')) throw new ErroDeRede('Sem conexão')
  const e = new Error(error.message); e.status = status; e.codigo = error.code
  throw e
}

export async function cadernoMaisRecente() {
  return conferir(await supabase.from('cadernos').select('id, revisao').order('atualizado_em', { ascending: false }).limit(1))[0] || null
}
export async function revisaoAtual(id) {
  return conferir(await supabase.from('cadernos').select('revisao').eq('id', id).maybeSingle())?.revisao ?? null
}
export async function ler(id, usuarioId) {
  const d = conferir(await supabase.rpc('carregar_caderno', { p_id: id }))
  if (!d) return null
  const estado = paraCaderno(d)
  return { estado, revisao: d.caderno.revisao, linhas: paraLinhas(estado, usuarioId) }
}
export async function gravar(mudancas, revisaoBase) {
  return conferir(await supabase.rpc('salvar_caderno', { p_mudancas: mudancas, p_revisao_base: revisaoBase }))
}

const erroDeStorage = (error) => {
  const status = Number(error.statusCode || error.status) || 0
  if (!status || status >= 502) return new ErroDeRede('Sem conexão')
  const e = new Error(error.message); e.status = status
  return e
}
export async function enviarArquivo(linha, blob) {
  const { error } = await supabase.storage.from(linha.bucket).upload(linha.caminho, blob, { contentType: linha.mime, upsert: true, cacheControl: '31536000' })
  if (error) throw erroDeStorage(error)
}
export async function baixarArquivo(a, usuarioId, cadernoId) {
  const { data, error } = await supabase.storage.from(BUCKETS[a.tipo]).download(caminho(a, usuarioId, cadernoId))
  if (error) throw erroDeStorage(error)
  return data
}
export async function apagarArquivos(linhas) {
  for (const bucket of Object.values(BUCKETS)) {
    const caminhos = linhas.filter((l) => l.bucket === bucket).map((l) => l.caminho)
    if (caminhos.length) await supabase.storage.from(bucket).remove(caminhos)
  }
}
