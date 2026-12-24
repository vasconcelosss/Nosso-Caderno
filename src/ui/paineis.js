// Painel lateral: textos, fotos, adesivos, fundos, miniaturas e o caderno.
import { ICONES } from './icones.js'
import { aoMudar } from '../estado/caderno.js'
import { aoNavegar } from '../livro/livro.js'
import * as textos from '../paineis/textos.js'
import * as fotos from '../paineis/fotos.js'
import * as adesivos from '../paineis/adesivos.js'
import * as fundos from '../paineis/fundos.js'
import * as paginas from '../paineis/paginas.js'
import * as ajustes from '../paineis/ajustes.js'

const PAINEIS = { textos, fotos, adesivos, fundos, paginas, ajustes }
let no, corpo, titulo, aberto = null

export function montarPainel(onde) {
  no = onde
  no.innerHTML = `<div class="painel-fita"></div><header><h2></h2><button type="button" class="fechar" aria-label="Fechar painel">${ICONES.fechar}</button></header><div class="painel-corpo"></div>`
  corpo = no.querySelector('.painel-corpo'); titulo = no.querySelector('h2')
  no.querySelector('.fechar').onclick = fecharPainel
  const atualizar = () => { if (aberto) PAINEIS[aberto].atualizar?.(corpo) }
  aoMudar(atualizar); aoNavegar(atualizar)
}
export function abrirPainel(nome, opcoes = {}) {
  aberto = nome; titulo.textContent = PAINEIS[nome].titulo
  corpo.replaceChildren(); corpo.className = `painel-corpo painel-${nome}`; corpo.scrollTop = 0
  PAINEIS[nome].montar(corpo, opcoes)
  no.classList.add('aberto'); document.body.classList.add('com-painel'); marcar()
}
export function fecharPainel() { aberto = null; no.classList.remove('aberto'); document.body.classList.remove('com-painel'); marcar() }
export const alternarPainel = (nome) => (aberto === nome ? fecharPainel() : abrirPainel(nome))
const marcar = () => document.querySelectorAll('[data-painel]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.painel === aberto))
/** No celular o painel cobre o caderno: some depois de escolher algo. */
export const recolherNoCelular = () => { if (innerWidth < 760) fecharPainel() }
