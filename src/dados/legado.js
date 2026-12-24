// Traz o que foi feito na primeira versão do caderno (banco "nosso-caderno-db"),
// se ela foi usada neste mesmo endereço. O banco antigo não é alterado.
import { novaPagina, novoTexto, novoAdesivo, novaFoto, cadernoInicial, LARGURA, ALTURA } from '../estado/modelos.js'
import { importar } from './arquivos.js'

function lerPaginasAntigas() {
  return new Promise((ok) => {
    const doLocal = () => { try { return JSON.parse(localStorage.getItem('scrapbook-pages')) } catch { return null } }
    const r = indexedDB.open('nosso-caderno-db')
    r.onupgradeneeded = () => r.transaction.abort() // não existia: não cria
    r.onerror = (e) => { e.preventDefault(); ok(doLocal()) }
    r.onsuccess = () => {
      const db = r.result
      if (!db.objectStoreNames.contains('state')) { db.close(); return ok(doLocal()) }
      const g = db.transaction('state').objectStore('state').get('pages')
      g.onsuccess = () => { db.close(); ok(g.result || doLocal()) }
      g.onerror = () => { db.close(); ok(doLocal()) }
    }
  })
}

const PAPEIS = [['creme'], ['rosa'], ['envelhecido'], ['creme', '#f4e7c9'], ['algodao', '#e8d6d0'], ['algodao']]
const ADESIVOS = { '♡': 'coracao-tracado', '♥': 'coracao-aquarela', '✿': 'margarida', '❀': 'rosa', '★': 'estrela', '✨': 'brilhos', '✧': 'brilhos', '🎀': 'laco', '🦋': 'borboleta', '💌': 'envelope', '☾': 'lua' }

/** `fotos`: arquivos já importados da pasta fotos/. */
export async function migrarVersaoAntiga(fotos) {
  const antigas = await lerPaginasAntigas()
  if (!Array.isArray(antigas) || !antigas.length) return null
  const c = cadernoInicial(); c.paginas = []; c.arquivos = [...fotos]
  const enviadas = new Map()
  for (const a of antigas) {
    const [papel, cor = null] = PAPEIS[a.bg] || PAPEIS[0]
    const p = novaPagina({ papel, cor })
    for (const it of a.items || []) {
      const pos = { x: (it.x / 100) * LARGURA, y: (it.y / 100) * ALTURA, rotacao: it.rot || 0 }
      if (it.type === 'text') p.elementos.push(novoTexto({ ...pos, largura: it.w || 200, altura: it.h || 60, conteudo: it.text || '' }, { tamanho: 26 }))
      else if (it.type === 'sticker' && ADESIVOS[it.text]) p.elementos.push(novoAdesivo(ADESIVOS[it.text], { ...pos, largura: it.w || 55, altura: it.w || 55 }))
      else if (it.type === 'sticker') p.elementos.push(novoTexto({ ...pos, largura: 70, altura: 60, conteudo: it.text }, { tamanho: 44 }))
      else if (it.type === 'photo') {
        let arq = fotos.find((f) => f.origem === it.src) || enviadas.get(it.src)
        if (!arq && it.src?.startsWith('data:')) {
          const blob = await (await fetch(it.src)).blob()
          arq = await importar(new File([blob], 'foto da primeira versão', { type: blob.type })).catch(() => null)
          if (arq) { enviadas.set(it.src, arq); c.arquivos.push(arq) }
        }
        if (arq) { const f = novaFoto(arq, pos); const k = (it.w || 165) / f.largura; f.largura *= k; f.altura *= k; p.elementos.push(f) }
      }
    }
    c.paginas.push(p)
  }
  return c
}
