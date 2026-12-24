// Selecionar, mover, redimensionar e girar elementos.
import { achar, alterar, aoMudar, caderno } from '../estado/caderno.js'
import { LARGURA, ALTURA, uuid } from '../estado/modelos.js'
import { livro, ativar, noDoElemento, antesDaVirada, aoNavegar } from '../livro/livro.js'
import { atualizarElemento, posicionar } from '../livro/pagina.js'
import { assentar } from './linhas.js'
import { lerCarta } from '../ui/carta.js'
import { editarTexto, pararEdicao, podeEscrever, ajustarAltura } from './texto.js'

let atual = null
const ouvintes = new Set()
export const aoSelecionar = (fn) => ouvintes.add(fn)
export const selecionado = () => (atual ? achar(atual) : null)

const caixa = document.createElement('div')
caixa.className = 'selecao'
caixa.innerHTML = `<div class="haste"></div><button class="alca girar" data-acao="girar" aria-label="Girar"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.2-5.1M17 3v4.4h-4.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<button class="alca excluir" data-acao="excluir" aria-label="Excluir"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></button>`
  + [[-1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => `<span class="alca tamanho ${x && y ? 'quina' : 'lado'}" data-hx="${x}" data-hy="${y}" style="left:${(x + 1) * 50}%;top:${(y + 1) * 50}%"></span>`).join('')

export function selecionar(id) {
  if (atual !== id) pararEdicao()
  const mudou = atual !== id
  atual = id && achar(id) ? id : null
  desenharCaixa()
  if (mudou) ouvintes.forEach((f) => f())
}

function desenharCaixa() {
  const s = selecionado(); const no = s && noDoElemento(s.el.id)
  if (!no || livro.ocupado) { caixa.remove(); return }
  const pagina = no.closest('.pagina')
  if (caixa.parentNode !== pagina) pagina.append(caixa)
  posicionar(caixa, s.el)
  caixa.dataset.tipo = s.el.tipo
  caixa.classList.toggle('so-proporcional', ['adesivo', 'decoracao'].includes(s.el.tipo) && !no.classList.contains('fita'))
  // As quinas viram o cursor junto com a rotação.
  caixa.style.setProperty('--giro', `${s.el.rotacao}deg`)
}

/** Muda um elemento e redesenha; devolve o elemento já alterado. */
export function mudarElemento(id, fn, grupo) {
  alterar(() => { const s = achar(id); if (s) fn(s.el, s.pagina) }, { grupo })
  if (achar(id)?.el.tipo === 'texto') ajustarAltura(id, grupo)
}
export function excluirSelecionado() {
  const s = selecionado(); if (!s) return
  selecionar(null)
  alterar(() => { s.pagina.elementos.splice(s.indice, 1) })
}
export function duplicarSelecionado() {
  const s = selecionado(); if (!s) return
  const copia = structuredClone(s.el)
  copia.id = uuid(); copia.x = Math.min(LARGURA - 40, copia.x + 24); copia.y = Math.min(ALTURA - 40, copia.y + 24)
  alterar(() => { s.pagina.elementos.splice(s.indice + 1, 0, copia) })
  selecionar(copia.id)
}
/** passo: 1 / -1 sobe ou desce uma camada; Infinity / -Infinity vai ao extremo. */
export function mudarCamada(passo) {
  const s = selecionado(); if (!s) return
  const lista = s.pagina.elementos, para = Math.min(lista.length - 1, Math.max(0, s.indice + passo))
  if (para === s.indice) return
  alterar(() => { lista.splice(para, 0, ...lista.splice(s.indice, 1)) })
}
export function adicionar(el, paginaId = caderno().paginas[livro.ativa].id) {
  alterar((c) => { c.paginas.find((p) => p.id === paginaId).elementos.push(el) })
  ativar(caderno().paginas.findIndex((p) => p.id === paginaId))
  if (el.tipo === 'texto') ajustarAltura(el.id, null)
  selecionar(el.id)
}

const giraPonto = (x, y, graus) => { const r = (graus * Math.PI) / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)] }
const arred = (v) => Math.round(v * 100) / 100

/** Acompanha um gesto; mexe só no DOM e grava no fim (um único "desfazer"). */
function gesto(e, passo, fim) {
  const x0 = e.clientX, y0 = e.clientY; let mexeu = false
  const mover = (ev) => {
    if (ev.pointerId !== e.pointerId) return
    const dx = ev.clientX - x0, dy = ev.clientY - y0
    if (!mexeu && Math.hypot(dx, dy) < (ev.pointerType === 'touch' ? 7 : 3)) return
    mexeu = true; passo(dx / livro.escala, dy / livro.escala, ev)
  }
  const soltar = (ev) => {
    if (ev.pointerId !== e.pointerId) return
    removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar)
    fim(mexeu)
  }
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar)
}

