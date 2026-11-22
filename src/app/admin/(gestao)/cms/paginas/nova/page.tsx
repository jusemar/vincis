import { exigirGestorDaPlataforma } from '@/features/admin/lib/exigir-gestor'
import { FormularioPaginaCms } from '@/features/cms/components/admin/FormularioPaginaCms'

/** Nova página do CMS. Mesma porta do módulo: só o Gestor chega aqui. */
export default async function NovaPaginaCmsRoute({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  await exigirGestorDaPlataforma()
  const { tipo } = await searchParams
  const tipoInicial = tipo === 'servico' || tipo === 'diferencial' || tipo === 'faq' || tipo === 'contato' ? tipo : undefined
  return (
    <>
      <h1 className="mx-auto mb-4 max-w-6xl text-2xl font-bold">{tipoInicial === 'faq' ? 'Nova pergunta' : tipoInicial === 'contato' ? 'Bloco de contato' : 'Nova página'}</h1>
      <FormularioPaginaCms tipoInicial={tipoInicial} />
    </>
  )
}
