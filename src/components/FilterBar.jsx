// src/components/FilterBar.jsx
import React, { useEffect } from "react";
import { useMock } from "../store/mockStore";
import { useAuth } from "../store/auth";

export default function FilterBar({ isAdmin = true, filtros, setFiltros }) {
  const { vendedores, ready } = useMock();  // vem do Firestore
  const { role, vendedorId } = useAuth();

  // Se for seller, fixa o vendedor no filtro (e esconde o seletor)
  useEffect(() => {
    if (role === "seller" && vendedorId && filtros.vendedor !== vendedorId) {
      setFiltros((f) => ({ ...f, vendedor: vendedorId }));
    }
  }, [role, vendedorId, setFiltros]); // eslint-disable-line

  return (
    <div className="flex flex-wrap items-end gap-3 bg-white/70 border border-white/60 rounded-2xl p-3">
      <div>
        <label className="block text-xs text-slate-500 mb-1">Início</label>
        <input
          type="date"
          className="px-3 py-2 rounded-xl border bg-white"
          value={filtros.ini || ""}
          onChange={(e) => setFiltros((f) => ({ ...f, ini: e.target.value }))}
        />
      </div>

      <div>
        <label className="block text-xs text-slate-500 mb-1">Fim</label>
        <input
          type="date"
          className="px-3 py-2 rounded-xl border bg-white"
          value={filtros.fim || ""}
          onChange={(e) => setFiltros((f) => ({ ...f, fim: e.target.value }))}
        />
      </div>

      <div>
        <label className="block text-xs text-slate-500 mb-1">Status</label>
        <select
          className="px-3 py-2 rounded-xl border bg-white"
          value={filtros.status || ""}
          onChange={(e) =>
            setFiltros((f) => ({ ...f, status: e.target.value }))
          }
        >
          <option value="">Todos</option>
          <option value="Entregue">Entregue</option>
          <option value="Transporte">Transporte</option>
          <option value="Cancelado">Cancelado</option>
          <option value="Pendente">Pendente</option>
        </select>
      </div>

      {/* Admin escolhe vendedor; Seller não vê o seletor */}
      {isAdmin && role === "admin" && (
        <div>
          <label className="block text-xs text-slate-500 mb-1">Vendedor</label>
          <select
            className="px-3 py-2 rounded-xl border bg-white min-w-[220px]"
            value={filtros.vendedor || ""}
            onChange={(e) =>
              setFiltros((f) => ({ ...f, vendedor: e.target.value }))
            }
          
          >
            <option value="">Todos</option>
            {(vendedores || []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.nome || v.id}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
