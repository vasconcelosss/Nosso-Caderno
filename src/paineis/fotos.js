import { criar, itemDePainel, escolherArquivos } from './comum.js'
import { ICONES } from '../ui/icones.js'
import { avisar, confirmar } from '../ui/avisos.js'
import { caderno, alterar, usosDoArquivo, achar } from '../estado/caderno.js'
import { fotoParaPagina, borda, DO_ORIGINAL } from '../estado/modelos.js'
import { importar, mostrar } from '../dados/arquivos.js'
import { mudarElemento } from '../editor/selecao.js'
import { recolherNoCelular } from '../ui/paineis.js'

export const titulo = 'Galeria de fotos'
let trocando = null

/** Importa arquivos do aparelho para a galeria; devolve os registros. */
export async function enviarImagens(arquivos, tipo = 'fotografia') {
  const novos = []
  for (const f of arquivos) {
    const igual = caderno().arquivos.find((a) => a.tipo === tipo && a.nome === f.name && a.tamanho === f.size)
    if (igual) { novos.push(igual); continue }
    try { novos.push(await importar(f, tipo)) } catch (e) { avisar(e.message, 'erro') }
  }
  const ineditos = novos.filter((a) => !caderno().arquivos.includes(a))
  if (ineditos.length) alterar((c) => { c.arquivos.unshift(...ineditos) }, { historico: false })
  return novos
}

function trocar(arq) {
  const alvo = trocando; trocando = null
  if (!alvo || !achar(alvo)) return
  mudarElemento(alvo, (el) => {
    // Mantém a largura e o lugar; a altura acompanha a proporção da foto nova.
    const b = borda(el), w = el.largura - b[1] - b[3], cy = el.y + el.altura / 2
    el.arquivoId = arq.id; Object.assign(el.estilos, { zoom: 1, posX: 50, posY: 50, giro: 0 })
    if (el.estilos.mesmoFormato) return
    el.altura = Math.round((w * arq.altura) / arq.largura + b[0] + b[2]); el.y = cy - el.altura / 2
  })
  recolherNoCelular()
}

export function montar(corpo, { trocar: alvo } = {}) {
  trocando = alvo || null
  const enviar = criar('button', { type: 'button', className: 'botao principal largo' }); enviar.innerHTML = `${ICONES.enviar} Enviar fotos`
  enviar.onclick = () => escolherArquivos(true, async (f) => {
    enviar.disabled = true; const novas = await enviarImagens(f); enviar.disabled = false
    if (trocando && novas[0]) trocar(novas[0]); else if (novas.length) avisar(novas.length === 1 ? 'Foto guardada na galeria.' : `${novas.length} fotos guardadas na galeria.`)
  })
  corpo.append(enviar, criar('p', { className: 'dica' }), criar('div', { className: 'galeria' }))
  atualizar(corpo)
}

export function atualizar(corpo) {
  // As cartas ficam dentro dos envelopes, não soltas na galeria.
  const fotos = caderno().arquivos.filter((a) => a.tipo === 'fotografia' && !a.origem?.startsWith(`${DO_ORIGINAL}carta-`))
  corpo.querySelector('.dica').textContent = trocando ? 'Escolha a foto que vai entrar no lugar da selecionada.' : fotos.length ? 'Arraste para a página ou clique para colocar. A mesma foto pode ser usada quantas vezes quiser.' : 'Nenhuma foto ainda. Envie as suas para começar.'
  const grade = corpo.querySelector('.galeria'); const antes = new Map([...grade.children].map((n) => [n.dataset.arquivo, n]))
  fotos.forEach((a, i) => {
    let n = antes.get(a.id); antes.delete(a.id)
    if (!n) {
      const img = criar('img', { alt: `Foto ${a.nome}`, draggable: false })
      const x = criar('button', { type: 'button', className: 'tirar', title: 'Excluir da galeria' }); x.innerHTML = ICONES.fechar; x.dataset.naoArrasta = ''; x.setAttribute('aria-label', `Excluir ${a.nome} da galeria`)
      x.onclick = () => excluir(a)
      n = criar('div', { className: 'foto-galeria', tabIndex: 0, role: 'button' }, img, criar('span', { className: 'usos' }), x)
      n.dataset.arquivo = a.id; n.title = a.nome; mostrar(img, a.id, 'mini')
      itemDePainel(n, () => fotoParaPagina(caderno(), a), { clicar: () => { if (!trocando) return false; trocar(a); return true } })
      n.onkeydown = (e) => { if (e.key === 'Enter' && e.target === n) n.click() }
    }
    const usos = usosDoArquivo(a.id); const marca = n.querySelector('.usos')
    marca.hidden = !usos; marca.textContent = usos > 1 ? `${usos}×` : '✓'; marca.title = 'Já está no caderno'
    if (grade.children[i] !== n) grade.insertBefore(n, grade.children[i] || null)
  })
  antes.forEach((n) => n.remove())
}

export async function excluir(a) {
  const usos = usosDoArquivo(a.id)
  const ok = await confirmar('Excluir da galeria?', usos ? `“${a.nome}” aparece em ${usos} ${usos === 1 ? 'lugar' : 'lugares'} do caderno e também vai sair de lá.` : `“${a.nome}” vai sair da galeria.`, 'Excluir')
  if (!ok) return
  alterar((c) => {
    c.arquivos = c.arquivos.filter((x) => x.id !== a.id)
    if (c.configuracoes.capaArquivo === a.id) c.configuracoes.capaArquivo = null
    for (const p of c.paginas) {
      p.elementos = p.elementos.filter((e) => e.arquivoId !== a.id)
      for (const e of p.elementos) if (e.estilos.cartas?.includes(a.id)) e.estilos.cartas = e.estilos.cartas.filter((x) => x !== a.id)
      if (p.fundo.arquivoId === a.id) p.fundo = { ...p.fundo, tipo: 'papel', arquivoId: null }
    }
  })
  avisar('Excluída. Use desfazer se foi sem querer.')
}
