import { test, expect, chromium } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { abrir, estado, painel, ir, ponto, arrastar, vivo, ultimo, salvo, semErros, montarPagina, pronto, folhear, parado } from './apoio.js'

test('1. abre e fecha o caderno', async ({ page: p }) => {
  await p.goto('/'); await pronto(p)
  await expect(p.locator('#contador')).toHaveText('Capa')
  await folhear(p)
  await expect(p.locator('#contador')).toHaveText('páginas 1 e 2 de 4')
  await ir(p, '#anterior'); await expect(p.locator('#contador')).toHaveText('Capa'); await expect(p.locator('.capa-tampa')).toBeVisible()
  await folhear(p); await expect(p.locator('.capa-tampa')).toBeHidden()
})

test('galeria traz as 34 fotos, sem alterar os originais', async ({ page: p }) => {
  await abrir(p); await painel(p, 'fotos')
  await expect(p.locator('.foto-galeria')).toHaveCount(34)
  await expect.poll(() => p.locator('.foto-galeria img').evaluateAll((l) => l.filter((i) => i.naturalWidth > 0).length)).toBe(34)
  const tamanhos = await p.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('caderno-scrapbook'); q.onsuccess = () => r(q.result) })
    const c = window.__caderno.caderno(); const saida = {}
    for (const a of c.arquivos) saida[a.nome] = await new Promise((r) => { const q = db.transaction('imagens').objectStore('imagens').get(a.id); q.onsuccess = async () => { const h = await crypto.subtle.digest('SHA-256', await q.result.original.arrayBuffer()); r([...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('')) } })
    return saida
  })
  const { createHash } = await import('node:crypto')
  for (const [n, h] of Object.entries(tamanhos)) expect(h).toBe(createHash('sha256').update(fs.readFileSync(`fotos/${n}`)).digest('hex'))
})

test('2 e 12. vira para frente e para trás sem tirar nada do lugar', async ({ page: p }) => {
  await abrir(p); await montarPagina(p); await p.keyboard.press('Escape')
  const caixas = () => p.locator('.livro > .pagina .elemento').evaluateAll((l) => l.map((n) => { const r = n.getBoundingClientRect(); return [n.dataset.id, n.closest('.pagina').dataset.pagina, ...[r.x, r.y, r.width, r.height].map(Math.round)] }))
  const antes = await caixas(), dados = await estado(p)
  // Puxa o canto e segura no meio da virada: a folha precisa levar tudo no lugar.
  const [x, y] = await ponto(p, 'direita', 580, 780)
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 60, y, { steps: 3 })
  await p.waitForSelector('.folha')
  for (const recuo of [150, 420, 600, 800]) {
    await p.mouse.move(x - recuo, y - 20, { steps: 3 })
    const naFolha = await p.locator('.folha .face:not(.verso) .pagina').evaluateAll((l) => l.map((pg) => [...pg.querySelectorAll('.elemento')].map((n) => [n.dataset.id, n.style.left, n.style.top, n.style.width, n.style.transform])))
    const esperado = dados.paginas[1].elementos.map((e) => [e.id, `${e.x}px`, `${e.y}px`, `${e.largura}px`, `rotate(${e.rotacao}deg)`])
    expect(naFolha.length).toBeGreaterThan(7)
    for (const f of naFolha) expect(f).toEqual(esperado)
  }
  await p.mouse.up(); await parado(p)
  await expect(p.locator('#contador')).toHaveText('páginas 3 e 4 de 4')
  await p.waitForTimeout(200); await ir(p, '#anterior'); await p.waitForTimeout(900)
  expect(await caixas()).toEqual(antes)
  expect((await estado(p)).paginas).toEqual(dados.paginas)
  // Puxar pouco e soltar devolve a folha.
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 90, y, { steps: 5 }); await p.waitForTimeout(400); await p.mouse.up(); await parado(p)
  await expect(p.locator('#contador')).toHaveText('páginas 1 e 2 de 4'); expect(await caixas()).toEqual(antes)
  semErros(p)
})

