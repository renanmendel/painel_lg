// src/routes/guard.js
import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../store/auth";

/**
 * Loader simples para aguardar o estado de autenticação/perfil.
 * (Evita flicker enquanto role/vendedorId ainda estão carregando)
 */
export function RouteLoading() {
  return (
    <div className="p-6">
      <div className="animate-pulse h-5 w-40 bg-slate-200 rounded mb-3" />
      <div className="animate-pulse h-24 w-full bg-slate-200 rounded" />
    </div>
  );
}

/**
 * Apenas ADMIN entra.
 * - Espera `loading` terminar.
 * - Se seller tentar acessar, redireciona para /seller.
 * - Se não autenticado/sem perfil, vai para /login.
 */
export function AdminRoute({ children }) {
  const { role, loading } = useAuth();

  if (loading) return <RouteLoading />;

  if (role === "admin") return children;
  if (role === "seller") return <Navigate to="/seller" replace />;

  // role === null (sem acesso) ou não autenticado
  return <Navigate to="/login" replace />;
}

/**
 * Apenas SELLER entra.
 * - Espera `loading` terminar.
 * - Requer `role === "seller"`.
 * - Se admin tentar acessar, redireciona para /admin.
 * - Se não autenticado/sem perfil, vai para /login.
 *
 * Obs.: Se você quiser exigir que `vendedorId` exista, descomente a checagem abaixo.
 */
export function SellerRoute({ children }) {
  const { role, vendedorId, loading } = useAuth();

  if (loading) return <RouteLoading />;

  if (role === "seller" /* && vendedorId */) return children;
  if (role === "admin") return <Navigate to="/admin" replace />;

  // role === null (sem acesso) ou não autenticado
  return <Navigate to="/login" replace />;
}
