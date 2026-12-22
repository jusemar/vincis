import { Resend } from 'resend'
import { VALIDADE_CODIGO_SMS_MINUTOS } from '@/features/usuarios/constants/recuperacao-senha'
import type { ResultadoEnvioEmail } from './enviar-confirmacao-email'

const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }
const escapar = (valor: string) => valor.replace(/[&<>'"]/g, (c) => ENTIDADES[c] ?? c)

type Mensagem = { destinatario: string; nome: string; assunto: string; titulo: string; paragrafos: string[]; codigo?: string }

// Mesma apresentação dos demais e-mails de conta. Nada daqui vai para o log.
async function enviar({ destinatario, nome, assunto, titulo, paragrafos, codigo }: Mensagem): Promise<ResultadoEnvioEmail> {
  const apiKey = process.env.RESEND_API_KEY
  const remetente = process.env.EMAIL_FROM
  if (!apiKey || !remetente) return { sucesso: false, motivo: 'configuracao' }
  const estilo = 'font-size:16px;line-height:1.6;margin:0 0 16px'
  try {
    const { data, error } = await new Resend(apiKey).emails.send({
      from: remetente,
      to: destinatario,
      subject: assunto,
      html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f3ef;font-family:Arial,sans-serif;color:#172033">
        <div style="max-width:560px;margin:0 auto;padding:40px 20px">
          <div style="background:#ffffff;border:1px solid #e4e2dc;border-radius:18px;padding:36px">
            <div style="font-size:28px;font-weight:700;margin-bottom:24px">Vincis</div>
            <h1 style="font-size:24px;line-height:1.3;margin:0 0 16px">${titulo}</h1>
            <p style="${estilo}">Olá, ${escapar(nome)}.</p>
            ${codigo ? `<p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:0 0 16px;color:#b7791f">${codigo}</p>` : ''}
            ${paragrafos.map((p) => `<p style="${estilo}">${p}</p>`).join('')}
          </div>
        </div></body></html>`,
      text: [`Olá, ${nome}.`, ...(codigo ? [`Código: ${codigo}`] : []), ...paragrafos].join(' '),
    })
    return error ? { sucesso: false, motivo: 'provedor' } : { sucesso: true, id: data?.id ?? null }
  } catch {
    return { sucesso: false, motivo: 'provedor' }
  }
}

export function enviarEmailCodigoGoogle(dados: { destinatario: string; nome: string; codigo: string }) {
  return enviar({
    ...dados,
    assunto: 'Código para usar o Google na sua conta Vincis',
    titulo: 'Confirme que esta conta é sua',
    paragrafos: [
      'Use o código acima para entrar na sua conta Vincis com uma conta Google.',
      `Ele vale por ${VALIDADE_CODIGO_SMS_MINUTOS} minutos e só pode ser usado uma vez. Não informe a ninguém. Se não foi você, ignore este e-mail.`,
    ],
  })
}

export function enviarEmailAvisoVinculoGoogle(dados: { destinatario: string; nome: string }) {
  return enviar({
    ...dados,
    assunto: 'Uma conta Google foi vinculada à sua conta Vincis',
    titulo: 'Conta Google vinculada',
    paragrafos: [
      'A partir de agora você também pode entrar na Vincis com o Google. Nada mudou no seu acesso com senha.',
      'Se não foi você, fale com a Vincis imediatamente.',
    ],
  })
}

export function enviarEmailCodigoSenha(dados: { destinatario: string; nome: string; codigo: string }) {
  return enviar({
    ...dados,
    assunto: 'Código para criar sua senha na Vincis',
    titulo: 'Crie sua senha',
    paragrafos: [
      'Use o código acima para criar uma senha na sua conta Vincis.',
      `Ele vale por ${VALIDADE_CODIGO_SMS_MINUTOS} minutos e só pode ser usado uma vez. Não informe a ninguém. Se não foi você, ignore este e-mail.`,
    ],
  })
}

const AVISOS_ACESSO = {
  senha_criada: {
    assunto: 'Uma senha foi criada na sua conta Vincis',
    titulo: 'Senha criada',
    texto: 'A partir de agora você também pode entrar na Vincis com e-mail ou celular e senha.',
  },
  google_desvinculado: {
    assunto: 'O Google foi desvinculado da sua conta Vincis',
    titulo: 'Google desvinculado',
    texto: 'O acesso com Google foi removido. Você continua entrando com sua senha.',
  },
} as const

export function enviarEmailAvisoAcesso(dados: { destinatario: string; nome: string; aviso: keyof typeof AVISOS_ACESSO }) {
  const { assunto, titulo, texto } = AVISOS_ACESSO[dados.aviso]
  return enviar({
    destinatario: dados.destinatario,
    nome: dados.nome,
    assunto,
    titulo,
    paragrafos: [texto, 'Se não foi você, fale com a Vincis imediatamente.'],
  })
}
