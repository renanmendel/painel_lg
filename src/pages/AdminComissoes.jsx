// src/pages/AdminComissoes.jsx
import React, { useMemo, useState } from "react";
import Badge from "../components/Badge";
import { resumoMensalComissoes } from "../data/mock";
import { useMock } from "../store/mockStore";
import { exportToCSV, exportTableToPDF } from "../utils/exporters";

export default function AdminComissoes() {
  const { vendas, vendedores, pagamentos, setPagamentoMes } = useMock();
  const [mesRef, setMesRef] = useState("2025-10");

  const linhas = useMemo(() => {
    return resumoMensalComissoes({ vendas, vendedores, pagamentos, mes: mesRef });
  }, [vendas, vendedores, pagamentos, mesRef]);

  function marcarComoPago(vendedor_id) {
    const confirmacao = window.confirm("Confirmar pagamento deste vendedor?");
    if (confirmacao) {
      const hoje = new Date().toISOString().slice(0, 10);
      setPagamentoMes(vendedor_id, mesRef, "Pago", hoje);
    }
  }

  return (
    <div className="space-y-4">
      {/* filtro de mês */}
      <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm">
        <label className="block text-xs text-slate-500 mb-1">Mês</label>
        <input
          type="month"
          value={mesRef}
          onChange={(e) => setMesRef(e.target.value)}
          className="px-3 py-2 rounded-xl border bg-white"
        />
      </div>

           {/* EXPORTAÇÕES */}
      <div className="flex gap-2">
        <button
          onClick={()=>{
            const headers = ["Vendedor","Total","Comissão","Meta","Meta atingida","Situação","Status vendedor"];
            const rows = linhas.map(r=>[
              r.vendedor,
              r.total,
              r.comissao,
              r.meta,
              r.meta_atingida ? "Sim" : "Não",
              r.situacao,
              r.ativo ? "Ativo" : "Inativo"
            ]);
            exportToCSV(`comissoes-${linhas[0]?.mes || "mes"}.csv`, rows, headers);
          }}
          className="px-3 py-2 rounded-xl border bg-white hover:shadow"
        >
          Exportar CSV
        </button>

        <button
          onClick={()=>{
            const head = ["Vendedor","Total","Comissão","Meta","Meta atingida","Situação","Status vendedor"];
            const body = linhas.map(r=>[
              r.vendedor,
              `R$ ${r.total.toLocaleString()}`,
              `R$ ${r.comissao.toLocaleString()}`,
              `R$ ${r.meta.toLocaleString()}`,
              r.meta_atingida ? "Sim" : "Não",
              r.situacao,
              r.ativo ? "Ativo" : "Inativo"
            ]);
            exportTableToPDF({
              filename: `comissoes-${linhas[0]?.mes || "mes"}.pdf`,
              title: `Comissões — ${linhas[0]?.mes || ""}`,
              head, body
            });
          }}
          className="px-3 py-2 rounded-xl border bg-white hover:shadow"
        >
          Exportar PDF
        </button>
      </div>
 

      {/* tabela de comissões */}
      <div className="rounded-2xl overflow-hidden border border-white/60 shadow-sm bg-white">
        <div className="px-4 py-3 border-b bg-white/60 text-slate-700 font-medium">
          Comissões — {mesRef}
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3">Vendedor</th>
                <th className="text-left px-4 py-3">Total vendido</th>
                <th className="text-left px-4 py-3">Comissão</th>
                <th className="text-left px-4 py-3">Meta</th>
                <th className="text-left px-4 py-3">Meta atingida</th>
                <th className="text-left px-4 py-3">Situação</th>
                <th className="text-left px-4 py-3">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {linhas.map((r, i) => (
                <tr key={i} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{r.vendedor}</div>
                    <div className="text-xs text-slate-500">{r.comissao_percentual}% comissão</div>
                  </td>
                  <td className="px-4 py-3">R$ {r.total.toLocaleString()}</td>
                  <td className="px-4 py-3">R$ {r.comissao.toLocaleString()}</td>
                  <td className="px-4 py-3">R$ {r.meta.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <Badge tone={r.meta_atingida ? "success" : "warn"}>
                      {r.meta_atingida ? "Sim" : "Não"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={r.situacao === "Pago" ? "success" : "warn"}>{r.situacao}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {r.situacao === "Pago" ? (
                      <span className="text-xs text-slate-500">Pago</span>
                    ) : (
                      <button
                        onClick={() => marcarComoPago(r.vendedor_id)}
                        className="px-3 py-1 rounded-xl border bg-white text-xs hover:shadow"
                      >
                        Marcar como pago
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {linhas.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-slate-500" colSpan={7}>
                    Nenhum dado disponível para {mesRef}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
