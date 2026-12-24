// Barrinha que aparece ao selecionar um elemento, com as opções daquele tipo.
import { ICONES } from './icones.js'
import { selecionado, aoSelecionar, mudarElemento, excluirSelecionado, duplicarSelecionado, mudarCamada } from '../editor/selecao.js'
import { editarTexto, podeEscrever } from '../editor/texto.js'
import { FONTES, CORES_TINTA, pilha } from '../biblioteca/fontes.js'
import { BILHETES, bilhete } from '../biblioteca/bilhetes.js'
import { CORES_ADESIVO } from '../biblioteca/adesivos.js'
import { MOLDURAS, borda } from '../estado/modelos.js'
import { abrirPainel } from './paineis.js'
import { lerCarta, guardarCarta } from './carta.js'

let barra, folha = null, tipoAtual = ''
const botao = (icone, rotulo, acao, classe = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = `ctx ${classe}`; b.innerHTML = ICONES[icone] || ''; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.onclick = (e) => acao(b, e); return b }
const comTexto = (icone, rotulo, acao) => { const b = botao(icone, rotulo, acao, 'com-texto'); b.append(rotulo); return b }
const id = () => selecionado()?.el.id
const mudar = (fn, grupo) => { const x = id(); if (x) mudarElemento(x, fn, grupo && `${grupo}:${x}`) }

function fecharFolha() { folha?.remove(); folha = null }
function abrirFolha(b, classe, montar) {
  const mesma = folha?._dono === b
  fecharFolha(); if (mesma) return
  folha = document.createElement('div'); folha.className = `ctx-folha ${classe}`; folha._dono = b
  montar(folha); barra.append(folha)
  const r = b.getBoundingClientRect(), rb = barra.getBoundingClientRect()
  folha.style.left = `${Math.min(Math.max(0, r.left - rb.left), Math.max(0, rb.width - folha.offsetWidth))}px`
}
function cores(lista, atual, escolher) {
  return (f) => {
    for (const c of lista) { const b = document.createElement('button'); b.type = 'button'; b.className = 'cor'; b.style.background = c; b.title = c; b.setAttribute('aria-label', `Cor ${c}`); b.setAttribute('aria-pressed', c === atual()); b.onclick = () => { escolher(c); f.querySelectorAll('.cor').forEach((x) => x.setAttribute('aria-pressed', x === b)) }; f.append(b) }
    const l = document.createElement('label'); l.className = 'cor livre'; l.title = 'Outra cor'
    const i = Object.assign(document.createElement('input'), { type: 'color', value: atual() || '#7b2d3b' }); i.setAttribute('aria-label', 'Outra cor')
    i.oninput = () => escolher(i.value); l.append(i); f.append(l)
  }
}
const botaoCor = (rotulo, lista, ler, escolher) => { const b = botao('', rotulo, () => abrirFolha(b, 'cores', cores(lista, ler, escolher)), 'amostra'); b._pintar = () => { b.style.setProperty('--cor', ler()) }; return b }
function deslizante(rotulo, min, max, passo, valor, mudarValor) {
  const l = document.createElement('label'); l.className = 'deslizante'
  const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step: passo }); i.value = valor
  i.oninput = () => mudarValor(+i.value); l.append(rotulo, i); return l
}

function mudarMoldura(el, nova) {
  const a = borda(el), w = el.largura - a[1] - a[3], h = el.altura - a[0] - a[2]
  el.estilos.moldura = nova
  const b = borda(el); el.largura = Math.max(20, w) + b[1] + b[3]; el.altura = Math.max(20, h) + b[0] + b[2]
}
function girarFoto(el) {
  const b = borda(el), w = el.largura - b[1] - b[3], h = el.altura - b[0] - b[2], cx = el.x + el.largura / 2, cy = el.y + el.altura / 2
  el.estilos.giro = ((el.estilos.giro || 0) + 90) % 360
  el.largura = h + b[1] + b[3]; el.altura = w + b[0] + b[2]; el.x = cx - el.largura / 2; el.y = cy - el.altura / 2
}

