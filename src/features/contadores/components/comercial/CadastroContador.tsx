"use client";

import { createContext, Suspense, useContext, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModalCadastro } from "@/features/usuarios/components/ModalCadastro";
import { ModalEntrar } from "@/features/usuarios/components/ModalEntrar";
import { useControleModais } from "@/features/usuarios/hooks/useControleModais";

const CadastroContexto = createContext<(() => void) | null>(null);

export function CadastroContador({ children }: { children: ReactNode }) {
  const { modalAberto, abrir, fechar, alternarPara } = useControleModais();

  // Os CTAs compartilham o mesmo modal e usam a jornada de cadastro existente.
  return (
    <CadastroContexto.Provider value={() => abrir("cadastro")}>
      {children}
      {/* O login lê a URL; o limite mantém a página indexável no pré-render. */}
      <Suspense fallback={null}>
        <ModalCadastro aberto={modalAberto === "cadastro"} onFechar={fechar} onAbrirEntrar={() => alternarPara("entrar")} />
        <ModalEntrar aberto={modalAberto === "entrar"} onFechar={fechar} onAbrirCadastro={() => alternarPara("cadastro")} />
      </Suspense>
    </CadastroContexto.Provider>
  );
}

export function BotaoCadastroContador({ rotulo = "Começar gratuitamente" }: { rotulo?: string }) {
  const abrirCadastro = useContext(CadastroContexto);

  return (
    <Button type="button" size="lg" className="min-h-11 rounded-xl" onClick={abrirCadastro ?? undefined}>
      {rotulo} <ArrowRight aria-hidden="true" />
    </Button>
  );
}
