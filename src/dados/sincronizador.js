// Salvamento automático. Toda mudança vai na hora para o cache deste aparelho e,
// logo em seguida, para o Supabase (fonte principal). Se a internet cair ou o
// navegador fechar no meio, o que faltou é enviado na próxima abertura.
import { caderno, carregar, aoMudar, alterar } from '../estado/caderno.js'
import { cadernoInicial, paginasDoOriginal, acertarOrdem, CAPA_ORIGINAL, DO_ORIGINAL } from '../estado/modelos.js'
import { temNuvem } from './supabase.js'
import * as nuvem from './nuvem.js'
import { lerEstado, gravarEstado, apagarEstado } from './idb.js'
import { fotosIniciais, pecasDoOriginal, blobOriginal, emFila, usarNuvem } from './arquivos.js'
import { migrarVersaoAntiga } from './legado.js'

const ESPERA = 1200
let usuarioId = null, chave = 'local'
let linhasNaNuvem = null, revisao = 0, tocado = false
let tentadas = null // o último envio ainda sem resposta do servidor
let perguntar = async () => 'nuvem'
let ativo = false, enviando = null, relogio = null, tentativa = 0
let gravandoLocal = null, faltaLocal = false

// ───── indicador ─────
const ouvintes = new Set()
let situacao = { estado: 'salvo', detalhe: '' }
export const aoSincronizar = (fn) => { ouvintes.add(fn); fn(situacao) }
const indicar = (estado, detalhe = '') => { situacao = { estado, detalhe }; ouvintes.forEach((f) => f(situacao)) }

// ───── cache local ─────
const RESGATE = 'caderno-resgate:'
const retrato = () => ({ estado: JSON.parse(JSON.stringify(caderno())), linhas: linhasNaNuvem, revisao, tocado, tentadas, quando: Date.now() })

/** Se a página fechou antes de o IndexedDB terminar, a última versão está no resgate. */
async function lerLocal(k) {
  const guardado = await lerEstado(k).catch(() => null)
  try {
    const r = JSON.parse(localStorage.getItem(RESGATE + k))
    if (r && r.quando >= (guardado?.quando || 0)) return r
  } catch { /* resgate ilegível: usa o cache */ }
  return guardado
}
function salvarLocal() {
  faltaLocal = true
  gravandoLocal ||= (async () => {
    try {
      while (faltaLocal) {
        faltaLocal = false
        await gravarEstado(chave, retrato())
      }
      localStorage.removeItem(RESGATE + chave)
      canal?.postMessage({ chave, de: ABA })
      return true
    } catch (e) {
      console.error('Falha no cache local', e)
      if (!temNuvem) indicar('erro', 'Este navegador não deixou guardar os dados. Verifique o espaço livre e se não está em modo anônimo.')
      return false
    } finally { gravandoLocal = null }
  })()
  return gravandoLocal
}

// Outra aba com o mesmo caderno: acompanha em vez de sobrescrever.
const ABA = Math.random()
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('caderno-scrapbook') : null
if (canal) canal.onmessage = async ({ data }) => {
  if (!ativo || data.de === ABA || data.chave !== chave || faltaLocal || gravandoLocal || enviando) return
  const l = await lerEstado(chave)
  if (!l || JSON.stringify(l.estado) === JSON.stringify(caderno())) { if (l) { linhasNaNuvem = l.linhas; revisao = l.revisao } return }
  if (document.querySelector('.editando')) return
  linhasNaNuvem = l.linhas; revisao = l.revisao; tocado = l.tocado
  ativo = false; carregar(l.estado); ativo = true
}

// ───── nuvem ─────
const pendencias = (sem) => nuvem.diferencas(linhasNaNuvem, nuvem.paraLinhas(caderno(), usuarioId, sem))

async function enviarTudo() {
  let falhas = 0
  while (pendencias()) {
    const agora = nuvem.paraLinhas(caderno(), usuarioId)
    const novos = Object.values(agora.arquivos).filter((a) => !linhasNaNuvem?.arquivos[a.id] || linhasNaNuvem.arquivos[a.id].caminho !== a.caminho)
    const semEnvio = new Set(); let feitos = 0
    if (novos.length) indicar('salvando', `Enviando fotos 0/${novos.length}`)
    await emFila(novos, 4, async (a) => {
      try {
        const blob = await blobOriginal(a.id)
        if (!blob) throw new Error('imagem ausente neste aparelho')
        await nuvem.enviarArquivo(a, blob)
        indicar('salvando', `Enviando fotos ${++feitos}/${novos.length}`)
      } catch (e) {
        if (e instanceof nuvem.ErroDeRede) throw e
        console.error('Falha ao enviar', a.nome, e); semEnvio.add(a.id)
      }
    })
    falhas = semEnvio.size
    // Recalcula: a pessoa pode ter continuado editando durante o envio das fotos.
    const destino = nuvem.paraLinhas(caderno(), usuarioId, semEnvio)
    for (const [id, a] of Object.entries(destino.arquivos)) if (!agora.arquivos[id]) { semEnvio.add(a.id) }
    const final = nuvem.paraLinhas(caderno(), usuarioId, semEnvio)
    const mudancas = nuvem.diferencas(linhasNaNuvem, final)
    if (mudancas) {
      const apagados = mudancas.excluir_arquivos.map((id) => linhasNaNuvem.arquivos[id])
      tentadas = final; await salvarLocal()
      revisao = await nuvem.gravar(mudancas, revisao)
      linhasNaNuvem = final; tentadas = null
      await salvarLocal()
      if (apagados.length) await nuvem.apagarArquivos(apagados).catch((e) => console.warn('Sobrou arquivo no Storage', e))
    }
    if (falhas) break
  }
  if (falhas) throw new Error(`${falhas === 1 ? '1 foto não pôde ser enviada' : `${falhas} fotos não puderam ser enviadas`} para a nuvem. Ela continua guardada neste aparelho.`)
}