test('3 e 4. cria, duplica, reordena e exclui páginas', async ({ page: p }) => {
  await abrir(p)
  await p.click('#nova'); await parado(p); expect((await estado(p)).paginas).toHaveLength(5)
  await painel(p, 'paginas')
  const mini = p.locator('.miniatura'); const ids = (await estado(p)).paginas.map((x) => x.id)
  await mini.nth(0).hover(); await mini.nth(0).locator('[title="Duplicar página"]').click(); await parado(p)
  let e = await estado(p); expect(e.paginas).toHaveLength(6); expect(e.paginas[0].id).toBe(ids[0])
  expect(e.paginas[1].elementos.map((x) => x.conteudo)).toEqual(e.paginas[0].elementos.map((x) => x.conteudo))
  expect(new Set(e.paginas.flatMap((x) => x.elementos.map((y) => y.id))).size).toBe(e.paginas.flatMap((x) => x.elementos).length)
  await mini.nth(1).hover(); await mini.nth(1).locator('[title="Excluir página"]').click(); await p.click('dialog .perigo')
  e = await estado(p); expect(e.paginas.map((x) => x.id)).toEqual(ids)
  await mini.nth(0).hover(); await mini.nth(0).locator('[title="Mover para depois"]').click()
  expect((await estado(p)).paginas.map((x) => x.id)).toEqual([ids[1], ids[0], ...ids.slice(2)])
  const r = await mini.nth(3).boundingBox(); await arrastar(p, mini.nth(0), [r.x + r.width * .9, r.y + 60])
  expect((await estado(p)).paginas.map((x) => x.id)).toEqual([ids[0], ids[2], ids[3], ids[1], ids[4]])
  await p.click('#desfazer'); expect((await estado(p)).paginas.map((x) => x.id)).toEqual([ids[1], ids[0], ...ids.slice(2)])
  await mini.nth(4).click(); await parado(p); await expect(p.locator('#contador')).toHaveText('página 5 de 5')
  await p.click('#proxima'); await parado(p); expect((await estado(p)).paginas).toHaveLength(8)
  semErros(p)
})

test('5 e 6. insere, move, gira, redimensiona, troca, emoldura e exclui foto', async ({ page: p }) => {
  await abrir(p); await painel(p, 'fotos')
  await arrastar(p, p.locator('.foto-galeria').nth(2), await ponto(p, 'direita', 300, 420))
  let f = await ultimo(p, 1); const id = f.id; expect(f.tipo).toBe('fotografia'); expect(Math.abs(f.x + f.largura / 2 - 300)).toBeLessThan(3)
  await expect.poll(() => vivo(p, id).locator('.foto-giro img').evaluate((i) => i.naturalWidth)).toBe(1200)
  await arrastar(p, vivo(p, id), await ponto(p, 'direita', 380, 480)); let g = await ultimo(p, 1); expect(Math.abs(g.x - f.x - 80)).toBeLessThan(3); expect(Math.abs(g.y - f.y - 60)).toBeLessThan(3)
  await arrastar(p, p.locator('.selecao .girar'), await ponto(p, 'direita', 560, 480)); g = await ultimo(p, 1); expect(Math.abs(g.rotacao - 90 - f.rotacao) < 6 || g.rotacao === 90).toBe(true)
  await arrastar(p, p.locator('.selecao .girar'), await ponto(p, 'direita', 440, 300)); f = await ultimo(p, 1)
  await arrastar(p, p.locator('.selecao .tamanho[data-hx="1"][data-hy="1"]'), await ponto(p, 'direita', 560, 720)); g = await ultimo(p, 1)
  expect(g.largura).toBeGreaterThan(f.largura + 20); expect(g.largura / g.altura).toBeCloseTo(f.largura / f.altura, 1)
  await p.click('.ctx:has-text("Moldura")'); await p.click('.ctx-folha button:has-text("Cantoneiras")'); expect((await ultimo(p, 1)).estilos.moldura).toBe('cantoneiras')
  await p.click('.ctx[title="Girar a foto 90°"]'); expect((await ultimo(p, 1)).estilos.giro).toBe(90)
  await p.click('.ctx:has-text("Enquadrar")'); await p.locator('.deslizante input').first().fill('2'); expect((await ultimo(p, 1)).estilos.zoom).toBe(2)
  await p.click('.ctx:has-text("Trocar")'); await p.waitForTimeout(400); await p.locator('.foto-galeria').nth(10).click()
  g = await ultimo(p, 1); const c = await estado(p); expect(g.id).toBe(id); expect(g.arquivoId).toBe(c.arquivos[10].id)
  // Passa para a outra página arrastando por cima da costura.
  await arrastar(p, vivo(p, id), await ponto(p, 'esquerda', 300, 640)); const d = await estado(p)
  expect(d.paginas[0].elementos.some((x) => x.id === id)).toBe(true); expect(d.paginas[1].elementos.some((x) => x.id === id)).toBe(false)
  await p.locator('.selecao .excluir').click(); await expect(vivo(p, id)).toHaveCount(0)
  await p.click('#desfazer'); await expect(vivo(p, id)).toHaveCount(1); await p.click('#refazer'); await expect(vivo(p, id)).toHaveCount(0)
  semErros(p)
})

