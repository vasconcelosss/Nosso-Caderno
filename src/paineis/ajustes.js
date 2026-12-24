import { criar, escolherArquivos } from './comum.js'
import { enviarImagens } from './fotos.js'
import { mostrar } from '../dados/arquivos.js'
import { CAPA_ORIGINAL, DO_ORIGINAL } from '../estado/modelos.js'
import { avisar } from '../ui/avisos.js'
import { alterar, caderno } from '../estado/caderno.js'
import { CORES_CAPA } from '../livro/capa.js'
import { livro, abrir, fechar, pularPara } from '../livro/livro.js'
import { supabase, temNuvem } from '../dados/supabase.js'
import { salvarAgora, podeMontarOriginal, trazerOriginal } from '../dados/sincronizador.js'
import { recolherNoCelular } from '../ui/paineis.js'

export const titulo = 'Capa do caderno'

const campo = (rotulo, valor, mudar, max) => { const i = criar('input', { type: 'text', value: valor, maxLength: max }); i.oninput = () => mudar(i.value); return criar('label', { className: 'campo' }, rotulo, i) }

export function montar(corpo) {
  const c = caderno(), cores = criar('div', { className: 'cores-capa' })
  for (const [cor, nome] of CORES_CAPA) { const b = criar('button', { type: 'button', className: 'cor grande', title: nome }); b.dataset.cor = cor; b.style.background = cor; b.setAttribute('aria-label', nome); b.onclick = () => alterar((x) => { x.configuracoes.capa = cor; x.configuracoes.capaArquivo = null }); cores.append(b) }
  const real = c.arquivos.find((a) => a.origem === `${DO_ORIGINAL}capa.webp`), imagens = criar('div', { className: 'capas-imagem' })
  if (real) {
    const img = criar('img', { alt: '', draggable: false }); mostrar(img, real.id, 'mini')
    const b = criar('button', { type: 'button', className: 'capa-item' }, img, 'A capa do nosso caderno'); b.dataset.arquivo = real.id
    b.onclick = () => alterar((x) => { x.configuracoes.capa = CAPA_ORIGINAL; x.configuracoes.capaArquivo = real.id }); imagens.append(b)
  }
  const minha = criar('button', { type: 'button', className: 'botao largo', textContent: 'Usar imagem minha na capa' })
  minha.onclick = () => escolherArquivos(false, async (f) => { const [a] = await enviarImagens(f, 'fundo'); if (a) alterar((x) => { x.configuracoes.capaArquivo = a.id }) })
  const ver = criar('button', { type: 'button', className: 'botao largo ver-capa' }); ver.onclick = async () => { recolherNoCelular(); await (livro.aberto ? fechar() : abrir()) }
  corpo.append(
    campo('Nome do caderno', c.nome, (v) => alterar((x) => { x.nome = v }, { grupo: 'nome' }), 60),
    campo('Dedicatória', c.configuracoes.dedicatoria, (v) => alterar((x) => { x.configuracoes.dedicatoria = v }, { grupo: 'dedicatoria' }), 80),
    criar('h3', { textContent: 'Capa' }), imagens, criar('p', { className: 'dica', textContent: 'Ou uma capa de tecido:' }), cores, minha, ver,
    criar('p', { className: 'dica', textContent: temNuvem ? 'O caderno é salvo na nuvem, na sua conta.' : 'O Supabase ainda não foi conectado: por enquanto o caderno fica salvo só neste navegador.' }),
  )
  // Quem já tinha um caderno começado pode trazer o de papel sem perder nada.
  if (podeMontarOriginal() && !real) {
    const montarReal = criar('button', { type: 'button', className: 'botao principal largo', textContent: 'Montar o nosso caderno de papel' })
    montarReal.onclick = async () => {
      montarReal.disabled = true; montarReal.textContent = 'Montando…'
      try { await trazerOriginal(); pularPara(0); montarReal.remove(); avisar('Pronto! O que já existia foi para depois da última página.') } catch (e) { console.error(e); montarReal.disabled = false; montarReal.textContent = 'Tentar montar de novo'; avisar('Não consegui montar agora. Nada foi alterado.', 'erro') }
    }
    corpo.append(montarReal)
  }
  if (temNuvem) { const sair = criar('button', { type: 'button', className: 'botao largo', textContent: 'Sair da conta' }); sair.onclick = async () => { sair.disabled = true; await salvarAgora(); await supabase.auth.signOut({ scope: 'local' }); location.reload() }; corpo.append(sair) }
  atualizar(corpo)
}
export function atualizar(corpo) {
  corpo.querySelectorAll('.cores-capa .cor').forEach((b) => b.setAttribute('aria-pressed', !caderno().configuracoes.capaArquivo && b.dataset.cor === caderno().configuracoes.capa))
  corpo.querySelectorAll('.capa-item').forEach((b) => b.setAttribute('aria-pressed', b.dataset.arquivo === caderno().configuracoes.capaArquivo))
  corpo.querySelector('.ver-capa').textContent = livro.aberto ? 'Fechar e ver a capa' : 'Abrir o caderno'
}
