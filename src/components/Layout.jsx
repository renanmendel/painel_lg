// src/components/Layout.jsx
import React from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  ShoppingBag,
  Users,
  Wallet,
  Settings,
} from "lucide-react";
import { useAuth } from "../store/auth";

// ================== Sidebar ==================
export function Sidebar() {
  const location = useLocation();
  const { role, loading } = useAuth() || {};

  // Enquanto o papel ainda carrega, mostra skeleton
  if (loading) {
    return (
      <aside className="w-64 min-h-screen bg-white/60 border-r p-4">
        <div className="animate-pulse space-y-3">
          <div className="h-6 w-32 bg-slate-200 rounded" />
          <div className="h-8 w-full bg-slate-200 rounded" />
          <div className="h-8 w-5/6 bg-slate-200 rounded" />
          <div className="h-8 w-4/6 bg-slate-200 rounded" />
        </div>
      </aside>
    );
  }

  // Escolhe os links com base no tipo de usuário
  const isAdmin = role === "admin";
  const links = isAdmin
    ? [
        { to: "/admin/dashboard", icon: Home, label: "Dashboard" },
        { to: "/admin/vendas", icon: ShoppingBag, label: "Vendas" },
        { to: "/admin/vendedores", icon: Users, label: "Vendedores" },
        { to: "/admin/comissoes", icon: Wallet, label: "Comissões" },
        { to: "/admin/config", icon: Settings, label: "Configurações" },
      ]
    : [
        { to: "/seller/dashboard", icon: Home, label: "Dashboard" },
        { to: "/seller/vendas", icon: ShoppingBag, label: "Minhas Vendas" },
      ];

  return (
    <aside className="w-64 min-h-screen bg-white/60 backdrop-blur-lg border-r border-white/40 p-4 flex flex-col justify-between">
      <div>
        <div className="text-2xl font-bold text-purple-700 mb-6">
          Lira Glow
        </div>
        <nav className="space-y-2">
          {links.map((link) => {
            const active = location.pathname === link.to;
            const Icon = link.icon;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-purple-100 text-purple-800"
                    : "text-slate-700 hover:bg-purple-50 hover:text-purple-700"
                }`}
              >
                <Icon size={18} />
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="text-xs text-slate-400 mt-6">
        Painel © {new Date().getFullYear()}
      </div>
    </aside>
  );
}

// ================== Topbar ==================
export function Topbar({ title }) {
  const navigate = useNavigate();
  const { user, role, signOut, loading } = useAuth() || {};

  async function sair() {
    try {
      await signOut?.();
      navigate("/login", { replace: true });
      // força recarregar /login em HashRouter (para evitar cache)
      if (window.location.hash !== "#/login") {
        window.location.hash = "#/login";
      }
    } catch (e) {
      console.error("Erro ao sair:", e);
      alert("Erro ao sair. Veja o console para detalhes.");
    }
  }

  return (
    <div className="px-6 py-4 border-b bg-white/70 backdrop-blur flex items-center justify-between">
      <div className="text-lg font-semibold text-slate-800">{title}</div>

      <div className="flex items-center gap-3 text-sm text-slate-600">
        <span>
          {loading ? "..." : `${user?.email || ""} · ${role || "?"}`}
        </span>
        <button
          onClick={sair}
          className="px-3 py-1.5 rounded-xl border bg-white hover:bg-slate-50 transition"
        >
          Sair
        </button>
      </div>
    </div>
  );
}

// ================== Shell ==================
export function Shell({ title, children }) {
  return (
    <div className="flex min-h-screen bg-purple-50 text-slate-700">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Topbar title={title} />
        <main className="flex-1 p-6 overflow-y-auto">{children || <Outlet />}</main>
      </div>
    </div>
  );
}

export default Shell;
