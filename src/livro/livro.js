// O caderno na tela: páginas abertas, navegação, câmera e gestos de virar.
import { caderno, aoMudar, alterar } from '../estado/caderno.js'
import { LARGURA, ALTURA, paginaEmBranco } from '../estado/modelos.js'
import { criarPagina, atualizarPagina, desenharPagina, imagensProntas } from './pagina.js'
import { criarFolha } from './virada.js'
import { criarCapa } from './capa.js'

const MARGEM = 16 // quanto a capa sobra em volta das páginas
const TEMPO = 1050

export const livro = {
  no: null, esquerda: null, direita: null,
  par: 0,            // 0 = páginas 1 e 2, 1 = páginas 3 e 4…
  ativa: 0,          // índice da página que recebe novos elementos
  aberto: false, ocupado: false, escala: 1, umaPagina: false,
}
const ouvintes = new Set()
export const aoNavegar = (fn) => ouvintes.add(fn)
const avisar = () => ouvintes.forEach((f) => f())
let palco, camera, capa
let antesDeVirar = () => {}
export const antesDaVirada = (fn) => { antesDeVirar = fn }

const total = () => caderno().paginas.length
export const pares = () => Math.max(1, Math.ceil(total() / 2))
export const paginaAtiva = () => caderno().paginas[livro.ativa]

export function montarLivro(onde) {
  palco = onde
  palco.innerHTML = `<div class="camera"><div class="livro">
    <div class="capa-fundo"></div><div class="miolo miolo-e"></div><div class="miolo miolo-d"></div>
    <div class="lombada"></div></div></div>`
  camera = palco.firstChild; livro.no = camera.firstChild
  livro.esquerda = criarPagina(); livro.direita = criarPagina()
  livro.esquerda.classList.add('esquerda'); livro.direita.classList.add('direita')
  livro.no.insertBefore(livro.esquerda, livro.no.querySelector('.lombada'))
  livro.no.insertBefore(livro.direita, livro.no.querySelector('.lombada'))
  for (const [classe, sentido, rotulo] of [['canto-e', -1, 'Voltar uma página'], ['canto-d', 1, 'Avançar uma página']]) {
    const c = document.createElement('div')
    c.className = `canto ${classe}`; c.title = rotulo
    c.addEventListener('pointerdown', (e) => puxarCanto(e, sentido))
    livro.no.append(c)
  }
  capa = criarCapa(livro.no)
  capa.frente.addEventListener('click', abrir)
  capa.frente.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir() } })
  capa.mostrarEm(0)
  livro.no.classList.add('fechado')
  new ResizeObserver(() => { camera.classList.add('ligeira'); enquadrar() }).observe(palco)
  camera.addEventListener('transitionend', () => camera.classList.remove('ligeira'))
  gestoDeArrastar()
  aoMudar((motivo) => {
    if (motivo === 'carregou') { livro.par = Math.min(livro.par, pares() - 1); livro.ativa = livro.par * 2 }
    ajustarLimites(); desenhar(); avisar()
  })
  // O primeiro enquadramento é imediato; só os seguintes deslizam.
  camera.style.transition = 'none'; desenhar(); enquadrar(); void camera.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => { camera.style.transition = '' })); avisar()
}

function ajustarLimites() {
  livro.par = Math.min(Math.max(0, livro.par), pares() - 1)
  if (Math.floor(livro.ativa / 2) !== livro.par || livro.ativa >= total()) livro.ativa = Math.min(livro.par * 2, total() - 1)
}

/** Redesenha as duas páginas abertas (reaproveitando o que não mudou). */
export function desenhar() {
  if (!livro.no || !caderno()) return
  capa.atualizar(caderno())
  if (livro.ocupado) return
  const i = livro.par * 2, ps = caderno().paginas
  atualizarPagina(livro.esquerda, ps[i], i); atualizarPagina(livro.direita, ps[i + 1], i + 1)
  if (!livro.aberto) capa.colarPagina(desenharPagina(ps[0], 0))
  marcarAtiva()
}
function marcarAtiva() {
  livro.esquerda.classList.toggle('ativa', livro.ativa % 2 === 0); livro.direita.classList.toggle('ativa', livro.ativa % 2 === 1)
  // Bloco de folhas: mais grosso do lado que tem mais páginas.
  livro.no.style.setProperty('--grossura-e', `${2 + Math.min(9, livro.par * 2)}px`)
  livro.no.style.setProperty('--grossura-d', `${2 + Math.min(9, (pares() - 1 - livro.par) * 2)}px`)
}
export function ativar(indice, mover = true) {
  if (indice >= total() || indice < 0) return
  const mudou = livro.ativa !== indice
  livro.ativa = indice; marcarAtiva()
  if (mover && livro.umaPagina) enquadrar()
  if (mudou) avisar()
}