const MONTAR = {
  texto(el) {
    const fonte = botao('', 'Letra', () => abrirFolha(fonte, 'fontes', (f) => {
      for (const n of FONTES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.style.fontFamily = pilha(n); b.setAttribute('aria-pressed', selecionado()?.el.estilos.fonte === n); b.onclick = () => { mudar((x) => { x.estilos.fonte = n }); fecharFolha() }; f.append(b) }
    }), 'fonte')
    fonte._pintar = () => { const s = selecionado(); fonte.textContent = s.el.estilos.fonte; fonte.style.fontFamily = pilha(s.el.estilos.fonte) }
    const n = document.createElement('output'); n.className = 'numero'; n.setAttribute('aria-label', 'Tamanho da letra'); n._pintar = () => { n.textContent = selecionado().el.estilos.tamanho }
    const letra = (d) => mudar((x) => { x.estilos.tamanho = Math.min(140, Math.max(10, x.estilos.tamanho + d * (x.estilos.tamanho >= 48 ? 4 : 2))) }, 'tamanho')
    const alinhar = (v, ic, r) => { const b = botao(ic, r, () => mudar((x) => { x.estilos.alinhamento = v })); b._pintar = () => b.setAttribute('aria-pressed', selecionado().el.estilos.alinhamento === v); return b }
    const negrito = botao('', 'Negrito', () => mudar((x) => { x.estilos.negrito = !x.estilos.negrito }), 'negrito'); negrito.textContent = 'B'; negrito._pintar = () => negrito.setAttribute('aria-pressed', !!selecionado().el.estilos.negrito)
    const papel = comTexto('fundos', 'Papel', () => abrirFolha(papel, 'opcoes', (f) => {
      for (const o of BILHETES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = o.nome; b.setAttribute('aria-pressed', selecionado()?.el.estilos.papel === o.id); b.onclick = () => { mudar((x) => { const antes = bilhete(x.estilos.papel).papel, agora = o.papel; x.estilos.papel = o.id; if (!antes && agora) { x.x -= 24; x.y -= 24; x.largura += 48; x.altura += 48 } else if (antes && !agora) { x.x += 24; x.y += 24; x.largura = Math.max(60, x.largura - 48); x.altura = Math.max(30, x.altura - 48) } }); fecharFolha() }; f.append(b) }
    }))
    return [comTexto('escrever', 'Escrever', () => editarTexto(id())), fonte, botao('menos', 'Diminuir letra', () => letra(-1)), n, botao('mais', 'Aumentar letra', () => letra(1)), botaoCor('Cor da letra', CORES_TINTA, () => selecionado()?.el.estilos.cor, (c) => mudar((x) => { x.estilos.cor = c }, 'cor')), negrito, alinhar('left', 'alinhaE', 'Alinhar à esquerda'), alinhar('center', 'alinhaC', 'Centralizar'), alinhar('right', 'alinhaD', 'Alinhar à direita'), papel]
  },
  fotografia(el) {
    const moldura = comTexto('fotos', 'Moldura', () => abrirFolha(moldura, 'opcoes', (f) => {
      for (const [k, m] of Object.entries(MOLDURAS)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = m.nome; b.setAttribute('aria-pressed', selecionado()?.el.estilos.moldura === k); b.onclick = () => { mudar((x) => mudarMoldura(x, k)); fecharFolha() }; f.append(b) }
      const s = selecionado().el, l = document.createElement('label'); l.className = 'marcar'; const c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !!s.estilos.fita }); c.onchange = () => mudar((x) => { x.estilos.fita = c.checked }); l.append(c, 'Colar com fita'); f.append(l)
    }))
    const enquadrar = comTexto('enquadrar', 'Enquadrar', () => abrirFolha(enquadrar, 'ajustes', (f) => {
      const e = selecionado().el.estilos
      f.append(deslizante('Aproximar', 1, 4, .02, e.zoom || 1, (v) => mudar((x) => { x.estilos.zoom = v }, 'zoom')), deslizante('Horizontal', 0, 100, 1, e.posX ?? 50, (v) => mudar((x) => { x.estilos.posX = v }, 'posx')), deslizante('Vertical', 0, 100, 1, e.posY ?? 50, (v) => mudar((x) => { x.estilos.posY = v }, 'posy')))
    }))
    const saida = [moldura, enquadrar, botao('giro', 'Girar a foto 90°', () => mudar(girarFoto)), comTexto('trocar', 'Trocar', () => abrirPainel('fotos', { trocar: id() }))]
    if (podeEscrever(el)) saida.unshift(comTexto('escrever', 'Legenda', () => editarTexto(id())))
    return saida
  },
  adesivo(el) { return el.arquivoId ? [] : [botaoCor('Cor', CORES_ADESIVO, () => selecionado()?.el.estilos.cor, (c) => mudar((x) => { x.estilos.cor = c }, 'cor'))] },
}
MONTAR.decoracao = MONTAR.adesivo

function desenhar() {
  const s = selecionado()
  barra.classList.toggle('visivel', !!s)
  document.body.classList.toggle('tem-selecao', !!s)
  if (!s) { fecharFolha(); tipoAtual = ''; return }
  // Perto do topo da página, a barra desce para não tampar o que está sendo editado.
  barra.classList.toggle('embaixo', s.el.y < 100)
  const tipo = `${s.el.id}|${podeEscrever(s.el)}|${s.el.estilos.cartas?.length || 0}`
  if (tipo !== tipoAtual) {
    tipoAtual = tipo; fecharFolha()
    const trilho = document.createElement('div'); trilho.className = 'ctx-trilho'
    const carta = s.el.estilos.cartas?.length ? [comTexto('carta', 'Abrir carta', () => lerCarta(id()))] : s.el.tipo === 'texto' ? [] : [comTexto('carta', 'Pôr carta', () => guardarCarta(id()))]
    trilho.append(...(s.el.estilos.cartas?.length ? carta : []), ...MONTAR[s.el.tipo](s.el), ...(s.el.estilos.cartas?.length ? [] : carta), Object.assign(document.createElement('i'), { className: 'divisa' }), botao('frente', 'Trazer para a frente', () => mudarCamada(1)), botao('tras', 'Levar para trás', () => mudarCamada(-1)), botao('duplicar', 'Duplicar', duplicarSelecionado), botao('excluir', 'Excluir', excluirSelecionado, 'perigo'))
    barra.replaceChildren(trilho)
  }
  barra.querySelectorAll('*').forEach((n) => n._pintar?.())
}
export function montarContexto(no) {
  barra = no
  // Mantém o cursor no texto ao clicar na barra.
  barra.addEventListener('pointerdown', (e) => { if (!e.target.closest('input')) e.preventDefault() })
  document.addEventListener('pointerdown', (e) => { if (folha && !barra.contains(e.target)) fecharFolha() })
  aoSelecionar(desenhar)
}