test('5b. envia foto do computador e a mesma foto serve em várias páginas', async ({ page: p }) => {
  await abrir(p); await painel(p, 'fotos')
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.painel-corpo .botao.principal')])
  await fc.setFiles({ name: 'nova.jpeg', mimeType: 'image/jpeg', buffer: fs.readFileSync('fotos/7.jpeg') })
  await expect(p.locator('.foto-galeria')).toHaveCount(35)
  const nova = p.locator('.foto-galeria').first(); await arrastar(p, nova, await ponto(p, 'esquerda', 300, 600)); await arrastar(p, nova, await ponto(p, 'direita', 300, 600))
  const c = await estado(p); expect(c.paginas[0].elementos.at(-1).arquivoId).toBe(c.paginas[1].elementos.at(-1).arquivoId)
  const [f2] = await Promise.all([p.waitForEvent('filechooser'), p.click('.painel-corpo .botao.principal')])
  await f2.setFiles({ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('não é imagem') })
  await expect(p.locator('.recado.erro')).toContainText('corrompido'); await expect(p.locator('.foto-galeria')).toHaveCount(35)
  await nova.hover(); await nova.locator('.tirar').click(); await p.click('dialog .perigo'); await expect(p.locator('.foto-galeria')).toHaveCount(34)
  expect((await estado(p)).paginas[1].elementos.some((x) => x.tipo === 'fotografia')).toBe(false)
})

test('7. escreve e edita texto, bilhete e carta longa', async ({ page: p }) => {
  await abrir(p); await painel(p, 'textos')
  await p.locator('.modelo-texto').nth(1).click(); await p.keyboard.type('Meu amor,\nsegunda linha <b>assim</b>'); await p.keyboard.press('Escape')
  let t = await ultimo(p, 0); expect(t.conteudo).toBe('Meu amor,\nsegunda linha <b>assim</b>'); expect(t.altura).toBeGreaterThan(60)
  await vivo(p, t.id).dblclick(); await p.keyboard.press('ControlOrMeta+A'); await p.keyboard.type('Reescrito'); await p.keyboard.press('Escape')
  await p.click('.ctx.fonte'); await p.click('.ctx-folha button:has-text("Sacramento")'); await p.click('.ctx[title="Aumentar letra"]'); await p.click('.ctx[title="Cor da letra"]'); await p.locator('.ctx-folha .cor').nth(1).click(); await p.click('.ctx[title="Centralizar"]'); await p.click('.ctx:has-text("Papel")'); await p.click('.ctx-folha button:has-text("Rasgado rosa")')
  t = await ultimo(p, 0); expect(t.conteudo).toBe('Reescrito'); expect(t.estilos).toMatchObject({ fonte: 'Sacramento', tamanho: 32, cor: '#7b2d3b', alinhamento: 'center', papel: 'rasgado-rosa' })
  await p.locator('.modelo-texto').last().click()
  await p.evaluate(() => document.execCommand('insertText', false, 'Uma carta bem comprida, para caber tudo que eu sinto. '.repeat(70))); await p.keyboard.press('Escape')
  t = await ultimo(p, 0); expect(t.conteudo.length).toBeGreaterThan(3500); expect(t.altura).toBeLessThanOrEqual(780)
  const cabe = await vivo(p, t.id).evaluate((n) => n.querySelector('.texto-conteudo').offsetHeight <= n.offsetHeight + 1); expect(cabe).toBe(true)
  const n = (await estado(p)).paginas[0].elementos.length
  await p.locator('.modelo-texto').nth(0).click(); await p.keyboard.press('Backspace'); await p.keyboard.press('Escape'); expect((await estado(p)).paginas[0].elementos).toHaveLength(n)
  semErros(p)
})

