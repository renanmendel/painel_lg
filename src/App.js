// src/App.js
import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

// Providers
import { AuthProvider } from "./store/auth";
import { MockProvider } from "./store/mockStore";

// Guards (exports nomeados)
import { AdminRoute, SellerRoute } from "./routes/Guards.jsx";

// Páginas (todos com export default)
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminVendas from "./pages/AdminVendas.jsx";
import AdminVendedores from "./pages/AdminVendedores.jsx";
import AdminComissoes from "./pages/AdminComissoes.jsx";
import AdminConfig from "./pages/AdminConfig.jsx";
import SellerDashboard from "./pages/SellerDashboard.jsx";
import SellerVendas from "./pages/SellerVendas.jsx";
import SellerProfile from "./pages/SellerProfile.jsx";
import Login from "./pages/Login.jsx";
import NotFound from "./pages/NotFound.jsx";
import HomeRedirect from "./pages/HomeRedirect.jsx";

// Layout (Shell) com sidebar/topbar
import Shell from "./components/Layout.jsx";

export default function App() {
  return (
    <AuthProvider>
      <MockProvider>
        <BrowserRouter>
          <Routes>
            {/* Login */}
            <Route path="/login" element={<Login />} />

            {/* ====== ADMIN ====== */}
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <Shell title="Admin" />
                </AdminRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="vendas" element={<AdminVendas />} />
              <Route path="vendedores" element={<AdminVendedores />} />
              <Route path="comissoes" element={<AdminComissoes />} />
              <Route path="config" element={<AdminConfig />} />
            </Route>

            {/* ====== SELLER ====== */}
            <Route
              path="/seller"
              element={
                <SellerRoute>
                  <Shell title="Seller" />
                </SellerRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<SellerDashboard />} />
              <Route path="vendas" element={<SellerVendas />} />
              <Route path="perfil" element={<SellerProfile />} />
            </Route>

            {/* Home decide destino por role */}
            <Route path="/" element={<HomeRedirect />} />

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </MockProvider>
    </AuthProvider>
  );
}
