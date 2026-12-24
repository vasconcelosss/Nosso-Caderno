// Editor contra um Supabase de verdade (Auth, banco, RLS e Storage).
import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { abrir, estado, painel, vivo, salvo, montarPagina, pronto, folhear, ultimo } from './apoio.js'

const { url, anon } = JSON.parse(fs.readFileSync(new URL('./supabase-local/chaves.json', import.meta.url)))
async function conta() {
  const c = createClient(url, anon, { auth: { persistSession: false } }); const email = `t${crypto.randomUUID()}@teste.local`
  const { data } = await c.auth.signUp({ email, password: 'senha-de-teste' }); return { c, email, id: data.user.id }
}
async function entrar(p, email, senha = 'senha-de-teste') { await p.waitForSelector('.entrada'); await p.fill('[name=email]', email); await p.fill('[name=senha]', senha); await p.click('.entrada .botao') }
async function abrirNaNuvem(p, email) { await p.goto('/'); await entrar(p, email); await pronto(p); await salvo(p) }
const semVolateis = (c) => ({ ...c, arquivos: [...c.arquivos].sort((a, b) => (a.id < b.id ? -1 : 1)) })
const linhas = async (c, t) => (await c.from(t).select('*')).data
const contagem = async (c) => ({ cadernos: (await linhas(c, 'cadernos')).length, paginas: (await linhas(c, 'paginas')).length, elementos: (await linhas(c, 'elementos')).length, arquivos: (await linhas(c, 'arquivos')).length })

test('senha errada não entra; certa salva tudo e aparece em outro aparelho', async ({ page: p, browser, baseURL }) => {
  const u = await conta()
  await p.goto('/'); await entrar(p, u.email, 'errada!!'); await expect(p.locator('.entrada-erro')).toHaveText('E-mail ou senha não conferem.')
  await entrar(p, u.email); await pronto(p); await salvo(p); await folhear(p)
  const foto = await montarPagina(p); await expect(p.locator('#situacao')).toHaveText('Salvando…'); await salvo(p); await expect(p.locator('#situacao')).toHaveText('Salvo na nuvem')
  const aqui = await estado(p)
  expect(await contagem(u.c)).toEqual({ cadernos: 1, paginas: 4, elementos: aqui.paginas.flatMap((x) => x.elementos).length, arquivos: 34 })
  expect((await u.c.storage.from('fotografias').list(`${u.id}/${aqui.id}`, { limit: 100 })).data).toHaveLength(34)
  const linha = (await linhas(u.c, 'elementos')).find((e) => e.id === foto); expect(linha.imagem_url).toContain(`/fotografias/${u.id}/`); expect(JSON.stringify(linha)).not.toContain('data:image')

  // Outro aparelho: navegador limpo, sem acesso à pasta fotos/.
  const outro = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } }); const q = await outro.newPage(); await q.route('**/fotos/**', (r) => r.abort())
  await abrirNaNuvem(q, u.email); expect(semVolateis(await estado(q))).toEqual(semVolateis(aqui)); await folhear(q)
  await expect.poll(() => vivo(q, foto).locator('.foto-giro img').evaluate((i) => i.naturalWidth), { timeout: 15000 }).toBeGreaterThan(1000)

  // Muda lá, volta aqui: atualiza sozinho.
  await painel(q, 'ajustes'); await q.fill('.campo input >> nth=0', 'Mudei lá'); await expect(q.locator('#situacao')).toHaveText('Salvando…'); await salvo(q)
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await expect.poll(async () => (await estado(p)).nome).toBe('Mudei lá')
  await outro.close()
})

test('sem internet guarda aqui e envia quando voltar, sem duplicar', async ({ page: p, context }) => {
  const u = await conta(); await abrirNaNuvem(p, u.email); await folhear(p); const antes = await contagem(u.c)
  await context.route(`${url}/**`, (r) => r.abort())
  await painel(p, 'textos'); await p.locator('.modelo-texto').nth(1).click(); await p.keyboard.type('escrito no avião'); await p.keyboard.press('Escape')
  await expect(p.locator('#situacao')).toHaveAttribute('data-estado', 'offline'); expect(await contagem(u.c)).toEqual(antes)
  await p.reload(); await pronto(p); expect((await ultimo(p, 0)).conteudo).toBe('escrito no avião')
  await context.unroute(`${url}/**`); await p.evaluate(() => dispatchEvent(new Event('online'))); await salvo(p)
  expect(await contagem(u.c)).toEqual({ ...antes, elementos: antes.elementos + 1 }); expect((await linhas(u.c, 'elementos')).some((e) => e.conteudo === 'escrito no avião')).toBe(true)
})

