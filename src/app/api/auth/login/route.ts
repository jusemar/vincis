import { mesmaOrigem, respostaAuth } from "@/features/usuarios/lib/auth-http";
import { NextRequest } from "next/server";
import { LoginSchema } from "@/features/usuarios/schemas/login";
import { compararHash } from "@/features/usuarios/lib/hash-senha";
import { criarSessao } from "@/features/usuarios/actions/criar-sessao";
import { COOKIE_SESSAO } from "@/features/usuarios/constants/sessao";
import { contaVerificada } from "@/features/usuarios/lib/verificacao-conta";
import { resolverAcessoUsuario } from "@/features/usuarios/queries/obter-destino-apos-login";
import { montarUsuarioAutenticado } from "@/features/usuarios/lib/dados-usuario-autenticado";
import { buscarUsuarioPorLogin } from "@/features/usuarios/queries/buscar-usuario-por-login";

export async function POST(request: NextRequest) {
  try {
    // JSON impede envio por formulário de outra origem. Clientes sem
    // navegador não enviam os cabeçalhos de origem.
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" ||
        ((request.headers.has("origin") || request.headers.has("sec-fetch-site")) && !mesmaOrigem(request.headers))) {
      return respostaAuth({ sucesso: false, mensagem: "Origem inválida" }, { status: 403 });
    }
    const body = await request.json();
    const validated = LoginSchema.safeParse(body);

    if (!validated.success) {
      return respostaAuth(
        { sucesso: false, mensagem: "Credenciais inválidas" },
        { status: 401 }
      );
    }

    const { emailOuWhatsapp, senha } = validated.data;

    // Mesma regra de identificação do resto da Vincis: e-mail sem diferenciar
    // maiúsculas ou celular em qualquer máscara (número em duas contas não
    // identifica ninguém).
    const usuario = await buscarUsuarioPorLogin(emailOuWhatsapp);

    if (!usuario) {
      return respostaAuth(
        { sucesso: false, mensagem: "Credenciais inválidas" },
        { status: 401 }
      );
    }

    // A senha é checada antes do estado da conta. Só quem já provou conhecer a
    // senha recebe um motivo específico — assim a orientação de confirmação não
    // vira um oráculo para descobrir quais e-mails existem na plataforma.
    const senhaValida = await compararHash(senha, usuario.senhaHash);
    if (!senhaValida) {
      return respostaAuth(
        { sucesso: false, mensagem: "Credenciais inválidas" },
        { status: 401 }
      );
    }

    if (usuario.status === "bloqueado") {
      return respostaAuth(
        { sucesso: false, mensagem: "Esta conta está bloqueada." },
        { status: 403 }
      );
    }

    // Vale a identidade comprovada, não o canal: quem foi confirmado pela
    // Gestão via WhatsApp entra igual a quem clicou no link do e-mail.
    if (!contaVerificada(usuario)) {
      return respostaAuth(
        {
          sucesso: false,
          mensagem:
            "Sua conta ainda não foi confirmada. Confirme pelo link enviado ao seu e-mail ou fale com a Vincis pelo WhatsApp cadastrado.",
          dados: { contaNaoConfirmada: true, email: usuario.email },
        },
        { status: 403 }
      );
    }

    if (usuario.status !== "ativo") {
      return respostaAuth(
        { sucesso: false, mensagem: "Acesso indisponível" },
        { status: 403 }
      );
    }

    const acesso = await resolverAcessoUsuario(usuario.id);
    if (!acesso) return respostaAuth({ sucesso: false, mensagem: "Acesso indisponível" }, { status: 403 });
    const destino = acesso.destino;

    const resultado = await criarSessao({ usuarioId: usuario.id });
    if (!resultado.sessao) return respostaAuth({ sucesso: false, mensagem: "Sessão indisponível" }, { status: 500 });
    const { token, expiraEm } = resultado.sessao;

    const response = respostaAuth({
      sucesso: true,
      mensagem: "Autenticado com sucesso",
      dados: {
        expiraEm: expiraEm.toISOString(),
        destino,
        // Montado pela mesma função que `/api/auth/sessao` usa: as duas
        // respostas descrevem a conta com exatamente os mesmos campos, e
        // entrar agora ou restaurar a sessão depois não muda o que a interface
        // sabe sobre quem está logado.
        usuario: montarUsuarioAutenticado(usuario, acesso),
      },
    });
    response.cookies.set(COOKIE_SESSAO, token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiraEm,
    });
    return response;
  } catch {
    console.error("[AUTH_LOGIN]");
    return respostaAuth(
      { sucesso: false, mensagem: "Erro interno do servidor" },
      { status: 500 }
    );
  }
}
