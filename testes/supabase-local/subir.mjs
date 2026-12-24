// Sobe um Supabase de verdade (Postgres + Auth + REST + Storage) em contêineres,
// aplica as migrações do projeto e fica servindo tudo em http://127.0.0.1:54321.
// Uso: node testes/supabase-local/subir.mjs   (precisa do Docker)
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const aqui = import.meta.dirname
const raiz = path.resolve(aqui, '../..')
const JWT_SECRET = 'segredo-de-teste-local-com-mais-de-32-caracteres'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt = (role) => {
  const corpo = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role, iss: 'teste', iat: 1700000000, exp: 4000000000 })}`
  return `${corpo}.${crypto.createHmac('sha256', JWT_SECRET).update(corpo).digest('base64url')}`
}
const env = { ...process.env, JWT_SECRET, ANON_KEY: jwt('anon'), SERVICE_KEY: jwt('service_role') }
const compose = (...a) => execFileSync('docker', ['compose', '-f', path.join(aqui, 'docker-compose.yml'), ...a], { env, stdio: ['pipe', 'pipe', 'inherit'] })
const sql = (texto, usuario = 'postgres') => execFileSync('docker', ['exec', '-i', '-e', 'PGPASSWORD=teste', 'caderno-teste-db-1', 'psql', '-h', '127.0.0.1', '-p', '54322', '-U', usuario, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'], { input: texto }).toString()
const esperar = async (nome, fn) => {
  for (let i = 0; i < 90; i++) { try { if (await fn()) return } catch {} await new Promise((r) => setTimeout(r, 1000)) }
  throw new Error(`${nome} não respondeu`)
}

compose('up', '-d', 'db')
await esperar('banco', () => execFileSync('docker', ['exec', 'caderno-teste-db-1', 'sh', '-c', 'pg_isready -h 127.0.0.1 -p 54322'], { stdio: 'pipe' }) && sql('select 1'))
sql(`alter user authenticator with password 'teste'; alter user supabase_auth_admin with password 'teste'; alter user supabase_storage_admin with password 'teste';`, 'supabase_admin')
compose('up', '-d')
await esperar('auth', async () => (await fetch('http://127.0.0.1:54399/health')).ok)
await esperar('storage', async () => (await fetch('http://127.0.0.1:54397/status')).ok)
for (const f of fs.readdirSync(path.join(raiz, 'supabase/migrations')).sort()) {
  sql(fs.readFileSync(path.join(raiz, 'supabase/migrations', f), 'utf8'))
  console.log('migração aplicada:', f)
}
sql(`notify pgrst, 'reload schema'`)

const rotas = { '/auth/v1': 54399, '/rest/v1': 54398, '/storage/v1': 54397 }
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, x-upsert, prefer, content-profile, accept-profile, x-supabase-api-version', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS,HEAD' }
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const prefixo = Object.keys(rotas).find((p) => req.url.startsWith(p))
  if (!prefixo) return res.writeHead(404).end()
  const headers = { ...req.headers }
  if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`
  const p = http.request({ host: '127.0.0.1', port: rotas[prefixo], path: req.url.slice(prefixo.length) || '/', method: req.method, headers }, (r) => {
    const h = { ...r.headers }
    for (const k of Object.keys(h)) if (k.startsWith('access-control-')) delete h[k]
    res.writeHead(r.statusCode, { ...h, ...cors }); r.pipe(res)
  })
  p.on('error', () => { res.writeHead(502, cors).end() })
  req.pipe(p)
}).listen(54321, '127.0.0.1', () => {
  fs.writeFileSync(path.join(aqui, 'chaves.json'), JSON.stringify({ url: 'http://127.0.0.1:54321', anon: env.ANON_KEY }))
  console.log('Supabase de teste pronto em http://127.0.0.1:54321')
})
