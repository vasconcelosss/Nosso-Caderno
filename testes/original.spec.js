// O caderno de papel dentro do app: capa, páginas remontadas, envelopes e cartas.
import { test, expect, devices } from '@playwright/test'
import fs from 'node:fs'
import { abrir, estado, painel, ir, ponto, arrastar, vivo, salvo, semErros, pronto, folhear, parado, quieto } from './apoio.js'

const m = JSON.parse(fs.readFileSync('caderno-original/montagem.json', 'utf8'))
const irPara = async (p, i) => { await p.evaluate((n) => window.__caderno.pularPara(n), i); await parado(p); await quieto(p) }
const carta = (p) => p.locator('dialog.carta')
const folhaVisivel = (p) => expect.poll(() => p.locator('.carta-folha').evaluate((i) => i.naturalWidth > 0 && i.naturalWidth === Number(i.getAttribute('width')))).toBe(true)

test('abre já montado, com a capa real e cada peça no seu lugar', async ({ page: p }) => {
  await p.goto('/'); await pronto(p)
  await expect.poll(() => p.locator('.capa-imagem').evaluate((i) => i.naturalWidth)).toBe(1200); await expect(p.locator('.capa-etiqueta')).toBeHidden()
  await folhear(p); await expect(p.locator('#contador')).toHaveText('páginas 1 e 2 de 30')
  const c = await estado(p), origem = new Map(c.arquivos.map((a) => [a.id, a.origem]))
  expect(c.arquivos).toHaveLength(34 + Object.keys(m.arquivos).length)
  c.paginas.forEach((pg, i) => {
    expect(origem.get(pg.fundo.arquivoId)).toBe(`caderno-original/${m.paginas[i].fundo}.webp`)
    expect(pg.elementos.map((e) => [origem.get(e.arquivoId), e.x, e.y, e.largura, e.altura, e.rotacao])).toEqual(m.paginas[i].elementos.map((e) => [`caderno-original/${e.arquivo}.webp`, e.x, e.y, e.largura, e.altura, e.rotacao]))
  })
  // Toda imagem de toda página aparece de fato.
  for (let i = 0; i < 30; i += 2) {
    await irPara(p, i)
    await expect.poll(() => p.locator('.livro > .pagina img:visible').evaluateAll((l) => l.filter((x) => !x.naturalWidth).length)).toBe(0)
  }
})

test('páginas na ordem do número das fotos, também em quem já abriu a montagem anterior', async ({ page: p }) => {
  const ordem = async () => { const c = await estado(p); return c.paginas.map((x) => c.arquivos.find((a) => a.id === x.fundo.arquivoId)?.origem.match(/-(\d+)[ed]\.webp$/)?.[1]).filter(Boolean).map(Number) }
  const certa = [2, 4, 6, 9, 12, 13, 20, 23, 24, 26, 27, 29].flatMap((n) => [n, n])
  await abrir(p); expect(await ordem()).toEqual(certa); await salvo(p); const c = await estado(p)
  // Volta para a ordem antiga, com uma edição feita, e reabre.
  const regravar = (flag) => p.evaluate(async (flag) => { const db = await new Promise((r) => { const q = indexedDB.open('caderno-scrapbook'); q.onsuccess = () => r(q.result) }); const s = db.transaction('estados', 'readwrite').objectStore('estados'); await new Promise((ok) => { s.get('local').onsuccess = (e) => { const g = e.target.result; g.tocado = true; g.quando = Date.now() + 1; g.estado.paginas.splice(14, 0, ...g.estado.paginas.splice(18, 2)); if (!flag) delete g.estado.configuracoes.ordemDasFotos; g.estado.paginas[14].elementos[0].x = 77; s.put(g, 'local').onsuccess = ok } }) }, flag)
  await regravar(false); await p.reload(); await pronto(p); expect(await ordem()).toEqual(certa)
  const d = await estado(p); expect(d.paginas.map((x) => x.id)).toEqual(c.paginas.map((x) => x.id)); expect(d.paginas[18].elementos[0].x).toBe(77)
  // Depois disso, se a pessoa mudar a ordem de propósito, fica como ela deixou.
  await salvo(p); await regravar(true); await p.reload(); await pronto(p); expect((await ordem()).slice(12, 15)).toEqual([24, 24, 20])
})

