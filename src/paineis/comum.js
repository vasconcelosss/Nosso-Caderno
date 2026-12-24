import { arrastavel } from '../editor/arrastar.js'
import { adicionar } from '../editor/selecao.js'
import { livro, abrir, pontoNaPagina, paginaAtiva } from '../livro/livro.js'
import { em, LARGURA, ALTURA } from '../estado/modelos.js'
import { recolherNoCelular } from '../ui/paineis.js'
import { editarTexto } from '../editor/texto.js'

export const criar = (tag, props = {}, ...filhos) => { const n = Object.assign(document.createElement(tag), props); n.append(...filhos); return n }

function destacar(x, y) {
  const alvo = pontoNaPagina(x, y)?.paginaId
  for (const p of [livro.esquerda, livro.direita]) p.classList.toggle('recebendo', !!alvo && p.dataset.pagina === alvo)
}
const limpar = () => { for (const p of [livro.esquerda, livro.direita]) p.classList.remove('recebendo') }

/** Item de painel: clicar põe na página ativa; arrastar põe onde soltar. */
export function itemDePainel(no, fabricar, { escrever = false, clicar } = {}) {
  arrastavel(no, {
    imagem: () => { const c = no.cloneNode(true); c.style.width = `${Math.min(150, no.offsetWidth)}px`; return c },
    mover: destacar,
    soltar(x, y) {
      limpar()
      const p = livro.aberto && !livro.ocupado && pontoNaPagina(x, y)
      if (!p) return
      adicionar(em(fabricar(), p.x, p.y), p.paginaId); recolherNoCelular()
    },
    async clicar() {
      if (clicar?.()) return
      if (livro.ocupado) return
      if (!livro.aberto) await abrir()
      // Cada novo elemento cai um pouco ao lado do anterior.
      const n = paginaAtiva().elementos.length % 5
      const el = em(fabricar(), LARGURA / 2 + n * 16 - 30, ALTURA * .4 + n * 18)
      adicionar(el); recolherNoCelular()
      if (escrever) editarTexto(el.id)
    },
  })
}
export function escolherArquivos(varios, aoEscolher) {
  const i = criar('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif', multiple: varios })
  i.style.display = 'none'; document.body.append(i)
  i.onchange = () => { const f = [...i.files]; i.remove(); if (f.length) aoEscolher(f) }
  i.oncancel = () => i.remove()
  i.click()
}
