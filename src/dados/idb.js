// Cache local (IndexedDB): estado do caderno e cópias das imagens.
const ESTADOS = 'estados', IMAGENS = 'imagens'
let aberto

function abrir() {
  aberto ||= new Promise((ok, erro) => {
    const r = indexedDB.open('caderno-scrapbook', 1)
    r.onupgradeneeded = () => { r.result.createObjectStore(ESTADOS); r.result.createObjectStore(IMAGENS) }
    r.onsuccess = () => { r.result.onclose = () => { aberto = null }; ok(r.result) }
    r.onerror = () => { aberto = null; erro(r.error) }
  })
  return aberto
}
async function usar(loja, modo, fn) {
  const db = await abrir()
  return new Promise((ok, erro) => {
    const tx = db.transaction(loja, modo); const r = fn(tx.objectStore(loja))
    tx.oncomplete = () => ok(r?.result); tx.onerror = tx.onabort = () => erro(tx.error || new Error('Falha ao gravar neste aparelho'))
  })
}
export const lerEstado = (chave) => usar(ESTADOS, 'readonly', (s) => s.get(chave))
export const gravarEstado = (chave, v) => usar(ESTADOS, 'readwrite', (s) => s.put(v, chave))
export const apagarEstado = (chave) => usar(ESTADOS, 'readwrite', (s) => s.delete(chave))
export const todosEstados = () => usar(ESTADOS, 'readonly', (s) => s.getAll())
export const lerImagem = (id) => usar(IMAGENS, 'readonly', (s) => s.get(id))
export const gravarImagem = (id, v) => usar(IMAGENS, 'readwrite', (s) => s.put(v, id))
export const apagarImagem = (id) => usar(IMAGENS, 'readwrite', (s) => s.delete(id))
export const idsDeImagens = () => usar(IMAGENS, 'readonly', (s) => s.getAllKeys())
