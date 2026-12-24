import { criar } from './comum.js'
import { ICONES } from '../ui/icones.js'
import { avisar, confirmar } from '../ui/avisos.js'
import { alterar, caderno } from '../estado/caderno.js'
import { paginaEmBranco, papelReal, uuid } from '../estado/modelos.js'
import { livro, irParaPagina, pularPara, acrescentar } from '../livro/livro.js'
import { criarPagina, atualizarPagina, emBranco } from '../livro/pagina.js'
import { recolherNoCelular } from '../ui/paineis.js'
import { arrastavel } from '../editor/arrastar.js'

export const titulo = 'Páginas'

export async function criarNova() {
  if (livro.ocupado) return
  if (papelReal(caderno())) {
    // No caderno de papel, uma folha inteira no fim: nada do que já está escrito muda de lado.
    const n = acrescentar()
    avisar(`Páginas ${n + 1} e ${n + 2} criadas no fim do caderno.`)
    return void (await irParaPagina(n))
  }
  const i = livro.aberto ? livro.ativa + 1 : caderno().paginas.length
  alterar((c) => c.paginas.splice(i, 0, paginaEmBranco(c, i)))
  avisar(`Página ${i + 1} criada.`)
  await irParaPagina(i)
}
/** Vai para a próxima página sem nada; se não houver, cria. */
export async function irParaEmBranco() {
  const ps = caderno().paginas; let i = ps.findIndex((p, k) => k > (livro.aberto ? livro.ativa : -1) && emBranco(p))
  if (i < 0) i = ps.findIndex(emBranco)
  return i < 0 ? criarNova() : irParaPagina(i)
}
export async function duplicar(id) {
  if (livro.ocupado) return
  const i = caderno().paginas.findIndex((p) => p.id === id)
  const copia = structuredClone(caderno().paginas[i])
  copia.id = uuid(); copia.elementos.forEach((e) => { e.id = uuid() })
  alterar((c) => c.paginas.splice(i + 1, 0, copia))
  await irParaPagina(i + 1)
}
export async function excluir(id) {
  if (livro.ocupado) return
  const c = caderno(), i = c.paginas.findIndex((p) => p.id === id)
  if (c.paginas.length <= 1) return avisar('O caderno precisa ter pelo menos uma página.')
  if (c.paginas[i].elementos.length && !(await confirmar(`Excluir a página ${i + 1}?`, 'Tudo que está nela sai junto. As fotos continuam na galeria.', 'Excluir página'))) return
  alterar((x) => x.paginas.splice(i, 1))
  pularPara(Math.min(i, caderno().paginas.length - 1)); avisar('Página excluída. Use desfazer se foi sem querer.')
}
export function mover(id, para) {
  const ps = caderno().paginas, de = ps.findIndex((p) => p.id === id)
  para = Math.min(ps.length - 1, Math.max(0, para))
  if (de === para || livro.ocupado) return
  alterar((c) => c.paginas.splice(para, 0, ...c.paginas.splice(de, 1)))
  pularPara(para)
}

export function montar(corpo) {
  const nova = criar('button', { type: 'button', className: 'botao principal largo' }); nova.innerHTML = `${ICONES.novaPagina} Nova página`; nova.onclick = criarNova
  const branca = criar('button', { type: 'button', className: 'botao largo', textContent: 'Ir para uma página em branco' }); branca.onclick = async () => { await irParaEmBranco(); recolherNoCelular() }
  corpo.append(nova, branca, criar('p', { className: 'dica', textContent: 'Clique para ir até a página. Arraste para mudar a ordem.' }), criar('div', { className: 'miniaturas' }), criar('div', { className: 'marca-ordem', hidden: true }))
  atualizar(corpo)
}

function destino(grade, x, y) {
  let melhor = null
  ;[...grade.children].forEach((n, i) => { const r = n.getBoundingClientRect(), d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)); if (!melhor || d < melhor.d) melhor = { d, i, n, depois: x > r.left + r.width / 2 } })
  return melhor
}

export function atualizar(corpo) {
  const grade = corpo.querySelector('.miniaturas'); const antes = new Map([...grade.children].map((n) => [n.dataset.pagina, n]))
  caderno().paginas.forEach((p, i) => {
    let n = antes.get(p.id); antes.delete(p.id)
    if (!n) {
      const mini = criarPagina('mini'), quadro = criar('div', { className: 'mini-quadro' }, mini)
      const acoes = criar('div', { className: 'mini-acoes' }); acoes.dataset.naoArrasta = ''
      for (const [ic, r, f] of [['esquerda', 'Mover para antes', () => mover(p.id, caderno().paginas.findIndex((x) => x.id === p.id) - 1)], ['direita', 'Mover para depois', () => mover(p.id, caderno().paginas.findIndex((x) => x.id === p.id) + 1)], ['duplicar', 'Duplicar página', () => duplicar(p.id)], ['excluir', 'Excluir página', () => excluir(p.id)]]) { const b = criar('button', { type: 'button', title: r, onclick: f }); b.innerHTML = ICONES[ic]; b.setAttribute('aria-label', r); acoes.append(b) }
      n = criar('div', { className: 'miniatura', tabIndex: 0, role: 'button' }, quadro, criar('span', { className: 'mini-numero' }), acoes)
      n.dataset.pagina = p.id; n._mini = mini
      n.onkeydown = (e) => { if (e.key === 'Enter' && e.target === n) n.click() }
      const marca = corpo.querySelector('.marca-ordem')
      arrastavel(n, {
        imagem: () => { const c = quadro.cloneNode(true); c.classList.add('mini-solta'); return c },
        clicar: () => irParaPagina(caderno().paginas.findIndex((x) => x.id === p.id)),
        mover: (x, y) => { const d = destino(grade, x, y); if (!d) return; marca.hidden = false; Object.assign(marca.style, { left: `${d.n.offsetLeft + (d.depois ? d.n.offsetWidth + 2 : -6)}px`, top: `${d.n.offsetTop}px`, height: `${d.n.firstChild.offsetHeight}px` }) },
        soltar: (x, y) => { marca.hidden = true; const d = destino(grade, x, y), r = corpo.getBoundingClientRect(); if (!d || x < r.left - 40 || x > r.right + 40) return; const de = caderno().paginas.findIndex((q) => q.id === p.id); let para = d.i + (d.depois ? 1 : 0); if (para > de) para--; mover(p.id, para) },
      })
    }
    atualizarPagina(n._mini, p, i)
    n.querySelector('.mini-numero').textContent = i + 1; n.setAttribute('aria-label', `Ir para a página ${i + 1}`)
    n.classList.toggle('atual', livro.aberto && Math.floor(i / 2) === livro.par); n.classList.toggle('ativa', livro.aberto && i === livro.ativa)
    if (grade.children[i] !== n) grade.insertBefore(n, grade.children[i] || null)
  })
  antes.forEach((n) => n.remove())
}
