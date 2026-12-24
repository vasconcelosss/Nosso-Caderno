import { expect } from '@playwright/test'

export const pronto = (p) => p.waitForSelector('body:not(.carregando) .livro', { timeout: 30000 })
export const estado = (p) => p.evaluate(() => structuredClone(window.__caderno.caderno()))
export const parado = (p) => p.waitForFunction(() => !window.__caderno.livro.ocupado && !document.querySelector('.virando'))
export async function abrir(p, url = '/') {
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET/.test(m.text())) erros.push(m.text()) })
  p._erros = erros
  await p.goto(url); await pronto(p); await folhear(p)
}
export async function folhear(p) { await p.click('.capa-frente'); await parado(p); await quieto(p) }
export const painel = async (p, n) => { if (!(await p.locator(`.painel.aberto .painel-${n}`).count())) await p.click(`[data-painel=${n}]`); await quieto(p) }
/** Espera painel e câmera pararem de se mexer. */
export const quieto = async (p) => { await p.waitForTimeout(120); await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)) }
export const ir = async (p, b) => { await p.click(b); await parado(p); await p.waitForTimeout(100) }

/** Coordenada da página (600×800) → tela */
export async function ponto(p, lado, x, y) {
  const r = await p.locator(`.livro > .pagina.${lado}`).boundingBox()
  return [r.x + (x / 600) * r.width, r.y + (y / 800) * r.height]
}
export async function arrastar(p, alvo, [x, y], passos = 8) {
  await alvo.scrollIntoViewIfNeeded(); const r = await alvo.boundingBox()
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down()
  await p.mouse.move(x, y, { steps: passos }); await p.mouse.up(); await p.waitForTimeout(80)
}
export const vivo = (p, id) => p.locator(`.livro > .pagina .elemento[data-id="${id}"]`)
export const ultimo = async (p, i) => (await estado(p)).paginas[i].elementos.at(-1)
export const salvo = (p) => expect(p.locator('#situacao')).toHaveAttribute('data-estado', 'salvo', { timeout: 20000 })
export const semErros = (p) => expect(p._erros).toEqual([])

/** Monta uma página com foto, texto e adesivo já mexidos; usada nos testes de salvamento. */
export async function montarPagina(p) {
  await painel(p, 'fotos')
  await arrastar(p, p.locator('.foto-galeria').nth(4), await ponto(p, 'direita', 330, 420))
  const foto = await ultimo(p, 1)
  await arrastar(p, p.locator('.selecao .girar'), await ponto(p, 'direita', 480, 300))
  await arrastar(p, p.locator('.selecao .tamanho[data-hx="1"][data-hy="1"]'), await ponto(p, 'direita', 500, 640))
  await painel(p, 'textos')
  await p.locator('.modelo-texto').nth(2).click()
  await p.keyboard.type('Oi, meu bem! Ação, coração ♡'); await p.keyboard.press('Escape')
  await painel(p, 'adesivos')
  await arrastar(p, p.locator('.adesivo-item[title="Borboleta"]'), await ponto(p, 'esquerda', 450, 120))
  await painel(p, 'fundos'); await p.click('.papel-item[data-papel=quadriculado]')
  return foto.id
}
