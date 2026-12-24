# Nosso Caderno ♡

Um caderno de scrapbook digital: páginas que viram em 3D, fotos, bilhetes, adesivos, envelopes com cartas e escrita nas linhas do papel. Funciona no computador e no celular.

Feito com JavaScript, Vite e Supabase (login, banco com RLS e Storage privado).

```bash
npm install
```

```bash
npm run dev
```

Abre em http://localhost:8000. Sem o Supabase configurado, tudo fica salvo só no navegador.

Para salvar na nuvem, copie `.env.example` para `.env.local` e preencha com a URL e a chave **pública** do projeto. O passo a passo completo, incluindo a publicação do site, está em [LEIA-ME.md](LEIA-ME.md).

As fotos, as cartas e os recortes do caderno original **não estão neste repositório**. Eles são lidos do Storage privado, depois do login. Sem eles, o app abre com um caderno em branco.