function moverElemento(e, id, jaEstava) {
  const noLacre = !!e.target.closest('.abrir-carta')
  const { el, pagina } = achar(id); const t = structuredClone(el); const no = noDoElemento(id), noPagina = no.closest('.pagina')
  const esquerda = noPagina === livro.esquerda; const vizinha = (esquerda ? livro.direita : livro.esquerda).dataset.pagina
  const minX = !esquerda && vizinha ? -LARGURA : 0, maxX = esquerda && vizinha ? LARGURA * 2 : LARGURA
  gesto(e, (dx, dy) => {
    noPagina.classList.add('arrastando')
    // O centro nunca sai do papel, para o elemento não se perder.
    const cx = Math.min(maxX, Math.max(minX, el.x + dx + el.largura / 2)), cy = Math.min(ALTURA, Math.max(0, el.y + dy + el.altura / 2))
    t.x = arred(cx - el.largura / 2); t.y = arred(cy - el.altura / 2)
    posicionar(no, t); posicionar(caixa, t)
  }, (mexeu) => {
    noPagina.classList.remove('arrastando')
    if (!mexeu && noLacre) return lerCarta(id)
    if (!mexeu) { if (jaEstava && podeEscrever(el) && e.pointerType !== 'mouse') editarTexto(id); return }
    const cx = t.x + t.largura / 2
    const troca = vizinha && (esquerda ? cx > LARGURA : cx < 0)
    alterar((c) => {
      const s = achar(id); if (!s) return
      s.el.y = t.y; s.el.x = troca ? arred(t.x + (esquerda ? -LARGURA : LARGURA)) : t.x
      if (troca) { s.pagina.elementos.splice(s.indice, 1); c.paginas.find((p) => p.id === vizinha).elementos.push(s.el) }
      assentar(s.el, troca ? c.paginas.find((p) => p.id === vizinha) : s.pagina)
    })
    if (troca) ativar(caderno().paginas.findIndex((p) => p.id === vizinha)); else ativar(caderno().paginas.indexOf(pagina))
    desenharCaixa()
  })
}

function redimensionar(e, id, hx, hy) {
  const { el } = achar(id); const t = structuredClone(el); const no = noDoElemento(id)
  const quina = hx && hy, MIN = 22
  const proporcional = (ev) => quina && (el.tipo !== 'texto') !== ev.shiftKey
  gesto(e, (dx, dy, ev) => {
    const [lx, ly] = giraPonto(dx, dy, -el.rotacao)
    let w = Math.max(MIN, el.largura + hx * lx), h = Math.max(MIN, el.altura + hy * ly)
    if (proporcional(ev)) {
      const k = Math.max(MIN / Math.min(el.largura, el.altura), Math.max(w / el.largura, h / el.altura))
      w = el.largura * k; h = el.altura * k
    }
    w = Math.min(w, LARGURA * 2); h = Math.min(h, ALTURA * 1.5)
    // A quina oposta fica parada, mesmo com o elemento girado.
    const [cx, cy] = giraPonto((hx * (w - el.largura)) / 2, (hy * (h - el.altura)) / 2, el.rotacao)
    t.largura = arred(w); t.altura = arred(h)
    t.x = arred(el.x + el.largura / 2 + cx - w / 2); t.y = arred(el.y + el.altura / 2 + cy - h / 2)
    atualizarElemento(no, t); posicionar(caixa, t)
  }, (mexeu) => {
    if (!mexeu) return
    mudarElemento(id, (x, p) => { Object.assign(x, { x: t.x, y: t.y, largura: t.largura, altura: t.altura }); assentar(x, p) })
    desenharCaixa()
  })
}

function girar(e, id) {
  const { el } = achar(id); const t = structuredClone(el); const no = noDoElemento(id)
  const r = no.closest('.pagina').getBoundingClientRect()
  const cx = r.left + (el.x + el.largura / 2) * livro.escala, cy = r.top + (el.y + el.altura / 2) * livro.escala
  const angulo = (ev) => (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI
  const inicio = angulo(e) - el.rotacao
  gesto(e, (_, __, ev) => {
    let a = angulo(ev) - inicio
    a = ((((a + 180) % 360) + 360) % 360) - 180
    const reto = Math.round(a / 45) * 45
    if (ev.shiftKey) a = Math.round(a / 15) * 15; else if (Math.abs(a - reto) < 3) a = reto
    t.rotacao = Math.round(a * 10) / 10
    posicionar(no, t); posicionar(caixa, t)
  }, (mexeu) => { if (mexeu) mudarElemento(id, (x) => { x.rotacao = t.rotacao }); desenharCaixa() })
}

export function montarSelecao(palco) {
  palco.addEventListener('pointerdown', (e) => {
    if (livro.ocupado || !livro.aberto || e.button) return
    const alca = e.target.closest('.alca')
    if (alca && atual) {
      e.preventDefault(); e.stopPropagation(); pararEdicao()
      if (alca.dataset.acao === 'girar') girar(e, atual)
      else if (!alca.dataset.acao) redimensionar(e, atual, +alca.dataset.hx, +alca.dataset.hy)
      return
    }
    const no = e.target.closest('.elemento')
    if (no?.classList.contains('editando')) return
    if (no) {
      e.preventDefault(); document.activeElement?.blur?.()
      const jaEstava = atual === no.dataset.id
      selecionar(no.dataset.id); moverElemento(e, no.dataset.id, jaEstava)
      return
    }
    const pagina = e.target.closest('.pagina')
    selecionar(null)
    if (pagina?.dataset.pagina) ativar(caderno().paginas.findIndex((p) => p.id === pagina.dataset.pagina), false)
  })
  caixa.querySelector('.excluir').addEventListener('click', excluirSelecionado)
  palco.addEventListener('dblclick', (e) => {
    const no = e.target.closest('.elemento'); const s = no && achar(no.dataset.id)
    if (s?.el.estilos.cartas?.length && !e.target.closest('.abrir-carta')) return void lerCarta(s.el.id)
    if (s && podeEscrever(s.el)) { selecionar(s.el.id); editarTexto(s.el.id) }
  })
  antesDaVirada(() => selecionar(null))
  aoNavegar(desenharCaixa)
  aoMudar(() => { if (atual && !achar(atual)) selecionar(null); else desenharCaixa(); if (atual) ouvintes.forEach((f) => f()) })
}
