import { uri } from './svg.js'
import creme from '../texturas/creme.webp'
import envelhecido from '../texturas/envelhecido.webp'
import rosa from '../texturas/rosa.webp'
import kraft from '../texturas/kraft.webp'
import algodao from '../texturas/algodao.webp'
import texturizado from '../texturas/texturizado.webp'
import aquarela from '../texturas/aquarela.webp'

const TEXTURAS = { creme, envelhecido, rosa, kraft, algodao, texturizado, aquarela }
const ladrilho = (w, h, miolo) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${miolo}</svg>`)
const florzinha = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-6" rx="3.6" ry="5" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="2.6" fill="#d1a955"/></g>`
const coracao = (x, y, s, a, c) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 9C-9 2 -11 -3 -9 -7 -6 -11 -1 -9 0 -4 1 -9 6 -11 9 -7 11 -3 9 2 0 9Z" fill="${c}"/>`
const raminho = (x, y, a, c) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="${c}"><path d="M0 0Q14 -3 30 0" stroke="${c}" stroke-width="1" fill="none"/>${[4, 11, 18, 25].map((k, i) => `<ellipse cx="${k + 2}" cy="${i % 2 ? 3.6 : -5}" rx="5" ry="2.2" transform="rotate(${i % 2 ? 32 : -36} ${k} 0)"/>`).join('')}</g>`

const linhas = ladrilho(600, 32, '<path d="M0 31.5H600" stroke="#9a7f86" stroke-opacity=".38"/>')
const margem = ladrilho(600, 800, '<path d="M62.5 0V800" stroke="#b0525c" stroke-opacity=".4"/>')
const grade = ladrilho(25, 25, '<path d="M24.5 0V25M0 24.5H25" stroke="#8d7a70" stroke-opacity=".26" fill="none"/>')

/** id → aparência. `camadas` são desenhadas sobre a textura de papel. */
export const PAPEIS = [
  { id: 'creme', nome: 'Creme', textura: 'creme' },
  { id: 'envelhecido', nome: 'Envelhecido', textura: 'envelhecido' },
  { id: 'rosa', nome: 'Rosa', textura: 'rosa' },
  { id: 'pautado', nome: 'Pautado', textura: 'creme', camadas: [margem, linhas] },
  { id: 'quadriculado', nome: 'Quadriculado', textura: 'algodao', camadas: [grade] },
  { id: 'texturizado', nome: 'Texturizado', textura: 'texturizado' },
  { id: 'algodao', nome: 'Algodão', textura: 'algodao' },
  { id: 'kraft', nome: 'Kraft', textura: 'kraft' },
  { id: 'aquarela', nome: 'Aquarela', textura: 'aquarela' },
  { id: 'florido', nome: 'Florzinhas', textura: 'creme', camadas: [ladrilho(120, 120, florzinha(24, 26, 1, '#dba9a4') + florzinha(84, 82, 1.15, '#c98b8b') + florzinha(94, 20, .6, '#e6c4b4') + florzinha(30, 92, .65, '#e6c4b4') + raminho(44, 54, -24, '#a9b397'))] },
  { id: 'coracoes', nome: 'Coraçõezinhos', textura: 'rosa', camadas: [ladrilho(80, 80, coracao(20, 22, .75, -12, '#c4767a66') + coracao(60, 60, .9, 10, '#b0525c55') + coracao(58, 16, .4, 0, '#fff8') + coracao(18, 62, .45, 14, '#fff8'))] },
  { id: 'poa', nome: 'Poá', textura: 'creme', camadas: [ladrilho(40, 40, '<circle cx="10" cy="10" r="3.4" fill="#c98b8b" fill-opacity=".5"/><circle cx="30" cy="30" r="3.4" fill="#c98b8b" fill-opacity=".5"/>')] },
  { id: 'listrado', nome: 'Listras', textura: 'algodao', camadas: [ladrilho(40, 40, '<rect width="20" height="40" fill="#d9a5a0" fill-opacity=".26"/>')] },
  { id: 'vichy', nome: 'Xadrez vichy', textura: 'algodao', camadas: [ladrilho(40, 40, '<rect width="20" height="40" fill="#b0525c" fill-opacity=".17"/><rect width="40" height="20" fill="#b0525c" fill-opacity=".17"/>')] },
  { id: 'botanico', nome: 'Raminhos', textura: 'texturizado', camadas: [ladrilho(140, 140, raminho(16, 34, 28, '#a9b397') + raminho(96, 40, 118, '#bfae8d') + raminho(30, 112, -38, '#bfae8d') + raminho(92, 110, 12, '#a9b397'))] },
]
const porId = new Map(PAPEIS.map((p) => [p.id, p]))

export const CORES_PAPEL = [null, '#f6dcd6', '#f3e2c4', '#e6d2bd', '#dfe3d3', '#dbe2e6', '#e9dcea', '#e7c1bd', '#b97b7b', '#8d4550']

/** Aplica textura + estampa + tinta de fundo num elemento. */
export function aplicarPapel(no, papelId, cor) {
  const p = porId.get(papelId) || PAPEIS[0]
  const camadas = p.camadas || []
  no.style.backgroundImage = [...camadas, TEXTURAS[p.textura]].map((u) => `url("${u}")`).join(',')
  no.style.backgroundSize = [...camadas.map(() => 'auto'), '100% 100%'].join(',')
  no.style.backgroundPosition = '0 0'
  no.style.backgroundColor = cor || '#fbf3e4'
  no.style.backgroundBlendMode = [...camadas.map(() => 'multiply'), cor ? 'multiply' : 'normal'].join(',')
}

export function precarregarTexturas() {
  for (const u of Object.values(TEXTURAS)) new Image().src = u
}
