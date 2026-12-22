# Publicação do login Google

Etapa A publica com o Google desligado. Etapa B ativa para todos em
https://vincis.com.br. Cada uma depende de autorização expressa.

Se qualquer conferência falhar, pare e relate. Não contorne nem corrija na hora.

## Etapa A: publicar desligado

| # | Passo | Só segue se | Se falhar |
|---|---|---|---|
| 1 | Conferir a base | `origin/producao` e o deploy no ar são `8cc27265` | Parar: refazer a cópia isolada sobre a versão nova |
| 2 | Conferir a cópia isolada | Manifesto confere (`sha256sum -c`), 93 arquivos, nada fora da lista | Parar |
| 3 | Conferir a Vercel | `APP_URL` é `https://vincis.com.br` e não há `GOOGLE_*` | Parar |
| 4 | Backup do banco | `pg_dump -Fc`, checksum e restauração de teste com as mesmas contagens | Parar |
| 5 | Ensaiar as migrations nesse backup | 90 para 92, contas idênticas | Parar |
| 6 | `migrar.mts conferir` na produção | 90 migrations, histórico igual ao código, nenhuma tabela nova | Parar |
| 7 | `migrar.mts aplicar` | Termina com `OK` | Nada é gravado em caso de erro. Não fazer o push |
| 8 | Site atual com o banco novo | Página inicial responde 200 e não há erro novo nos logs | Parar antes do push |
| 9 | Commit só da lista e push em `producao` | `git diff --cached --name-only` é igual à lista | Não fazer o push |
| 10 | Acompanhar o deploy | `READY`, com o commit e os domínios certos | Deploy com erro não entra no ar: o anterior continua |
| 11 | Validação pessoal no site | Todos os itens abaixo | Rollback da aplicação |

O passo 9 usa a lista fechada, nunca `git add .`:

```bash
git add --pathspec-from-file=/home/junior/vincis-publicacao-google-lista.txt
```

Validação pessoal: entrar com e-mail, entrar com celular, continuar conectado ao
recarregar, sair, recuperar a senha por e-mail e por SMS, criar uma conta e ver
o botão do Google inativo.

**Volta imediata, sem investigar antes:** login, cadastro ou recuperação falhando
para uma conta comum; erro 5xx repetido em `/api/auth/*`; ou o Google ativo.

## Etapa B: ativação geral

Decisão do proprietário: sem link especial nem lista de contas. O modo
`restrito` existe no código, mas não será usado.

1. Google Cloud: cliente OAuth do tipo Aplicação Web com o retorno
   `https://vincis.com.br/api/auth/google/callback` e tela de consentimento
   **em produção**. Em modo de teste, só contas cadastradas lá conseguem entrar.
2. Vercel (Production): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `GOOGLE_REDIRECT_URI` e `GOOGLE_OAUTH_STATE_SECRET`. Sem a chave geral, nada
   muda no site.
3. Conferir que `APP_URL` é `https://vincis.com.br`.
4. Após a autorização: `GOOGLE_AUTH_ENABLED=true` e novo deploy do mesmo commit.
5. Anotar o deploy da Etapa A: é o destino da desativação imediata.

### Desativação imediata

1. Na Vercel, voltar para o deploy da Etapa A (Instant Rollback). É o mesmo
   código com o Google desligado e não precisa de novo build.
2. Remover `GOOGLE_AUTH_ENABLED`, para o próximo deploy não religar.
3. Fazer um novo deploy e promovê-lo: depois de um rollback, a Vercel deixa de
   publicar sozinha os pushes seguintes.

## Rollback

O banco nunca é revertido: as duas versões funcionam com 0090 e 0091.

1. **Problema só no Google.** Desativação imediata, acima. É sempre a primeira
   opção depois da Etapa B.
2. **Problema na aplicação.** Promover o deploy anterior na Vercel. Pode ser
   preciso entrar de novo.
3. **Restaurar o backup.** Último recurso: perde o que foi gravado depois.

Nos casos 1 e 2, quem só tem Google cria uma senha em "Esqueci minha senha", com
o e-mail ou celular da conta. A versão anterior (`8cc27265`) já permite isso,
porque grava a senha sem exigir que exista uma antes. O vínculo com o Google fica
guardado e volta a funcionar quando ele for religado.

Antes de desligar ou voltar, conte quem depende só do Google e quem ficaria sem
canal para criar a senha:

```sql
select count(*) as so_google,
       count(*) filter (where not email_verificado and not whatsapp_verificado) as sem_canal
from usuarios
where senha_hash is null and status <> 'bloqueado';
```

`sem_canal` são cadastros que ainda não confirmaram o e-mail e, por isso, nunca
chegaram a entrar. Eles confirmam pelo link recebido e depois criam a senha.
