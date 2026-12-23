import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { pastaEmailsSimulados, type EmailSimulado } from '@/integracoes/email/enviar-aviso-email'
import { configuracaoEmailAvisos } from './configuracao-email'

const escapar = (valor: string) => valor.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const pagina = (corpo: string, status = 200) =>
  new Response(corpo, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })

/**
 * Caixa de saída simulada: a lista dos e-mails que teriam sido enviados e cada
 * um como chegaria. Só existe com `NOTIFICACOES_EMAIL_MODO=simulado`, que a
 * configuração recusa em produção.
 */
export async function responderPreviaDosAvisos(request: Request) {
  if (configuracaoEmailAvisos()?.modo !== 'simulado') return new Response(null, { status: 404 })

  const pasta = pastaEmailsSimulados()
  const nomes = (await readdir(/*turbopackIgnore: true*/ pasta).catch(() => [])).filter((nome) =>
    /^[0-9a-f-]{36}\.json$/.test(nome),
  )
  const ler = async (nome: string) =>
    JSON.parse(await readFile(/*turbopackIgnore: true*/ path.join(pasta, nome), 'utf8')) as EmailSimulado

  const id = new URL(request.url).searchParams.get('id')
  if (id) return nomes.includes(`${id}.json`) ? pagina((await ler(`${id}.json`)).html) : new Response(null, { status: 404 })

  const recentes = (
    await Promise.all(
      nomes.map(async (nome) => ({ nome, em: (await stat(/*turbopackIgnore: true*/ path.join(pasta, nome))).mtime })),
    )
  )
    .sort((a, b) => b.em.getTime() - a.em.getTime())
    .slice(0, 50)
  const linhas = await Promise.all(
    recentes.map(async ({ nome, em }) => {
      const email = await ler(nome)
      return `<li><a href="?id=${email.id}">${escapar(email.assunto)}</a><br><small>Para ${escapar(email.destinatario)}${email.copiaOculta ? ` · cópia oculta para ${escapar(email.copiaOculta)}` : ''} · ${em.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</small></li>`
    }),
  )
  return pagina(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>E-mails simulados</title><body style="font:16px/1.6 system-ui;max-width:680px;margin:40px auto;padding:0 16px"><h1>E-mails simulados</h1><p>Nenhum destes e-mails foi enviado.</p><ul>${linhas.join('') || '<li>Nenhum ainda. Publique uma solicitação.</li>'}</ul></body></html>`,
  )
}