test('envelopes abrem com as cartas, sem atrapalhar mover o envelope', async ({ page: p }) => {
  await abrir(p); const c = await estado(p); let n = 0
  for (const [i, pg] of c.paginas.entries()) for (const e of pg.elementos.filter((x) => x.estilos.cartas)) {
    await irPara(p, i); await vivo(p, e.id).locator('.abrir-carta').click(); await expect(carta(p)).toBeVisible(); await folhaVisivel(p)
    for (let k = 1; k < e.estilos.cartas.length; k++) { await expect(carta(p).locator('footer span')).toHaveText(`folha ${k} de ${e.estilos.cartas.length}`); await p.keyboard.press('ArrowRight'); await folhaVisivel(p); n++ }
    n++; await p.keyboard.press('Escape'); await expect(carta(p)).toHaveCount(0)
  }
  expect(n).toBe(18); expect((await estado(p)).paginas).toEqual(c.paginas)
  const i = c.paginas.findIndex((x) => x.elementos.some((e) => e.estilos.cartas)), env = c.paginas[i].elementos.find((e) => e.estilos.cartas)
  await irPara(p, i); const [x, y] = await ponto(p, i % 2 ? 'direita' : 'esquerda', env.x + 40, env.y + 60)
  await p.mouse.dblclick(x, y); await expect(carta(p)).toBeVisible(); await p.locator('.carta-fechar').click()
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 30, y + 40, { steps: 5 }); await p.mouse.up()
  await expect(carta(p)).toHaveCount(0); const d = (await estado(p)).paginas[i].elementos.find((e) => e.id === env.id); expect(d.y).toBeGreaterThan(env.y + 30); expect(d.estilos.cartas).toEqual(env.estilos.cartas)
  await expect(p.locator('.ctx:has-text("Abrir carta")')).toBeVisible(); semErros(p)
})

test('põe e tira carta de uma foto; desfaz e continua depois de atualizar', async ({ page: p }) => {
  await abrir(p); await irPara(p, 2); const foto = (await estado(p)).paginas[2].elementos.find((e) => e.tipo === 'fotografia')
  const pega = async () => (await estado(p)).paginas[2].elementos.find((e) => e.id === foto.id).estilos.cartas
  await vivo(p, foto.id).click(); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.ctx:has-text("Pôr carta")')])
  await fc.setFiles({ name: 'bilhete.jpeg', mimeType: 'image/jpeg', buffer: fs.readFileSync('fotos/3.jpeg') }); await expect(carta(p)).toBeVisible(); await folhaVisivel(p)
  expect(await pega()).toHaveLength(1); await p.keyboard.press('Escape'); await salvo(p); await p.reload(); await pronto(p); expect(await pega()).toHaveLength(1)
  await folhear(p); await irPara(p, 2); await vivo(p, foto.id).locator('.abrir-carta').click(); await p.click('.carta-tirar'); await p.click('.bilhete-dialogo .perigo'); await expect(carta(p)).toHaveCount(0); expect(await pega()).toBeUndefined()
  await p.click('#desfazer'); expect(await pega()).toHaveLength(1); await expect(vivo(p, foto.id).locator('.abrir-carta')).toBeVisible()
})

test('página nova segue a ordem das cores; recortes e papéis ficam nos painéis', async ({ page: p }) => {
  await abrir(p); const papel = async (i) => { const c = await estado(p); return c.arquivos.find((a) => a.id === c.paginas[i].fundo.arquivoId)?.origem.slice(17, -5) }
  await irPara(p, 28); await ir(p, '#proxima'); expect((await estado(p)).paginas).toHaveLength(32); expect([await papel(30), await papel(31)]).toEqual(['papel-rosa-e', 'papel-rosa-d'])
  await ir(p, '#proxima'); expect([await papel(32), await papel(33)]).toEqual(['papel-azul-e', 'papel-azul-d'])
  await painel(p, 'adesivos'); const recortes = Object.values(m.arquivos).filter((a) => a.tipo === 'adesivo').length; await expect(p.locator('.nosso .adesivo-item')).toHaveCount(recortes)
  await arrastar(p, p.locator('.nosso .adesivo-item').nth(3), await ponto(p, 'direita', 300, 400)); expect((await estado(p)).paginas[33].elementos).toHaveLength(1)
  await painel(p, 'fundos'); await expect(p.locator('.nossos > *')).toHaveCount(Object.values(m.arquivos).filter((a) => a.tipo === 'fundo').length); await p.locator('.nossos .papel-item, .nossos button').first().click()
  await painel(p, 'fotos'); await expect(p.locator('.foto-galeria')).toHaveCount(34 + Object.entries(m.arquivos).filter(([n, a]) => a.tipo === 'fotografia' && !n.startsWith('carta-')).length)
  semErros(p)
})

