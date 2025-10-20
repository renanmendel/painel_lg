// src/components/VendedorForm.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useMock } from "../store/mockStore";

const DEFAULT_TIERS = [
  { min: 0, max: 999.99, percentual: 8 },
  { min: 1000, max: 4999.99, percentual: 10 },
  { min: 5000, max: null, percentual: 12 },
];

const URL_RE = /^https?:\/\/.+/i;
const slugify = (v = "") =>
  v
    .normalize?.("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

export default function VendedorForm({
  initial,   // vendedor existente (ou null p/ novo)
  onClose,   // callback ao fechar
  onSaved,   // callback após salvar/excluir
}) {
  const { createVendedor, updateVendedor, deleteVendedor, config } = useMock();
  const isEdit = Boolean(initial?.id);

  const [id, setId] = useState(initial?.id || "");
  const [form, setForm] = useState({
    // Identificação / contato
    codigo: initial?.codigo || "",
    nome: initial?.nome || "",
    cpf: initial?.cpf || "",
    endereco: initial?.endereco || "",
    instagram: initial?.instagram || "",
    tiktok: initial?.tiktok || "",
    youtube: initial?.youtube || "",
    data_nascimento: initial?.data_nascimento || "",
    pix_chave: initial?.pix_chave || "",
    // Comissão
    comissao_tipo: initial?.comissao_tipo || "fixa", // "fixa" | "variavel"
    comissao_percentual: initial?.comissao_percentual ?? 10,
    comissao_tabela:
      Array.isArray(initial?.comissao_tabela) && initial.comissao_tabela.length
        ? initial.comissao_tabela
        : DEFAULT_TIERS,
    // Outros
    meta_mensal: initial?.meta_mensal ?? 5000,
    ativo: initial?.ativo ?? true,
  });

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  // Config global (links)
  const domain = config?.links?.domain || "";
  const utmParam = config?.links?.utmParam || "vendedor";
  const hasValidDomain = URL_RE.test(domain);

  const affiliateLink = useMemo(() => {
    const base = hasValidDomain ? domain : "https://sualoja.com";
    const code = (form.codigo?.trim() || id || "u1");
    return `${base}/?${utmParam}=${encodeURIComponent(code)}`;
  }, [domain, utmParam, hasValidDomain, form.codigo, id]);

  useEffect(() => {
    if (!initial) return;
    setId(initial?.id || "");
    setForm(f => ({
      ...f,
      codigo: initial?.codigo || f.codigo || slugify(initial?.id || initial?.nome || ""),
      nome: initial?.nome || "",
      cpf: initial?.cpf || "",
      endereco: initial?.endereco || "",
      instagram: initial?.instagram || "",
      tiktok: initial?.tiktok || "",
      youtube: initial?.youtube || "",
      data_nascimento: initial?.data_nascimento || "",
      pix_chave: initial?.pix_chave || "",
      comissao_tipo: initial?.comissao_tipo || "fixa",
      comissao_percentual: initial?.comissao_percentual ?? 10,
      comissao_tabela:
        Array.isArray(initial?.comissao_tabela) && initial.comissao_tabela.length
          ? initial.comissao_tabela
          : DEFAULT_TIERS,
      meta_mensal: initial?.meta_mensal ?? 5000,
      ativo: initial?.ativo ?? true,
    }));
  }, [initial]);

  function setField(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function updateTier(idx, field, raw) {
    const value =
      raw === "" ? "" : field === "percentual" ? Number(raw) : raw === null ? null : Number(raw);
    setForm((f) => {
      const tiers = f.comissao_tabela.map((t, i) => (i === idx ? { ...t, [field]: value } : t));
      return { ...f, comissao_tabela: tiers };
    });
  }

  function addTier() {
    setForm((f) => ({
      ...f,
      comissao_tabela: [...f.comissao_tabela, { min: 0, max: null, percentual: 0 }],
    }));
  }

  function removeTier(idx) {
    setForm((f) => ({
      ...f,
      comissao_tabela: f.comissao_tabela.filter((_, i) => i !== idx),
    }));
  }

  function validate() {
    const cod = slugify(form.codigo || id || "");
    if (!cod) return "Informe um código/ID válido para o vendedor.";
    if (form.comissao_tipo === "fixa" && (isNaN(form.comissao_percentual) || form.comissao_percentual < 0)) {
      return "Percentual de comissão inválido.";
    }
    return "";
  }

  async function handleSave(e) {
    e?.preventDefault?.();
    setErr("");
    const v = validate();
    if (v) { setErr(v); return; }

    const payload = {
      ...form,
      codigo: slugify(form.codigo || id || ""),
    };

    setSaving(true);
    try {
      if (!isEdit) {
        if (!id) {
          setErr("Informe um ID para o vendedor (ex.: VND001).");
          setSaving(false);
          return;
        }
        await createVendedor(id, payload);
      } else {
        await updateVendedor(id, payload);
      }
      onSaved?.();
    } catch (e) {
      console.error(e);
      setErr("Falha ao salvar. Verifique os dados.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!isEdit) return;
    if (!window.confirm("Deseja realmente excluir este vendedor?")) return;
    try {
      await deleteVendedor(id);
      onSaved?.();
    } catch (e) {
      console.error(e);
      setErr("Falha ao excluir.");
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Conteúdo rolável do formulário (exceto footer) */}
      <div className="max-h-[65vh] overflow-y-auto pr-2 space-y-5">
        {/* ID + Código + Ativo */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">ID do vendedor</label>
            <input
              className="w-full border rounded-xl px-3 py-2 disabled:opacity-60"
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="VND001"
              disabled={isEdit}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Código do vendedor (slug)</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.codigo}
              onChange={(e) => setField("codigo", slugify(e.target.value))}
              placeholder={slugify(id || form.nome || "renan")}
            />
            <div className="text-[11px] text-slate-500 mt-1">Somente letras, números, “-” e “_”.</div>
          </div>

          <div className="md:col-span-1 flex items-center gap-3 mt-6 md:mt-0">
            <label className="text-xs text-slate-500">Ativo</label>
            <input
              type="checkbox"
              checked={!!form.ativo}
              onChange={(e) => setField("ativo", e.target.checked)}
            />
          </div>
        </div>

        {/* Preview do link de afiliado */}
        <div className="rounded-2xl border p-4">
          <div className="text-sm font-medium text-slate-700 mb-2">Link de afiliado</div>
          {!hasValidDomain && (
            <div className="mb-2 rounded-md border border-amber-200 bg-amber-50 text-amber-800 p-2 text-xs">
              Domínio base não configurado. Ajuste em <b>Configurações → Links de Afiliado</b>. Exibindo exemplo.
            </div>
          )}
          <div className="flex gap-2 items-center">
            <input className="w-full border rounded-xl px-3 py-2 bg-slate-50" value={affiliateLink} readOnly />
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(affiliateLink)}
              className="px-3 py-2 rounded-xl border bg-white hover:shadow"
            >
              Copiar
            </button>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 break-all">
            Base: <span className="underline decoration-dotted">{hasValidDomain ? domain : "https://sualoja.com"}</span> | Parâmetro: <span className="font-mono">{utmParam}</span>
          </div>
        </div>

        {/* Dados pessoais e contato */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Nome</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.nome}
              onChange={(e) => setField("nome", e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">CPF</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.cpf}
              onChange={(e) => setField("cpf", e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-500 mb-1">Endereço</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.endereco}
              onChange={(e) => setField("endereco", e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Instagram</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.instagram}
              onChange={(e) => setField("instagram", e.target.value)}
              placeholder="@usuario"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">TikTok</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.tiktok}
              onChange={(e) => setField("tiktok", e.target.value)}
              placeholder="@usuario"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-500 mb-1">YouTube</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.youtube}
              onChange={(e) => setField("youtube", e.target.value)}
              placeholder="https://youtube.com/@canal"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Data de nascimento</label>
            <input
              type="date"
              className="w-full border rounded-xl px-3 py-2"
              value={form.data_nascimento}
              onChange={(e) => setField("data_nascimento", e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Chave PIX</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.pix_chave}
              onChange={(e) => setField("pix_chave", e.target.value)}
            />
          </div>
        </div>

        {/* Comissão */}
        <div className="rounded-2xl border p-4">
          <div className="text-sm font-medium text-slate-700 mb-3">Comissão</div>

          <div className="flex gap-6 mb-4">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={form.comissao_tipo === "fixa"}
                onChange={() => setField("comissao_tipo", "fixa")}
              />
              <span>Fixa (%)</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={form.comissao_tipo === "variavel"}
                onChange={() => setField("comissao_tipo", "variavel")}
              />
              <span>Variável (faixas)</span>
            </label>
          </div>

          {form.comissao_tipo === "fixa" ? (
            <div className="max-w-xs">
              <label className="block text-xs text-slate-500 mb-1">Percentual (%)</label>
              <input
                type="number"
                step="0.01"
                className="w-full border rounded-xl px-3 py-2"
                value={form.comissao_percentual}
                onChange={(e) => setField("comissao_percentual", Number(e.target.value))}
              />
            </div>
          ) : (
            // Área variável COM SCROLL vertical
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
              <div className="text-xs text-slate-500">
                Defina as faixas (mín, máx, %). Deixe “Máximo” vazio para indicar “acima de”.
              </div>

              <div className="rounded-xl border bg-white">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 sticky top-0 z-10">
                      <tr>
                        <th className="text-left px-3 py-2">Mínimo</th>
                        <th className="text-left px-3 py-2">Máximo</th>
                        <th className="text-left px-3 py-2">Percentual (%)</th>
                        <th className="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {form.comissao_tabela.map((row, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="0.01"
                              className="w-32 border rounded-xl px-2 py-1"
                              value={row.min ?? 0}
                              onChange={(e) => updateTier(i, "min", e.target.value)}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="0.01"
                              className="w-32 border rounded-xl px-2 py-1"
                              value={row.max ?? ""}
                              placeholder="(vazio = ∞)"
                              onChange={(e) =>
                                updateTier(i, "max", e.target.value === "" ? null : e.target.value)
                              }
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="0.01"
                              className="w-32 border rounded-xl px-2 py-1"
                              value={row.percentual ?? 0}
                              onChange={(e) => updateTier(i, "percentual", e.target.value)}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => removeTier(i)}
                              className="text-rose-600 hover:underline"
                            >
                              Remover
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-3">
                  <button
                    type="button"
                    onClick={addTier}
                    className="px-3 py-2 rounded-xl border hover:bg-slate-50"
                  >
                    + Adicionar faixa
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Meta mensal */}
        <div className="max-w-xs">
          <label className="block text-xs text-slate-500 mb-1">Meta mensal (R$)</label>
          <input
            type="number"
            step="0.01"
            className="w-full border rounded-xl px-3 py-2"
            value={form.meta_mensal}
            onChange={(e) => setField("meta_mensal", Number(e.target.value))}
          />
        </div>

        {/* Erros */}
        {err && <div className="text-sm text-rose-600">{err}</div>}
      </div>

      {/* Ações sticky (sempre visíveis) */}
      <div className="sticky bottom-0 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60 border-t mt-2 p-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50"
        >
          {saving ? "Salvando..." : isEdit ? "Salvar alterações" : "Criar vendedor"}
        </button>
        <button type="button" className="px-4 py-2 rounded-xl border" onClick={onClose}>
          Cancelar
        </button>
        {isEdit && (
          <button
            type="button"
            className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700"
            onClick={handleDelete}
          >
            Excluir
          </button>
        )}
      </div>
    </form>
  );
}
