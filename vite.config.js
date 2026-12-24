import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'

const pasta = path.resolve(import.meta.dirname, 'fotos')
const listar = () => (fs.existsSync(pasta) ? fs.readdirSync(pasta).filter((f) => /\.(jpe?g|png|webp|gif|avif)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'pt', { numeric: true })) : [])

const real = path.resolve(import.meta.dirname, 'caderno-original')
const montagem = () => (fs.existsSync(path.join(real, 'montagem.json')) ? JSON.parse(fs.readFileSync(path.join(real, 'montagem.json'), 'utf8')) : null)

export default defineConfig(({ command, mode }) => {
  // As fotos, os recortes e as cartas são particulares: nunca entram no site publicado (`npm run build`).
  // Elas vão para o Supabase Storage. Só o modo local leva essas pastas junto.
  const levarFotos = command === 'serve' || mode === 'aparelho'
  return {
    base: './',
    // Mesma porta da primeira versão, para achar o que já foi feito nela.
    server: { port: 8000 },
    define: { __FOTOS_INICIAIS__: JSON.stringify(levarFotos ? listar() : []), __CADERNO_ORIGINAL__: JSON.stringify(levarFotos && !process.env.CADERNO_EM_BRANCO ? montagem() : null) },
    build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
    plugins: [{
      name: 'fotos-no-modo-local',
      apply: 'build',
      closeBundle() {
        if (mode !== 'aparelho') return
        const saida = path.resolve(import.meta.dirname, 'versao-pronta')
        if (fs.existsSync(pasta)) fs.cpSync(pasta, path.join(saida, 'fotos'), { recursive: true })
        if (montagem()) fs.cpSync(real, path.join(saida, 'caderno-original'), { recursive: true })
        fs.copyFileSync(path.resolve(import.meta.dirname, 'ferramentas/abrir.py'), path.join(saida, 'abrir.py'))
      },
    }],
  }
})
