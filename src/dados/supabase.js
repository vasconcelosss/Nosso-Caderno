// Conexão com o Supabase. As credenciais vêm só de variáveis de ambiente (.env).
// Apenas a chave pública (anon/publishable) pode ser usada aqui.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

function ehChaveSecreta(k) {
  if (k.startsWith('sb_secret_')) return true
  try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role' } catch { return false }
}

export const problemaDeConfiguracao = chave && ehChaveSecreta(chave)
  ? 'A chave configurada é a secreta (service_role). Troque pela chave pública (anon/publishable) e gere uma nova chave secreta no painel do Supabase.'
  : null
export const temNuvem = Boolean(url && chave && !problemaDeConfiguracao)
export const supabase = temNuvem ? createClient(url, chave) : null
