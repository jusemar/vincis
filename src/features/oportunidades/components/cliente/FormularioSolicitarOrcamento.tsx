'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Paperclip, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { criarOportunidade } from '../../actions/oportunidades'
import { ABRANGENCIAS, ABRANGENCIA_PADRAO } from '../../constants/abrangencia'
import {
  CATEGORIAS_OPORTUNIDADE,
  CATEGORIA_OPORTUNIDADE,
  LIMITE_ANEXOS_OPORTUNIDADE,
  LIMITE_DESCRICAO_OPORTUNIDADE,
  type CategoriaOportunidade,
} from '../../constants/oportunidade'

/**
 * Tempo do aviso de "entre para enviar".
 *
 * Mais longo que o padrão do Sonner de propósito: é uma orientação com dois
 * passos (entrar **e** confirmar a conta), não um "salvo com sucesso". O limite
 * global de toasts empilhados continua o do projeto.
 */
const DURACAO_AVISO_LOGIN = 8000

/** Mesma altura dos `Input` do design system — o `select` nativo não a herda. */
const CLASSE_SELECT =
  'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30'

const CLASSE_AJUDA = 'text-[11px] leading-snug text-muted-foreground'

/**
 * O Profissional escolhido, quando o pedido nasce no perfil dele.
 *
 * `categorias` são as áreas públicas que **aquele** cadastro realmente alcança
 * — nunca a lista inteira da plataforma. É o que impede o Cliente de pedir a um
 * advogado um trabalho contábil por engano, e o servidor confere a mesma coisa
 * contra o cadastro real antes de gravar.
 */
/** Quantas especialidades a lista compacta mostra antes de "Ver mais". */
const LIMITE_ESPECIALIDADES_COMPACTO = 8

export type DestinatarioDaSolicitacao = {
  id: string
  nome: string
  categorias: CategoriaOportunidade[]
  /**
   * Advogado no Perfil Essencial: recebe documentos por e-mail, não pela
   * Vincis. O campo de anexos sai do formulário (o servidor também recusa).
   */
  documentosPorEmail?: boolean
  /**
   * Especialidades que este destinatário oferece, por categoria (resolvidas do
   * cadastro no servidor). Ausente = vocabulário da categoria. Lista vazia =
   * campo omitido. O Assistente Contábil oferece só a própria atuação.
   */
  especialidadesPorCategoria?: Partial<Record<CategoriaOportunidade, string[]>>
}

/**
 * Formulário de solicitação de orçamento — o mesmo nas duas portas de entrada.
 *
 * Sem `destinatario`, é o formulário público de `/profissionais`: a pessoa está
 * comparando profissionais quando percebe que não sabe qual escolher, e o
 * pedido vai para a categoria inteira. Com `destinatario`, é o mesmo formulário
 * aberto no perfil de alguém — mesmos campos, mesmas validações, mesmos anexos
 * —, e a única diferença é que o pedido vai só para aquela pessoa e a categoria
 * fica restrita ao que ela pode prestar.
 *
 * Um componente só, e não dois, porque duplicá-lo significaria manter duas
 * versões da mesma validação, do mesmo limite de descrição e do mesmo
 * tratamento de sessão.
 *
 * Não vive em modal: a pessoa está lendo a página quando decide pedir, e tirá-la
 * dali para um diálogo é justamente perder esse contexto. Pelo mesmo motivo o
 * formulário é **compacto** — ele divide a tela com o que estava sendo lido.
 *
 * O envio é um `FormData` por causa dos anexos — mesmo caminho que o anexo de
 * Atendimento já usa. Nada é enviado sem sessão: a recusa vem do servidor, o
 * texto digitado permanece na tela e a pessoa é levada ao login.
 */
