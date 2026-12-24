"use client";

import { startTransition, useDeferredValue, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, Users } from "lucide-react";
import { ChamadaSolicitarOrcamento } from "@/features/oportunidades/components/cliente/ChamadaSolicitarOrcamento";
import { pesquisarProfissionaisPublicos } from "../actions/pesquisar-profissionais";
import { profissaoDaArea, type AreaBusca } from "../constants/busca-url";
import type { FilterState, Professional } from "../types/profissionais";
import FilterBar from "./FilterBar";
import ProfessionalCard from "./ProfessionalCard";

const FILTROS_INICIAIS: FilterState = {
  search: "",
  profession: "all",
  specialty: "Todas as Especialidades",
  location: "Todas as Localizações",
  city: "",
  state: "",
  formation: "",
  minExperience: 0,
  modality: "all",
  minRating: 0,
  availability: "all",
  maxPrice: 1000,
};

export default function ProfessionalsPage({
  areaInicial,
  abrirOrcamento = false,
  localizacoes,
}: {
  /** Cidades com profissional público ("Cidade, UF"), lidas no servidor. */
  localizacoes?: string[];
  /** Filtro de profissão vindo da URL (`?area=`). */
  areaInicial?: AreaBusca;
  /** Abre o pedido de orçamento já expandido (`?orcamento=1`). */
  abrirOrcamento?: boolean;
} = {}) {
  const [filters, setFilters] = useState<FilterState>(() => {
    const profissao = profissaoDaArea(areaInicial);
    return profissao ? { ...FILTROS_INICIAIS, profession: profissao } : FILTROS_INICIAIS;
  });
  const filtrosAdiados = useDeferredValue(filters);
  const [profissionais, setProfissionais] = useState<Professional[]>([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    startTransition(async () => {
      setCarregando(true);
      setFalhou(false);
      // Uma falha de rede/servidor rejeita a action: sem este try a promessa
      // morria aqui e a tela ficava em "Carregando profissionais..." para
      // sempre. A falha vira estado visível, nunca uma lista vazia silenciosa.
      try {
        const [cidadeLocalizacao, estadoLocalizacao] =
          filtrosAdiados.location === "Todas as Localizações" ||
          filtrosAdiados.location === "Remoto"
            ? ["", ""]
            : filtrosAdiados.location.split(",").map((item) => item.trim());
        const resultado = await pesquisarProfissionaisPublicos({
          busca: filtrosAdiados.search,
          profissao:
            filtrosAdiados.profession === "all"
              ? "todos"
              : filtrosAdiados.profession === "contador"
                ? "contabilidade"
                : filtrosAdiados.profession === "advogado"
                  ? "advocacia"
                  : filtrosAdiados.profession === "assistente"
                    ? "assistente_contabil"
                    : "todos",
          especialidade:
            filtrosAdiados.specialty === "Todas as Especialidades"
              ? ""
              : filtrosAdiados.specialty,
          formacao: filtrosAdiados.formation,
          experienciaMinima: filtrosAdiados.minExperience,
          modalidade:
            filtrosAdiados.modality === "all"
              ? "todos"
              : filtrosAdiados.modality,
          cidade: filtrosAdiados.city || cidadeLocalizacao,
          estado: filtrosAdiados.state || estadoLocalizacao,
          pagina,
          porPagina: 9,
        });
        if (!ativo) return;
        if (!resultado.sucesso || !resultado.dados) {
          setProfissionais([]);
          setCarregando(false);
          return;
        }
        setProfissionais(
          resultado.dados.profissionais
            .map((item) => ({
              id: item.id,
              // Escritório aparece pelo nome do escritório; a pessoa, como responsável.
              name: item.escritorioNome ?? item.nome,
              responsavel: item.escritorioNome ? item.nome : null,
              // Identificação do card: do cadastro, nunca do texto livre.
              tipoProfissional: item.profissao,
              ehEscritorio: Boolean(item.escritorioNome),
              photo: item.avatarUrl ?? null,
              slugPublico: item.slugPublico,
              profession: (item.profissao === "advocacia"
                ? "advogado"
                : item.profissao === "contabilidade"
                  ? "contador"
                  : item.profissao === "colaborador"
                    ? "assistente"
                    : "tecnico") as Professional["profession"],
              specialty:
                item.especialidades[0] ??
                item.areasAtuacao[0] ??
                "Atendimento profissional",
              location: `${item.cidade}, ${item.estado}`,
              rating: (item.avaliacaoMedia ?? 0) / 10,
              reviewCount: item.totalAvaliacoes,
              education:
                [item.formacao, item.instituicaoEnsino]
                  .filter(Boolean)
                  .join(" - ") || "Formação não informada",
              experience: `${item.experiencia ?? 0} anos`,
              hourlyRate: (item.valorHoraCentavos ?? 0) / 100,
              isAvailable: item.disponivel,
              specialties: item.especialidades,
              about: item.apresentacao,
              certifications: item.certificacoes,
              registroVerificado: item.registroVerificado,
              perfilAdvocacia: item.perfilAdvocacia,
              modeloContratacao: item.modeloContratacao,
              ofereceGratuito: item.ofereceGratuito,
            }))
            .filter(
              (item) =>
                item.rating >= filtrosAdiados.minRating &&
                item.hourlyRate <= filtrosAdiados.maxPrice &&
                (filtrosAdiados.availability === "all" ||
                  item.isAvailable ===
                    (filtrosAdiados.availability === "available")),
            ),
        );
        setTotal(resultado.dados.total);
        setTotalPaginas(resultado.dados.totalPaginas);
        setCarregando(false);
      } catch {
        if (!ativo) return;
        setProfissionais([]);
        setFalhou(true);
        setCarregando(false);
      }
    });
    return () => {
      ativo = false;
    };
  }, [filtrosAdiados, pagina]);

  return (
    <div className="min-h-dvh bg-background">
      <div className="relative overflow-hidden bg-background pt-24 pb-12">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="mb-4 text-4xl font-bold sm:text-5xl lg:text-6xl">
              Encontre seu{" "}
              <span className="text-gradient-gold">Profissional</span>
            </h1>
            <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
              Escolha entre contadores, advogados e assistentes contábeis.
              Compare perfis, serviços e agendas antes de escolher.
            </p>
          </motion.div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        {/* Etapa anterior à escolha: quem ainda não sabe a quem recorrer
            descreve a necessidade e recebe propostas. A vitrine abaixo
            permanece exatamente como estava. */}
        <ChamadaSolicitarOrcamento abertoInicial={abrirOrcamento} />
        <FilterBar
          filters={filters}
          localizacoes={localizacoes}
          onFilterChange={(valor) => {
            setFilters(valor);
            setPagina(1);
          }}
        />
        <div className="mb-6 flex items-center justify-between">
          <p className="text-muted-foreground">
            {carregando ? (
              "Carregando profissionais..."
            ) : falhou ? (
              "Não foi possível carregar os profissionais. Tente novamente em instantes."
            ) : (
              <>
                Mostrando{" "}
                <b className="text-foreground">{profissionais.length}</b> de{" "}
                {total} profissionais
              </>
            )}
          </p>
          {profissionais.some((item) => item.isAvailable) && (
            <p className="flex items-center gap-2 text-sm text-green-500">
              <Sparkles className="size-4" />
              Disponíveis para atendimento
            </p>
          )}
        </div>
        {!carregando && profissionais.length ? (
          <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
            {profissionais.map((item) => (
              <ProfessionalCard key={item.id} professional={item} />
            ))}
          </div>
        ) : (
          !carregando &&
          !falhou && (
            <div className="py-20 text-center">
              <div className="mx-auto mb-4 flex size-20 items-center justify-center rounded-full bg-muted">
                <Users className="size-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold">
                Nenhum profissional encontrado
              </h3>
              <p className="mt-2 text-muted-foreground">
                Ajuste os filtros para encontrar outro profissional.
              </p>
            </div>
          )
        )}
        {totalPaginas > 1 && (
          <div className="mt-8 flex justify-center gap-3">
            <button
              className="rounded-lg border px-4 py-2 disabled:opacity-50"
              disabled={pagina === 1}
              onClick={() => setPagina((p) => p - 1)}
            >
              Anterior
            </button>
            <span className="py-2 text-sm">
              Página {pagina} de {totalPaginas}
            </span>
            <button
              className="rounded-lg border px-4 py-2 disabled:opacity-50"
              disabled={pagina === totalPaginas}
              onClick={() => setPagina((p) => p + 1)}
            >
              Próxima
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
