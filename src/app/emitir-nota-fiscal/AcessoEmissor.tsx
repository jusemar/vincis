"use client";

import { toast } from "sonner";
import { ArrowUpRight, LockKeyhole } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/usuarios";

export function AcessoEmissor() {
  const { usuario, estaCarregando } = useAuth();
  const habilitado = !estaCarregando && Boolean(usuario);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3">
      {habilitado ? (
        <a
          href="/emitir-nota-fiscal/acesso"
          className={buttonVariants({ size: "lg" })}
        >
          Abrir emissor de NFS-e <ArrowUpRight aria-hidden="true" />
        </a>
      ) : (
        <Button
          size="lg"
          disabled={estaCarregando}
          onClick={() => toast.warning("Você não está logado.", { id: "acesso-emissor" })}
          aria-describedby="situacao-emissor"
        >
          <LockKeyhole aria-hidden="true" /> Abrir emissor de NFS-e
        </Button>
      )}
        {process.env.NODE_ENV === "development" && <a
          href="http://127.0.0.1:5183/"
          className={buttonVariants({ size: "lg", variant: "outline" })}
        >
          Ver demonstração <ArrowUpRight aria-hidden="true" />
        </a>}
      </div>
      {!habilitado && <p
        id="situacao-emissor"
        className={estaCarregando
          ? "text-sm text-muted-foreground"
          : "w-fit max-w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-950 dark:border-amber-400/40 dark:bg-amber-950/40 dark:text-amber-200"}
      >
        {estaCarregando ? "Verificando sua sessão…" : "É necessário estar logado."}
      </p>}
    </div>
  );
}