test('troca entre a capa real e a de tecido', async ({ page: p }) => {
  await abrir(p); await painel(p, 'ajustes'); await p.click('.cores-capa .cor >> nth=1'); expect((await estado(p)).configuracoes.capaArquivo).toBeNull(); await expect(p.locator('.capa-item')).toHaveAttribute('aria-pressed', 'false')
  await p.click('.capa-item'); const c = await estado(p); expect(c.arquivos.find((a) => a.id === c.configuracoes.capaArquivo).origem).toBe('caderno-original/capa.webp'); await salvo(p); await p.reload(); await pronto(p); await expect(p.locator('.capa-imagem')).toBeVisible()
})

const semear = (p, tocado) => p.evaluate((tocado) => new Promise((ok) => {
  const r = indexedDB.open('caderno-scrapbook', 1); r.onupgradeneeded = () => { r.result.createObjectStore('estados'); r.result.createObjectStore('imagens') }
  r.onsuccess = () => { const t = r.result.transaction('estados', 'readwrite'), u = () => crypto.randomUUID(); t.objectStore('estados').put({ tocado, linhas: null, revisao: 0, quando: Date.now(), estado: { id: u(), nome: 'Já existia', configuracoes: { fotosImportadas: true }, arquivos: [], paginas: [{ id: u(), fundo: { papel: 'rosa' }, elementos: [{ id: u(), tipo: 'texto', conteudo: 'escrevi antes', x: 10, y: 20, largura: 200, altura: 60, rotacao: 0, estilos: {} }] }] } }, 'local'); t.oncomplete = () => { r.result.close(); ok() } }
}), tocado)
for (const tocado of [true, false]) test(`caderno da versão anterior ${tocado ? 'com coisas feitas fica como está e recebe o de papel por um botão' : 'sem uso dá lugar ao de papel'}`, async ({ page: p }) => {
  await p.route('**/vazio.html', (r) => r.fulfill({ contentType: 'text/html', body: 'x' })); await p.goto('/vazio.html'); await semear(p, tocado); await abrir(p)
  if (!tocado) return expect((await estado(p)).paginas).toHaveLength(30)
  const antes = await estado(p); expect(antes.paginas).toHaveLength(1)
  await painel(p, 'ajustes'); await p.click('.botao:has-text("Montar o nosso caderno")'); await expect(p.locator('.recado')).toContainText('Pronto!')
  const c = await estado(p); expect(c.nome).toBe('Já existia'); expect(c.paginas).toHaveLength(31); expect(c.paginas[30]).toEqual(antes.paginas[0])
  await p.click('#desfazer'); expect((await estado(p)).paginas).toEqual(antes.paginas); semErros(p)
})

test.describe('celular', () => {
  const { defaultBrowserType, ...pixel } = devices['Pixel 7']; test.use(pixel)
  test('abre o envelope com um toque, aproxima e troca de folha', async ({ page: p, context }, info) => {
    const erros = []; p._erros = erros; p.on('pageerror', (e) => erros.push(e.message))
    await p.goto('/'); await pronto(p); await p.screenshot({ path: info.outputPath('capa.png') }); await p.tap('.capa-frente'); await parado(p); await quieto(p)
    const c = await estado(p), i = c.paginas.findIndex((x) => x.elementos.some((e) => e.estilos.cartas?.length === 2)), env = c.paginas[i].elementos.find((e) => e.estilos.cartas)
    await irPara(p, i); await p.screenshot({ path: info.outputPath('pagina.png') }); await vivo(p, env.id).locator('.abrir-carta').tap(); await folhaVisivel(p); await quieto(p); await p.screenshot({ path: info.outputPath('carta.png') })
    await p.locator('.carta-folha').tap(); await expect(p.locator('.carta-mesa')).toHaveClass(/perto/); expect((await p.locator('.carta-folha').boundingBox()).width).toBeGreaterThan(800); await p.screenshot({ path: info.outputPath('perto.png') })
    await p.locator('.carta-mesa').tap(); await expect(p.locator('.carta-mesa')).not.toHaveClass(/perto/)
    const cdp = await context.newCDPSession(p), t = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l })
    await t('touchStart', [{ x: 330, y: 420 }]); for (const x of [270, 200, 120]) await t('touchMove', [{ x, y: 422 }]); await t('touchEnd', [])
    await expect(carta(p).locator('footer span')).toHaveText('folha 2 de 2'); await p.tap('.carta-fechar'); await expect(carta(p)).toHaveCount(0); semErros(p)
  })
})
