// src/pages/SellerVendas.jsx
import React, { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import Badge from "../components/Badge";
import FilterBar from "../components/FilterBar";
import { useMock } from "../store/mockStore";

export default function SellerVendas(){
  const { id } = useParams(); // vendedor_id
  const { vendas } = useMock();

  const [filtros, setFiltros] = useState({ ini: "", fim: "", status: "" });

  const lista = useMemo(() => {
    return (vendas || [])
      .filter(v => v.vendedor_id === id)
      .filter(v => {
        const okStatus = filtros.status ? v.status === filtros.status : true;
        const d = new Date(v.data);
        const okIni = filtros.ini ? d >= new Date(filtros.ini) : true;
        const okFim = filtros.fim ? d <= new Date(filtros.fim) : true;
        return okStatus && okIni && okFim;
      });
  }, [vendas, id, filtros]);

  return (
    <div className="space-y-4">
      {/* FilterBar em modo vendedor (isAdmin = false oculta seletor de vendedor) */}
      <FilterBar isAdmin={false} filtros={filtros} setFiltros={setFiltros} />

      <div className="rounded-2xl overflow-hidden border border-white/60 shadow-sm bg-white">
        <div className="px-4 py-3 border-b bg-white/60 text-slate-700 font-medium">
          Minhas vendas (filtradas)
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3">Data</th>
                <th className="text-left px-4 py-3">Cliente</th>
                <th className="text-left px-4 py-3">Produto</th>
                <th className="text-left px-4 py-3">Valor</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Comissão</th>
                <th className="text-left px-4 py-3">Pago</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {lista.map(v => (
                <tr key={v.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3">{new Date(v.data).toLocaleDateString()}</td>
                  <td className="px-4 py-3">{v.cliente}</td>
                  <td className="px-4 py-3">{v.produto}</td>
                  <td className="px-4 py-3">R$ {Number(v.valor).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={v.status==="Entregue" ? "success" : v.status==="Transporte" ? "warn" : "danger"}>
                      {v.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">R$ {Number(v.comissao).toFixed(2)}</td>
                  <td className="px-4 py-3">{v.pago ? <Badge tone="success">Pago</Badge> : <Badge tone="warn">Pendente</Badge>}</td>
                </tr>
              ))}
              {lista.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-slate-500" colSpan={7}>
                    Nenhum resultado com os filtros atuais.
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
