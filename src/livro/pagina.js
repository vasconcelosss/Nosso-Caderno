// Desenha uma página a partir dos dados. O mesmo código serve para a página
// aberta, para a folha que vira e para as miniaturas.
import { aplicarPapel } from '../biblioteca/papeis.js'
import { ICONES } from '../ui/icones.js'
import { vestirBilhete, bilhete } from '../biblioteca/bilhetes.js'
import { urlAdesivo, ADESIVOS } from '../biblioteca/adesivos.js'
import { pilha } from '../biblioteca/fontes.js'
import { mostrar } from '../dados/arquivos.js'
import { borda, DO_ORIGINAL } from '../estado/modelos.js'
import { arquivo } from '../estado/caderno.js'

const div = (classe) => { const d = document.createElement('div'); d.className = classe; return d }

const MONTAR = {
  texto(no) { const f = div('bilhete-fundo'), t = div('texto-conteudo'); no.append(f, t) },
  fotografia(no) {
    const m = div('foto-moldura'), j = div('foto-janela'), g = div('foto-giro'), img = document.createElement('img')
    img.alt = ''; img.draggable = false; g.append(img); j.append(g)
    no.append(m, j, div('foto-legenda'), div('foto-cantos'), Object.assign(document.createElement('img'), { className: 'foto-fita', alt: '', draggable: false }))
  },
  adesivo(no) { const img = document.createElement('img'); img.className = 'desenho'; img.alt = ''; img.draggable = false; img.decoding = 'sync'; no.append(img) },
}
MONTAR.decoracao = MONTAR.adesivo

// Altura em que a letra encosta na linha impressa; cada fonte tem a sua.
const regua = document.createElement('canvas').getContext('2d')
function assento(e) {
  regua.font = `${e.tamanho}px ${pilha(e.fonte)}`
  const m = regua.measureText('x'), sobe = m.fontBoundingBoxAscent ?? e.tamanho * .95, desce = m.fontBoundingBoxDescent ?? e.tamanho * .3
  return `translateY(${(e.linhas / 2 - 3 - (sobe - desce) / 2).toFixed(1)}px)`
}
// A fonte pode terminar de carregar depois do primeiro desenho.
document.fonts?.addEventListener?.('loadingdone', () => document.querySelectorAll('.texto-conteudo').forEach((t) => { if (t._linhas) t.style.transform = assento(t._linhas) }))

const PREENCHER = {
  texto(no, el) {
    const e = el.estilos, b = bilhete(e.papel), t = no.lastChild
    vestirBilhete(no.firstChild, b.id, el.largura, el.altura, e.semente)
    if (!no.classList.contains('editando') && t.textContent !== el.conteudo) t.textContent = el.conteudo
    Object.assign(t.style, { fontFamily: pilha(e.fonte), fontSize: `${e.tamanho}px`, color: e.cor, textAlign: e.alinhamento, fontWeight: e.negrito ? 700 : 400, padding: b.papel ? `26px 28px 26px ${b.esquerda || 28}px` : '4px 6px', lineHeight: b.id === 'folha-pautada' ? '32px' : 1.18 })
    t._linhas = e.linhas && !b.papel ? e : null
    if (t._linhas) Object.assign(t.style, { lineHeight: `${e.linhas}px`, padding: '0 4px' })
    t.style.transform = t._linhas ? assento(e) : ''
  },
  fotografia(no, el, variante) {
    const e = el.estilos, [c, d, b, l] = borda(el); const [moldura, janela, legenda, , fita] = no.children
    no.dataset.moldura = e.moldura
    if (e.moldura === 'rasgada') vestirBilhete(moldura, 'rasgado-creme', el.largura, el.altura, e.semente)
    else if (moldura.dataset.papel) { delete moldura.dataset.papel; moldura.replaceChildren() }
    janela.style.inset = `${c}px ${d}px ${b}px ${l}px`
    const w = Math.max(1, el.largura - l - d), h = Math.max(1, el.altura - c - b), deitada = e.giro % 180 !== 0
    const g = janela.firstChild, img = g.firstChild
    Object.assign(g.style, { width: `${deitada ? h : w}px`, height: `${deitada ? w : h}px`, transform: `translate(-50%, -50%) rotate(${e.giro || 0}deg)` })
    Object.assign(img.style, { objectPosition: `${e.posX ?? 50}% ${e.posY ?? 50}%`, transformOrigin: `${e.posX ?? 50}% ${e.posY ?? 50}%`, transform: `scale(${e.zoom || 1})` })
    mostrar(img, el.arquivoId, variante)
    legenda.hidden = e.moldura !== 'polaroid'
    if (!no.classList.contains('editando') && legenda.textContent !== el.conteudo) legenda.textContent = el.conteudo
    fita.hidden = !e.fita
    if (e.fita) fita.src = urlAdesivo('fita-lisa', e.corFita, 92, 28)
  },
  adesivo(no, el, variante) {
    if (el.arquivoId) return mostrar(no.firstChild, el.arquivoId, variante)
    const src = urlAdesivo(el.conteudo, el.estilos.cor, el.largura, el.altura)
    if (no.firstChild.getAttribute('src') !== src) no.firstChild.src = src
    no.classList.toggle('fita', !!ADESIVOS.get(el.conteudo)?.estica)
  },
}
PREENCHER.decoracao = PREENCHER.adesivo

export function posicionar(no, el) {
  Object.assign(no.style, { left: `${el.x}px`, top: `${el.y}px`, width: `${el.largura}px`, height: `${el.altura}px`, transform: `rotate(${el.rotacao}deg)` })
}

