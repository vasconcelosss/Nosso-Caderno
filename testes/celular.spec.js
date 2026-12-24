import { test, expect, devices } from '@playwright/test'
import { estado, pronto, parado, vivo, semErros } from './apoio.js'
const { defaultBrowserType, ...pixel } = devices['Pixel 7']
test.use(pixel)

async function toque(cdp, pontos, pausa = 0) {
  const t = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y]) => ({ x, y })) })
  await t('touchStart', [pontos[0]]); if (pausa) await new Promise((r) => setTimeout(r, pausa))
  for (const q of pontos.slice(1)) { await t('touchMove', [q]); await new Promise((r) => setTimeout(r, 25)) }
  await t('touchEnd', [])
}
const reta = ([a, b], [c, d], n = 8) => Array.from({ length: n + 1 }, (_, i) => [a + ((c - a) * i) / n, b + ((d - b) * i) / n])

test('no celular: abre, desliza, põe foto, move e escreve', async ({ page: p, context }, info) => {
  const erros = []; p._erros = erros; p.on('pageerror', (e) => erros.push(e.message))
  await p.goto('/'); await pronto(p); const cdp = await context.newCDPSession(p)
  await p.screenshot({ path: info.outputPath('capa.png') })
  await p.tap('.capa-frente'); await parado(p); await p.waitForTimeout(900)
  await expect(p.locator('#contador')).toHaveText('página 1 de 4')
  const meio = async (y = .5) => { const r = await p.locator('#palco').boundingBox(); return { d: [r.x + r.width * .9, r.y + r.height * y], e: [r.x + r.width * .1, r.y + r.height * y] } }
  const { d, e } = await meio(.8)
  await toque(cdp, reta(d, e)); await p.waitForTimeout(900); await expect(p.locator('#contador')).toHaveText('página 2 de 4')
  await toque(cdp, reta(d, e)); await parado(p); await p.waitForTimeout(900); await expect(p.locator('#contador')).toHaveText('página 3 de 4')
  await p.tap('[data-painel=fotos]'); await p.waitForTimeout(400); await p.screenshot({ path: info.outputPath('painel.png') })
  await p.locator('.foto-galeria').nth(3).tap(); await p.waitForTimeout(400)
  let f = (await estado(p)).paginas[2].elementos.at(-1); expect(f.tipo).toBe('fotografia'); await expect(p.locator('.painel.aberto')).toHaveCount(0)
  let r = await vivo(p, f.id).boundingBox(); const c = [r.x + r.width / 2, r.y + r.height / 2]
  await toque(cdp, reta(c, [c[0] + 20, c[1] + 90])); let g = (await estado(p)).paginas[2].elementos.at(-1); expect(g.y).toBeGreaterThan(f.y + 80)
  await p.screenshot({ path: info.outputPath('foto.png') })
  r = await p.locator('.selecao .tamanho[data-hx="1"][data-hy="1"]').boundingBox(); await toque(cdp, reta([r.x + 8, r.y + 8], [r.x + 40, r.y + 50])); expect((await estado(p)).paginas[2].elementos.at(-1).largura).toBeGreaterThan(g.largura + 20)
  // Segurar e arrastar da galeria até um lugar da página.
  await p.tap('[data-painel=adesivos]'); await p.waitForTimeout(450); r = await p.locator('.adesivo-item').first().boundingBox(); const alvo = await meio(.25)
  await toque(cdp, reta([r.x + r.width / 2, r.y + r.height / 2], [alvo.e[0] + 60, alvo.e[1]]), 350); await p.waitForTimeout(200)
  expect((await estado(p)).paginas[2].elementos.at(-1).conteudo).toBe('coracao-aquarela')
  await p.tap('[data-painel=textos]'); await p.waitForTimeout(400); await p.locator('.modelo-texto').nth(2).tap(); await p.keyboard.type('do celular'); await p.waitForTimeout(150); await p.screenshot({ path: info.outputPath('texto.png') })
  expect((await estado(p)).paginas[2].elementos.at(-1).conteudo).toBe('do celular'); semErros(p)
})
