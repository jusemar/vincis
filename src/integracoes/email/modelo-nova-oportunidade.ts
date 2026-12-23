/**
 * E-mail "Nova oportunidade": função pura, do dado ao HTML e ao texto.
 *
 * Tabelas e estilos embutidos porque é o que os leitores de e-mail respeitam. O
 * logotipo é o PNG gerado do WebP oficial: parte dos leitores não abre WebP.
 */
export type DadosEmailNovaOportunidade = {
  nome: string | null
  /** O que vai no assunto. */
  servico: string
  /** Rótulo e valor, na ordem de exibição; `destaque` é o serviço pedido. */
  itens: { rotulo: string; valor: string; destaque?: boolean }[]
  /** `null` quando a área não permite levar o relato para fora da plataforma. */
  descricao: string | null
  linkOportunidade: string
  linkCancelamento: string
  /** Origem pública do site, para a imagem do logotipo e o rodapé. */
  origem: string
}

const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }
const escapar = (valor: string) => valor.replace(/[&<>'"]/g, (c) => ENTIDADES[c])

const ABERTURA = 'Uma nova oportunidade de atendimento está disponível na sua área de atuação.'
const FONTE = "font-family:Inter,'Segoe UI',Arial,sans-serif"

export function montarEmailNovaOportunidade(dados: DadosEmailNovaOportunidade) {
  // Quebra de linha no assunto viraria cabeçalho.
  const assunto = `Nova oportunidade na Vincis: ${dados.servico.replace(/\s+/g, ' ')}`
  const saudacao = dados.nome ? `Olá, ${dados.nome}!` : 'Olá!'
  const site = new URL(dados.origem).host.replace(/^www\./, '')

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapar(assunto)}</title>
<style>@media (max-width:480px){.cartao{padding:28px 22px!important}.botao{display:block!important}}</style>
</head>
<body style="margin:0;padding:0;background:#f3f3f1;color:#1c1917;${FONTE}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${ABERTURA}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f3f1">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 0 20px" align="center">
<a href="${escapar(dados.origem)}" style="text-decoration:none"><img src="${escapar(new URL('/images/logos/logo-email.png', dados.origem).toString())}" width="150" height="50" alt="Vincis" style="display:block;border:0;font-size:24px;font-weight:700;color:#0f172a"></a>
</td></tr>
<tr><td class="cartao" style="background:#ffffff;border:1px solid #e3e1dc;border-top:4px solid #f59f0a;border-radius:14px;padding:36px;${FONTE}">
<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#0f172a">${escapar(saudacao)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6">${ABERTURA}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${dados.itens
  .map(
    ({ rotulo, valor, destaque }) => `<tr><td style="padding:0 0 14px;${FONTE}">
<div style="font-size:13px;line-height:1.4;color:#6b6560">${rotulo}</div>
<div style="font-size:${destaque ? 19 : 16}px;line-height:${destaque ? 1.35 : 1.5};font-weight:${destaque ? 700 : 600};color:#0f172a;word-break:break-word">${escapar(valor)}</div>
</td></tr>`,
  )
  .join('\n')}
</table>
${
  dados.descricao
    ? `<div style="margin:6px 0 0;font-size:13px;line-height:1.4;color:#6b6560">Descrição da solicitação</div>
<p style="margin:6px 0 26px;font-size:16px;line-height:1.6;white-space:pre-line;word-break:break-word">${escapar(dados.descricao)}</p>`
    : ''
}
<p style="margin:0 0 20px;font-size:16px;line-height:1.6">Tem interesse em atender esse cliente? Acesse a Vincis para enviar sua proposta.</p>
<a class="botao" href="${escapar(dados.linkOportunidade)}" style="display:inline-block;background:#f59f0a;color:#0f172a;text-align:center;text-decoration:none;font-size:16px;font-weight:700;line-height:1.2;padding:16px 26px;border-radius:12px">Visualizar oportunidade</a>
</td></tr>
<tr><td align="center" style="padding:24px 12px 0;font-size:13px;line-height:1.6;color:#6b6560;${FONTE}">
<a href="${escapar(dados.origem)}" style="color:#0f172a;font-weight:600;text-decoration:none">${escapar(site)}</a>
<p style="margin:12px 0 0">Você está recebendo este e-mail porque possui um cadastro profissional na Vincis.</p>
<p style="margin:12px 0 0">Não deseja mais receber avisos de novas oportunidades?<br>
<a href="${escapar(dados.linkCancelamento)}" style="color:#6b6560;text-decoration:underline">Cancelar recebimento destas notificações</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const texto = [
    saudacao,
    ABERTURA,
    dados.itens.map(({ rotulo, valor }) => `${rotulo}: ${valor}`).join('\n'),
    ...(dados.descricao ? [`Descrição da solicitação:\n${dados.descricao}`] : []),
    'Tem interesse em atender esse cliente? Acesse a Vincis para enviar sua proposta.',
    `Visualizar oportunidade: ${dados.linkOportunidade}`,
    site,
    'Você está recebendo este e-mail porque possui um cadastro profissional na Vincis.',
    `Não deseja mais receber avisos de novas oportunidades?\nCancelar recebimento destas notificações: ${dados.linkCancelamento}`,
  ].join('\n\n')

  return { assunto, html, texto }
}