test('resposta perdida no caminho não duplica nem trava', async ({ page: p }) => {
  const u = await conta(); await abrirNaNuvem(p, u.email); await folhear(p); const antes = await contagem(u.c); let perdeu = false
  await p.route('**/rpc/salvar_caderno', async (r) => { if (perdeu) return r.continue(); perdeu = true; await r.fetch(); await r.abort() })
  await painel(p, 'adesivos'); await p.click('.adesivo-item[title="Laço"]')
  await expect.poll(async () => (await contagem(u.c)).elementos).toBe(antes.elementos + 1)
  await p.waitForTimeout(4500); expect(await p.locator('dialog').count(), 'não pode perguntar sobre conflito com ela mesma').toBe(0); await salvo(p)
  expect(await contagem(u.c)).toEqual({ ...antes, elementos: antes.elementos + 1 })
})

test('dois aparelhos ao mesmo tempo: pergunta qual versão manter', async ({ page: p, browser, baseURL }) => {
  const u = await conta(); await abrirNaNuvem(p, u.email); await folhear(p)
  const outro = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } }); const q = await outro.newPage(); await abrirNaNuvem(q, u.email); await folhear(q)
  const nome = async (x, t) => { await painel(x, 'ajustes'); await x.fill('.campo input >> nth=0', t) }
  await nome(p, 'versão A'); await p.waitForTimeout(300); await salvo(p); await nome(q, 'versão B'); await expect(q.locator('dialog')).toContainText('outro aparelho')
  await q.click('dialog button:has-text("A deste aparelho")'); await expect.poll(async () => (await linhas(u.c, 'cadernos'))[0].nome).toBe('versão B'); await salvo(q)
  await nome(p, 'versão C'); await expect(p.locator('dialog')).toBeVisible(); await p.click('dialog button:has-text("A da nuvem")'); await expect.poll(async () => (await estado(p)).nome).toBe('versão B'); await outro.close()
})

test('excluir foto da galeria apaga do Storage; desfazer traz de volta', async ({ page: p }) => {
  const u = await conta(); await abrirNaNuvem(p, u.email); await folhear(p); await painel(p, 'fotos'); const id = (await estado(p)).id
  const n = async () => (await u.c.storage.from('fotografias').list(`${u.id}/${id}`, { limit: 100 })).data.length
  const f = p.locator('.foto-galeria').first(); await f.hover(); await f.locator('.tirar').click(); await p.click('dialog .perigo')
  await expect.poll(n).toBe(33); expect((await linhas(u.c, 'arquivos'))).toHaveLength(33)
  await p.click('#desfazer'); await expect.poll(n).toBe(34); await salvo(p); expect((await linhas(u.c, 'arquivos'))).toHaveLength(34)
})

test('uma foto recusada pelo servidor não impede de salvar o resto', async ({ page: p }) => {
  const u = await conta(); await abrirNaNuvem(p, u.email); await folhear(p); await painel(p, 'fotos')
  await p.route('**/storage/v1/object/fotografias/**', (r) => (r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 413, contentType: 'application/json', body: '{"statusCode":"413","message":"grande demais"}' })))
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.painel-corpo .botao.principal')]); await fc.setFiles({ name: 'nova.jpeg', mimeType: 'image/jpeg', buffer: fs.readFileSync('fotos/9.jpeg') })
  await p.locator('.foto-galeria').first().click(); await painel(p, 'ajustes'); await p.fill('.campo input >> nth=0', 'mesmo assim')
  await expect(p.locator('#situacao')).toHaveAttribute('data-estado', 'erro'); await expect.poll(async () => (await linhas(u.c, 'cadernos'))[0].nome).toBe('mesmo assim')
  await p.unroute('**/storage/v1/object/fotografias/**'); await p.click('#salvar'); await salvo(p); expect((await linhas(u.c, 'arquivos'))).toHaveLength(35)
})

test('caderno feito antes de conectar o Supabase vai inteiro para a conta', async ({ page: p }) => {
  const u = await conta(); await p.goto('/'); await p.waitForSelector('.entrada')
  const [c, pg, el] = [0, 1, 2].map(() => crypto.randomUUID())
  await p.evaluate(({ c, pg, el }) => new Promise((ok) => { const r = indexedDB.open('caderno-scrapbook', 1); r.onupgradeneeded = () => { r.result.createObjectStore('estados'); r.result.createObjectStore('imagens') }; r.onsuccess = () => { const t = r.result.transaction('estados', 'readwrite'); t.objectStore('estados').put({ tocado: true, linhas: null, revisao: 0, quando: Date.now(), estado: { id: c, nome: 'Feito antes', configuracoes: {}, arquivos: [], paginas: [{ id: pg, fundo: { papel: 'rosa' }, elementos: [{ id: el, tipo: 'texto', conteudo: 'já estava aqui', x: 10, y: 20, largura: 200, altura: 60, rotacao: 0, estilos: { fonte: 'Caveat', tamanho: 30, papel: 'nenhum' } }] }] } }, 'local'); t.oncomplete = () => { r.result.close(); ok() } } }), { c, pg, el })
  await entrar(p, u.email); await pronto(p); await salvo(p)
  expect((await linhas(u.c, 'cadernos'))[0]).toMatchObject({ id: c, nome: 'Feito antes' }); expect((await linhas(u.c, 'elementos')).map((e) => e.conteudo)).toEqual(['já estava aqui']); expect(await linhas(u.c, 'arquivos')).toHaveLength(34)
})