/** Câmera: encaixa o caderno na tela. No celular em pé, foca uma página por vez. */
export function enquadrar() {
  const w = palco.clientWidth, h = palco.clientHeight
  if (!w || !h) return
  const alto = ALTURA + MARGEM * 2, dupla = LARGURA * 2 + MARGEM * 2 + 12
  const cabeDuas = Math.min(w / dupla, h / alto), cabeUma = Math.min(w / (LARGURA + MARGEM + 10), h / alto)
  livro.umaPagina = w < 700 && cabeUma > cabeDuas * 1.25
  livro.escala = livro.umaPagina ? cabeUma : cabeDuas
  let centro = LARGURA
  if (!livro.aberto) { centro = LARGURA * 1.5 + MARGEM / 2; livro.escala = Math.min(cabeUma, h / alto) * .94 } else if (livro.umaPagina) centro = livro.ativa % 2 ? LARGURA * 1.5 + MARGEM / 2 : LARGURA / 2 - MARGEM / 2
  livro.no.classList.toggle('uma-pagina', livro.umaPagina)
  camera.style.transform = `translate(${w / 2 - centro * livro.escala}px, ${(h - ALTURA * livro.escala) / 2}px) scale(${livro.escala})`
  palco.style.setProperty('--inv', 1 / livro.escala)
}

// ───── abrir e fechar ─────
export async function abrir() {
  if (livro.aberto || livro.ocupado) return
  livro.par = 0; livro.ativa = 0; desenhar()
  livro.ocupado = true; livro.no.classList.add('virando')
  livro.aberto = true; livro.no.classList.remove('fechado'); livro.no.classList.add('abrindo'); enquadrar()
  await capa.animar(0, 1)
  capa.visivel(false); livro.ocupado = false; livro.no.classList.remove('virando', 'abrindo')
  desenhar(); avisar()
}
export async function fechar() {
  if (!livro.aberto || livro.ocupado) return
  antesDeVirar()
  if (livro.par > 0) await irPara(0)
  capa.colarPagina(desenharPagina(caderno().paginas[0], 0))
  livro.ocupado = true; livro.no.classList.add('virando', 'abrindo'); capa.visivel(true); capa.mostrarEm(1)
  livro.aberto = false; enquadrar(); avisar()
  await capa.animar(1, 0)
  livro.no.classList.remove('virando', 'abrindo'); livro.no.classList.add('fechado')
  livro.ocupado = false; desenhar(); avisar()
}

// ───── virar ─────
/** Prepara a folha entre o par atual e o par `destino`. */
async function prepararFolha(destino) {
  antesDeVirar()
  livro.ocupado = true; livro.no.classList.add('virando')
  const sentido = destino > livro.par ? 1 : -1, ps = caderno().paginas
  const a = Math.min(destino, livro.par), b = Math.max(destino, livro.par)
  const frente = desenharPagina(ps[a * 2 + 1], a * 2 + 1), verso = desenharPagina(ps[b * 2], b * 2)
  frente.classList.add('direita'); verso.classList.add('esquerda')
  await imagensProntas([frente, verso, livro.esquerda, livro.direita])
  const folha = criarFolha(livro.no, frente, verso, sentido)
  folha.mostrarEm(sentido > 0 ? 0 : 1)
  // Debaixo da folha já fica a página que vai aparecer.
  if (sentido > 0) atualizarPagina(livro.direita, ps[b * 2 + 1], b * 2 + 1)
  else atualizarPagina(livro.esquerda, ps[a * 2], a * 2)
  return { folha, sentido }
}
function terminar(folha, par, ativa) {
  livro.par = par; livro.ativa = Math.min(ativa ?? par * 2, total() - 1); livro.ocupado = false
  desenhar(); folha.remover(); livro.no.classList.remove('virando'); enquadrar(); avisar()
}

export async function irPara(par, ativa) {
  par = Math.min(Math.max(0, par), pares() - 1)
  if (!livro.aberto) await abrir()
  if (livro.ocupado) return
  if (par === livro.par) { if (ativa != null) ativar(ativa); return }
  const { folha, sentido } = await prepararFolha(par)
  // No celular a câmera acompanha a folha até o outro lado.
  if (livro.umaPagina) { livro.ativa = ativa ?? (sentido > 0 ? par * 2 : par * 2 + 1); enquadrar() }
  await folha.animar(sentido > 0 ? 0 : 1, sentido > 0 ? 1 : 0, TEMPO)
  terminar(folha, par, ativa ?? (livro.umaPagina && sentido < 0 ? par * 2 + 1 : par * 2))
}
export const irParaPagina = (i) => irPara(Math.floor(i / 2), i)
/** Vai direto, sem animação (usado por desfazer/refazer). */
export function pularPara(i) {
  if (livro.ocupado || i == null) return
  livro.par = Math.floor(i / 2); livro.ativa = i; desenhar(); enquadrar(); avisar()
}

