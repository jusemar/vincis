import { createHmac } from "node:crypto";
import { constants } from "node:fs";
import { open } from "node:fs/promises";

export async function lerChaveFiscalLocal() {
  const arquivo = await open("engineering/modules/fiscal/fase3/.chave-acesso-local", constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const status = await arquivo.stat();
    if (!status.isFile() || status.size !== 64 || (status.mode & 0o777) !== 0o600) {
      throw new Error("Chave fiscal local inválida.");
    }
    const chave = await arquivo.readFile("utf8");
    if (!/^[a-f0-9]{64}$/.test(chave)) throw new Error("Chave fiscal local inválida.");
    return Buffer.from(chave, "hex");
  } finally {
    await arquivo.close();
  }
}

export function identificarSessaoFiscal(chave: Buffer, token: string) {
  return createHmac("sha256", chave).update("vincis-fiscal-sessao:").update(token).digest("hex");
}

export async function revogarSessaoFiscalLocal(token: string) {
  let chave: Buffer;
  try {
    chave = await lerChaveFiscalLocal();
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === "ENOENT") return;
    throw erro;
  }
  const sid = identificarSessaoFiscal(chave, token);
  try {
    const marcador = await open("engineering/modules/fiscal/fase3/.revogacoes-local/" + sid, "wx", 0o600);
    await marcador.close();
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "EEXIST") throw erro;
  }
}
