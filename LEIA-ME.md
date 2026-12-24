# Nosso Caderno ♡

O caderno de papel de vocês em versão digital: a capa, os papéis, as fotos, os adesivos e as cartas dentro dos envelopes, tudo solto para mover e continuar. Editor com virada em 3D e salvamento automático.

## Abrir agora (só precisa do Python, como antes)

Entre na pasta `versao-pronta` e dê dois cliques em `abrir.py`, ou abra o terminal nela e execute:

```bash
py abrir.py
```

O caderno abre em http://localhost:8000

Nesse modo o caderno fica salvo **só neste navegador**. O endereço é o mesmo da primeira versão, então o que você já tinha feito nela é trazido automaticamente.

Na primeira vez, o caderno já abre montado como o de papel. Se você já tinha mexido na versão anterior, nada muda sozinho: clique em “Nosso caderno ♡” e depois em **Montar o nosso caderno de papel**. As páginas que já existiam vão para o fim.

## Conectar o Supabase (salvar na nuvem)

Se esta cópia já veio com o arquivo `.env.local`, a conexão está pronta também na `versao-pronta`: abra com `abrir.py`, entre com o login criado no Supabase e espere aparecer “Salvo na nuvem”. Os passos abaixo são para configurar do zero.

É preciso ter o [Node.js](https://nodejs.org) 22 ou mais novo.

1. Crie um projeto em https://supabase.com.
2. Em **SQL Editor**, cole todo o conteúdo de `supabase/migrations/0001_caderno.sql` e execute. Isso cria tabelas, índices, regras de segurança e os três buckets privados.
3. Em **Authentication → Users → Add user**, crie o seu usuário com e-mail e senha (marque a confirmação automática). Depois, nas configurações de **Authentication**, desligue a criação de novas contas.
4. Copie `.env.example` para `.env.local` e preencha com a URL do projeto e a chave **pública** (anon / publishable). Nunca use a chave secreta (`service_role`) aqui.
5. Na pasta do projeto:

   ```bash
   npm install
   ```

   ```bash
   npm run dev
   ```

6. Abra http://localhost:8000 e entre com o seu usuário. **Este primeiro acesso é o que envia as 34 fotos, os recortes e as cartas para o Storage**; espere aparecer “Salvo na nuvem”.

Se você já montou páginas em `http://localhost:8000` antes de conectar, no mesmo navegador, elas vão junto para a sua conta.

## Publicar o site

`npm run build` gera a pasta `dist`, que pode ir para Vercel, Netlify etc. Cadastre lá as mesmas duas variáveis do `.env.local`.

As fotos, os recortes e as cartas **não entram** nesse build, para não ficarem públicas: elas são lidas do Storage, só depois do login. `npm run build:local` (que gera `versao-pronta`) inclui tudo — não publique essa pasta. O GitHub também não recebe essas pastas (`.gitignore`); veja abaixo.

## Subir no GitHub

Crie em https://github.com/new um repositório **privado** e vazio (sem README). Na pasta do projeto, um comando por vez, trocando o endereço pelo do seu repositório:

```bash
git init -b main
```

```bash
git add .
```

```bash
git commit -m "Nosso caderno"
```

```bash
git remote add origin https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
```

```bash
git push -u origin main
```

`fotos/`, `caderno-original/` e `versao-pronta/` ficam só no seu computador: **guarde uma cópia delas em outro lugar**, porque o GitHub não será o backup. Não envie a pasta arrastando os arquivos no site do GitHub, pois ali o `.gitignore` não vale.

## Como usar

| Para | Faça |
| --- | --- |
| Continuar nas páginas em branco | Use os botões da própria página: **Escrever aqui** (a letra assenta nas linhas), **Pôr um bilhete** ou **Pôr fotos** (até 6 de uma vez; todas entram no formato das polaroids do caderno) |
| Mais páginas | **Nova página** ou o `+` no fim: entra uma folha inteira no fim, no mesmo papel do caderno |
| Mudar o corte de uma foto | Selecione a foto e clique em “Enquadrar” |
| Colocar foto, adesivo ou bilhete | Clique no painel ou arraste até a página (no celular, segure e arraste) |
| Escrever | Dois cliques no texto (no celular, toque de novo no texto já selecionado) |
| Ler uma carta | Toque em “abrir” no envelope (toque na folha para aproximar; deslize ou use as setas para a próxima) |
| Guardar uma carta | Selecione um envelope, adesivo ou foto e clique em “Pôr carta”; escolha a foto da carta |
| Mover, girar, redimensionar | Arraste o elemento ou use as alças; `Shift` muda a proporção ou gira de 15° em 15° |
| Passar para a outra página | Arraste por cima da costura |
| Virar a página | Puxe o canto da folha, use as setas ou deslize o dedo |
| Mudar nome, dedicatória e capa | Clique em “Nosso caderno ♡” |
| Atalhos | `Ctrl+Z`, `Ctrl+Y`, `Ctrl+D` duplica, `Delete` exclui, setas movem |

## Organização do código

- `src/livro` — páginas, câmera, `virada.js` (folha 3D) e `capa.js` (abertura)
- `src/editor` — seleção, texto na página, arrastar do painel
- `src/paineis`, `src/ui` — painel lateral, barras, avisos, login
- `src/biblioteca` — adesivos, papéis, bilhetes e fontes
- `src/estado` — dados do caderno e desfazer/refazer
- `src/dados` — cache IndexedDB, Supabase, sincronização, migração da versão antiga
- `caderno-original` — o caderno de papel recortado a partir das 34 fotos; `montagem.json` diz o lugar de cada peça
- `supabase/migrations` — esquema do banco
- `legado` — a primeira versão, intacta

## Testes

Precisam das pastas `fotos/` e `caderno-original/`, que não estão no GitHub.

```bash
npx playwright install chromium
```

```bash
npx playwright test
```

Para incluir os testes contra um Supabase de verdade (precisa do Docker), deixe rodando em outro terminal:

```bash
node testes/supabase-local/subir.mjs
```