function agendar(ms = ESPERA) { clearTimeout(relogio); relogio = setTimeout(sincronizar, ms) }

export async function sincronizar() {
  clearTimeout(relogio)
  if (!temNuvem || !usuarioId || !ativo) return
  if (enviando) { await enviando; if (pendencias()) return sincronizar(); return }
  if (!pendencias()) { indicar('salvo'); return }
  indicar('salvando')
  enviando = (async () => {
    try {
      await enviarTudo()
      tentativa = 0; indicar('salvo')
    } catch (e) {
      if (e.status === 409) return void (await resolverConflito())
      const rede = e instanceof nuvem.ErroDeRede || !navigator.onLine
      if (!rede) console.error('Falha ao sincronizar', e)
      const semLogin = e.status === 401 || e.codigo === '42501'
      indicar(rede ? 'offline' : 'erro', rede ? 'Sem conexão. Está tudo guardado aqui e vai para a nuvem quando a internet voltar.' : semLogin ? 'Sua entrada expirou. Saia e entre de novo para continuar salvando na nuvem.' : e.message)
      agendar(Math.min(60000, 3000 * 2 ** tentativa++))
    }
  })()
  await enviando
  enviando = null
}

/** A versão da nuvem é o meu próprio envio, cuja resposta se perdeu no caminho? */
const eraMeu = (r, envio) => Boolean(envio) && !nuvem.diferencas(envio, r.linhas)

async function resolverConflito() {
  const r = await nuvem.ler(caderno().id, usuarioId)
  if (r && eraMeu(r, tentadas)) { linhasNaNuvem = r.linhas; revisao = r.revisao; tentadas = null; await salvarLocal(); agendar(50); return }
  tentadas = null
  const escolha = r ? await perguntar('conflito') : 'aparelho'
  if (escolha === 'nuvem') adotarRemoto(r)
  else { linhasNaNuvem = r?.linhas || null; revisao = r?.revisao || 0; await salvarLocal(); agendar(50) }
}
function adotarRemoto(r) {
  linhasNaNuvem = r.linhas; revisao = r.revisao; tocado = true
  const estava = ativo; ativo = false; carregar(r.estado); ativo = estava
  salvarLocal(); indicar('salvo')
}

/** Botão Salvar: grava aqui e na nuvem agora. */
export async function salvarAgora() {
  indicar('salvando')
  if (!(await salvarLocal())) return
  if (temNuvem) { tentativa = 0; await sincronizar() } else setTimeout(() => indicar('salvo'), 250)
}

// ───── abertura ─────
/** Põe o caderno de papel dentro de `c`, na frente do que já existir nele. */
async function montarOriginal(c, guardarPaginas) {
  const pecas = await pecasDoOriginal(c.id, c.arquivos)
  return (alvo) => {
    alvo.arquivos.push(...pecas)
    alvo.paginas = [...paginasDoOriginal(__CADERNO_ORIGINAL__, alvo.arquivos), ...(guardarPaginas ? alvo.paginas : [])]
    alvo.configuracoes.ordemDasFotos = true
    alvo.configuracoes.capa = CAPA_ORIGINAL
    alvo.configuracoes.capaArquivo = alvo.arquivos.find((a) => a.origem === `${DO_ORIGINAL}${__CADERNO_ORIGINAL__.capa}.webp`)?.id ?? null
  }
}
export const podeMontarOriginal = () => Boolean(__CADERNO_ORIGINAL__)
/** Botão "Montar o nosso caderno de papel": nada do que já existe é apagado. */
export async function trazerOriginal() {
  const aplicar = await montarOriginal(caderno(), true)
  alterar(aplicar)
}

async function cadernoNovo() {
  const c = cadernoInicial()
  const fotos = await fotosIniciais(c.id, [])
  const completas = __FOTOS_INICIAIS__.length > 0 && fotos.length === __FOTOS_INICIAIS__.length
  if (completas) c.configuracoes.fotosImportadas = true
  const antigo = await migrarVersaoAntiga(fotos).catch((e) => { console.warn('Versão antiga não migrada', e); return null })
  if (antigo) Object.assign(c, { arquivos: antigo.arquivos, paginas: antigo.paginas }); else c.arquivos = fotos
  if (podeMontarOriginal()) {
    try { (await montarOriginal(c, Boolean(antigo)))(c) } catch (e) { console.error('Não consegui montar o caderno de papel', e) }
  }
  if (antigo) return { estado: c, tocado: true }
  return { estado: c, tocado: false }
}

