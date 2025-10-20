// src/pages/AdminDashboard.jsx
import React, { useMemo, useState } from "react";
import Badge from "../components/Badge";
import { useMock } from "../store/mockStore";
import { useAuth } from "../store/auth";
import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend
} from "recharts";

/** Cartazinho simples */
function Card({ title, value, subtitle }) {
  return (
    <div className="rounded-2xl bg-white p-5 border border-white/60 shadow-sm">
      <div className="text-xs uppercase tracking-wide text-slate-500">{title}</div>
      <div className="mt-2 text-2xl font-semibold text-slate-800">{value}</div>
      {subtitle && <div className="mt-1 text-xs text-slate-500">{subtitle}</div>}
    </div>
  );
}

/** Resumo mensal (global) por vendedor: total, comissão, meta, situação */
function resumoMensalComissoes({ vendas, vendedores, pagamentos, mes }) {
  const prefix = `${mes}-`;
  const entregueMes = (vendas || []).filter(v => String(v.data).startsWith(prefix) && v.status === "Entregue");

  const vendMap = new Map(); // id -> { vendedor, total, comissao, meta, ... }

  (vendedores || []).forEach(v => {
    vendMap.set(v.id, {
      vendedor_id: v.id,
      vendedor: v.nome || v.id,
      comissao_percentual: v.comissao_percentual ?? 10,
      meta: v.meta_mensal ?? 0,
      total: 0,
      comissao: 0,
      ativo: v.ativo ?? true,
      situacao: "Pendente",
    });
  });

  entregueMes.forEach(v => {
    const id = v.vendedor_id;
    if (!vendMap.has(id)) {
      vendMap.set(id, {
        vendedor_id: id,
        vendedor: v.vendedor_nome || id,
        comissao_percentual: 10,
        meta: 0,
        total: 0,
        comissao: 0,
        ativo: true,
        situacao: "Pendente",
      });
    }
    const rec = vendMap.get(id);
    const valor = Number(v.valor) || 0;
    const com = Number(v.comissao) || 0;
    rec.total += valor;
    rec.comissao += com;
  });

  (pagamentos || [])
    .filter(p => p.mes === mes)
    .forEach(p => {
      if (!vendMap.has(p.vendedor_id)) return;
      vendMap.get(p.vendedor_id).situacao = p.situacao || "Pendente";
    });

  return Array.from(vendMap.values()).map(r => ({
    ...r,
    meta_atingida: r.total >= (r.meta || 0),
  }));
}

