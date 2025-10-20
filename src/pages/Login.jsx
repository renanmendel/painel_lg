// src/pages/Login.jsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";

export default function Login() {
  const { signIn, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  function traduzErro(e) {
    const code = e?.code || "";
    if (code.includes("auth/invalid-email")) return "E-mail inválido.";
    if (code.includes("auth/user-disabled")) return "Usuário desativado.";
    if (code.includes("auth/user-not-found")) return "Usuário não encontrado.";
    if (code.includes("auth/wrong-password")) return "Senha incorreta.";
    if (code.includes("auth/invalid-credential")) return "E-mail ou senha incorretos.";
    return "Falha no login. Verifique os dados.";
  }

  async function handleLogin(e) {
    e.preventDefault();
    setErro("");

    try {
      const res = await signIn(email.trim(), senha);
      // res: { user, role, vendedorId }
      if (res?.role === "admin") navigate("/admin/dashboard", { replace: true });
      else navigate("/seller/dashboard", { replace: true });
    } catch (err) {
      console.error("Erro no login:", err);
      setErro(traduzErro(err));
    }
  }

  return (
    <div className="min-h-screen bg-purple-50 flex items-center justify-center p-6">
      <div className="bg-white/80 backdrop-blur-xl shadow-xl rounded-2xl p-8 w-full max-w-md border border-white/40">
        <h1 className="text-3xl font-bold text-center text-purple-800 mb-6">
          Painel Lira Glow
        </h1>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-600 mb-1">E-mail</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-300 outline-none"
              placeholder="seuemail@exemplo.com"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-slate-600 mb-1">Senha</label>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full px-3 py-2 border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-300 outline-none"
              placeholder="••••••••"
              required
            />
          </div>

          {erro && (
            <div className="text-red-600 text-sm text-center">{erro}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-purple-700 hover:bg-purple-800 text-white font-semibold py-2 rounded-lg transition"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
        <p className="text-xs text-center text-slate-400 mt-6">
          © {new Date().getFullYear()} Lira Glow — Painel de Afiliados
        </p>
      </div>
    </div>
  );
}
