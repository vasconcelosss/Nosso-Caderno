import { criar, escolherArquivos } from './comum.js'
import { ICONES } from '../ui/icones.js'
import { PAPEIS, CORES_PAPEL, aplicarPapel } from '../biblioteca/papeis.js'
import { alterar, caderno } from '../estado/caderno.js'
import { livro, paginaAtiva, ativar } from '../livro/livro.js'
import { mostrar } from '../dados/arquivos.js'
import { enviarImagens, excluir } from './fotos.js'
import { DO_ORIGINAL } from '../estado/modelos.js'

export const titulo = 'Fundos'
const doOriginal = (a) => a.tipo === 'fundo' && a.origem?.startsWith(DO_ORIGINAL)
const mudar = (o) => alterar(() => { const p = paginaAtiva(); p.fundo = { ...p.fundo, ...o } })

export function montar(corpo) {
  const qual = criar('div', { className: 'qual-pagina', role: 'group' })
  const grade = criar('div', { className: 'grade-papeis' })
  for (const p of PAPEIS) {
    const am = criar('div', { className: 'amostra-papel' }); const dentro = criar('div'); aplicarPapel(dentro, p.id); am.append(dentro)
    const b = criar('button', { type: 'button', className: 'papel-item' }, am, criar('span', { textContent: p.nome })); b.dataset.papel = p.id
    b.onclick = () => mudar({ tipo: 'papel', papel: p.id }); grade.append(b)
  }
  const cores = criar('div', { className: 'cores-papel' })
  for (const c of CORES_PAPEL) { const b = criar('button', { type: 'button', className: `cor ${c ? '' : 'nenhuma'}`, title: c ? 'Tingir o papel' : 'Cor natural' }); b.dataset.cor = c || ''; b.setAttribute('aria-label', b.title); if (c) b.style.background = c; b.onclick = () => mudar({ tipo: 'papel', cor: c }); cores.append(b) }
  const enviar = criar('button', { type: 'button', className: 'botao largo' }); enviar.innerHTML = `${ICONES.enviar} Usar imagem minha`
  enviar.onclick = () => escolherArquivos(false, async (f) => { const [a] = await enviarImagens(f, 'fundo'); if (a) mudar({ tipo: 'imagem', arquivoId: a.id }) })
  const todas = criar('button', { type: 'button', className: 'botao largo', textContent: 'Usar em todas as páginas' })
  todas.onclick = () => { const f = paginaAtiva().fundo; alterar((c) => c.paginas.forEach((p) => { p.fundo = { ...f } })) }
  const nossos = criar('div', { className: 'grade-papeis nossos' })
  corpo.append(qual, ...(caderno().arquivos.some(doOriginal) ? [criar('h3', { textContent: 'Do nosso caderno' }), nossos] : []), criar('h3', { textContent: 'Papéis' }), grade, criar('h3', { textContent: 'Tingir o papel' }), cores, criar('h3', { textContent: 'Minhas imagens' }), criar('div', { className: 'grade-papeis minhas' }), enviar, todas)
  atualizar(corpo)
}
export function atualizar(corpo) {
  const i = livro.par * 2, f = paginaAtiva().fundo, ps = caderno().paginas
  corpo.querySelector('.qual-pagina').replaceChildren(...[i, i + 1].filter((k) => ps[k]).map((k) => { const b = criar('button', { type: 'button', textContent: `Página ${k + 1}` }); b.setAttribute('aria-pressed', k === livro.ativa); b.onclick = () => ativar(k); return b }))
  corpo.querySelectorAll('.papel-item[data-papel]').forEach((b) => b.setAttribute('aria-pressed', f.tipo === 'papel' && b.dataset.papel === f.papel))
  corpo.querySelectorAll('.cor').forEach((b) => b.setAttribute('aria-pressed', f.tipo === 'papel' && b.dataset.cor === (f.cor || '')))
  // Dos papéis reais: os limpos primeiro; os rabiscados à mão vêm depois.
  const fundos = caderno().arquivos.filter((a) => a.tipo === 'fundo'), nossos = corpo.querySelector('.nossos')
  const reais = fundos.filter(doOriginal).sort((a, b) => a.origem.includes('/pagina-') - b.origem.includes('/pagina-'))
  if (nossos) preencher(nossos, reais, f)
  preencher(corpo.querySelector('.minhas'), nossos ? fundos.filter((a) => !doOriginal(a)) : fundos, f)
}
function preencher(grade, lista, f) {
  const chave = JSON.stringify([lista.map((a) => a.id), f.tipo === 'imagem' && f.arquivoId])
  if (grade.dataset.chave === chave) return
  grade.dataset.chave = chave
  grade.replaceChildren(...lista.map((a) => {
    const img = criar('img', { alt: a.nome, draggable: false }); mostrar(img, a.id, 'mini')
    const b = criar('button', { type: 'button', className: 'papel-item' }, criar('div', { className: 'amostra-papel' }, img)); b.setAttribute('aria-pressed', f.tipo === 'imagem' && f.arquivoId === a.id); b.setAttribute('aria-label', `Usar ${a.nome}`)
    b.onclick = () => mudar({ tipo: 'imagem', arquivoId: a.id })
    const x = criar('button', { type: 'button', className: 'tirar' }); x.innerHTML = ICONES.fechar; x.setAttribute('aria-label', `Excluir ${a.nome}`); x.onclick = () => excluir(a)
    return criar('div', { className: 'com-tirar' }, b, x)
  }))
}
