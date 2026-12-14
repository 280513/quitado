# Quitado

App de finanças pessoais: contas do mês, compras no cartão (com parcelas e categoria automática), metas e gráficos. Funciona no celular e no computador, instalável como app (PWA), com dados no Supabase e funcionando sem internet.

Design system: `C:\claude\design-system\Quitado` (direção "Papel e cobalto").

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html` | Página do app |
| `css/tokens.css` | Cópia dos tokens do design system |
| `css/app.css` | Estilos do app |
| `js/config.js` | Endereço e chave pública do Supabase (vazio = modo local) |
| `js/seed.js` | Valores padrão dos envelopes |
| `js/app.js` | O app |
| `sw.js`, `manifest.webmanifest`, `icons/` | Instalação e funcionamento offline |
| `supabase/schema.sql` | Tabelas e regras de acesso (rodar uma vez no Supabase) |
| `.github/workflows/manter-ativo.yml` | Acessa o banco toda segunda para o Supabase gratuito não pausar |

## Testar no computador (modo local)

```powershell
cd C:\claude\quitado-app; python -m http.server 8080
```

Abra http://localhost:8080. Sem `config.js` preenchido, os dados ficam só neste navegador.

## Colocar no ar

1. Supabase: criar o projeto, rodar `supabase/schema.sql` no SQL Editor e preencher `js/config.js` com a Project URL e a chave `anon public`.
2. Supabase › Authentication › URL Configuration: colocar o endereço do GitHub Pages em Site URL e Redirect URLs.
3. Supabase › Authentication › Email Templates › Magic Link: incluir `{{ .Token }}` para o e-mail trazer o código de 6 dígitos.
4. GitHub: criar o repositório `quitado`, enviar estes arquivos e ligar o Pages (Settings › Pages › branch `main`).

## Dados pessoais

O plano com as suas contas fica em `meu-plano-2027.json`, **fora do repositório** (está no `.gitignore`). No primeiro acesso, toque em "Carregar meu plano" e escolha esse arquivo. Depois disso os dados ficam no Supabase, protegidos pelo seu login.
