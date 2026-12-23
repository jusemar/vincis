import { createHash, createHmac, randomUUID } from 'node:crypto'
import type { AcessoFiscal } from '../queries/acessos'

/** Bilhete de uso único da Vincis para o serviço fiscal. O contrato é conferido pela prova do próprio serviço. */
export type PedidoFiscal = {
  usuarioId: string
  token: string
  acesso: AcessoFiscal
  marcas: { ambiente: string; serie: number; ultimo: number }[]
  ip: string | null
  rota: string
  metodo: string
  corpo: string
  sessaoExpiraEm: Date
}

export function assinarPedidoFiscal(segredoHex: string, p: PedidoFiscal): string {
  const assinar = (texto: string) => createHmac('sha256', Buffer.from(segredoHex, 'hex')).update(texto).digest('hex')
  const dados = Buffer.from(
    JSON.stringify({
      v: 2,
      uid: p.usuarioId,
      sid: assinar('sessao:' + p.token),
      empresa: p.acesso.empresaId,
      // Antes da comprovação o CNPJ é só digitado e ainda pode mudar.
      cnpj: p.acesso.comprovada ? p.acesso.cnpj : null,
      papel: p.acesso.papel,
      acoes: p.acesso.acoes,
      acesso: `${p.acesso.acessoId}:${p.acesso.versao}`,
      marcas: p.marcas,
      ip: p.ip ?? '',
      exp: Math.min(Date.now() + 30000, p.sessaoExpiraEm.getTime()),
      jti: randomUUID(),
      hash: createHash('sha256').update(p.corpo).digest('hex'),
      rota: p.rota,
      metodo: p.metodo,
    }),
  ).toString('base64url')
  return `Bearer ${dados}.${assinar('ponte:' + dados)}`
}

/** Só existe na aplicação publicada e com as três variáveis corretas. No computador, a ponte é a rota de acesso local. */
export function configuracaoPonte() {
  const { NFSE_PONTE: segredo, NFSE_ORIGEM_INTERNA: destino, NFSE_ORIGEM_SITE: site } = process.env
  if (process.env.NODE_ENV !== 'production' || !segredo || !site || !/^[a-f0-9]{64}$/.test(segredo)) return null
  if (!destino || !/^https:\/\/[a-zA-Z0-9.-]+(:[0-9]+)?$/.test(destino)) return null
  return { segredo, destino, site }
}
