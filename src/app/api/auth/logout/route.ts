import { mesmaOrigem, respostaAuth } from "@/features/usuarios/lib/auth-http";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "@/db/connection";
import { sessoesUsuario } from "@/db/schema";
import { COOKIE_EMPRESA_ATIVA } from "@/features/empresas/lib/contexto-empresa-cookie";
import { COOKIE_SESSAO } from "@/features/usuarios/constants/sessao";

export async function POST(request: NextRequest) {
  try {
    if (!mesmaOrigem(request.headers)) {
      return respostaAuth({ sucesso: false, mensagem: "Origem inválida" }, { status: 403 });
    }
    // Ignora credenciais antigas no corpo, inclusive quando o cookie sumiu.
    const token = request.cookies.get(COOKIE_SESSAO)?.value;

    if (!token) {
      const response = respostaAuth({
        sucesso: true,
        mensagem: "Sessão já encerrada",
      });
      response.cookies.delete(COOKIE_EMPRESA_ATIVA);
      response.cookies.delete(COOKIE_SESSAO);
      return response;
    }

    const hash = createHash("sha256").update(token).digest("hex");

    if (process.env.NODE_ENV === "development" &&
        ["localhost:5173", "127.0.0.1:5173"].includes(request.headers.get("host") ?? "")) {
      const { revogarSessaoFiscalLocal } = await import("@/app/emitir-nota-fiscal/acesso/ponte-local");
      await revogarSessaoFiscalLocal(token);
    }

    await db
      .update(sessoesUsuario)
      .set({ encerradaEm: new Date() })
      .where(eq(sessoesUsuario.tokenHash, hash));

    const response = respostaAuth({
      sucesso: true,
      mensagem: "Sessão encerrada",
    });
    response.cookies.delete(COOKIE_EMPRESA_ATIVA);
    response.cookies.delete(COOKIE_SESSAO);
    return response;
  } catch {
    console.error("[AUTH_LOGOUT]");
    return respostaAuth(
      { sucesso: false, mensagem: "Erro interno do servidor" },
      { status: 500 }
    );
  }
}
