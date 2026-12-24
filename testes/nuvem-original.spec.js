// O caderno de papel vai inteiro para o Supabase e volta em outro aparelho.
import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { estado, vivo, salvo, pronto, folhear, parado } from './apoio.js'

const { url, anon } = JSON.parse(fs.readFileSync(new URL('./supabase-local/chaves.json', import.meta.url)))
const m = JSON.parse(fs.readFileSync('caderno-original/montagem.json', 'utf8'))
test('sobe com capa e cartas, e outro aparelho lê tudo da nuvem', async ({ page: p, browser, baseURL }) => {
  const c = createClient(url, anon, { auth: { persistSession: false } }), email = `t${crypto.randomUUID()}@teste.local`; await c.auth.signUp({ email, password: 'senha-de-teste' })
  const entrar = async (x) => { await x.goto('/'); await x.waitForSelector('.entrada'); await x.fill('[name=email]', email); await x.fill('[name=senha]', 'senha-de-teste'); await x.click('.entrada .botao'); await pronto(x); await salvo(x) }
  await entrar(p); const aqui = await estado(p)
  expect((await c.from('arquivos').select('id')).data).toHaveLength(34 + Object.keys(m.arquivos).length); expect((await c.from('elementos').select('id')).data).toHaveLength(m.paginas.flatMap((x) => x.elementos).length)
  const outro = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } }), q = await outro.newPage()
  await q.route(/\/(fotos|caderno-original)\//, (r) => r.abort()); await entrar(q); const la = await estado(q)
  expect(la.paginas).toEqual(aqui.paginas); expect(la.configuracoes).toEqual(aqui.configuracoes)
  await expect.poll(() => q.locator('.capa-imagem').evaluate((i) => i.naturalWidth), { timeout: 15000 }).toBe(1200)
  await folhear(q); const i = la.paginas.findIndex((x) => x.elementos.some((e) => e.estilos.cartas)); await q.evaluate((n) => window.__caderno.pularPara(n), i); await parado(q)
  await vivo(q, la.paginas[i].elementos.find((e) => e.estilos.cartas).id).locator('.abrir-carta').click()
  await expect.poll(() => q.locator('.carta-folha').evaluate((x) => x.naturalWidth > 0 && x.naturalWidth === Number(x.getAttribute('width'))), { timeout: 15000 }).toBe(true); await outro.close()
})
