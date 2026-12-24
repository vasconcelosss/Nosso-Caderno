import './biblioteca/fontes.js'
import './estilos/base.css'
import './estilos/livro.css'
import './estilos/elementos.css'
import './estilos/interface.css'
import { ICONES } from './ui/icones.js'
import { avisar, perguntar } from './ui/avisos.js'
import { pedirLogin } from './ui/login.js'
import { supabase, temNuvem, problemaDeConfiguracao } from './dados/supabase.js'
import { iniciar, aoSincronizar, salvarAgora } from './dados/sincronizador.js'
import { limparCache } from './dados/arquivos.js'
import { precarregarTexturas } from './biblioteca/papeis.js'
import { aoMudar, caderno, desfazer, refazer, podeDesfazer, podeRefazer } from './estado/caderno.js'
import { em, fotoParaPagina } from './estado/modelos.js'
import { livro, montarLivro, aoNavegar, voltar, avancar, avancarOuCriar, noFim, pares, pularPara, pontoNaPagina } from './livro/livro.js'
import { montarSelecao, selecionado, selecionar, excluirSelecionado, duplicarSelecionado, mudarElemento, adicionar } from './editor/selecao.js'
import { editarTexto, podeEscrever, pararEdicao } from './editor/texto.js'
import { montarConvite } from './editor/convite.js'
import { montarContexto } from './ui/contexto.js'
import { montarPainel, alternarPainel, fecharPainel } from './ui/paineis.js'
import { criarNova } from './paineis/paginas.js'
import { enviarImagens } from './paineis/fotos.js'

const $ = (s) => document.querySelector(s)
document.querySelectorAll('[data-icone]').forEach((n) => n.insertAdjacentHTML('afterbegin', ICONES[n.dataset.icone]))

const PERGUNTAS = {
  conflito: { titulo: 'O caderno mudou em outro aparelho', texto: 'Há alterações aqui que ainda não foram para a nuvem, e a versão da nuvem é diferente. Qual das duas você quer manter? A outra será descartada.' },
  'primeira-vez': { titulo: 'Encontrei dois cadernos', texto: 'Existe um caderno na sua conta e outro que foi feito neste aparelho antes de entrar. Qual dos dois você quer usar? Se escolher o deste aparelho, ele substitui o da conta.' },
}
const perguntarQual = (m) => perguntar({ ...PERGUNTAS[m], podeFechar: false, opcoes: [{ rotulo: 'A deste aparelho', valor: 'aparelho' }, { rotulo: 'A da nuvem', valor: 'nuvem', classe: 'principal' }] })

async function abrirCaderno() {
  if (problemaDeConfiguracao) avisar(problemaDeConfiguracao, 'erro')
  let usuario = null
  if (temNuvem) {
    const { data } = await supabase.auth.getSession()
    usuario = data.session?.user || null
    if (!usuario) { document.body.classList.remove('carregando'); usuario = await pedirLogin(); document.body.classList.add('carregando') }
  }
  await iniciar({ usuario: usuario?.id ?? null, perguntarQual })
}