test('8. todos os adesivos funcionam e podem ser mexidos', async ({ page: p }) => {
  await abrir(p); await painel(p, 'adesivos')
  const todos = p.locator('.grupo:not(.meus) .adesivo-item'); const n = await todos.count(); expect(n).toBeGreaterThan(50)
  await expect.poll(() => todos.locator('img').evaluateAll((l) => l.filter((i) => i.naturalWidth > 0).length)).toBe(n)
  for (const nome of ['Coração aquarela', 'Margarida', 'Estrela', 'Laço', 'Borboleta', 'Envelope com coração', 'Selo de flor', 'Fita xadrez', 'Seta', 'Xícara']) {
    await arrastar(p, p.locator(`.adesivo-item[title="${nome}"]`), await ponto(p, 'direita', 300, 400)); const a = await ultimo(p, 1); expect(a.x + a.largura / 2).toBeCloseTo(300, -1)
    await arrastar(p, vivo(p, a.id), await ponto(p, 'direita', 380, 520)); expect((await ultimo(p, 1)).x).toBeGreaterThan(a.x + 60)
    if (nome === 'Fita xadrez') { await arrastar(p, p.locator('.selecao .tamanho[data-hx="1"][data-hy="0"]'), await ponto(p, 'direita', 560, 520)); const b = await ultimo(p, 1); expect(b.largura).toBeGreaterThan(a.largura + 50); expect(b.altura).toBe(a.altura) }
    if (nome === 'Laço') { await p.click('.ctx[title="Cor"]'); await p.locator('.ctx-folha .cor').first().click(); expect((await ultimo(p, 1)).estilos.cor).toBe('#7b2d3b') }
    await p.keyboard.press('Delete'); expect((await estado(p)).paginas[1].elementos.some((x) => x.id === a.id)).toBe(false)
  }
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.meus .botao')]); await fc.setFiles({ name: 'meu.jpeg', mimeType: 'image/jpeg', buffer: fs.readFileSync('fotos/1.jpeg') })
  await p.locator('.meus .adesivo-item').click(); expect((await ultimo(p, 1)).arquivoId ?? (await ultimo(p, 0)).arquivoId).toBeTruthy()
  semErros(p)
})

test('9. fundos diferentes por página e imagem própria', async ({ page: p }) => {
  await abrir(p); await painel(p, 'fundos')
  for (const n of await p.locator('.papel-item[data-papel]').evaluateAll((l) => l.map((b) => b.dataset.papel))) { await p.click(`.papel-item[data-papel=${n}]`); expect((await estado(p)).paginas[0].fundo.papel).toBe(n) }
  await p.click('.qual-pagina button:has-text("Página 2")'); await p.click('.papel-item[data-papel=kraft]'); await p.locator('.cores-papel .cor').nth(2).click()
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.botao:has-text("Usar imagem minha")')]); await fc.setFiles({ name: 'fundo.jpeg', mimeType: 'image/jpeg', buffer: fs.readFileSync('fotos/33.jpeg') })
  await expect(p.locator('.livro > .direita .pagina-fundo')).toBeVisible()
  const c = await estado(p); expect(c.paginas[0].fundo).toMatchObject({ tipo: 'papel', papel: 'botanico' }); expect(c.paginas[1].fundo).toMatchObject({ tipo: 'imagem', papel: 'kraft' })
  await p.click('.papel-item[data-papel=rosa]'); await expect(p.locator('.livro > .direita .pagina-fundo')).toBeHidden()
  semErros(p)
})

