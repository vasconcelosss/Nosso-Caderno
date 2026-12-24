import { defineConfig } from '@playwright/test'
import fs from 'node:fs'

// "nuvem" usa o Supabase de teste: node testes/supabase-local/subir.mjs
const arq = new URL('./testes/supabase-local/chaves.json', import.meta.url)
const chaves = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq)) : null
// `em branco`: caderno de 4 páginas, sem o conteúdo da pasta caderno-original/.
const servidor = (porta, url, anon, emBranco = '1') => ({ command: `npx vite --port ${porta} --strictPort --bypass-lock`, url: `http://localhost:${porta}`, reuseExistingServer: false, env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anon, CADERNO_EM_BRANCO: emBranco } })

export default defineConfig({
  testDir: 'testes', fullyParallel: true, workers: 4, timeout: 45000, retries: 0, reporter: 'list',
  use: { viewport: { width: 1440, height: 900 }, trace: 'off' },
  projects: [
    { name: 'local', testMatch: ['editor.spec.js', 'celular.spec.js'], use: { baseURL: 'http://localhost:8010' } },
    { name: 'original', testMatch: ['original.spec.js', 'continuar.spec.js'], use: { baseURL: 'http://localhost:8012' } },
    ...(chaves ? [{ name: 'nuvem', testMatch: 'nuvem.spec.js', use: { baseURL: 'http://localhost:8011' } }, { name: 'nuvem-original', testMatch: 'nuvem-original.spec.js', use: { baseURL: 'http://localhost:8013' } }] : []),
  ],
  webServer: [servidor(8010, '', ''), servidor(8012, '', '', ''), ...(chaves ? [servidor(8011, chaves.url, chaves.anon), servidor(8013, chaves.url, chaves.anon, '')] : [])],
})
