let pilha
export function avisar(texto, tipo = 'recado') {
  pilha ||= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'recados', role: 'status' }))
  if ([...pilha.children].some((n) => n.textContent === texto)) return
  const n = Object.assign(document.createElement('div'), { className: `recado ${tipo}`, textContent: texto })
  pilha.append(n)
  setTimeout(() => n.classList.add('saindo'), tipo === 'erro' ? 6500 : 3600)
  setTimeout(() => n.remove(), tipo === 'erro' ? 7000 : 4100)
}

/** Pergunta em forma de bilhete. Devolve o `valor` do botão escolhido. */
export function perguntar({ titulo, texto, opcoes, podeFechar = true }) {
  return new Promise((ok) => {
    const d = document.createElement('dialog')
    d.className = 'bilhete-dialogo'
    const h = document.createElement('h2'), p = document.createElement('p'), b = document.createElement('div')
    h.textContent = titulo; p.textContent = texto; b.className = 'botoes'
    for (const o of opcoes) {
      const bt = Object.assign(document.createElement('button'), { type: 'button', textContent: o.rotulo, className: `botao ${o.classe || ''}` })
      bt.onclick = () => { d.close(); fim(o.valor) }
      b.append(bt)
    }
    const fim = (v) => { d.remove(); ok(v) }
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (podeFechar) { d.close(); fim(null) } })
    d.append(h, p, b); document.body.append(d); d.showModal()
  })
}
export const confirmar = (titulo, texto, sim) => perguntar({ titulo, texto, opcoes: [{ rotulo: 'Cancelar', valor: false }, { rotulo: sim, valor: true, classe: 'perigo' }] })
