// src/pages/AdminVendas.jsx
import React, { useMemo, useState } from "react";
import Badge from "../components/Badge";
import FilterBar from "../components/FilterBar";
import { useMock } from "../store/mockStore";
import { useAuth } from "../store/auth";

/* ==== Helpers de exportação (sem depender de outros arquivos) ==== */
function exportCSV(rows, filename = "vendas.csv") {
  if (!rows?.length) {
    alert("Não há dados para exportar.");
    return;
  }
  const headers = [
    "data",
    "cliente",
    "vendedor_nome",
    "status",
    "valor",
    "pago",
  ];
  const escapeCSV = (v) =>
    `"${String(v ?? "").replaceAll('"', '""').replaceAll("\n", " ")}"`;

  const csv =
    headers.join(";") +
    "\n" +
    rows
      .map((r) =>
        [
          r.data,
          r.cliente,
          r.vendedor_nome,
          r.status,
          (r.valor ?? 0).toFixed(2),
          r.pago ? "Sim" : "Não",
        ]
          .map(escapeCSV)
          .join(";")
      )
      .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function exportPDF(rows, filename = "vendas.pdf") {
  if (!rows?.length) {
    alert("Não há dados para exportar.");
    return;
  }
  try {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const doc = new jsPDF();
    const head = [["Data", "Cliente", "Vendedor", "Status", "Valor", "Pago"]];
    const body = rows.map((r) => [
      r.data,
      r.cliente,
      r.vendedor_nome,
      r.status,
      `R$ ${(r.valor ?? 0).toFixed(2)}`,
      r.pago ? "Sim" : "Não",
    ]);

    autoTable(doc, {
      head,
      body,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [110, 64, 170] },
      margin: { top: 14 },
    });

    doc.save(filename);
  } catch (e) {
    console.warn("Falha ao gerar PDF (jspdf/jspdf-autotable ausentes?)", e);
    alert(
      "Para exportar PDF, instale as dependências:\n\nnpm i jspdf jspdf-autotable\n\n(Exportação CSV já funciona sem dependências.)"
    );
  }
}

/* =========================== Página ============================ */
export default function AdminVendas() {
  const { role, vendedorId } = useAuth();
  const isAdmin = role === "admin";

  // do store/Firestore
  const {
    vendas,
    vendedores,
    addVenda,        // <- criar venda
    seedVendas,      // <- gerar vendas mock
    togglePagoVenda, // <- alternar 'pago'
  } = useMock();

  const [filtros, setFiltros] = useState({
    ini: "",
    fim: "",
    status: "",
    vendedor: isAdmin ? "" : vendedorId || "",
  });

  // aplica filtros nas vendas
  const lista = useMemo(() => {
    const data = Array.isArray(vendas) ? vendas : [];
    return data.filter((v) => {
      const okStatus = filtros.status ? v.status === filtros.status : true;
      const okVend = filtros.vendedor ? v.vendedor_id === filtros.vendedor : true;
      const d = new Date(v.data);
      const okIni = filtros.ini ? d >= new Date(filtros.ini) : true;
      const okFim = filtros.fim ? d <= new Date(filtros.fim) : true;
      return okStatus && okVend && okIni && okFim;
    });
  }, [vendas, filtros]);

  /* ===== Ações (mock) ===== */
  async function criarVendaRapida() {
    try {
      // define o vendedor-alvo
      const vendedorTarget =
        (isAdmin
          ? (filtros.vendedor &&
              vendedores.find((v) => v.id === filtros.vendedor)) ||
            vendedores[0]
          : vendedores.find((v) => v.id === vendedorId)) || null;

      if (!vendedorTarget) {
        alert(
          "Cadastre um vendedor e/ou selecione um vendedor no filtro para criar venda."
        );
        return;
      }

      const hoje = new Date();
      const yyyy = hoje.getFullYear();
      const mm = String(hoje.getMonth() + 1).padStart(2, "0");
      const dd = String(hoje.getDate()).padStart(2, "0");

      await addVenda({
        data: `${yyyy}-${mm}-${dd}`,
        cliente: "Cliente Teste",
        produto: "Produto Demo",
        valor: 199.9,
        vendedor_id: vendedorTarget.id,
        vendedor_nome: vendedorTarget.nome || vendedorTarget.id,
        status: "Pendente",
        pago: false,
      });
    } catch (e) {
      console.error("Erro ao criar venda:", e);
      alert("Não foi possível criar a venda. Veja o console.");
    }
  }

  async function gerarVendasMock(qtd = 5) {
    try {
      // se quiser, pode usar filtro de mês aqui (não obrigatório)
      await seedVendas(qtd);
    } catch (e) {
      console.error("Erro ao gerar vendas:", e);
      alert("Não foi possível gerar vendas. Veja o console.");
    }
  }

  /* ===== Render ===== */
  return (
    <div className="space-y-4">
      {/* Barra de filtros (usa vendedores do Firestore) */}
      <FilterBar isAdmin={isAdmin} filtros={filtros} setFiltros={setFiltros} />

      {/* Ações */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={criarVendaRapida}
          className="px-3 py-2 rounded-xl border bg-white hover:shadow"
        >
          + Nova venda (mock)
        </button>

        <button
          onClick={() => gerarVendasMock(5)}
          className="px-3 py-2 rounded-xl border bg-white hover:shadow"
        >
          Gerar 5 vendas (mock)
        </button>

        <button
          onClick={() => exportCSV(lista, "vendas.csv")}
          className="px-3 py-2 rounded-xl border bg-white hover:shadow ml-auto"
        >
          Exportar CSV
        </button>

        <button
          onClick={() => exportPDF(lista, "vendas.pdf")}
          className="px-3 py-2 rounded-xl border bg-white hover:shadow"
        >
          Exportar PDF
        </button>
      </div>

      {/* Tabela */}
      <div className="bg-white/70 rounded-2xl border border-white/60 p-4">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="px-4 py-2">Data</th>
              <th className="px-4 py-2">Cliente</th>
              <th className="px-4 py-2">Vendedor</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2 text-right">Valor</th>
              <th className="px-4 py-2 text-center">Pago?</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((v) => (
              <tr key={v.id} className="border-t border-slate-200/60">
                <td className="px-4 py-3">{v.data}</td>
                <td className="px-4 py-3">{v.cliente}</td>
                <td className="px-4 py-3">{v.vendedor_nome}</td>
                <td className="px-4 py-3">
                  <Badge
                    tone={
                      v.status === "Entregue"
                        ? "success"
                        : v.status === "Transporte"
                        ? "warn"
                        : v.status === "Cancelado"
                        ? "danger"
                        : "info"
                    }
                  >
                    {v.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  R$ {(v.valor ?? 0).toFixed(2)}
                </td>
                <td className="px-4 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={!!v.pago}
                    onChange={async (e) => {
                      try {
                        await togglePagoVenda(v.id, e.target.checked);
                      } catch (err) {
                        console.error("Falha ao alternar pago:", err);
                        alert("Falha ao alternar campo pago.");
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
            {lista.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  Nenhuma venda encontrada com os filtros atuais.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
