import { criar, itemDePainel } from './comum.js'
import { caderno } from '../estado/caderno.js'
import { papelReal } from '../estado/modelos.js'
import { livro, abrir, paginaAtiva } from '../livro/livro.js'
import { escreverNasLinhas } from '../editor/convite.js'
import { recolherNoCelular } from '../ui/paineis.js'
import { novoTexto } from '../estado/modelos.js'
import { vestirBilhete } from '../biblioteca/bilhetes.js'
import { pilha } from '../biblioteca/fontes.js'

export const titulo = 'Textos e bilhetes'
const AQUI = 'Escreva aqui…'
const MODELOS = [
  ['Título', () => novoTexto({ conteudo: AQUI, largura: 400, altura: 76 }, { tamanho: 56, fonte: 'Dancing Script', cor: '#7b2d3b', alinhamento: 'center' })],
  ['Texto à mão', () => novoTexto({ conteudo: AQUI, largura: 300, altura: 46 })],
  ['Bilhete rasgado', () => novoTexto({ conteudo: AQUI, largura: 320, altura: 170, rotacao: -2 }, { papel: 'rasgado-creme', fonte: 'Homemade Apple', tamanho: 22 })],
  ['Bilhete rosa', () => novoTexto({ conteudo: AQUI, largura: 270, altura: 200, rotacao: 3 }, { papel: 'rasgado-rosa', fonte: 'Reenie Beanie', tamanho: 36, cor: '#7b2d3b', alinhamento: 'center' })],
  ['Recado kraft', () => novoTexto({ conteudo: AQUI, largura: 280, altura: 130, rotacao: -1.5 }, { papel: 'rasgado-kraft', fonte: 'Special Elite', tamanho: 20 })],
  ['Folha de caderno', () => novoTexto({ conteudo: AQUI, largura: 380, altura: 330, rotacao: 1 }, { papel: 'folha-pautada', fonte: 'Nothing You Could Do', tamanho: 21, cor: '#3f5468' })],
  ['Carta', () => novoTexto({ conteudo: AQUI, largura: 480, altura: 640 }, { papel: 'carta', fonte: 'La Belle Aurore', tamanho: 26 })],
]

export function montar(corpo) {
  corpo.append(criar('p', { className: 'dica', textContent: 'Clique para colocar na página ou arraste até o lugar. Para reescrever, dê dois cliques no texto.' }))
  if (papelReal(caderno())) {
    const b = criar('button', { type: 'button', className: 'botao principal largo nas-linhas', textContent: 'Escrever nas linhas da página' })
    b.onclick = async () => { if (livro.ocupado) return; if (!livro.aberto) await abrir(); recolherNoCelular(); escreverNasLinhas(paginaAtiva()) }
    corpo.append(b)
  }
  for (const [nome, fabricar] of MODELOS) {
    const el = fabricar(), e = el.estilos
    const fundo = criar('div', { className: 'bilhete-fundo' }), nomeNo = criar('span', { textContent: nome })
    const b = criar('button', { type: 'button', className: 'modelo-texto' }, fundo, nomeNo)
    Object.assign(nomeNo.style, { fontFamily: pilha(e.fonte), color: e.cor, fontSize: `${Math.min(32, e.tamanho * 1.05)}px` })
    vestirBilhete(fundo, e.papel, 236, e.papel === 'nenhum' ? 56 : 84, 7)
    b.classList.toggle('sem-papel', e.papel === 'nenhum')
    itemDePainel(b, fabricar, { escrever: true }); corpo.append(b)
  }
}
