// src/pages/HomeRedirect.jsx
import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";

export default function HomeRedirect() {
  const { role, vendedorId, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;

    if (role === "admin") {
      navigate("/admin", { replace: true });
      return;
    }

    if (role === "seller") {
      if (vendedorId) {
        navigate(`/seller/${encodeURIComponent(vendedorId)}/dashboard`, { replace: true });
      } else {
        // seller sem vínculo ainda – manda para login (ou poderia levar para perfil)
        navigate("/login", { replace: true });
      }
      return;
    }

    // sem role / não autenticado
    navigate("/login", { replace: true });
  }, [role, vendedorId, loading, navigate]);

  return <div className="p-6 text-slate-500">Carregando…</div>;
}