export default function AdminDashboard() {
  const { vendas, vendedores, pagamentos } = useMock();
  const { role, vendedorId } = useAuth();
  const isAdmin = role === "admin";

  // sempre declarar hooks no topo (sem condicional)
  const [mesRef, setMesRef] = useState(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  });

  // vendedor filtrado (admin escolhe; seller travado no próprio)
  const [vendFiltro, setVendFiltro] = useState(isAdmin ? "" : (vendedorId || ""));

  const prefix = `${mesRef}-`;

  // Linhas “Top vendedores” (GLOBAL, sem filtro)
  const linhas = useMemo(
    () => resumoMensalComissoes({ vendas, vendedores, pagamentos, mes: mesRef }),
    [vendas, vendedores, pagamentos, mesRef]
  );

  // Base do mês (com filtro de vendedor aplicado só nos cards/gráficos)
  const doMesBase = useMemo(() => {
    const base = (Array.isArray(vendas) ? vendas : []).filter(v => String(v.data).startsWith(prefix));
    return vendFiltro ? base.filter(v => v.vendedor_id === vendFiltro) : base;
  }, [vendas, prefix, vendFiltro]);

  const entregues = useMemo(() => doMesBase.filter(v => v.status === "Entregue"), [doMesBase]);

  const totalVendasMes = entregues.reduce((acc, v) => acc + (Number(v.valor) || 0), 0);
  const totalComissaoMes = entregues.reduce((acc, v) => acc + (Number(v.comissao) || 0), 0);
  const qtdEntregues = entregues.length;
  const ticketMedio = qtdEntregues > 0 ? totalVendasMes / qtdEntregues : 0;
  const qtdPedidosMes = doMesBase.length;

  const top = useMemo(
    () => [...linhas].sort((a, b) => b.total - a.total).slice(0, 5),
    [linhas]
  );

  // Datasets gráficos (respeitam o filtro vendFiltro)
  const dataPorVendedor = useMemo(() => {
    const map = new Map();
    entregues.forEach(v => {
      const key = v.vendedor_nome || v.vendedor_id;
      map.set(key, (map.get(key) || 0) + (Number(v.valor) || 0));
    });
    return Array.from(map, ([name, total]) => ({ name, total: Number(total.toFixed(2)) }));
  }, [entregues]);

  const dataPorStatus = useMemo(() => {
    const map = new Map();
    doMesBase.forEach(v => {
      map.set(v.status, (map.get(v.status) || 0) + (Number(v.valor) || 0));
    });
    return Array.from(map, ([status, total]) => ({ status, total: Number(total.toFixed(2)) }));
  }, [doMesBase]);

  const PIE_COLORS = ["#8b5cf6", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9"];

  const nomeVendSelecionado =
    (vendedores || []).find(x => x.id === vendFiltro)?.nome ||
    (vendedores || []).find(x => x.id === vendedorId)?.nome ||
    null;

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Mês</label>
            <input
              type="month"
              value={mesRef}
              onChange={(e) => setMesRef(e.target.value)}
              className="px-3 py-2 rounded-xl border bg-white w-full"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Vendedor</label>
            {isAdmin ? (
              <select
                className="px-3 py-2 rounded-xl border bg-white w-full min-w-[220px]"
                value={vendFiltro}
                onChange={(e) => setVendFiltro(e.target.value)}
              >
                <option value="">Todos</option>
                {(vendedores || []).map(v => (
                  <option key={v.id} value={v.id}>{v.nome || v.id}</option>
                ))}
              </select>
            ) : (
              <input
                readOnly
                className="px-3 py-2 rounded-xl border bg-slate-50 w-full min-w-[220px]"
                value={nomeVendSelecionado || vendedorId || "—"}
              />
            )}
          </div>
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          title="Vendas no mês (Entregues)"
          value={`R$ ${totalVendasMes.toLocaleString()}`}
          subtitle={`${qtdEntregues} pedidos entregues${vendFiltro ? " · vendedor filtrado" : ""}`}
        />
        <Card
          title="Comissão total do mês"
          value={`R$ ${totalComissaoMes.toLocaleString()}`}
          subtitle={`Somente entregues${vendFiltro ? " · vendedor filtrado" : ""}`}
        />
        <Card
          title="Ticket médio (Entregues)"
          value={`R$ ${ticketMedio.toFixed(2)}`}
          subtitle={`${qtdEntregues} pedidos no cálculo`}
        />
        <Card
          title="Pedidos no mês (qualquer status)"
          value={qtdPedidosMes}
          subtitle={vendFiltro ? `Vendedor filtrado` : mesRef}
        />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Barras: Vendas por vendedor (entregues) */}
        <div className="rounded-2xl bg-white p-5 border border-white/60 shadow-sm">
          <div className="text-sm font-medium text-slate-700 mb-3">
            Vendas por vendedor (Entregues){vendFiltro ? " — vendedor filtrado" : ""}
          </div>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataPorVendedor}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={(v)=>`R$ ${v}`} />
                <Tooltip formatter={(v)=>[`R$ ${Number(v).toLocaleString()}`, "Total"]} />
                {/* cor roxa Lira Glow */}
                <Bar dataKey="total" fill="#8B5CF6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pizza: Vendas por status (mês) */}
        <div className="rounded-2xl bg-white p-5 border border-white/60 shadow-sm">
          <div className="text-sm font-medium text-slate-700 mb-3">
            Vendas por status (mês){vendFiltro ? " — vendedor filtrado" : ""}
          </div>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dataPorStatus}
                  dataKey="total"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={(entry) => `${entry.status}: R$ ${entry.total.toLocaleString()}`}
                >
                  {dataPorStatus.map((_, idx) => (
                    <Cell key={idx} fill={["#8B5CF6","#22C55E","#F59E0B","#EF4444","#0EA5E9"][idx % 5]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip formatter={(v, n)=>[`R$ ${Number(v).toLocaleString()}`, n]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabela Top vendedores (GLOBAL – sem filtro por vendedor) */}
      <div className="rounded-2xl overflow-hidden border border-white/60 shadow-sm bg-white">
        <div className="px-4 py-3 border-b bg-white/60 text-slate-700 font-medium">
          Top vendedores — {mesRef}
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3">Vendedor</th>
                <th className="text-left px-4 py-3">Total</th>
                <th className="text-left px-4 py-3">Comissão</th>
                <th className="text-left px-4 py-3">Meta</th>
                <th className="text-left px-4 py-3">Meta atingida</th>
                <th className="text-left px-4 py-3">Situação</th>
                <th className="text-left px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {top.map((r, i) => (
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
                    <Badge tone={r.ativo ? "success" : "danger"}>
                      {r.ativo ? "Ativo" : "Inativo"}
                    </Badge>
                  </td>
                </tr>
              ))}
              {top.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-slate-500" colSpan={7}>
                    Nenhum vendedor com vendas em {mesRef}.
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
