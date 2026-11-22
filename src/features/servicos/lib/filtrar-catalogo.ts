import type { ItemCatalogo } from './schema';
const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
export function filtrarCatalogo(itens: ItemCatalogo[], busca: string, categoria: string, pagina: number) {
    const servicos = itens.filter(item => item.tipo === 'servico');
    const categorias = [...new Set(servicos.map(item => item.categoria))];
    const filtrados = servicos.filter(item => (!categoria || item.categoria === categoria) && normalizar(item.titulo + ' ' + item.descricao).includes(normalizar(busca)));
    const paginas = Math.max(1, Math.ceil(filtrados.length / 12));
    const atual = Math.min(Math.max(1, Math.floor(pagina)), paginas);
    return { categorias, filtrados, paginas, atual };
}
