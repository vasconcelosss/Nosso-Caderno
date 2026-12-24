// Continuar o caderno: escrever, pôr bilhetes e fotos nas páginas em branco e criar mais páginas.
import { test, expect, devices } from '@playwright/test'
import fs from 'node:fs'
import { abrir, estado, painel, ir, ponto, arrastar, vivo, salvo, semErros, pronto, folhear, parado, quieto } from './apoio.js'

const irPara = async (p, i) => { await p.evaluate((n) => window.__caderno.pularPara(n), i); await parado(p); await quieto(p) }
const convite = (p, lado, faz) => p.locator(`.livro > .pagina.${lado} .pagina-convite [data-faz=${faz}]`)
const fotos = (l) => l.map((n) => ({ name: `nossa-${n}.jpeg`, mimeType: 'image/jpeg', buffer: fs.readFileSync(`fotos/${n}.jpeg`) }))
/** Distância (em unidades da página) entre o pé da letra e a linha impressa mais próxima, medida nos pixels do papel. */
const inicioDaLinha = 139; const passo = 23.19 // papel amarelo, página direita

test('página em branco: escreve nas linhas, põe bilhete e põe fotos, e tudo fica salvo', async ({ page: p }) => {
  await abrir(p); await expect(p.locator('.livro > .pagina .pagina-convite:visible')).toHaveCount(0) // floresta
  await irPara(p, 2); await expect(p.locator('.livro > .pagina .pagina-convite:visible')).toHaveCount(0)
  await irPara(p, 28); await expect(p.locator('.livro > .pagina .pagina-convite:visible')).toHaveCount(2)
  await convite(p, 'direita', 'escrever').click(); await p.keyboard.type('Hoje a gente continua a nossa história, bem aqui, e o texto vai descendo linha por linha sem sair da pauta do caderno.'); await p.keyboard.press('Escape')
  let t = (await estado(p)).paginas[29].elementos[0]; expect(t.conteudo).toContain('continua a nossa'); expect(t.altura).toBeGreaterThan(passo * 1.9)
  const k = (t.y + passo - inicioDaLinha) / passo; expect(Math.abs(k - Math.round(k))).toBeLessThan(.02)
  await expect(convite(p, 'direita', 'escrever')).toBeHidden()
  // Arrastar solta em qualquer altura e o texto encosta na linha; passando para a outra folha, usa a pauta dela.
  await p.keyboard.press('Escape'); await arrastar(p, vivo(p, t.id), await ponto(p, 'direita', 320, 507)); t = (await estado(p)).paginas[29].elementos[0]
  const k2 = (t.y + passo - inicioDaLinha) / passo; expect(k2).toBeGreaterThan(8); expect(Math.abs(k2 - Math.round(k2))).toBeLessThan(.02)
  await arrastar(p, vivo(p, t.id), await ponto(p, 'esquerda', 300, 300)); t = (await estado(p)).paginas[28].elementos[0]; const k3 = (t.y + 23.37 - 141.5) / 23.37; expect(t.estilos.linhas).toBe(23.37); expect(Math.abs(k3 - Math.round(k3))).toBeLessThan(.02)
  // Fotos: todas no mesmo formato, dentro da página.
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), convite(p, 'direita', 'foto').click()]); await fc.setFiles(fotos([2, 3, 19])) // deitada, em pé, em pé
  await expect.poll(async () => (await estado(p)).paginas[29].elementos.length).toBe(3); const f = (await estado(p)).paginas[29].elementos
  expect(new Set(f.map((e) => `${e.largura}x${e.altura}/${e.estilos.moldura}`))).toEqual(new Set(['180x222/polaroid'])); for (const e of f) { expect(e.x).toBeGreaterThan(20); expect(e.x + e.largura).toBeLessThan(580); expect(e.y + e.altura).toBeLessThan(790) }
  await ir(p, '#proxima'); expect((await estado(p)).paginas).toHaveLength(32)
  await convite(p, 'esquerda', 'bilhete').click(); await quieto(p); await p.locator('.modelo-texto').nth(3).click(); await p.keyboard.type('um bilhete novo'); await p.keyboard.press('Escape')
  const b = (await estado(p)).paginas[30].elementos[0]; expect(b).toMatchObject({ conteudo: 'um bilhete novo' }); expect(b.estilos.papel).toBe('rasgado-rosa')
  await salvo(p); const antes = await estado(p); await p.reload(); await pronto(p); expect(await estado(p)).toEqual(antes); semErros(p)
})

