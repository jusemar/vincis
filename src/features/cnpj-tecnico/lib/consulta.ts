import { z } from "zod";

export const perfis = {
  emprego: "Trabalho com carteira assinada",
  servico: "Trabalho por conta própria",
  app: "Faço corridas ou entregas",
  aluguel: "Recebo aluguel",
  venda: "Vendo imóveis",
  rural: "Sou produtor rural",
  empresa: "Tenho MEI ou empresa",
  inativo: "Sou aposentado ou pensionista",
  carga: "Faço fretes",
  cartorio: "Sou titular ou interino de cartório",
  outro: "Outra atividade",
  nenhum: "Nenhuma dessas",
  duvida: "Não sei qual escolher",
};
export type Perfil = keyof typeof perfis;
export const limite = 5500000;
export const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
// Trabalhamos em quartos de centavo para preservar os 25% até a comparação.
export function calcularReceita(
  servico: string,
  app: string,
  periodo: "mes" | "ano",
  meses = 12,
) {
  if (!Number.isInteger(meses) || meses < 1 || meses > 12) return null;
  const centavos = (valor: string) =>
    /^\d{1,9}(,\d{1,2})?$/.test(valor)
      ? Number(valor.split(",")[0]) * 100 +
        Number((valor.split(",")[1] ?? "").padEnd(2, "0"))
      : NaN;
  const anual =
    (periodo === "mes" ? meses : 1) * (4 * centavos(servico) + centavos(app));
  if (!Number.isSafeInteger(anual)) return null;
  const fator = periodo === "mes" ? meses : 1;
  const brutoApp = centavos(app) * fator,
    brutoServico = centavos(servico) * fator;
  return {
    brutoApp,
    brutoServico,
    quartos: anual,
    valor: (anual % 4 ? "≈ " : "") + moeda.format(anual / 400),
    abaixo: anual < limite * 4,
  };
}
export function estimar(servico: string, app: string) {
  return calcularReceita(servico, app, "mes")?.valor ?? null;
}
export const faixa = moeda.format(limite / 100);
const sim = ["Sim", "Não", "Não sei responder"];
function pergunta(titulo: string, ajuda: string, opcoes = sim) {
  return { titulo, ajuda, opcoes };
}
export const perguntas = {
  habitual: pergunta(
    "Você faz esse trabalho como profissão ou com frequência em 2027?",
    "Considere só o que faz em seu nome, fora do emprego e da empresa. Se um trabalho é frequente e outro é eventual, escolha a última opção.",
    [
      "Sim, todos os trabalhos selecionados",
      "Só algo isolado, fora da minha profissão e sem volume comercial",
      "Tenho situações diferentes ou não sei",
    ],
  ),
  regular: pergunta(
    "Você pediu para participar do regime regular?",
    "É uma escolha feita na Receita por você ou seu representante para calcular os novos impostos sobre consumo (IBS e CBS) pelas regras gerais. Se nunca fez o pedido, marque Não.",
  ),
  receita: pergunta(
    "Quanto você recebeu por conta própria em 2027?",
    "Considere apenas as atividades dos campos abaixo, de janeiro a dezembro de 2027. Informe o bruto recebido antes dos gastos. O lucro é o que sobra depois. Deixe de fora salário, aluguel e faturamento da empresa.",
    [
      "Menos de " + faixa,
      faixa + " ou mais",
      "Só tenho uma estimativa ou não sei",
    ],
  ),
  permitida: pergunta(
    "Todas essas ocupações são permitidas para MEI?",
    "Confira cada atividade no Anexo XI da Resolução CGSN 140/2018. Por exemplo, a advocacia fica fora da lista. Se a ocupação é permitida mas exige conselho, escolha a última opção. As orientações oficiais divergem nessa situação.",
  ),
  livre: pergunta(
    "Você está fora do MEI e sem impedimentos para ser MEI?",
    "Ser sócio de outra empresa, por exemplo, impede a adesão. O nanoempreendedor trabalha em pequena escala e também precisa atender a essas condições. Se ainda não conferiu, escolha a última opção.",
  ),
  quantidade: pergunta(
    "Você alugou quatro ou mais imóveis diferentes em 2026?",
    "Conte imóveis próprios distintos entre janeiro e dezembro, incluindo arrendamento e cessão paga. Trocar de inquilino não aumenta a quantidade. Em caso de copropriedade ou dúvida, escolha a última opção.",
  ),
  alugueis: pergunta(
    "A receita dessas locações em 2026 superou o limite atualizado?",
    "A Receita indicava R$ 260,5 mil em outubro de 2026. O valor muda com a inflação. Compare o total anual com o limite oficial atualizado para o período. Se só conhece a referência de outubro, marque a última opção.",
  ),
  vendas: pergunta(
    "Em 2026, você vendeu pelo menos quatro imóveis adquiridos há menos de cinco anos?",
    "Conte também cessões de direitos. Verifique o tempo entre a aquisição e cada venda. Em herança, doação ou partilha, conte desde a aquisição pelo falecido, doador ou cônjuge meeiro. Na dúvida, escolha a última opção.",
  ),
  obras: pergunta(
    "Você vendeu em 2026 dois ou mais imóveis que você mesmo construiu nos cinco anos anteriores a cada venda?",
    "Inclua cessões de direitos. Confira as datas de construção e venda de cada unidade.",
  ),
  frete: pergunta(
    "Você optou pelo regime regular de IBS e CBS para o transporte de carga em 2027?",
    "Considere o frete como transportador autônomo de carga no CPF. Se não confirmou sua categoria ou não sabe se fez essa opção formal pelos novos tributos, escolha a última resposta.",
  ),
  opcao: pergunta(
    "Como produtor rural, você escolheu o regime regular de IBS e CBS para 2027?",
    "Confira o comprovante da opção. É uma escolha formal para participar da apuração dos novos tributos sobre o consumo.",
  ),
  campo: pergunta(
    "Qual é sua situação rural na entrada de 2027?",
    "Compare a receita bruta rural de 2026 com o limite anual corrigido pela inflação. A base é R$ 3,6 milhões. Para contrato de integração vertical, há uma opção específica. Se começou durante o ano, participa de outras produtoras ou não confirmou a correção, marque caso especial.",
    [
      "Ano completo, produtor independente, abaixo do limite corrigido e sem situações especiais",
      "Produtor independente acima do limite corrigido em 2026, sem situações especiais",
      "No limite, caso especial ou não sei",
      "Somente produção integrada com contrato de integração vertical confirmado",
    ],
  ),
};
export type Chave = keyof typeof perguntas;
export type Respostas = Partial<Record<Chave, number>>;
export function caminho(p: Perfil[], r: Respostas) {
  const etapas: Chave[] = [];
  if (p.includes("servico") || p.includes("app")) {
    etapas.push("habitual");
    if (r.habitual === 0) {
      etapas.push("regular");
      if (r.regular === 1) {
        etapas.push("receita");
        if (r.receita === 0) {
          etapas.push("permitida");
          if (r.permitida === 0) etapas.push("livre");
        }
      }
    }
  }
  if (p.includes("aluguel")) {
    etapas.push("quantidade");
    if (r.quantidade === 0) etapas.push("alugueis");
  }
  if (p.includes("venda")) {
    etapas.push("vendas");
    if (r.vendas === 1) etapas.push("obras");
  }
  if (p.includes("rural")) {
    etapas.push("opcao");
    if (r.opcao === 1) etapas.push("campo");
  }
  if (p.includes("carga")) etapas.push("frete");
  return etapas;
}
export const titulos = {
  sim: "Há indicação de que você precisa do CNPJ técnico.",
  nao: "Suas respostas não indicam obrigação neste momento.",
  rever: "Precisamos entender melhor sua situação.",
};
export function avaliar(p: Perfil[], r: Respostas) {
  const motivos: string[] = [];
  let positivo = false,
    pendente = false;
  function indicar(m: string) {
    positivo = true;
    motivos.push(m);
  }
  function revisar(m: string) {
    pendente = true;
    motivos.push(m);
  }
  const etapas = caminho(p, r);
  if (
    !p.length ||
    !z.array(z.enum(perfisKeys)).safeParse(p).success ||
    (p.includes("nenhum") && p.length > 1) ||
    etapas.some(
      (k) => !Number.isInteger(r[k]) || !perguntas[k].opcoes[r[k] ?? -1],
    ) ||
    Object.keys(r).some((k) => !etapas.includes(k as Chave))
  ) {
    return {
      tipo: "rever" as const,
      motivos: ["Revise as respostas ausentes ou incompatíveis."],
    };
  }
  if (p.includes("duvida") || p.includes("outro"))
    revisar(
      "Separe contratos e comprovantes para identificar a atividade e verificar se há regra especial, como no transporte de cargas ou em cartórios.",
    );
  if (p.includes("emprego") || p.includes("inativo") || p.includes("nenhum")) {
    if (p.includes("emprego"))
      motivos.push(
        "Seu salário, por si só, não gera essa obrigação e fica fora da conta.",
      );
    if (p.includes("inativo"))
      motivos.push("Aposentadoria e pensão ficam fora da conta.");
    if (p.includes("nenhum"))
      motivos.push("Não foi identificada atividade que exija o cadastro.");
  }
  if (p.includes("empresa"))
    motivos.push(
      "O faturamento pelo CNPJ da empresa ou MEI fica separado. Confira se marcou também todo trabalho feito no seu CPF.",
    );
  if (r.habitual === 1)
    motivos.push(
      "Você descreveu um trabalho isolado, sem caráter profissional ou volume comercial.",
    );
  if (r.habitual === 2 || r.regular === 2)
    revisar(
      "Confira a frequência dos serviços e se existe opção formal pelo regime regular.",
    );
  if (r.regular === 0 || r.opcao === 0)
    indicar(
      "Você informou opção pelo regime regular dos tributos sobre consumo.",
    );
  if (r.receita === 1)
    indicar(
      "O trabalho habitual atingiu ou superou " +
        faixa +
        ". A faixa do nanoempreendedor exige receita inferior a esse valor.",
    );
  if (r.receita === 0 && (r.permitida === 1 || r.livre === 1))
    indicar(
      "Seu trabalho habitual não atende às condições do nanoempreendedor. Confira a lista de ocupações e os impedimentos do MEI.",
    );
  if (
    r.permitida === 2 ||
    r.livre === 2 ||
    (r.livre === 0 && p.includes("empresa"))
  )
    revisar(
      "Confirme a ocupação e sua participação em empresa ou MEI. Para atividade permitida que exige conselho, as orientações oficiais divergem. Consulte a Receita antes de aplicar a dispensa.",
    );
  if (r.receita === 2)
    revisar(
      "Confira o total efetivo de 2027 nos recibos e extratos das plataformas. Uma previsão não confirma a faixa anual.",
    );
  if (r.receita === 0 && r.livre === 0 && !p.includes("empresa"))
    motivos.push(
      "A receita está abaixo de " +
        faixa +
        " e você confirmou os demais requisitos da dispensa do nanoempreendedor em 2027.",
    );
  if (r.quantidade === 1 || r.alugueis === 1)
    motivos.push(
      "Em 2026 você não reuniu as duas condições de locação, quatro imóveis distintos ou mais e receita acima do limite corrigido.",
    );
  if (r.alugueis === 0)
    indicar(
      "Em 2026 foram pelo menos quatro imóveis e receita acima do limite corrigido.",
    );
  if (r.quantidade === 2 || r.alugueis === 2)
    revisar(
      "Confira nos contratos os imóveis distintos e compare os recebimentos de 2026 com o limite corrigido.",
    );
  if (r.vendas === 0 || r.obras === 0)
    indicar(
      "As vendas de 2026 atingiram o critério de quantidade e prazo para imóveis adquiridos ou construídos por você.",
    );
  if (r.obras === 1)
    motivos.push(
      "As vendas de 2026 ficaram abaixo dos dois critérios de quantidade e prazo.",
    );
  if (r.vendas === 2 || r.obras === 2)
    revisar("Confira escrituras e datas de aquisição, construção e venda.");
  if (p.includes("cartorio"))
    indicar(
      "O exercício da titularidade ou interinidade de cartório exige identificação própria. Confira se a inscrição já está vinculada à sua atuação.",
    );
  if (r.frete === 0)
    indicar(
      "A opção pelo regime regular afasta a dispensa do transportador autônomo. Confirme a disponibilidade da categoria na Receita antes do pedido.",
    );
  if (r.frete === 1)
    motivos.push(
      "Como transportador autônomo de carga sem opção pelo regime regular, você tem dispensa temporária até 31/12/2028.",
    );
  if (r.frete === 2)
    revisar(
      "Confira o registro de transportador e o comprovante da opção pelo regime regular.",
    );
  if (r.campo === 3)
    motivos.push(
      "A produção exclusivamente integrada, com contrato de integração vertical e sem opção regular, tem tratamento próprio. Para produtor rural pessoa física não contribuinte, a dispensa cadastral vai até 31/12/2028.",
    );
  if (r.campo === 0)
    motivos.push(
      "A receita rural ficou abaixo do limite e você não optou pelo regime regular. A dispensa cadastral rural para não contribuintes vai até 31/12/2028.",
    );
  if (r.campo === 1)
    indicar(
      "A receita rural de 2026 passou do limite corrigido. Confira o mês do excesso para determinar o início exato.",
    );
  if (r.campo === 2 || r.opcao === 2)
    revisar(
      "Confira a opção rural, o limite corrigido e a receita por mês com seus documentos de produção.",
    );
  return {
    tipo: positivo
      ? ("sim" as const)
      : pendente
        ? ("rever" as const)
        : ("nao" as const),
    motivos,
  };
}
export const perfisKeys = Object.keys(perfis) as [Perfil, ...Perfil[]];
