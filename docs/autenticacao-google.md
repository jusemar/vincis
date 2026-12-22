# Login Google na Vincis

A integração começa desligada, e com ela o botão da interface. A Fase 4 trouxe
a entrada de identidades já vinculadas. A Fase 5 trouxe o cadastro com Google e
o vínculo de contas existentes. O teste com o Google real é a Fase 6.
O e-mail do Google pode localizar uma conta, mas nunca a vincula sozinho.

## Configuração exclusiva do servidor

Valores de referência para desenvolvimento, sem credenciais reais.

```dotenv
GOOGLE_AUTH_ENABLED=false
GOOGLE_AUTH_CONTAS_TESTE=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
GOOGLE_OAUTH_STATE_SECRET=
```

`GOOGLE_AUTH_ENABLED` aceita dois valores. Qualquer outro desliga a integração.

- `restrito`: só entram as contas de `GOOGLE_AUTH_CONTAS_TESTE`, uma lista de
  e-mails separados por vírgula. Vale o e-mail que o próprio Google confirmou.
  Lista vazia ou com erro desliga tudo. O botão fica inativo para o público e
  acende só no endereço `/?entrar=1&testeGoogle=1`. Para testar o vínculo em
  "Minha conta", inclua também o e-mail da conta Vincis, se for diferente.
- `true`: aberto para todos. A lista de teste é ignorada.

É necessário um cliente
OAuth do tipo aplicação Web e sua credencial privada. Cadastre a URI exata
no cliente. Fora de localhost a URI deve usar HTTPS. Se `APP_URL` estiver
definida, ela deve corresponder à origem da URI de retorno. Use um segredo
de estado independente gerado a partir de pelo menos 32 bytes aleatórios,
codificado em base64url e compartilhado pelas instâncias do mesmo ambiente.
A rotação invalida provas em andamento. Não use prefixos públicos.

Ao desabilitar, aplique a configuração a todas as instâncias. Os endpoints
recusam novas operações e a autenticação por senha continua disponível.
Sessões já emitidas seguem a política usual da Vincis. Não reverta a 0090.

## Contrato de navegação

1. A interface envia um formulário POST da mesma origem a
   `/api/auth/google/iniciar`. A resposta 303 inicia uma navegação de página
   inteira. O servidor não recebe destinos de redirecionamento do cliente.
2. O servidor guarda hashes de estado e navegador por até dez minutos de
   validade. Um novo início substitui o cookie de navegador anterior.
   O cookie HttpOnly temporário usa SameSite=Lax e, em HTTPS, Secure e
   prefixo __Host-. O verificador PKCE e o nonce são derivados separadamente
   dos dois valores aleatórios com uma chave privada do servidor.
3. O retorno GET em `/api/auth/google/callback` serve um documento sem
   recursos externos. O POST do próprio documento permite reler a sessão
   SameSite=Strict após a navegação entre sites. Existe um botão de
   continuação para navegadores sem JavaScript. A sessão vigente tem
   prioridade. A transação é consumida ou cancelada uma única vez.
4. O servidor usa os endpoints fixos do Google e pede apenas `openid email profile`.
   A troca do código tem timeout de seis segundos por requisição. Em caso de
   falha, inicie outra transação. Não reenvie códigos. A verificação inclui
   assinatura RS256 pelas chaves públicas do Google, emissor canônico HTTPS,
   audiência, parte autorizada, validade temporal e nonce.
5. Somente o vínculo ativo por provedor, emissor e sub pode identificar a
   conta. O acesso é resolvido pela Vincis. Gestores, inclusive com perfis
   acumulados, não entram por esse fluxo. Sessão e auditoria de sucesso são
   gravadas juntas. Cancelamentos e falhas de autenticação voltam à entrada.
   Uma identidade sem vínculo gera uma pendência e segue para `/entrar-google`.
   Só um motivo fixo (`falha`, `limite`, `acesso`, `confirmar`) vai na URL.

## Cadastro e vínculo (Fase 5)

A tabela `google_pendencias` (migration 0091) guarda a identidade comprovada por
30 minutos. O navegador recebe apenas um segredo em cookie HttpOnly e Strict; o
banco guarda o hash. A pendência serve uma única vez.

- **Conta nova.** A pessoa escolhe cliente, profissional ou colaborador, confere
  o nome e informa o celular. Quem já escolheu o tipo no modal de cadastro não
  escolhe de novo: ele vai em `?tipo=` no início, acompanha a prova no cookie
  temporário e volta em `/entrar-google?tipo=`. Só preenche a tela, pode ser
  trocado nela e é validado outra vez na criação da conta. A conta nasce sem senha. Usuário e vínculo são
  gravados na mesma instrução SQL, exigência das chaves da 0090.
