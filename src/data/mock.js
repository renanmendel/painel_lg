// src/data/mock.js

/**
 * Retorna o objeto vendedor correspondente ao ID.
 * Se não encontrar, devolve um objeto vazio para evitar quebras.
 */
function getVendedor(vendedores, vendedorId) {
  if (!Array.isArray(vendedores)) return {};
  return vendedores.find((x) => x.id === vendedorId) || {};
}

/**
 * Calcula a comissão de uma venda baseada no perfil do vendedor.
 * Suporta:
 *  - Comissão fixa (percentual único)
 *  - Comissão variável por faixas (comissao_tabela: [{min, max, percentual}])
 */
export function calcularComissaoVenda(venda, vendedor) {
  const valor = Number(venda?.valor || 0);

  // Comissão fixa
  if (vendedor?.comissao_tipo === "fixa") {
    const p = Number(vendedor?.comissao_percentual || 0);
    return (valor * p) / 100;
  }

  // Comissão variável (faixas)
  if (
    vendedor?.comissao_tipo === "variavel" &&
    Array.isArray(vendedor?.comissao_tabela)
  ) {
    const faixa = vendedor.comissao_tabela.find((f) => {
      const min = Number(f?.min ?? 0);
      const max = f?.max == null ? null : Number(f.max);
      const dentroMin = valor >= min;
      const dentroMax = max == null ? true : valor <= max;
      return dentroMin && dentroMax;
    });

    const p = faixa ? Number(faixa.percentual || 0) : 0;
    return (valor * p) / 100;
  }

  // Padrão (sem comissão definida)
  return 0;
}

/**
 * Gera o resumo mensal por vendedor (usado no "Top vendedores" e cards).
 * - Filtra vendas do mês (pelo prefixo "YYYY-MM").
 * - Considera APENAS vendas com status "Entregue" para comissão/total do mês (como seu painel).
 * - Usa os campos do vendedor (comissão fixa/variável, meta, ativo).
 * - Se "pagamentos" for fornecido, marca "situacao" = "Pago" para quem tiver pagamento no mês.
 *
 * @param {Object} params
 * @param {Array} params.vendas         Lista de vendas (campos: data, valor, status, vendedor_id, vendedor_nome, ...)
 * @param {Array} params.vendedores     Lista de vendedores (campos: id, nome, comissao_tipo, comissao_percentual, comissao_tabela, meta_mensal, ativo)
 * @param {Array} [params.pagamentos]   Lista de pagamentos do mês (opcional) — se existir, ajuda a definir "situacao"
 * @param {string} params.mes           Referência do mês "YYYY-MM"
 * @returns {Array}                     Linhas de resumo por vendedor
 */
export function resumoMensalComissoes({
  vendas = [],
  vendedores = [],
  pagamentos = [],
  mes,
}) {
  const prefix = `${mes}-`;

  // Apenas vendas do mês
  const doMes = (Array.isArray(vendas) ? vendas : []).filter((v) =>
    String(v?.data || "").startsWith(prefix)
  );

  // Apenas entregues contam para total/comissão do mês
  const entregues = doMes.filter((v) => v?.status === "Entregue");

  // Index de pagamentos por vendedor (opcional)
  const pgIndex = new Map();
  if (Array.isArray(pagamentos)) {
    pagamentos.forEach((p) => {
      // Ex.: pagamentos: [{ vendedor_id, mes: "2025-10", status: "Pago", ... }]
      if (p?.mes === mes && p?.vendedor_id) {
        pgIndex.set(p.vendedor_id, String(p.status || "Pendente"));
      }
    });
  }

  // Acumula por vendedor
  const acc = new Map();

  entregues.forEach((v) => {
    const vId = v?.vendedor_id;
    const vend = getVendedor(vendedores, vId);
    const nomeVend = v?.vendedor_nome || vend?.nome || vId || "—";

    const comissaoVenda = calcularComissaoVenda(v, vend);
    const atual = acc.get(vId) || {
      vendedor_id: vId || "—",
      vendedor: nomeVend,
      total: 0,
      comissao: 0,
      comissao_percentual:
        vend?.comissao_tipo === "fixa"
          ? Number(vend?.comissao_percentual || 0)
          : null,
      meta: Number(vend?.meta_mensal || 0),
      ativo: vend?.ativo ?? true,
      comissao_tipo: vend?.comissao_tipo || "fixa",
    };

    atual.total += Number(v?.valor || 0);
    atual.comissao += Number(comissaoVenda || 0);

    acc.set(vId, atual);
  });

  // Transforma em array e calcula flags finais
  const linhas = Array.from(acc.values()).map((r) => {
    const situacao = pgIndex.get(r.vendedor_id) || "Pendente";
    const meta_atingida = r.meta > 0 ? Number(r.total || 0) >= Number(r.meta) : false;

    return {
      ...r,
      total: Number(r.total || 0),
      comissao: Number(r.comissao || 0),
      meta_atingida,
      situacao, // "Pago" | "Pendente" (ou conforme seu fluxo)
    };
  });

  // Ordenação padrão (decrescente por total)
  linhas.sort((a, b) => b.total - a.total);
  return linhas;
}
