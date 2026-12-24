// Página em branco: escrever, pôr bilhete e pôr foto direto nela.
import { caderno } from '../estado/caderno.js'
import { novoTexto, fotoParaPagina, em } from '../estado/modelos.js'
import { livro, ativar } from '../livro/livro.js'
import { adicionar } from './selecao.js'
import { editarTexto } from './texto.js'
import { lugarNasLinhas } from './linhas.js'
import { abrirPainel } from '../ui/paineis.js'
import { avisar } from '../ui/avisos.js'
import { escolherArquivos } from '../paineis/comum.js'
import { enviarImagens } from '../paineis/fotos.js'

export function escreverNasLinhas(pagina) {
  const l = lugarNasLinhas(pagina), estilos = { tamanho: 26, cor: '#2b3a78' }
  const el = l ? novoTexto({ conteudo: 'Escreva aqui…', x: l.x, y: l.y, largura: l.largura, altura: l.altura }, { ...estilos, linhas: l.passo })
    : novoTexto({ conteudo: 'Escreva aqui…', x: 80, y: 150, largura: 440, altura: 46 }, estilos)
  adicionar(el, pagina.id); editarTexto(el.id)
}

/** Onde cada foto cai, conforme quantas vieram juntas. */
const LUGARES = [
  [[300, 400]], [[200, 330], [400, 480]], [[200, 290], [400, 405], [205, 535]], [[195, 300], [405, 320], [195, 540], [405, 560]],
  [[195, 235], [405, 250], [195, 460], [405, 475], [300, 685]], [[195, 235], [405, 250], [195, 460], [405, 475], [205, 685], [405, 695]],
]
export async function porFotos(paginaId) {
  escolherArquivos(true, async (f) => {
    const todas = await enviarImagens(f), fotos = todas.slice(0, LUGARES.length)
    if (!caderno().paginas.some((p) => p.id === paginaId)) return
    fotos.forEach((a, i) => { const [x, y] = LUGARES[fotos.length - 1][i]; adicionar(em(fotoParaPagina(caderno(), a), x, y), paginaId) })
    if (todas.length > fotos.length) avisar(`Coloquei ${fotos.length} nesta página. As outras estão no painel Fotos.`)
  })
}

export function montarConvite(palco) {
  palco.addEventListener('click', (e) => {
    const b = e.target.closest('.pagina-convite button'); if (!b || livro.ocupado) return
    const id = b.closest('.pagina').dataset.pagina, i = caderno().paginas.findIndex((p) => p.id === id); if (i < 0) return
    ativar(i)
    if (b.dataset.faz === 'escrever') escreverNasLinhas(caderno().paginas[i])
    else if (b.dataset.faz === 'bilhete') abrirPainel('textos')
    else porFotos(id)
  })
}
