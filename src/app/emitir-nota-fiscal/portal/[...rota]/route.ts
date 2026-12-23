import type { NextRequest } from "next/server";
import { encaminharAoEmissor } from "@/features/emissor-fiscal/lib/encaminhar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

async function encaminhar(req: NextRequest, ctx: { params: Promise<{ rota: string[] }> }) {
  return encaminharAoEmissor(req, (await ctx.params).rota);
}
export { encaminhar as GET, encaminhar as POST };
