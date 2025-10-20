import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, query, where, orderBy } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../store/auth";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

/**
 * Util: AAAA-MM do mês atual (respeitando timezone local do navegador).
 */
function getDefaultMonthRef() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

/**
 * Converte "2025-10" => { start: Date(2025-10-01 00:00:00), end: Date(2025-11-01 00:00:00) }
 * end é exclusivo (>= start && < end)
 */
function monthBounds(mesRef) {
  const [y, m] = mesRef.split("-").map((x) => parseInt(x, 10));
  const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
  const end = new Date(y, m, 1, 0, 0, 0, 0);
  return { start, end };
}

/**
 * Formata número em Real brasileiro.
 */
function fmtBRL(v) {
  try {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  } catch {
    return `R$ ${Number(v || 0).toLocaleString("pt-BR")}`;
  }
}

/**
 * Tooltip simples para o Recharts
 */
function ChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const v = payload[0].value || 0;
    return (
      <div className="rounded-xl border bg-white p-2 shadow-sm text-sm">
        <div className="font-medium">{label}</div>
        <div className="text-slate-600">{fmtBRL(v)}</div>
      </div>
    );
  }
  return null;
}

export default function SellerDashboard() {
  const { role, vendedorId, loading: authLoading } = useAuth();

  const [mesRef, setMesRef] = useState(getDefaultMonthRef());
  const [vendedor, setVendedor] = useState(null);
  const [vendLoading, setVendLoading] = useState(true);
  const [vendError, setVendError] = useState(null);

  const [pedidos, setPedidos] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState(null);

  // 1) carregar dados do vendedor do PRÓPRIO usuário (sem impersonar)
  useEffect(() => {
    let isMounted = true;
    async function run() {
      setVendLoading(true);
      setVendError(null);
      setVendedor(null);
      try {
        if (!vendedorId) {
          throw new Error("vendedorId ausente no perfil do usuário.");
        }
        const ref = doc(db, "vendedores", vendedorId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          throw new Error("Documento do vendedor não encontrado.");
        }
        if (isMounted) setVendedor({ id: snap.id, ...snap.data() });
      } catch (e) {
        console.error("Erro ao carregar vendedor:", e);
        if (isMounted) setVendError(e);
      } finally {
        if (isMounted) setVendLoading(false);
      }
    }
    if (role === "seller") run();
    else {
      // se por acaso abrirem essa tela com outra role
      setVendLoading(false);
    }
    return () => {
      isMounted = false;
    };
  }, [role, vendedorId]);

  // 2) carregar pedidos do mês do vendedor logado
  useEffect(() => {
    let isMounted = true;
    async function run() {
      setOrdersLoading(true);
      setOrdersError(null);
      setPedidos([]);
      try {
        if (role !== "seller") {
          // Essa tela é do seller — admin não deveria usar.
          return;
        }
        if (!vendedorId) return;
        if (!mesRef) return;

        // bounds do mês
        const { start, end } = monthBounds(mesRef);

        // sua coleção pode se chamar "orders" ou "pedidos". Ajuste o nome se necessário.
        // Campos supostos:
        // - vendedorId: string
        // - total: number (valor do pedido)
        // - createdAt: Timestamp | Date (preferível ter índice em Firestore)
        // Se você usa outro campo de data, ajuste "createdAt" abaixo.
        const col = collection(db, "orders");
        const q = query(
          col,
          where("vendedorId", "==", vendedorId),
          where("createdAt", ">=", start),
          where("createdAt", "<", end),
          orderBy("createdAt", "asc")
        );

        const snap = await getDocs(q);
        const rows = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          rows.push({ id: docSnap.id, ...d });
        });

        if (isMounted) setPedidos(rows);
      } catch (e) {
        console.error("Erro ao carregar pedidos:", e);
        if (isMounted) setOrdersError(e);
      } finally {
        if (isMounted) setOrdersLoading(false);
      }
    }
    run();
    return () => {
      isMounted = false;
    };
  }, [role, vendedorId, mesRef]);

  // 3) agregações para cards e gráfico
  const resumo = useMemo(() => {
    const totalVendas = pedidos.reduce((acc, p) => acc + (Number(p.total) || 0), 0);
    const quantidade = pedidos.length;
    const ticketMedio = quantidade ? totalVendas / quantidade : 0;

    // progresso vs meta
    const meta = Number(vendedor?.meta_mensal || 0);
    const progresso = meta > 0 ? Math.min(100, Math.round((totalVendas / meta) * 100)) : 0;

    return { totalVendas, quantidade, ticketMedio, meta, progresso };
  }, [pedidos, vendedor]);

  const dadosGrafico = useMemo(() => {
    // Agrupar por dia (DD/MM)
    const map = new Map();
    for (const p of pedidos) {
      const createdAt = p.createdAt?.toDate ? p.createdAt.toDate() : (p.createdAt instanceof Date ? p.createdAt : null);
      if (!createdAt) continue;
      const label = `${String(createdAt.getDate()).padStart(2, "0")}/${String(createdAt.getMonth() + 1).padStart(2, "0")}`;
      const atual = map.get(label) || 0;
      map.set(label, atual + (Number(p.total) || 0));
    }
    // Ordena por dia (considerando que a chave é DD/MM do mesmo mês)
    const arr = Array.from(map.entries())
      .sort((a, b) => {
        const [da, ma] = a[0].split("/").map((n) => parseInt(n, 10));
        const [db, mb] = b[0].split("/").map((n) => parseInt(n, 10));
        if (ma === mb) return da - db;
        return ma - mb;
      })
      .map(([dia, valor]) => ({ dia, valor }));
    return arr;
  }, [pedidos]);

  // 4) estados gerais
  if (authLoading || vendLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse h-10 w-48 bg-slate-200 rounded mb-4" />
        <div className="animate-pulse h-28 w-full bg-slate-200 rounded" />
      </div>
    );
  }

  if (role !== "seller") {
    return (
      <div className="p-6">
        <div className="rounded-xl border bg-yellow-50 text-yellow-800 p-4">
          Esta tela é exclusiva para <b>vendedores</b>. Acesse o painel de administrador para visão geral.
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Cabeçalho + mês (sem impersonação) */}
      <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm flex flex-wrap gap-4 items-end">
        <div>
          <div className="text-sm text-slate-500">Vendedor</div>
          <div className="text-lg font-semibold text-purple-900">
            {vendedor?.nome || "(vendedor não encontrado)"}
          </div>
          <div className="text-xs text-slate-500">
            Comissão: {vendedor?.comissao_percentual ?? 0}% · Meta:{" "}
            {fmtBRL(vendedor?.meta_mensal ?? 0)}
          </div>
        </div>

        <div className="ml-auto">
          <label className="block text-xs text-slate-500 mb-1">Mês</label>
          <input
            type="month"
            value={mesRef}
            onChange={(e) => setMesRef(e.target.value)}
            className="px-3 py-2 rounded-xl border bg-white"
          />
        </div>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm">
          <div className="text-sm text-slate-500">Faturamento</div>
          <div className="text-2xl font-semibold text-purple-900">{fmtBRL(resumo.totalVendas)}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm">
          <div className="text-sm text-slate-500">Pedidos</div>
          <div className="text-2xl font-semibold text-purple-900">{resumo.quantidade}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm">
          <div className="text-sm text-slate-500">Ticket médio</div>
          <div className="text-2xl font-semibold text-purple-900">{fmtBRL(resumo.ticketMedio)}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm">
          <div className="text-sm text-slate-500">Progresso da meta</div>
          <div className="mt-2 h-3 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-3 bg-purple-600 rounded-full transition-all"
              style={{ width: `${resumo.progresso}%` }}
              aria-valuenow={resumo.progresso}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {resumo.progresso}% de {fmtBRL(resumo.meta)}
          </div>
        </div>
      </div>

      {/* Gráfico diário */}
      <div className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm text-slate-500">Vendas por dia</div>
          {ordersLoading && <div className="text-xs text-slate-400">carregando…</div>}
        </div>

        {ordersError ? (
          <div className="rounded-xl border bg-red-50 p-3 text-red-700 text-sm">
            Erro ao carregar pedidos: {String(ordersError.message || ordersError)}
          </div>
        ) : dadosGrafico.length === 0 ? (
          <div className="text-sm text-slate-500">Nenhuma venda registrada neste mês até agora.</div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dadosGrafico} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="dia" />
                <YAxis />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="valor" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