/** Abre o caderno. `perguntarQual(motivo)` devolve 'nuvem' ou 'aparelho'. */
export async function iniciar({ usuario = null, perguntarQual }) {
  perguntar = perguntarQual || perguntar
  usuarioId = usuario; chave = usuario ? `nuvem:${usuario}` : 'local'
  usarNuvem(usuario ? (a, cadernoId) => nuvem.baixarArquivo(a, usuario, cadernoId) : null)

  let local = await lerLocal(chave)
  if (usuario) {
    const semDono = local ? null : await lerLocal('local')
    let remoto
    try { remoto = await nuvem.cadernoMaisRecente() } catch (e) {
      if (!local) throw e
      if (!(e instanceof nuvem.ErroDeRede)) console.error(e)
    }
    if (remoto) {
      const pendente = local && nuvem.diferencas(local.linhas, nuvem.paraLinhas(local.estado, usuario))
      const candidato = local ? (pendente ? local : null) : semDono?.tocado ? semDono : null
      const mesmaBase = local && local.estado.id === remoto.id && local.revisao === remoto.revisao
      if (!mesmaBase) {
        const r = await nuvem.ler(remoto.id, usuario)
        const meu = local && local.estado.id === remoto.id && eraMeu(r, local.tentadas)
        const ficarComLocal = candidato && (meu || (await perguntar(local ? 'conflito' : 'primeira-vez')) === 'aparelho')
        local = ficarComLocal
          ? { estado: { ...candidato.estado, id: remoto.id }, linhas: r.linhas, revisao: r.revisao, tocado: true }
          : { estado: r.estado, linhas: r.linhas, revisao: r.revisao, tocado: true }
      }
    } else if (remoto === null) {
      // Nada na nuvem ainda: leva o caderno que já existe neste aparelho.
      local = local || semDono
      if (local) local = { ...local, linhas: null, revisao: 0 }
    }
    if (semDono && local?.estado.id === semDono.estado.id) { await apagarEstado('local'); localStorage.removeItem(`${RESGATE}local`) }
  }
  // Caderno de exemplo da versão anterior, em que ninguém mexeu: dá lugar ao de papel.
  if (local && !local.tocado && !local.linhas && podeMontarOriginal() && !local.estado.arquivos.some((a) => a.origem?.startsWith(DO_ORIGINAL))) local = null
  local ||= { ...(await cadernoNovo()), linhas: null, revisao: 0 }
  acertarOrdem(local.estado)
  linhasNaNuvem = local.linhas; revisao = local.revisao; tocado = local.tocado
  carregar(local.estado)
  await salvarLocal()
  ativo = true

  // Se a galeria ainda não recebeu todas as fotos da pasta fotos/, completa.
  if (__FOTOS_INICIAIS__.length && !caderno().configuracoes.fotosImportadas) {
    const novas = await fotosIniciais(caderno().id, caderno().arquivos).catch(() => [])
    alterar((c) => { c.arquivos.push(...novas); c.configuracoes.fotosImportadas = true }, { historico: false })
  }
  if (usuario) sincronizar(); else indicar('salvo')
}

aoMudar((motivo) => {
  if (!ativo || motivo === 'carregou') return
  tocado = true
  indicar('salvando')
  salvarLocal().then((ok) => {
    if (!ok && !temNuvem) return
    if (usuarioId) agendar(); else indicar('salvo')
  })
})

window.addEventListener('online', () => { tentativa = 0; agendar(200) })
window.addEventListener('offline', () => { if (usuarioId) indicar('offline', 'Sem conexão. Está tudo guardado aqui e vai para a nuvem quando a internet voltar.') })
document.addEventListener('visibilitychange', async () => {
  if (!ativo || !usuarioId) return
  if (document.visibilityState === 'hidden') { sincronizar(); return }
  // Voltou para a aba: se outro aparelho salvou e aqui não há nada pendente, atualiza.
  if (enviando || pendencias()) return
  try {
    const rev = await nuvem.revisaoAtual(caderno().id)
    if (rev !== null && rev !== revisao && !enviando && !pendencias()) adotarRemoto(await nuvem.ler(caderno().id, usuarioId))
  } catch { /* tenta de novo na próxima */ }
})
// Fechou ou atualizou no meio de uma gravação: guarda o texto e as posições de
// forma síncrona (as imagens já estão no IndexedDB desde que foram escolhidas).
window.addEventListener('pagehide', () => {
  if (!ativo || !(faltaLocal || gravandoLocal)) return
  try { localStorage.setItem(RESGATE + chave, JSON.stringify(retrato())) } catch (e) { console.error('Resgate não coube', e) }
})
