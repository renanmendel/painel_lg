
// src/pages/NotFound.jsx
import React from "react";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="p-8 text-center">
      <h1 className="text-2xl font-semibold mb-2">404 — Página não encontrada</h1>
      <p className="text-slate-600 mb-4">Verifique o endereço ou volte para o início.</p>
      <Link to="/" className="px-4 py-2 rounded-xl border">
        Ir para o início
      </Link>
    </div>
  );
}
