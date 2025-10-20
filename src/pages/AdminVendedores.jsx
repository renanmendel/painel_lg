import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../store/auth";
import { Navigate } from "react-router-dom";
import { createUserWithoutAffectingSession } from "../lib/firebaseSecondary";

/** Helpers */
function fmtBRL(v) {
  try {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  } catch {
    return `R$ ${Number(v || 0).toLocaleString("pt-BR")}`;
  }
}

export default function AdminVendedores() {
  const { role, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const [vendedores, setVendedores] = useState([]);

  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [busca, setBusca] = useState("");

  // form cadastro
  const [nome, setNome] = useState("");
  const [comissao, setComissao] = useState("");
  const [meta, setMeta] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [criando, setCriando] = useState(false);

  // soft delete
  const [desativandoId, setDesativandoId] = useState(null);

  useEffect(() => {
    let alive = true;
    async function run() {
      setLoading(true);
      setErro(null);
      try {
        const col = collection(db, "vendedores");
        const q = query(col, orderBy("nome", "asc"));
        const snap = await getDocs(q);
        if (!alive) return;
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setVendedores(rows);
      } catch (e) {
        console.error(e);
        if (alive) setErro(e);
      } finally {
        if (alive) setLoading(false);
      }
    }
    run();
    return () => {
      alive = false;
    };
  }, []);

  const listaFiltrada = useMemo(() => {
    const t = (busca || "").toLowerCase().trim();
    return vendedores
      .filter((v) => (mostrarInativos ? true : v.ativo !== false))
      .filter((v) => (t ? (v.nome || "").toLowerCase().includes(t) : true));
  }, [vendedores, busca, mostrarInativos]);

  if (authLoading) return null;
  if (role !== "admin") return <Navigate to="/seller" replace />;

  async function handleCriarVendedorComLogin(e) {
    e.preventDefault();
    if (!nome || !email || !senha) {
      alert("Preencha Nome, Email e Senha.");
      return;
    }

    setCriando(true);
    setErro(null);
    try {
      const comissaoNum = Number(comissao || 0);
      const metaNum = Number(meta || 0);

      // 1) cria doc do vendedor (ativo: true)
      const vendRef = await addDoc(collection(db, "vendedores"), {
        nome,
        comissao_percentual: comissaoNum,
        meta_mensal: metaNum,
        email,
        ativo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const vendedorId = vendRef.id;

      // 2) cria usuário no Auth via APP SECUNDÁRIO (não desloga o admin)
      const newUser = await createUserWithoutAffectingSession(email, senha);
      const uid = newUser.uid;

      // 3) cria perfil em users/{uid}
      await setDoc(doc(db, "users", uid), {
        role: "seller",
        vendedorId,
        ativo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 4) opcional: guardar o uid dentro do doc do vendedor
      await setDoc(
        vendRef,
        { userUid: uid, updatedAt: serverTimestamp() },
        { merge: true }
      );

      // 5) atualizar lista local
      const vendSnap = await getDoc(vendRef);
      const novo = vendSnap.exists() ? { id: vendSnap.id, ...vendSnap.data() } : null;
      setVendedores((prev) =>
        novo ? [...prev, novo].sort((a, b) => (a.nome || "").localeCompare(b.nome || "")) : prev
      );

      // limpa formulário
      setNome("");
      setComissao("");
      setMeta("");
      setEmail("");
      setSenha("");
    } catch (e) {
      console.error(e);
      setErro(e);
      alert("Erro ao criar vendedor: " + (e.message || e));
    } finally {
      setCriando(false);
    }
  }

  async function handleSoftDelete(v) {
    const ok = window.confirm(
      `Desativar o vendedor "${v.nome}"?\n` +
        `Isso NÃO apaga o login do Authentication (plano gratuito não permite via front).\n` +
        `Ele apenas deixa de aparecer como ativo no painel.`
    );
    if (!ok) return;

    setDesativandoId(v.id);
    setErro(null);
    try {
      // 1) marcar vendedor como inativo
      await setDoc(
        doc(db, "vendedores", v.id),
        { ativo: false, updatedAt: serverTimestamp() },
        { merge: true }
      );

      // 2) achar perfil users/{uid} desse vendedor e marcar inativo
      let uid = v.userUid || null;
      if (!uid) {
        const q = query(
          collection(db, "users"),
          where("vendedorId", "==", v.id),
          limit(1)
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          uid = snap.docs[0].id;
        }
      }
      if (uid) {
        await setDoc(
          doc(db, "users", uid),
          { ativo: false, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }

      // atualizar lista local
      setVendedores((prev) =>
        prev.map((row) => (row.id === v.id ? { ...row, ativo: false } : row))
      );
    } catch (e) {
      console.error(e);
      setErro(e);
      alert("Erro ao desativar vendedor: " + (e.message || e));
    } finally {
      setDesativandoId(null);
    }
  }

  return (
    <div className="p-6 space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <div className="text-2xl font-semibold text-purple-900">Vendedores</div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={mostrarInativos}
              onChange={(e) => setMostrarInativos(e.target.checked)}
            />
            Mostrar inativos
          </label>
          <input
            type="text"
            placeholder="Buscar por nome…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="px-3 py-2 rounded-xl border bg-white"
          />
        </div>
      </div>

      {/* Formulário de cadastro + criar login */}
      <form
        onSubmit={handleCriarVendedorComLogin}
        className="rounded-2xl bg-white p-4 border border-white/60 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3"
      >
        <div className="md:col-span-2">
          <label className="block text-xs text-slate-500 mb-1">Nome do vendedor</label>
          <input
            className="w-full px-3 py-2 rounded-xl border bg-white"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">% Comissão</label>
          <input
            type="number"
            min="0"
            step="0.01"
            className="w-full px-3 py-2 rounded-xl border bg-white"
            value={comissao}
            onChange={(e) => setComissao(e.target.value)}
            placeholder="ex: 10"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Meta mensal (R$)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            className="w-full px-3 py-2 rounded-xl border bg-white"
            value={meta}
            onChange={(e) => setMeta(e.target.value)}
            placeholder="ex: 5000"
          />
        </div>
        <div className="md:col-span-5 border-t pt-3" />
        <div>
          <label className="block text-xs text-slate-500 mb-1">Email (login)</label>
          <input
            type="email"
            className="w-full px-3 py-2 rounded-xl border bg-white"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Senha (login)</label>
          <input
            type="password"
            className="w-full px-3 py-2 rounded-xl border bg-white"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />
        </div>
        <div className="md:col-span-3 flex items-end">
          <button
            type="submit"
            disabled={criando}
            className="px-4 py-2 rounded-xl bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-60"
          >
            {criando ? "Criando vendedor + login…" : "Criar vendedor + login"}
          </button>
        </div>
      </form>

      {/* Lista */}
      <div className="rounded-2xl bg-white p-0 border border-white/60 shadow-sm overflow-hidden">
        <table className="min-w-full">
          <thead className="bg-slate-50 text-slate-600 text-xs">
            <tr>
              <th className="text-left px-4 py-2">Nome</th>
              <th className="text-left px-4 py-2">Comissão</th>
              <th className="text-left px-4 py-2">Meta</th>
              <th className="text-left px-4 py-2">Login (email)</th>
              <th className="text-left px-4 py-2">Status</th>
              <th className="text-right px-4 py-2">Ações</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {loading ? (
              <tr>
                <td className="px-4 py-6" colSpan={6}>
                  Carregando…
                </td>
              </tr>
            ) : listaFiltrada.length === 0 ? (
              <tr>
                <td className="px-4 py-6" colSpan={6}>
                  Nenhum vendedor encontrado.
                </td>
              </tr>
            ) : (
              listaFiltrada.map((v) => (
                <tr key={v.id} className="border-t">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{v.nome || "-"}</div>
                    <div className="text-xs text-slate-500">ID: {v.id}</div>
                  </td>
                  <td className="px-4 py-3">{(v.comissao_percentual ?? 0) + "%"}</td>
                  <td className="px-4 py-3">{fmtBRL(v.meta_mensal ?? 0)}</td>
                  <td className="px-4 py-3">{v.email || <span className="text-slate-400">—</span>}</td>
                  <td className="px-4 py-3">
                    {v.ativo === false ? (
                      <span className="text-xs rounded px-2 py-1 bg-slate-100 text-slate-600">Inativo</span>
                    ) : (
                      <span className="text-xs rounded px-2 py-1 bg-green-100 text-green-700">Ativo</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {v.ativo === false ? (
                      <span className="text-xs text-slate-400">Desativado</span>
                    ) : (
                      <button
                        onClick={() => handleSoftDelete(v)}
                        disabled={desativandoId === v.id}
                        className="px-3 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-60"
                      >
                        {desativandoId === v.id ? "Desativando…" : "Desativar (soft delete)"}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {erro && (
        <div className="rounded-xl border bg-red-50 p-3 text-red-700 text-sm">
          Erro: {String(erro.message || erro)}
        </div>
      )}
    </div>
  );
}