function montarInterface() {
  montarLivro($('#palco')); montarSelecao($('#palco')); montarConvite($('#palco')); montarContexto($('#contexto')); montarPainel($('#painel'))
  document.querySelectorAll('.ferramentas [data-painel], .marca[data-painel]').forEach((b) => { b.onclick = () => { pararEdicao(); alternarPainel(b.dataset.painel) } })
  $('#nova').onclick = () => { selecionar(null); criarNova() }
  const voltarNoTempo = (fn) => () => { if (livro.ocupado) return; pararEdicao(); selecionar(null); pularPara(fn()) }
  const desf = voltarNoTempo(desfazer), refa = voltarNoTempo(refazer)
  $('#desfazer').onclick = desf; $('#refazer').onclick = refa
  $('#salvar').onclick = () => { pararEdicao(); salvarAgora() }
  $('#anterior').onclick = voltar; $('#proxima').onclick = avancarOuCriar

  const historico = () => { $('#desfazer').disabled = !podeDesfazer(); $('#refazer').disabled = !podeRefazer() }
  aoMudar(historico); historico()
  const navegacao = () => {
    const n = caderno().paginas.length, i = livro.par * 2
    $('#contador').textContent = !livro.aberto ? 'Capa' : livro.umaPagina ? `página ${livro.ativa + 1} de ${n}` : i + 1 < n ? `páginas ${i + 1} e ${i + 2} de ${n}` : `página ${i + 1} de ${n}`
    $('#anterior').disabled = !livro.aberto
    const cria = livro.aberto && noFim(); const p = $('#proxima')
    p.innerHTML = ICONES[cria ? 'mais' : 'direita']; p.title = cria ? 'Criar mais páginas' : 'Próxima'; p.setAttribute('aria-label', p.title)
    $('#trilha').style.setProperty('--andado', livro.aberto ? (livro.par + 1) / pares() : 0)
    document.body.classList.toggle('livro-aberto', livro.aberto)
  }
  aoNavegar(navegacao); aoMudar(navegacao); navegacao()
  aoSincronizar(({ estado, detalhe }) => {
    const s = $('#situacao')
    const textos = { salvando: detalhe || 'Salvando…', salvo: temNuvem ? 'Salvo na nuvem' : 'Salvo neste aparelho', offline: 'Sem internet — guardado aqui', erro: temNuvem ? 'Não sincronizou' : 'Não salvou' }
    if (s.dataset.estado !== estado && estado === 'erro') avisar(detalhe, 'erro')
    s.dataset.estado = estado; s.textContent = textos[estado]; s.title = detalhe || (temNuvem ? 'Todas as alterações estão no Supabase' : 'Supabase não conectado: os dados ficam só neste navegador')
  })

  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, [contenteditable], dialog, .entrada')) return
    const ctrl = e.ctrlKey || e.metaKey, t = e.key.toLowerCase(), s = selecionado()
    if (ctrl && t === 'z') { e.preventDefault(); (e.shiftKey ? refa : desf)() } else if (ctrl && t === 'y') { e.preventDefault(); refa() } else if (ctrl && t === 's') { e.preventDefault(); salvarAgora() } else if (ctrl && t === 'd' && s) { e.preventDefault(); duplicarSelecionado() } else if (ctrl || e.altKey) { /* deixa os atalhos do navegador */ } else if (s && (t === 'delete' || t === 'backspace')) { e.preventDefault(); excluirSelecionado() } else if (t === 'escape') { if (s) selecionar(null); else fecharPainel() } else if (s && t === 'enter' && !e.target.closest('button')) { if (podeEscrever(s.el)) { e.preventDefault(); editarTexto(s.el.id) } } else if (t.startsWith('arrow')) {
      const [dx, dy] = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[t]
      if (s) { e.preventDefault(); const k = e.shiftKey ? 10 : 2; mudarElemento(s.el.id, (x) => { x.x += dx * k; x.y += dy * k }, `setas:${s.el.id}`) } else if (dx) (dx > 0 ? avancar : voltar)()
    }
  })

  // Soltar fotos do computador direto na página.
  addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() })
  addEventListener('drop', async (e) => {
    if (!e.dataTransfer?.files.length) return
    e.preventDefault()
    const p = livro.aberto && pontoNaPagina(e.clientX, e.clientY)
    const novas = await enviarImagens([...e.dataTransfer.files])
    if (p) novas.forEach((a, i) => adicionar(em(fotoParaPagina(caderno(), a), p.x + i * 22, p.y + i * 22), p.paginaId)); else if (novas.length) avisar('Fotos guardadas na galeria.')
  })
}

async function comecar() {
  try {
    await abrirCaderno()
  } catch (e) {
    console.error(e); document.body.classList.remove('carregando')
    const semTabelas = ['42P01', 'PGRST202', 'PGRST205'].includes(e.codigo)
    await perguntar({ titulo: 'Não consegui abrir o caderno', texto: semTabelas ? 'O Supabase respondeu, mas as tabelas ainda não existem. Execute o arquivo supabase/migrations/0001_caderno.sql no SQL Editor.' : `${e.message}. Verifique a internet e tente de novo.`, podeFechar: false, opcoes: [{ rotulo: 'Tentar de novo', valor: 1, classe: 'principal' }] })
    return location.reload()
  }
  precarregarTexturas(); montarInterface()
  document.body.classList.remove('carregando')
  document.fonts?.ready.then(() => limparCache().catch(() => {}))
  if (import.meta.env.DEV) window.__caderno = { caderno, livro, pularPara }
}
comecar()
