// src/pages/SellerProfile.jsx
import React, { useEffect, useState } from "react";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase"; // ✅ caminho corrigido
import { useAuth } from "../store/auth";

export default function SellerProfile() {
  const { user, vendedorId } = useAuth();
  const [perfil, setPerfil] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    async function carregar() {
      if (!vendedorId) return;
      try {
        const ref = doc(db, "vendedores", vendedorId);
        const snap = await getDoc(ref);
        if (snap.exists()) setPerfil(snap.data());
      } catch (e) {
        console.error("Erro ao carregar perfil:", e);
      } finally {
        setLoading(false);
      }
    }
    carregar();
  }, [vendedorId]);

  async function salvar() {
    if (!vendedorId || !perfil) return;
    try {
      await updateDoc(doc(db, "vendedores", vendedorId), perfil);
      setMsg("Perfil atualizado com sucesso!");
      setTimeout(() => setMsg(""), 3000);
    } catch (e) {
      console.error(e);
      setMsg("Falha ao salvar.");
    }
  }

  if (loading) return <div className="p-6 text-slate-500">Carregando perfil...</div>;
  if (!perfil) return <div className="p-6 text-slate-500">Perfil não encontrado.</div>;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white p-5 border shadow-sm">
        <div className="text-lg font-semibold text-slate-800 mb-1">
          Meu Perfil
        </div>
        <div className="text-sm text-slate-500">
          Informações do vendedor autenticado
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 border shadow-sm space-y-4">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Nome</label>
          <input
            className="w-full border rounded-xl px-3 py-2"
            value={perfil.nome || ""}
            onChange={(e) => setPerfil({ ...perfil, nome: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-xs text-slate-500 mb-1">Email</label>
          <input
            className="w-full border rounded-xl px-3 py-2 bg-slate-50"
            value={user?.email || ""}
            readOnly
          />
        </div>

        <div>
          <label className="block text-xs text-slate-500 mb-1">Meta mensal (R$)</label>
          <input
            type="number"
            className="w-full border rounded-xl px-3 py-2"
            value={perfil.meta_mensal || ""}
            onChange={(e) => setPerfil({ ...perfil, meta_mensal: Number(e.target.value) })}
          />
        </div>

        <div>
          <button
            onClick={salvar}
            className="px-4 py-2 rounded-xl bg-purple-600 text-white hover:bg-purple-700"
          >
            Salvar alterações
          </button>
          {msg && <span className="ml-3 text-sm text-slate-600">{msg}</span>}
        </div>
      </div>
    </div>
  );
}