const NOMES = { texto: 'Texto', fotografia: 'Fotografia', adesivo: 'Adesivo', decoracao: 'Decoração' }
export function atualizarElemento(no, el, variante = 'exibicao') {
  posicionar(no, el)
  const conteudo = JSON.stringify([el.largura, el.altura, el.conteudo, el.arquivoId, el.estilos])
  if (no._conteudo === conteudo) return
  no._conteudo = conteudo
  PREENCHER[el.tipo](no, el, variante)
  // Envelope com carta dentro: um lacre para abrir.
  const lacre = no.querySelector('.abrir-carta'), tem = el.estilos.cartas?.length
  if (!tem) lacre?.remove()
  else if (!lacre) no.append(Object.assign(document.createElement('button'), { type: 'button', className: 'abrir-carta', textContent: 'abrir', title: 'Ler a carta' }))
}
function criarElemento(el, variante) {
  const no = div(`elemento ${el.tipo}`)
  no.dataset.id = el.id; no.setAttribute('role', 'group'); no.setAttribute('aria-label', NOMES[el.tipo])
  MONTAR[el.tipo](no); atualizarElemento(no, el, variante)
  return no
}

/** Cria o nó de uma página; use `atualizarPagina` para refletir mudanças. */
export function criarPagina(variante = 'exibicao') {
  const no = div('pagina'), papel = div('pagina-papel'), fundo = document.createElement('img'), itens = div('pagina-itens'), numero = div('pagina-numero')
  fundo.className = 'pagina-fundo'; fundo.alt = ''; fundo.draggable = false; fundo.hidden = true
  no.append(papel, fundo, itens, numero); no._variante = variante
  if (variante === 'exibicao') {
    const c = div('pagina-convite'); c.hidden = true
    c.innerHTML = [['escrever', 'escrever', 'Escrever aqui'], ['bilhete', 'texto', 'Pôr um bilhete'], ['foto', 'fotos', 'Pôr fotos']].map(([faz, icone, texto]) => `<button type="button" data-faz="${faz}">${ICONES[icone]}<span>${texto}</span></button>`).join('')
    no.append(c)
  }
  return no
}
/** Sem nada em cima (a guarda ilustrada não conta: ela já é um desenho). */
export const emBranco = (p) => !!p && !p.elementos.length && !arquivo(p.fundo.arquivoId)?.origem?.startsWith(`${DO_ORIGINAL}guarda-`)

export function atualizarPagina(no, pagina, indice) {
  const [papel, fundo, itens, numero] = no.children; const v = no._variante
  no.dataset.pagina = pagina?.id || ''
  no.classList.toggle('vazia', !pagina)
  numero.textContent = pagina ? indice + 1 : ''
  if (v === 'exibicao') no.children[4].hidden = !emBranco(pagina)
  const f = pagina?.fundo || { tipo: 'papel', papel: 'creme' }
  const chave = JSON.stringify(f)
  if (no._fundo !== chave) {
    no._fundo = chave
    aplicarPapel(papel, f.papel, f.cor)
    fundo.hidden = !(f.tipo === 'imagem' && f.arquivoId)
    if (!fundo.hidden) mostrar(fundo, f.arquivoId, v)
  }
  const existentes = new Map([...itens.children].map((n) => [n.dataset.id, n]))
  let anterior = null
  for (const el of pagina?.elementos || []) {
    let n = existentes.get(el.id)
    if (n) { existentes.delete(el.id); atualizarElemento(n, el, v) } else n = criarElemento(el, v)
    const lugar = anterior ? anterior.nextSibling : itens.firstChild
    if (n !== lugar) itens.insertBefore(n, lugar)
    anterior = n
  }
  existentes.forEach((n) => n.remove())
  if (v === 'exibicao') pagina?.elementos.forEach((el, i) => { if (el.estilos.cartas?.length) porLacre(itens.children[i], el, pagina.elementos.slice(i + 1)) })
}

/** O lacre "abrir" fica num canto do envelope que nenhum adesivo esteja cobrindo. */
const LUGARES = [[50, 86], [20, 86], [80, 86], [50, 14], [20, 14], [80, 14], [20, 50], [80, 50], [50, 50]]
// Este envelope tem um recado escrito à mão embaixo: o lacre vai para a aba.
const COM_RECADO = `${DO_ORIGINAL}envelope-5.webp`
const girado = (x, y, g) => { const r = (g * Math.PI) / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)] }
function porLacre(no, el, porCima) {
  const coberto = ([px, py]) => porCima.some((o) => [-36, 0, 36].some((folga) => {
    const [dx, dy] = girado(((px - 50) / 100) * el.largura + folga, ((py - 50) / 100) * el.altura, el.rotacao)
    const [lx, ly] = girado(el.x + el.largura / 2 + dx - o.x - o.largura / 2, el.y + el.altura / 2 + dy - o.y - o.altura / 2, -o.rotacao)
    return Math.abs(lx) < o.largura / 2 + 4 && Math.abs(ly) < o.altura / 2 + 16
  }))
  const lugares = arquivo(el.arquivoId)?.origem === COM_RECADO ? LUGARES.filter(([, y]) => y < 50) : LUGARES
  const [x, y] = lugares.find((l) => !coberto(l)) || lugares[0]
  Object.assign(no.querySelector('.abrir-carta').style, { left: `${x}%`, top: `${y}%` })
}
export function desenharPagina(pagina, indice, variante) {
  const no = criarPagina(variante); atualizarPagina(no, pagina, indice); return no
}
/** Espera as imagens ficarem prontas (no máximo `ms`) para a folha não virar em branco. */
export function imagensProntas(nos, ms = 500) {
  const imgs = nos.flatMap((n) => [...n.querySelectorAll('img')]).filter((i) => i.getAttribute('src'))
  return Promise.race([Promise.allSettled(imgs.map((i) => i.decode())), new Promise((r) => setTimeout(r, ms))])
}