- **E-mail da conta nova.** Só é confirmado quando `email_verified` é `true` e o
  Google administra o endereço: domínio `@gmail.com` ou claim `hd` presente. Nos
  demais casos a conta fica pendente e recebe o link de confirmação tradicional.
- **Conta existente.** A prova é um código enviado ao celular ou e-mail que a
  conta já tinha verificado. A senha não é pedida. O que a pessoa digita serve
  para localizar a conta, e a resposta é igual exista ela ou não.
- **Celular confirmado pela Gestão.** Vale se houver o evento de auditoria do
  mesmo Gestor sobre a conta. Trocar o número derruba a verificação.
- **Sem canal verificado, bloqueada ou de Gestor.** Recebe orientação. Nada é
  vinculado.
- **Código.** Seis dígitos, 10 minutos, 60 segundos entre envios, cinco envios
  por pendência e cinco erros por código. Os erros são contados na linha travada,
  então pedidos simultâneos não ganham tentativas. O hash inclui pendência,
  conta, canal e destino. Por conta valem 3 pedidos em 15 minutos e 8 por dia;
  por IP, 10 e 40.
- **Aviso.** Depois do vínculo, o e-mail verificado da conta é notificado.

## Formas de entrar em Minha conta (Fase 7)

O cartão aparece para Cliente, Profissional e Colaborador. Fica oculto quando a
conta só tem senha e o Google está desligado, e nunca aparece para Gestores.

- **Vincular.** Um POST em `/api/auth/google/vincular` prende a transação à conta
  da sessão. No retorno, a pessoa confirma com o código do canal verificado. A
  sessão não muda. O e-mail do Google pode ser diferente do da conta.
- **Criar senha.** Só para conta sem senha, com código enviado ao canal
  verificado. Não substitui uma senha existente.
- **Desvincular.** Pede a senha atual: ela prova que o acesso restante funciona.
  Conta sem senha precisa criar uma antes. Cinco erros bloqueiam por 15 minutos.
- **Garantia.** As operações travam a linha da conta, e a chave da 0090 impede no
  banco que uma conta fique sem senha e sem Google.

Criar senha e desvincular funcionam com o Google desligado.

## Esqueci minha senha para quem só tem Google

A recuperação de sempre também cria a primeira senha, com o Google ligado ou
desligado. A conta precisa estar ativa, não ser de Gestor e ter o canal usado já
verificado: e-mail confirmado, ou celular confirmado por SMS ou pela Gestão com
registro de auditoria. A regra é conferida no pedido, no código e na gravação da
senha. O vínculo com o Google continua, as sessões abertas são encerradas e a
pessoa recebe um aviso por e-mail. Quem não se enquadra vê a mesma resposta
pública de uma conta inexistente.

Contas que já têm senha não passam por essas regras.

Contas com trilha de auditoria não são excluídas pela Gestão, regra anterior a
esta fase. Isso alcança toda conta que usa o Google; o caminho é bloquear.

Em `next dev`, `/entrar-google?previa=<tela>` mostra as telas com dados fictícios
(`nova`, `vincular`, `codigo`, `manual`, `sem-canal`, `indisponivel`,
`confirmar-email`, `expirada`). A prévia não existe em produção.

## Operação e testes

O proxy deve sobrescrever os cabeçalhos de IP do cliente e excluir a query
do callback de logs e telemetria, inclusive no balanceador. O Next local
omite o callback no log de requisições. O limite por etapa é de 30 pedidos
por minuto por IP ou 120 no grupo compartilhado sem IP. A trilha usa os
eventos google_inicio, google_retorno, google_login, google_vinculado,
google_vinculo_codigo_solicitado, google_vinculo_codigo_incorreto,
conta_criada_por_google, google_desvinculado,
google_desvinculo_senha_incorreta, senha_criacao_codigo_solicitado,
senha_criacao_codigo_incorreto e senha_criada_na_conta. Não registre códigos,
tokens, cookies, respostas do provedor ou segredos.

As suítes `google-oidc`, `google-cadastro-vinculo` e `google-minha-conta` usam o banco descartável do projeto e
simulam o transporte OIDC com chaves RSA efêmeras. Não há endpoint de
simulação configurável na aplicação. Antes de liberar a interface, valide
o cliente real em etapa autorizada, inclusive a configuração de logs e
a navegação entre sites. Os testes simulados não validam o Google Cloud.