test('Nova página acrescenta uma folha no fim, com o papel do caderno, sem mexer nas escritas', async ({ page: p }) => {
  await abrir(p); await irPara(p, 6); const antes = (await estado(p)).paginas
  for (let n = 1; n <= 3; n++) { await p.click('#nova'); await parado(p); await quieto(p) }
  const c = await estado(p); expect(c.paginas).toHaveLength(36); expect(c.paginas.slice(0, 30)).toEqual(antes)
  expect(c.paginas.slice(30).map((x) => c.arquivos.find((a) => a.id === x.fundo.arquivoId).origem.slice(17, -5))).toEqual(['papel-rosa-e', 'papel-rosa-d', 'papel-azul-e', 'papel-azul-d', 'papel-lilas-e', 'papel-lilas-d'])
  await expect(p.locator('#contador')).toHaveText('páginas 35 e 36 de 36'); await expect(p.locator('.livro > .pagina .pagina-convite:visible')).toHaveCount(2)
  await irPara(p, 0); await painel(p, 'paginas'); await p.click('.botao:has-text("página em branco")'); await parado(p); await expect(p.locator('#contador')).toHaveText('páginas 27 e 28 de 36'); semErros(p)
})

test('foto da galeria e troca de foto mantêm o formato; recorte do caderno entra como é', async ({ page: p }) => {
  await abrir(p); await irPara(p, 26); await painel(p, 'fotos'); const c = await estado(p)
  const da = (nome) => p.locator(`.foto-galeria[data-arquivo="${c.arquivos.find((a) => a.origem === nome || a.nome === nome).id}"]`)
  const fim = async () => (await estado(p)).paginas[26].elementos.at(-1)
  await da('1.jpeg').click(); let f = await fim(); expect([f.largura, f.altura, f.estilos.moldura]).toEqual([180, 222, 'polaroid'])
  await p.click('.ctx:has-text("Trocar")'); await quieto(p); await da('32.jpeg').click(); const g = await fim(); expect(g.id).toBe(f.id); expect(g.arquivoId).not.toBe(f.arquivoId); expect([g.largura, g.altura]).toEqual([180, 222])
  await da('caderno-original/polaroid-sobre-voce.webp').click(); f = await fim(); expect(f.estilos.moldura).toBe('nenhuma'); expect(f.largura).toBeLessThan(200); semErros(p)
})

test.describe('celular', () => {
  const { defaultBrowserType, ...pixel } = devices['Pixel 7']; test.use(pixel)
  test('escreve e põe foto na página em branco', async ({ page: p }, info) => {
    const erros = []; p._erros = erros; p.on('pageerror', (e) => erros.push(e.message)); await p.goto('/'); await pronto(p); await p.tap('.capa-frente'); await parado(p); await irPara(p, 27)
    await p.screenshot({ path: info.outputPath('branca.png') }); await convite(p, 'direita', 'escrever').tap(); await p.keyboard.type('escrito no celular'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); expect((await estado(p)).paginas[27].elementos[0].conteudo).toBe('escrito no celular')
    await irPara(p, 28); const [fc] = await Promise.all([p.waitForEvent('filechooser'), convite(p, 'esquerda', 'foto').tap()]); await fc.setFiles(fotos([4])); await expect.poll(async () => (await estado(p)).paginas[28].elementos.length).toBe(1)
    await p.tap('#nova'); await parado(p); await expect(p.locator('#contador')).toHaveText('página 31 de 32'); semErros(p)
  })
})
