// Testa o banco de verdade: RLS, gravação atômica, conflito e Storage.
// Antes: node testes/supabase-local/subir.mjs
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'

const { url, anon } = JSON.parse(fs.readFileSync(new URL('./supabase-local/chaves.json', import.meta.url)))
const novo = () => createClient(url, anon, { auth: { persistSession: false } })
const id = () => crypto.randomUUID()
const ok = (n) => console.log('  ✓', n)
const entrar = async () => {
  const c = novo(); const { data, error } = await c.auth.signUp({ email: `t${id()}@teste.local`, password: 'senha-de-teste' })
  assert.ifError(error); return [c, data.user.id]
}
const [ana, anaId] = await entrar(); const [bia, biaId] = await entrar(); const anonimo = novo()
const cad = id(), p1 = id(), p2 = id(), e1 = id(), a1 = id()
const pag = (i, posicao) => ({ id: i, posicao, fundo_tipo: 'papel', fundo_papel: 'creme' })
const elem = (o) => ({ id: e1, pagina_id: p1, tipo: 'texto', conteudo: 'oi', x: 1.5, y: 2.5, largura: 100, altura: 50, rotacao: -3.25, camada: 1, estilos: { fonte: 'Caveat' }, ...o })
const caminho = `${anaId}/${cad}/${a1}.jpeg`
const mud = { caderno: { id: cad, nome: 'Teste', configuracoes: { capa: 'vinho' } }, arquivos: [{ id: a1, tipo: 'fotografia', bucket: 'fotografias', caminho }], paginas: [pag(p1, 0), pag(p2, 1)], elementos: [elem({ arquivo_id: a1 })] }

let r = await ana.rpc('salvar_caderno', { p_mudancas: mud, p_revisao_base: 0 }); assert.ifError(r.error); assert.equal(r.data, 1); ok('dona grava o caderno')
r = await ana.rpc('salvar_caderno', { p_mudancas: mud, p_revisao_base: 1 }); assert.ifError(r.error)
const ler = async (c) => (await c.rpc('carregar_caderno', { p_id: cad })).data
let d = await ler(ana); assert.equal(d.elementos.length, 1); assert.equal(d.paginas.length, 2); ok('repetir a gravação não duplica nada')
assert.equal(d.elementos[0].x, 1.5); assert.equal(d.elementos[0].rotacao, -3.25); assert.match(d.elementos[0].imagem_url, /fotografias/); ok('posição, rotação e URL da imagem voltam iguais')
r = await ana.rpc('salvar_caderno', { p_mudancas: mud, p_revisao_base: 1 }); assert.equal(r.status, 409); ok('revisão antiga é recusada (409)')
r = await ana.rpc('salvar_caderno', { p_mudancas: { caderno: { id: cad }, paginas: [pag(p1, 1), pag(p2, 0)], elementos: [elem({ pagina_id: p2 })] }, p_revisao_base: 2 }); assert.ifError(r.error)
d = await ler(ana); assert.deepEqual(d.paginas.map((p) => p.id), [p2, p1]); assert.equal(d.elementos[0].pagina_id, p2); assert.equal(d.caderno.nome, 'Teste'); ok('troca a ordem das páginas e move elemento')
r = await ana.rpc('salvar_caderno', { p_mudancas: { caderno: { id: cad }, paginas: [pag(id(), 2)], elementos: [elem({ id: id(), largura: -1 })] }, p_revisao_base: 3 }); assert.ok(r.error)
d = await ler(ana); assert.equal(d.paginas.length, 2); assert.equal(d.caderno.revisao, 3); ok('erro no meio desfaz a gravação inteira')

const foto = new Blob([new Uint8Array([255, 216, 255])], { type: 'image/jpeg' })
r = await ana.storage.from('fotografias').upload(caminho, foto, { contentType: 'image/jpeg' }); assert.ifError(r.error); ok('dona envia foto')
r = await ana.storage.from('fotografias').upload(caminho, foto, { contentType: 'image/jpeg', upsert: true }); assert.ifError(r.error); ok('reenvio da mesma foto não falha')

for (const [nome, c] of [['outra conta', bia], ['visitante sem login', anonimo]]) {
  assert.equal(await ler(c), null)
  for (const t of ['cadernos', 'paginas', 'elementos', 'arquivos']) {
    assert.equal((await c.from(t).select('id')).data?.length ?? 0, 0, t)
    if (c === bia) { assert.equal((await c.from(t).delete().eq('id', { cadernos: cad, paginas: p1, elementos: e1, arquivos: a1 }[t]).select()).data.length, 0) }
  }
  assert.ok((await c.from('elementos').insert(elem({ id: id(), pagina_id: p1 }))).error)
  assert.ok((await c.rpc('salvar_caderno', { p_mudancas: mud, p_revisao_base: 3 })).error)
  assert.ok((await c.storage.from('fotografias').download(caminho)).error)
  assert.ok((await c.storage.from('fotografias').upload(`${anaId}/x.jpeg`, foto)).error)
  await c.storage.from('fotografias').remove([caminho])
  assert.ok(!(await fetch(`${url}/storage/v1/object/public/fotografias/${caminho}`)).ok)
  ok(`${nome} não lê, não altera e não apaga nada`)
}
// Bia tenta sequestrar uma página da Ana regravando o mesmo ID no caderno dela.
r = await bia.rpc('salvar_caderno', { p_mudancas: { caderno: { id: id() }, paginas: [pag(p1, 0)] }, p_revisao_base: 0 }); assert.ok(r.error); ok('não dá para sequestrar página pelo ID')
r = await bia.rpc('salvar_caderno', { p_mudancas: { caderno: { id: id(), nome: 'dela' }, elementos: [elem({ id: id(), pagina_id: p1 })] }, p_revisao_base: 0 }); assert.ok(r.error); ok('não dá para colar elemento em página alheia')
d = await ler(ana); assert.equal(d.elementos.length, 1); assert.ifError((await ana.storage.from('fotografias').download(caminho)).error); ok('dados da dona seguem intactos')
r = await ana.rpc('salvar_caderno', { p_mudancas: { caderno: { id: cad }, excluir_paginas: [p2], paginas: [pag(p1, 0)] }, p_revisao_base: 3 }); assert.ifError(r.error)
d = await ler(ana); assert.equal(d.elementos.length, 0); assert.equal(d.paginas.length, 1); ok('excluir página leva os elementos junto')
console.log('Segurança: tudo certo')
