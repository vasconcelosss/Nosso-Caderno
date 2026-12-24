// Escrever direto na página (textos, bilhetes, cartas e legendas de polaroid).
import { achar, alterar } from '../estado/caderno.js'
import { ALTURA } from '../estado/modelos.js'
import { noDoElemento } from '../livro/livro.js'
import { avisar } from '../ui/avisos.js'

const MAXIMO = ALTURA - 20
let editando = null
export const podeEscrever = (el) => el.tipo === 'texto' || (el.tipo === 'fotografia' && el.estilos.moldura === 'polaroid')
const campoDe = (no) => no?.querySelector('.texto-conteudo, .foto-legenda')

export function editarTexto(id) {
  if (editando?.id === id) return
  pararEdicao()
  const s = achar(id), no = noDoElemento(id), campo = campoDe(no)
  if (!s || !campo || !podeEscrever(s.el)) return
  no.classList.add('editando'); no.closest('.pagina').classList.add('escrevendo')
  campo.setAttribute('contenteditable', 'plaintext-only')
  if (campo.contentEditable !== 'plaintext-only') campo.setAttribute('contenteditable', 'true')
  campo.setAttribute('role', 'textbox'); campo.spellcheck = true
  const digitar = () => gravar(id, campo)
  const colar = (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')) }
  const teclas = (e) => {
    e.stopPropagation()
    if (e.key === 'Escape') { e.preventDefault(); pararEdicao() }
    if (s.el.tipo === 'fotografia' && e.key === 'Enter') { e.preventDefault(); pararEdicao() }
  }
  const sair = () => setTimeout(() => { if (editando?.id === id && document.activeElement !== campo && !document.activeElement?.closest?.('.contexto')) pararEdicao() })
  campo.addEventListener('input', digitar); campo.addEventListener('paste', colar); campo.addEventListener('keydown', teclas); campo.addEventListener('blur', sair)
  editando = { id, campo, no, soltar() { campo.removeEventListener('input', digitar); campo.removeEventListener('paste', colar); campo.removeEventListener('keydown', teclas); campo.removeEventListener('blur', sair) } }
  campo.focus()
  const sel = getSelection(), faixa = document.createRange()
  faixa.selectNodeContents(campo)
  if (campo.textContent !== 'Escreva aqui…') faixa.collapse(false)
  sel.removeAllRanges(); sel.addRange(faixa)
}

const lerCampo = (campo) => campo.innerText.replace(/\u00a0/g, ' ').replace(/\n$/, '')
function gravar(id, campo) {
  const texto = lerCampo(campo)
  alterar(() => { const s = achar(id); if (s) s.el.conteudo = texto }, { grupo: `texto:${id}` })
  if (achar(id)?.el.tipo === 'texto') ajustarAltura(id, `texto:${id}`)
}

export function pararEdicao() {
  if (!editando) return
  const { id, campo, no, soltar } = editando
  editando = null; soltar()
  const texto = lerCampo(campo), s = achar(id)
  campo.removeAttribute('contenteditable'); campo.removeAttribute('role'); campo.blur()
  no.classList.remove('editando'); no.closest('.pagina')?.classList.remove('escrevendo')
  no._conteudo = null
  if (!s) return
  if (s.el.tipo === 'texto' && !texto.trim()) alterar(() => { s.pagina.elementos.splice(s.indice, 1) }, { grupo: `texto:${id}` })
  else { alterar(() => { s.el.conteudo = texto }, { grupo: `texto:${id}` }); campo.textContent = texto }
}

/** Faz o papel crescer com o texto; numa carta enorme, diminui a letra até caber. */
export function ajustarAltura(id, grupo) {
  const s = achar(id), no = noDoElemento(id), campo = campoDe(no)
  if (!s || !campo || s.el.tipo !== 'texto') return
  const precisa = Math.ceil(campo.offsetHeight)
  if (precisa <= s.el.altura + 1) return
  if (precisa <= MAXIMO) {
    alterar(() => { s.el.altura = precisa; if (s.el.y + precisa > ALTURA) s.el.y = Math.max(0, ALTURA - precisa - 6) }, { grupo: grupo || 'altura', historico: !!grupo })
    return
  }
  let letra = s.el.estilos.tamanho
  while (letra > 9 && campo.offsetHeight > MAXIMO) { letra -= 1; campo.style.fontSize = `${letra}px`; if (campo.style.lineHeight === '32px' && letra < 18) campo.style.lineHeight = '1.18' }
  if (letra !== s.el.estilos.tamanho) avisar('A carta encheu a página, então diminuí a letra para caber.')
  alterar(() => { s.el.altura = Math.min(MAXIMO, Math.max(s.el.altura, campo.offsetHeight)); s.el.estilos.tamanho = letra; s.el.y = Math.max(0, Math.min(s.el.y, ALTURA - s.el.altura - 6)) }, { grupo: grupo || 'altura', historico: !!grupo })
}
