// src/pages/AdminConfig.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../store/auth";
import { db } from "../lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

// Validadores simples
const URL_RE = /^https?:\/\/.+/i;

function Section({ title, description, children }) {
  return (
    <div className="rounded-2xl bg-white p-5 border shadow-sm">
      <div className="text-lg font-semibold text-slate-800">{title}</div>
      {description && <div className="text-sm text-slate-500 mb-4">{description}</div>}
      {children}
    </div>
  );
}

// util: comparação superficial (shallow) para evitar setState desnecessário
function shallowEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

export default function AdminConfig() {
  const { role, loading: authLoading } = useAuth();
  const canWrite = role === "admin";

  // 🔒 memoize do caminho no Firestore para não recriar a cada render
  const ref = useMemo(() => doc(db, "config", "geral"), []);

  // ====== Estado base carregado do Firestore ======
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [loadError, setLoadError] = useState("");

  // ====== Fallback/shape padrão ======
  const fallback = useMemo(
    () => ({
      brand: "",
      logoUrl: "",
      locale: { currencySymbol: "R$", locale: "pt-BR" },
      commission: { minPayout: 0 },
      pdf: { headerTitle: "", includeLogo: false },
      links: { domain: "", utmParam: "vendedor" },
      integrations: {
        shopify: { enabled: false, store: "", token: "" },
        bling: { enabled: false, apiKey: "" },
      },
      updatedAt: null,
    }),
    []
  );

  // ====== Carrega do Firestore ======
  useEffect(() => {
    if (authLoading) return;

    let alive = true;
    (async () => {
      setLoadingConfig(true);
      setLoadError("");

      try {
        if (role !== "admin") {
          if (alive) setConfig((prev) => (prev ? prev : fallback));
          return;
        }

        const snap = await getDoc(ref);
        if (!alive) return;

        const next = snap.exists() ? { ...fallback, ...snap.data() } : fallback;
        setConfig((prev) => (shallowEqual(prev || {}, next) ? prev : next));

        if (!snap.exists()) {
          await setDoc(ref, { createdAt: serverTimestamp() }, { merge: true });
        }
      } catch (e) {
        console.error("Falha ao carregar config:", e);
        if (alive) {
          setLoadError(e?.message || "Falha ao carregar configurações.");
          setConfig((prev) => (prev ? prev : fallback));
        }
      } finally {
        if (alive) setLoadingConfig(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [authLoading, role, ref, fallback]);

  // ====== Deriva initialForm a partir do config (igual sua versão antiga) ======
  const initialForm = useMemo(() => {
    const c = config || {};
    return {
      brand: c.brand || "",
      logoUrl: c.logoUrl || "",
      locale: {
        currencySymbol: c?.locale?.currencySymbol ?? "R$",
        locale: c?.locale?.locale ?? "pt-BR",
      },
      commission: {
        minPayout:
          typeof c?.commission?.minPayout === "number" ? c.commission.minPayout : 0,
      },
      pdf: {
        headerTitle: c?.pdf?.headerTitle || "",
        includeLogo: !!c?.pdf?.includeLogo,
      },
      links: {
        domain: c?.links?.domain || "",
        utmParam: c?.links?.utmParam || "vendedor",
      },
      integrations: {
        shopify: {
          enabled: !!c?.integrations?.shopify?.enabled,
          store: c?.integrations?.shopify?.store || "",
          token: c?.integrations?.shopify?.token || "",
        },
        bling: {
          enabled: !!c?.integrations?.bling?.enabled,
          apiKey: c?.integrations?.bling?.apiKey || "",
        },
      },
      updatedAt: c?.updatedAt || null,
    };
  }, [config]);

  // ====== Form/controladores ======
  const [form, setForm] = useState(initialForm);
  const [touched, setTouched] = useState(false); // 👈 nova flag
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // helper para atualizar form e marcar que o usuário mexeu
  const updateForm = (updater) => {
    setTouched(true);
    setForm((prev) => (typeof updater === "function" ? updater(prev) : updater));
  };

  // ====== Validação + dirty-check (ignorando updatedAt) ======
  const { isDirty, validationErrors } = useMemo(() => {
    const errors = {};

    // Marca
    if (!form.brand.trim()) errors.brand = "Informe o nome da marca.";

    // Logo (se tiver)
    if (form.logoUrl.trim() && !URL_RE.test(form.logoUrl)) {
      errors.logoUrl = "Logo deve ser uma URL http(s) válida.";
    }

    // Locale
    if (!form.locale.currencySymbol.trim()) {
      errors.currencySymbol = "Informe o símbolo da moeda (ex.: R$).";
    }
    if (!form.locale.locale.trim()) {
      errors.locale = "Informe o locale (ex.: pt-BR).";
    }

    // Comissão mínima
    if (
      form.commission.minPayout < 0 ||
      Number.isNaN(Number(form.commission.minPayout))
    ) {
      errors.minPayout = "Mínimo para pagar comissão deve ser um número ≥ 0.";
    }

    // Links
    if (form.links.domain.trim() && !URL_RE.test(form.links.domain)) {
      errors.linksDomain = "Domínio base deve ser uma URL http(s) válida.";
    }
    if (!form.links.utmParam.trim()) {
      errors.linksUtm = "Informe o parâmetro UTM/ID (ex.: vendedor).";
    }

    // Dirty sem considerar updatedAt
    const stripUpdatedAt = (o) => {
      const { updatedAt, ...rest } = o || {};
      return rest;
    };
    const dirty =
      JSON.stringify(stripUpdatedAt(form)) !==
      JSON.stringify(stripUpdatedAt(initialForm));

    return { isDirty: dirty, validationErrors: errors };
  }, [form, initialForm]);

  // ====== Hidrata do servidor quando chegar (se o usuário ainda não mexeu) ======
  useEffect(() => {
    if (!touched) {
      setForm((prev) => (shallowEqual(prev, initialForm) ? prev : initialForm));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialForm, touched]);

  const hasValidationError = Object.keys(validationErrors).length > 0;
  const disableSave = saving || !canWrite || hasValidationError || !isDirty;

  // ====== Salvar no Firestore ======
  async function onSubmit(e) {
    e.preventDefault();
    setMsg("");
    setErr("");

    if (!canWrite) {
      setMsg("Somente admin pode salvar configurações.");
      return;
    }
    if (hasValidationError) {
      setErr("Corrija os campos destacados antes de salvar.");
      return;
    }

    setSaving(true);
    try {
      const { updatedAt, ...payload } = form; // não sobrescreva updatedAt antigo
      await setDoc(
        ref,
        { ...payload, updatedAt: serverTimestamp() },
        { merge: true }
      );

      // Recarrega do servidor e aplica (como acabou de salvar, podemos destravar)
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const next = { ...fallback, ...snap.data() };
        setConfig((prev) => (shallowEqual(prev || {}, next) ? prev : next));
      }

      setTouched(false); // 👈 permite reidratar ao voltar na página
      setMsg("Configurações salvas!");
    } catch (e) {
      console.error(e);
      setErr(e?.message || "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  function resetToServer() {
    setTouched(false); // 👈 volta a aceitar hidratação do servidor
    setForm(initialForm);
    setMsg("");
    setErr("");
  }

  const exampleLink = `${form?.links?.domain || "https://sualoja.com"}/?${
    form?.links?.utmParam || "vendedor"
  }=u1`;
  const showLogoPreview = form.logoUrl && URL_RE.test(form.logoUrl);

  // Label “Última atualização”
  const updatedAtLabel = (() => {
    try {
      const d = form?.updatedAt?.toDate ? form.updatedAt.toDate() : null;
      return d ? d.toLocaleString() : null;
    } catch {
      return null;
    }
  })();

  // ====== Loading/Permissões ======
  if (authLoading || loadingConfig) {
    return (
      <div className="p-6">
        <div className="animate-pulse h-5 w-40 bg-slate-200 rounded mb-3" />
        <div className="animate-pulse h-24 w-full bg-slate-200 rounded" />
      </div>
    );
  }
  if (role !== "admin") {
    return <div className="p-6 text-sm text-slate-600">Sem permissão para acessar Configurações.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-white p-5 border shadow-sm">
        <div className="text-lg font-semibold text-slate-800 mb-1">
          Configurações do Sistema
        </div>
        <div className="text-sm text-slate-500">
          Marca, finanças, relatórios, links de afiliado e integrações.
        </div>
        {updatedAtLabel && (
          <div className="text-xs text-slate-500 mt-2">
            Última atualização: {updatedAtLabel}
          </div>
        )}
        {loadError && (
          <div className="text-xs text-rose-600 mt-2">Erro ao carregar: {loadError}</div>
        )}
      </div>

      {/* Marca & Logo */}
      <Section title="Marca & Identidade">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-500 mb-1">Nome da marca</label>
            <input
              className={`w-full border rounded-xl px-3 py-2 ${
                validationErrors.brand ? "border-rose-400" : ""
              }`}
              value={form.brand}
              onChange={(e) => updateForm((f) => ({ ...f, brand: e.target.value }))}
              placeholder="Lira Glow"
              aria-invalid={!!validationErrors.brand}
            />
            {validationErrors.brand && (
              <div className="text-xs text-rose-600 mt-1">{validationErrors.brand}</div>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Logo (URL)</label>
            <input
              className={`w-full border rounded-xl px-3 py-2 ${
                validationErrors.logoUrl ? "border-rose-400" : ""
              }`}
              value={form.logoUrl}
              onChange={(e) => updateForm((f) => ({ ...f, logoUrl: e.target.value }))}
              placeholder="https://…"
              aria-invalid={!!validationErrors.logoUrl}
            />
            {validationErrors.logoUrl && (
              <div className="text-xs text-rose-600 mt-1">{validationErrors.logoUrl}</div>
            )}
            {showLogoPreview && (
              <div className="mt-3 inline-flex items-center gap-3">
                <img
                  src={form.logoUrl}
                  alt="Pré-visualização da logo"
                  className="w-12 h-12 object-contain border rounded-md"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
                <span className="text-xs text-slate-500">Prévia da logo</span>
              </div>
            )}
          </div>
        </div>
      </Section>

      {/* Moeda & Locale & Comissão mínima */}
      <Section
        title="Moeda & Locale"
        description="Defina formato e limites financeiros para comissionamento."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Símbolo da moeda</label>
            <input
              className={`w-full border rounded-xl px-3 py-2 ${
                validationErrors.currencySymbol ? "border-rose-400" : ""
              }`}
              value={form.locale.currencySymbol}
              onChange={(e) =>
                updateForm((f) => ({
                  ...f,
                  locale: { ...f.locale, currencySymbol: e.target.value },
                }))
              }
              placeholder="R$"
              aria-invalid={!!validationErrors.currencySymbol}
            />
            {validationErrors.currencySymbol && (
              <div className="text-xs text-rose-600 mt-1">{validationErrors.currencySymbol}</div>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Locale</label>
            <input
              className={`w-full border rounded-xl px-3 py-2 ${
                validationErrors.locale ? "border-rose-400" : ""
              }`}
              value={form.locale.locale}
              onChange={(e) =>
                updateForm((f) => ({ ...f, locale: { ...f.locale, locale: e.target.value } }))
              }
              placeholder="pt-BR"
              aria-invalid={!!validationErrors.locale}
            />
            {validationErrors.locale && (
              <div className="text-xs text-rose-600 mt-1">{validationErrors.locale}</div>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">
              Mínimo para pagar comissão
            </label>
            <input
              type="number"
              className={`w-full border rounded-xl px-3 py-2 ${
                validationErrors.minPayout ? "border-rose-400" : ""
              }`}
              value={form.commission.minPayout}
              onChange={(e) =>
                updateForm((f) => ({
                  ...f,
                  commission: {
                    ...f.commission,
                    minPayout: Number(e.target.value) || 0,
                  },
                }))
              }
              min={0}
              step="0.01"
              aria-invalid={!!validationErrors.minPayout}
            />
            {validationErrors.minPayout && (
              <div className="text-xs text-rose-600 mt-1">{validationErrors.minPayout}</div>
            )}
          </div>
        </div>
      </Section>

      {/* Relatórios (PDF) */}
      <Section title="Relatórios (PDF)">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-500 mb-1">Título do cabeçalho</label>
            <input
              className="w-full border rounded-xl px-3 py-2"
              value={form.pdf.headerTitle}
              onChange={(e) =>
                updateForm((f) => ({ ...f, pdf: { ...f.pdf, headerTitle: e.target.value } }))
              }
              placeholder="Relatório de Comissões"
            />
          </div>

          <label className="inline-flex items-center gap-2 mt-6 md:mt-0">
            <input
              type="checkbox"
              checked={!!form.pdf.includeLogo}
              onChange={(e) =>
                updateForm((f) => ({ ...f, pdf: { ...f.pdf, includeLogo: e.target.checked } }))
              }
            />
            <span className="text-sm text-slate-700">Incluir logo no PDF</span>
          </label>
        </div>
      </Section>

      {/* Links de Afiliado */}
      <Section title="Links de Afiliado (redirecionador)">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Domínio base</label>
            <input
              className={`w-full border rounded-xl px-3 py-2 ${
                validationErrors.linksDomain ? "border-rose-400" : ""
              }`}
              value={form.links.domain}
              onChange={(e) =>
                updateForm((f) => ({ ...f, links: { ...f.links, domain: e.target.value } }))
              }
              placeholder="https://sualoja.com"
              aria-invalid={!!validationErrors.linksDomain}
            />
            {validationErrors.linksDomain && (
              <div className="text-xs text-rose-600 mt-1">{validationErrors.linksDomain}</div>
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Parâmetro UTM/ID</label>
            <input
              className={`w-full border rounded-xl px-3 py-2 ${
                validationErrors.linksUtm ? "border-rose-400" : ""
              }`}
              value={form.links.utmParam}
              onChange={(e) =>
                updateForm((f) => ({ ...f, links: { ...f.links, utmParam: e.target.value } }))
              }
              placeholder="vendedor"
              aria-invalid={!!validationErrors.linksUtm}
            />
            {validationErrors.linksUtm && (
              <div className="text-xs text-rose-600 mt-1">{validationErrors.linksUtm}</div>
            )}
          </div>

          <div className="text-xs text-slate-500 flex items-end">
            Ex.:{" "}
            <span className="ml-1 underline decoration-dotted break-all">
              {exampleLink}
            </span>
          </div>
        </div>
      </Section>

      {/* Integrações */}
      <Section
        title="Integrações"
        description="Configurações de acesso às plataformas. (Bling será integrado depois nos fluxos de pedidos.)"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Shopify */}
          <div className="rounded-xl border p-4">
            <div className="font-medium mb-2">Shopify</div>
            <label className="inline-flex items-center gap-2 mb-3">
              <input
                type="checkbox"
                checked={!!form.integrations.shopify.enabled}
                onChange={(e) =>
                  updateForm((f) => ({
                    ...f,
                    integrations: {
                      ...f.integrations,
                      shopify: {
                        ...f.integrations.shopify,
                        enabled: e.target.checked,
                      },
                    },
                  }))
                }
              />
              Habilitar
            </label>
            <div className="grid grid-cols-1 gap-3">
              <input
                className="w-full border rounded-xl px-3 py-2"
                placeholder="Store"
                value={form.integrations.shopify.store}
                onChange={(e) =>
                  updateForm((f) => ({
                    ...f,
                    integrations: {
                      ...f.integrations,
                      shopify: { ...f.integrations.shopify, store: e.target.value },
                    },
                  }))
                }
              />
              <input
                className="w-full border rounded-xl px-3 py-2"
                placeholder="Token"
                value={form.integrations.shopify.token}
                onChange={(e) =>
                  updateForm((f) => ({
                    ...f,
                    integrations: {
                      ...f.integrations,
                      shopify: { ...f.integrations.shopify, token: e.target.value },
                    },
                  }))
                }
              />
            </div>
          </div>

          {/* Bling */}
          <div className="rounded-xl border p-4">
            <div className="font-medium mb-2">Bling</div>
            <label className="inline-flex items-center gap-2 mb-3">
              <input
                type="checkbox"
                checked={!!form.integrations.bling.enabled}
                onChange={(e) =>
                  updateForm((f) => ({
                    ...f,
                    integrations: {
                      ...f.integrations,
                      bling: { ...f.integrations.bling, enabled: e.target.checked },
                    },
                  }))
                }
              />
              Habilitar
            </label>
            <div className="grid grid-cols-1 gap-3">
              <input
                className="w-full border rounded-xl px-3 py-2"
                placeholder="API Key"
                value={form.integrations.bling.apiKey}
                onChange={(e) =>
                  updateForm((f) => ({
                    ...f,
                    integrations: {
                      ...f.integrations,
                      bling: { ...f.integrations.bling, apiKey: e.target.value },
                    },
                  }))
                }
              />
            </div>
          </div>
        </div>
      </Section>

      {/* Ações */}
      <form onSubmit={onSubmit} className="flex items-center gap-3">
        <button
          type="submit"
          disabled={disableSave}
          className="px-4 py-2 rounded-xl bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Salvar configurações"}
        </button>

        <button
          type="button"
          onClick={resetToServer}
          disabled={!isDirty || saving}
          className="px-4 py-2 rounded-xl border bg-white hover:shadow disabled:opacity-50"
        >
          Reverter alterações
        </button>

        {!canWrite && (
          <span className="text-xs text-amber-600">
            Sem permissão de escrita (não é admin).
          </span>
        )}

        <span className="text-sm" aria-live="polite">
          {msg && <span className="text-emerald-600">{msg}</span>}
          {err && <span className="text-rose-600">{err}</span>}
        </span>
      </form>
    </div>
  );
}
