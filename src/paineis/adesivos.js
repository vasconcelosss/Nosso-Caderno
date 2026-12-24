import { criar, itemDePainel, escolherArquivos } from './comum.js'
import { ICONES } from '../ui/icones.js'
import { avisar } from '../ui/avisos.js'
import { ADESIVOS, GRUPOS_ADESIVOS, urlAdesivo } from '../biblioteca/adesivos.js'
import { novoAdesivo, novoAdesivoProprio, DO_ORIGINAL } from '../estado/modelos.js'
import { caderno } from '../estado/caderno.js'
import { mostrar } from '../dados/arquivos.js'
import { enviarImagens, excluir } from './fotos.js'

export const titulo = 'Adesivos'

export function montar(corpo) {
  const atalhos = criar('nav', { className: 'atalhos' }); corpo.append(atalhos)
  const meus = criar('section', { className: 'grupo meus' }, criar('h3', { textContent: 'Meus adesivos' }), criar('div', { className: 'grade-adesivos' }))
  const enviar = criar('button', { type: 'button', className: 'botao largo' }); enviar.innerHTML = `${ICONES.enviar} Enviar adesivo`
  enviar.title = 'De preferência um PNG com fundo transparente'
  enviar.onclick = () => escolherArquivos(true, async (f) => { const n = await enviarImagens(f, 'adesivo'); if (n.length) avisar('Adesivo guardado.') })
  for (const g of GRUPOS_ADESIVOS) {
    const grade = criar('div', { className: `grade-adesivos ${g === 'Fitas adesivas' ? 'fitas' : ''}` }), secao = criar('section', { className: 'grupo' }, criar('h3', { textContent: g }), grade)
    for (const a of ADESIVOS.values()) {
      if (a.grupo !== g) continue
      const b = criar('button', { type: 'button', className: 'adesivo-item', title: a.nome }, criar('img', { src: urlAdesivo(a.id), alt: a.nome, draggable: false }))
      itemDePainel(b, () => novoAdesivo(a.id)); grade.append(b)
    }
    const at = criar('button', { type: 'button', textContent: g.replace(' adesivas', '') }); at.onclick = () => secao.scrollIntoView({ behavior: 'smooth', block: 'start' })
    atalhos.append(at); corpo.append(secao)
  }
  meus.append(enviar); corpo.append(meus)
  const at = criar('button', { type: 'button', textContent: 'Meus' }); at.onclick = () => meus.scrollIntoView({ behavior: 'smooth' }); atalhos.append(at)
  if (caderno().arquivos.some(doOriginal)) {
    const nosso = criar('section', { className: 'grupo meus nosso' }, criar('h3', { textContent: 'Do nosso caderno' }), criar('div', { className: 'grade-adesivos' }))
    atalhos.after(nosso); const ir = criar('button', { type: 'button', textContent: 'Nosso caderno' }); ir.onclick = () => nosso.scrollIntoView({ behavior: 'smooth' }); atalhos.prepend(ir)
  }
  atualizar(corpo)
}
const doOriginal = (a) => a.tipo === 'adesivo' && a.origem?.startsWith(DO_ORIGINAL)
export function atualizar(corpo) {
  const nosso = corpo.querySelector('.nosso .grade-adesivos'), todos = caderno().arquivos.filter((a) => a.tipo === 'adesivo')
  if (nosso) preencher(nosso, todos.filter(doOriginal))
  preencher(corpo.querySelector('.meus:not(.nosso) .grade-adesivos'), todos.filter((a) => !nosso || !doOriginal(a)))
}
function preencher(grade, lista) {
  const chave = lista.map((a) => a.id).join(); if (grade.dataset.chave === chave) return
  grade.dataset.chave = chave
  grade.replaceChildren(...lista.map((a) => {
    const img = criar('img', { alt: a.nome, draggable: false, loading: 'lazy' }); mostrar(img, a.id, 'mini')
    const x = criar('button', { type: 'button', className: 'tirar' }); x.innerHTML = ICONES.fechar; x.dataset.naoArrasta = ''; x.setAttribute('aria-label', `Excluir ${a.nome}`); x.onclick = () => excluir(a)
    const n = criar('div', { className: 'adesivo-item', title: a.nome }, img, x); itemDePainel(n, () => novoAdesivoProprio(a)); return n
  }))
}