export function FormularioSolicitarOrcamento({
  onCancelar,
  onEnviada,
  destinatario,
  descricaoInicial = '',
  onPrecisaEntrar,
}: {
  onCancelar: () => void
  onEnviada?: () => void
  /** Presente = solicitação privada, dirigida a este Profissional. */
  destinatario?: DestinatarioDaSolicitacao
  /**
   * Texto de partida — o serviço do catálogo que levou a pessoa a pedir
   * orçamento. Só um rascunho: a pessoa edita, e o servidor valida tudo.
   */
  descricaoInicial?: string
  /**
   * Quem hospeda o formulário sabe abrir o login sem sair da página (o perfil
   * do Profissional, por exemplo). Sem isto, vale o caminho de sempre.
   */
  onPrecisaEntrar?: () => void
}) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  /**
   * As categorias oferecidas.
   *
   * No privado, exatamente as do destinatário; no público, todas. A primeira
   * já vem escolhida — no caso mais comum (um Profissional de uma área só) isso
   * significa que não há nada para escolher, e o campo vira leitura.
   */
  const categoriasOferecidas = destinatario?.categorias ?? CATEGORIAS_OPORTUNIDADE
  const [categoria, setCategoria] = useState<CategoriaOportunidade>(
    categoriasOferecidas[0] ?? 'contabilidade',
  )
  const [especialidades, setEspecialidades] = useState<string[]>([])
  // As do destinatário quando houver (mesma lista que o servidor aceita);
  // sem destinatário, o vocabulário da categoria, como sempre.
  const especialidadesOferecidas: readonly string[] =
    destinatario?.especialidadesPorCategoria?.[categoria] ??
    CATEGORIA_OPORTUNIDADE[categoria].especialidades
  // Lista compacta: as primeiras opções e as já escolhidas; o resto abre em
  // "Ver mais especialidades". Quebra em linhas — nunca rolagem horizontal.
  const [mostrarTodas, setMostrarTodas] = useState(false)
  const visiveis = mostrarTodas
    ? especialidadesOferecidas
    : especialidadesOferecidas.filter(
        (item, indice) => indice < LIMITE_ESPECIALIDADES_COMPACTO || especialidades.includes(item),
      )
  const ocultas = especialidadesOferecidas.length - visiveis.length
  const [descricao, setDescricao] = useState(descricaoInicial)
  const [anexos, setAnexos] = useState<File[]>([])
  const [enviando, iniciarTransicao] = useTransition()

  function alternarEspecialidade(item: string) {
    setEspecialidades((atual) =>
      atual.includes(item)
        ? atual.filter((escolhida) => escolhida !== item)
        : [...atual, item],
    )
  }

  /** Trocar de categoria zera as especialidades: elas pertencem à categoria. */
  /**
   * Trocar de categoria remove só as especialidades que não existem na nova
   * (os catálogos são próprios de cada categoria); descrição, abrangência,
   * valor e anexos continuam como estavam.
   */
  function trocarCategoria(nova: CategoriaOportunidade) {
    const daNova =
      destinatario?.especialidadesPorCategoria?.[nova] ??
      CATEGORIA_OPORTUNIDADE[nova].especialidades
    setCategoria(nova)
    setEspecialidades((atual) => atual.filter((item) => daNova.includes(item)))
    setMostrarTodas(false)
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const dados = new FormData(evento.currentTarget)
    // As especialidades são estado do componente (chips), não campos do HTML.
    dados.delete('especialidades')
    for (const item of especialidades) dados.append('especialidades', item)
    // A categoria também é estado quando o campo é leitura (destinatário de uma
    // área só): sem isto o `select` inexistente não mandaria nada.
    dados.set('categoria', categoria)

    iniciarTransicao(async () => {
      const resultado = await criarOportunidade(dados)

      if (!resultado.sucesso) {
        if (resultado.precisaEntrar) {
          toast.info(resultado.mensagem, { duration: DURACAO_AVISO_LOGIN })
          // O texto digitado continua neste formulário, que segue montado.
          if (onPrecisaEntrar) onPrecisaEntrar()
          else router.push('/profissionais?entrar=1')
          return
        }
        toast.error(resultado.mensagem, {
          duration: resultado.contaNaoConfirmada
            ? DURACAO_AVISO_LOGIN
            : undefined,
        })
        return
      }

      toast.success(resultado.mensagem)
      formRef.current?.reset()
      setEspecialidades([])
      setDescricao('')
      setAnexos([])
      onEnviada?.()
      onCancelar()
      router.refresh()
    })
  }

  return (
    <form
      ref={formRef}
      className="mt-5 space-y-4 border-t pt-5"
      onSubmit={enviar}
    >
      {/* O destinatário viaja no próprio formulário. Quem ele é, se pode
          operar e se atende a categoria são perguntas do servidor — este campo
          só diz para quem o Cliente quis pedir. */}
      {destinatario ? (
        <input type="hidden" name="destinatarioId" value={destinatario.id} />
      ) : null}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
        <div className="space-y-1.5">
          <Label htmlFor="oportunidade-categoria" className="text-xs">
            Categoria
          </Label>
          {/* Uma categoria só não é uma escolha: mostrar um `select` de uma
              opção pediria uma decisão que não existe. O valor continua sendo
              enviado — vem do estado, não do campo. */}
          {categoriasOferecidas.length === 1 ? (
            <p
              id="oportunidade-categoria"
              className="flex h-9 items-center rounded-md border border-input bg-muted/30 px-3 text-sm"
            >
              {CATEGORIA_OPORTUNIDADE[categoria].rotulo}
            </p>
          ) : (
            <select
              id="oportunidade-categoria"
              name="categoria"
              value={categoria}
              onChange={(e) =>
                trocarCategoria(e.target.value as CategoriaOportunidade)
              }
              className={CLASSE_SELECT}
            >
              {categoriasOferecidas.map((item) => (
                <option key={item} value={item}>
                  {CATEGORIA_OPORTUNIDADE[item].rotulo}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="oportunidade-abrangencia" className="text-xs">
            Abrangência
          </Label>
          {/* `BR` significa o país inteiro. É o código, e é assim que ele
              aparece — sem legenda ao lado. */}
          <select
            id="oportunidade-abrangencia"
            name="abrangencia"
            defaultValue={ABRANGENCIA_PADRAO}
            className={CLASSE_SELECT}
          >
            {ABRANGENCIAS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      {especialidadesOferecidas.length ? (
      <div className="space-y-1.5">
        <Label className="text-xs">Especialidades (opcional)</Label>
        {/* Visíveis, não escondidas em dropdown: são o que ajuda o Cliente a
            reconhecer o próprio caso, e ele precisa vê-las para reconhecer. */}
        <div className="flex flex-wrap gap-1.5">
          {visiveis.map((item) => {
            const escolhida = especialidades.includes(item)
            return (
              <button
                key={item}
                type="button"
                aria-pressed={escolhida}
                onClick={() => alternarEspecialidade(item)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  escolhida
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-primary/10 text-primary hover:bg-primary/20'
                }`}
              >
                {item}
              </button>
            )
          })}
          {ocultas > 0 || mostrarTodas ? (
            <button
              type="button"
              aria-expanded={mostrarTodas}
              onClick={() => setMostrarTodas((atual) => !atual)}
              className="rounded-md px-2 py-1 text-[11px] font-semibold text-foreground underline-offset-2 hover:underline"
            >
              {mostrarTodas ? 'Ver menos' : `Ver mais especialidades (${ocultas})`}
            </button>
          ) : null}
        </div>
      </div>
      ) : null /* Sem opção adequada: campo opcional omitido; a descrição livre segue. */}

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor="oportunidade-descricao" className="text-xs">
            Descreva o que você precisa
          </Label>
          {/* Discreto de propósito: o contador serve de referência, não de
              elemento principal do formulário. */}
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {descricao.length} / {LIMITE_DESCRICAO_OPORTUNIDADE}
          </span>
        </div>
        <Textarea
          id="oportunidade-descricao"
          name="descricao"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          // O `maxLength` evita a digitação além do teto; o Zod e o servidor
          // recusam o que vier por outro caminho. Nada é truncado em silêncio.
          maxLength={LIMITE_DESCRICAO_OPORTUNIDADE}
          placeholder="Ex.: Preciso abrir uma empresa de prestação de serviços e organizar os impostos do primeiro ano."
          rows={4}
          required
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="oportunidade-valor" className="text-xs">
            Quanto pretende investir? (opcional)
          </Label>
          <Input
            id="oportunidade-valor"
            name="valorPretendido"
            inputMode="decimal"
            placeholder="1.500,00"
          />
          <p className={CLASSE_AJUDA}>
            Só uma referência. Os profissionais podem propor outros valores.
          </p>
        </div>

        {destinatario?.documentosPorEmail ? (
          <div className="space-y-1.5">
            <Label className="text-xs">Documentos</Label>
            <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Este profissional recebe documentos por e-mail, fora da Vincis. Descreva o caso aqui; o e-mail
              profissional de contato aparece no atendimento, quando ele for aberto.
            </p>
          </div>
        ) : (
        <div className="space-y-1.5">
          <Label htmlFor="oportunidade-anexos" className="text-xs">
            Anexos (opcional)
          </Label>
          <Label
            htmlFor="oportunidade-anexos"
            className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 text-xs font-normal text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <Paperclip className="size-3.5 shrink-0" />
            <span className="truncate">
              {anexos.length
                ? anexos.map((arquivo) => arquivo.name).join(', ')
                : 'Escolher arquivos ou imagens'}
            </span>
          </Label>
          <Input
            id="oportunidade-anexos"
            name="anexos"
            type="file"
            multiple
            accept=".txt,.pdf,.jpg,.jpeg,.png,text/plain,application/pdf,image/jpeg,image/png"
            /* `sr-only` sozinho perdia para o `w-full` do Input: o campo escondido
               ficava com a largura do card e passava 2px da tela no celular,
               abrindo rolagem horizontal. 1×1px, sem padding e borda. */
            className="sr-only h-px w-px border-0 p-0"
            onChange={(e) => setAnexos(Array.from(e.target.files ?? []))}
          />
          <p className={CLASSE_AJUDA}>
            Até {LIMITE_ANEXOS_OPORTUNIDADE} arquivos de 10 MB — TXT, PDF, JPG
            ou PNG.
          </p>
        </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className={`${CLASSE_AJUDA} max-w-md`}>
          {destinatario ? (
            <>
              Sua solicitação será enviada somente para{' '}
              <b className="font-semibold text-foreground">
                {destinatario.nome}
              </b>
              . Nenhum outro profissional vai vê-la, e a resposta fica no seu
              painel Vincis.
            </>
          ) : (
            <>
              Sua solicitação será exibida aos profissionais compatíveis, que
              também podem ser avisados por e-mail{' '}
              {categoria === 'advocacia'
                ? 'apenas com a categoria e a especialidade'
                : 'com seu primeiro nome e um trecho da descrição'}
              . Não inclua documentos ou contatos no texto. As
              propostas recebidas ficarão disponíveis somente no seu painel
              Vincis.
            </>
          )}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancelar}>
            <X className="size-4" />
            Fechar
          </Button>
          <Button type="submit" size="sm" disabled={enviando}>
            {enviando ? 'Enviando...' : 'Enviar solicitação'}
          </Button>
        </div>
      </div>
    </form>
  )
}