export const noFim = () => (livro.umaPagina ? livro.ativa >= total() - 1 : livro.par >= pares() - 1)
export async function avancar() {
  if (!livro.aberto) return abrir()
  if (livro.ocupado) return
  if (livro.umaPagina && livro.ativa % 2 === 0 && livro.ativa + 1 < total()) return ativar(livro.ativa + 1)
  if (livro.par < pares() - 1) return irPara(livro.par + 1)
}
export async function voltar() {
  if (!livro.aberto || livro.ocupado) return
  if (livro.umaPagina && livro.ativa % 2 === 1) return ativar(livro.ativa - 1)
  return livro.par > 0 ? irPara(livro.par - 1) : fechar()
}
/** Acrescenta folhas inteiras no fim, para esquerda e direita continuarem casadas. */
export function acrescentar() {
  const i = total()
  alterar((c) => { for (let n = 2 + (c.paginas.length % 2); n; n--) c.paginas.push(paginaEmBranco(c, c.paginas.length)) })
  return i
}
/** No fim do caderno, "avançar" cria mais duas folhas em branco (como já era antes). */
export async function avancarOuCriar() {
  if (livro.ocupado) return
  if (!livro.aberto || !noFim()) return avancar()
  acrescentar()
  await irPara(pares() - 1)
}

// ───── puxar o canto da folha com o dedo ou o mouse ─────
async function puxarCanto(e, sentido) {
  if (livro.ocupado || !livro.aberto || e.button) return
  e.preventDefault(); e.stopPropagation()
  const destino = livro.par + sentido
  if (destino < 0) return void fechar()
  if (destino >= pares()) return void avancarOuCriar()
  const x0 = e.clientX; let x = x0, solto = false, mexeu = false
  const mover = (ev) => { if (ev.pointerId !== e.pointerId) return; x = ev.clientX; if (Math.abs(x - x0) > 6) mexeu = true; atualizar?.() }
  const soltar = (ev) => { if (ev.pointerId !== e.pointerId) return; solto = true; removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar); concluir?.() }
  let atualizar = null, concluir = null
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar)

  const { folha } = await prepararFolha(destino)
  const deslocado = () => (x - x0) / livro.escala
  const progresso = () => {
    const ponta = Math.min(1, Math.max(-1, sentido > 0 ? 1 + deslocado() / LARGURA : -1 + deslocado() / LARGURA))
    return Math.acos(ponta) / Math.PI
  }
  let p = sentido > 0 ? 0 : 1
  atualizar = () => { p = progresso(); folha.mostrarEm(p) }
  const fim = async () => {
    const inicio = sentido > 0 ? 0 : 1, alvo = 1 - inicio
    const vira = !mexeu || Math.abs(p - inicio) > .3
    const ate = vira ? alvo : inicio
    if (vira && livro.umaPagina) { livro.ativa = sentido > 0 ? destino * 2 : destino * 2 + 1; enquadrar() }
    await folha.animar(p, ate, Math.max(260, TEMPO * Math.abs(ate - p)))
    if (vira) terminar(folha, destino, livro.umaPagina && sentido < 0 ? destino * 2 + 1 : destino * 2)
    else terminar(folha, livro.par, livro.ativa)
  }
  if (solto) return fim()
  if (mexeu) atualizar()
  concluir = fim
}

// ───── deslizar com o dedo numa área vazia vira a página ─────
function gestoDeArrastar() {
  let inicio = null
  palco.addEventListener('pointerdown', (e) => {
    inicio = e.pointerType !== 'mouse' && e.isPrimary && !e.target.closest('.elemento, .selecao, .canto') ? { x: e.clientX, y: e.clientY } : null
  })
  palco.addEventListener('pointerup', (e) => {
    if (!inicio) return
    const dx = e.clientX - inicio.x, dy = e.clientY - inicio.y; inicio = null
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0) avancar(); else voltar()
  })
  palco.addEventListener('pointercancel', () => { inicio = null })
}

/** Ponto da tela → página e coordenadas dentro dela. */
export function pontoNaPagina(cx, cy) {
  for (const no of [livro.esquerda, livro.direita]) {
    if (!no.dataset.pagina) continue
    const r = no.getBoundingClientRect()
    if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return { paginaId: no.dataset.pagina, x: ((cx - r.left) / r.width) * LARGURA, y: ((cy - r.top) / r.height) * ALTURA }
  }
  return null
}
export const noDoElemento = (id) => livro.no?.querySelector(`:scope > .pagina .elemento[data-id="${id}"]`)