test('10. atualizar a página mantém tudo', async ({ page: p }) => {
  await abrir(p); const id = await montarPagina(p); await salvo(p)
  const antes = await estado(p); await p.reload(); await pronto(p); expect(await estado(p)).toEqual(antes)
  await folhear(p); await expect.poll(() => vivo(p, id).locator('.foto-giro img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0)
  semErros(p)
})

test('10b. digitar e atualizar na mesma hora não perde o texto', async ({ page: p }) => {
  await abrir(p); await painel(p, 'textos'); await p.locator('.modelo-texto').nth(1).click(); await p.keyboard.type('sem apertar salvar'); await p.reload(); await pronto(p)
  expect((await ultimo(p, 0)).conteudo).toBe('sem apertar salvar')
})

test('11. fechar o navegador e abrir de novo mantém tudo', async ({ baseURL }) => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'caderno-')); const abrirNavegador = () => chromium.launchPersistentContext(pasta, { baseURL, viewport: { width: 1440, height: 900 } })
  let nav = await abrirNavegador(); let p = await nav.newPage(); await abrir(p); await montarPagina(p); await salvo(p); const antes = await estado(p); await nav.close()
  nav = await abrirNavegador(); p = await nav.newPage(); await p.goto('/'); await pronto(p); expect(await estado(p)).toEqual(antes); await nav.close(); fs.rmSync(pasta, { recursive: true })
})

test('duas abas não se atropelam e a capa é editável', async ({ context, page: p }) => {
  await abrir(p); const q = await context.newPage(); await abrir(q)
  await painel(p, 'ajustes'); await p.fill('.campo input >> nth=0', 'Nós duas'); await p.click('.cores-capa .cor >> nth=2'); await salvo(p)
  await expect.poll(async () => (await estado(q)).nome).toBe('Nós duas'); expect((await estado(q)).configuracoes.capa).toBe('#7a5540')
  semErros(p); semErros(q)
})

test('traz o que foi feito na primeira versão', async ({ page: p }) => {
  await p.route('**/vazio.html', (r) => r.fulfill({ contentType: 'text/html', body: 'x' })); await p.goto('/vazio.html')
  await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('nosso-caderno-db', 1); r.onupgradeneeded = () => r.result.createObjectStore('state'); r.onsuccess = () => { const t = r.result.transaction('state', 'readwrite'); t.objectStore('state').put([{ bg: 1, items: [{ type: 'text', text: 'antigo', x: 10, y: 20, w: 200, h: 50, rot: 4 }, { type: 'photo', src: 'fotos/3.jpeg', x: 20, y: 25, w: 165, h: 175, rot: -3 }, { type: 'sticker', text: '♥', x: 5, y: 5, w: 55, h: 55 }] }, { bg: 0, items: [] }], 'pages'); t.oncomplete = () => { r.result.close(); ok() } } }))
  await p.goto('/'); await pronto(p); const c = await estado(p)
  expect(c.paginas).toHaveLength(2); expect(c.paginas[0].fundo.papel).toBe('rosa'); expect(c.paginas[0].elementos.map((e) => e.tipo)).toEqual(['texto', 'fotografia', 'adesivo']); expect(c.paginas[0].elementos[0]).toMatchObject({ conteudo: 'antigo', x: 60, y: 160, rotacao: 4 })
  expect(c.arquivos).toHaveLength(34); expect(c.arquivos.find((a) => a.id === c.paginas[0].elementos[1].arquivoId).nome).toBe('3.jpeg')
})
