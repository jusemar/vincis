import type { ItemCatalogo } from './schema'
/** Rascunho do formulário: campos vazios são validados ao salvar. */
export function novoItemCatalogo(tipo: ItemCatalogo['tipo']): ItemCatalogo {
  return { tipo, slug: `${tipo}-novo`, titulo: '', descricao: '', categoria: tipo === 'servico' ? 'Empresas' : 'Diferenciais',
    icone: tipo === 'servico' ? 'file' : 'choice', ordem: 0, destaque: false, publico: '', introducao: '', etapas: [''], perguntas: [] }
}
