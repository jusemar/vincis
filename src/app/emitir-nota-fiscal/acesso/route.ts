import { createHmac, randomUUID } from "node:crypto";
import { identificarSessaoFiscal, lerChaveFiscalLocal } from "./ponte-local";
import { NextRequest, NextResponse } from "next/server";
import { validarSessaoServidor } from "@/features/usuarios/lib/sessao-servidor";
import { ipDaRequisicao } from "@/features/usuarios/lib/limite-recuperacao";
import { abrirEmpresaFiscal } from "@/features/emissor-fiscal/lib/empresa-fiscal";
import { configuracaoPonte } from "@/features/emissor-fiscal/lib/ponte";
import { contaLiberada } from "@/features/emissor-fiscal/lib/publicacao";
import { listarEmpresasFiscais } from "@/features/emissor-fiscal/queries/acessos";
import { COOKIE_SESSAO } from "@/features/usuarios/constants/sessao";

export async function GET(request: NextRequest) {
  const hospedado = configuracaoPonte() !== null;
  if (hospedado && request.nextUrl.origin !== process.env.NFSE_ORIGEM_SITE) return new NextResponse(null, { status: 404 });
  if (!hospedado && (process.env.NODE_ENV !== "development" ||
      !["localhost:5173", "127.0.0.1:5173"].includes(request.headers.get("host") ?? ""))) {
    return new NextResponse(null, { status: 404 });
  }

  const voltar = (motivo: string) =>
    NextResponse.redirect(new URL("/emitir-nota-fiscal?acesso=" + motivo, request.url), 303);

  const token = request.cookies.get(COOKIE_SESSAO)?.value;
  if (!token) return voltar("entrar");
  try {
    const sessao = await validarSessaoServidor(token);
    if (sessao.status !== 200) return voltar("entrar");
    const uid = sessao.usuario.id;
    if (!/^[a-zA-Z0-9-]{1,80}$/.test(uid)) return voltar("entrar");

    if (hospedado) {
      if (!contaLiberada(sessao.usuario.email)) return voltar("indisponivel");
      // O endereço pode sugerir a empresa. O acesso a ela é conferido de novo em cada pedido do portal.
      const empresas = await listarEmpresasFiscais(uid);
      const pedida = empresas.find((e) => e.empresaId === request.nextUrl.searchParams.get("empresa"));
      const empresa = (pedida ?? empresas[0])?.empresaId ?? (await abrirEmpresaFiscal(uid, await ipDaRequisicao()));
      const resposta = NextResponse.redirect(new URL("/emitir-nota-fiscal/portal/" + empresa + "/trabalho", request.url), 303);
      resposta.headers.set("Cache-Control", "no-store");
      return resposta;
    }
    const chave = await lerChaveFiscalLocal();
    const expSessao = sessao.expiraEm.getTime();
    if (!expSessao || expSessao <= Date.now()) return voltar("entrar");
    const sid = identificarSessaoFiscal(chave, token);
    const dadosAcesso = Buffer.from(JSON.stringify({ uid, sid, expSessao, exp: Date.now() + 45000, jti: randomUUID() })).toString("base64url");
    const assinatura = createHmac("sha256", chave).update(dadosAcesso).digest("hex");
    const resposta = NextResponse.redirect("http://127.0.0.1:5183/trabalho#" + dadosAcesso + "." + assinatura, 303);
    resposta.headers.set("Cache-Control", "no-store");
    resposta.headers.set("Referrer-Policy", "no-referrer");
    return resposta;
  } catch {
    return voltar("indisponivel");
  }
}
