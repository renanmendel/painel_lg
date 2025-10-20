// src/store/mockStore.jsx
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  serverTimestamp,
  setDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase"; // confirme o caminho: src/lib/firebase.js
import { useAuth } from "./auth";

const MockCtx = createContext(null);

export function MockProvider({ children }) {
  const { user, role, vendedorId, loading: authLoading } = useAuth();

  // dados em memória
  const [vendedores, setVendedores] = useState([]);
  const [vendas, setVendas] = useState([]);
  const [pagamentos, setPagamentos] = useState([]);
  const [config, setConfig] = useState(null);

  // estados auxiliares
  const [ready, setReady] = useState(false);
  const [subErr, setSubErr] = useState(null);

  // ---------------- Assinaturas Firestore (após auth pronta) ----------------
  useEffect(() => {
    setReady(false);
    setSubErr(null);

    if (authLoading) return; // aguardando auth

    if (!user) {
      // deslogou: zera
      setVendedores([]);
      setVendas([]);
      setPagamentos([]);
      setConfig(null);
      setReady(true);
      return;
    }

    if (!role) return; // logado mas sem papel ainda

    const unsubs = [];

    // ---- CONFIG (doc único em 'configs/app') ----
    try {
      const ref = doc(db, "configs", "app"); // <<< caminho único de configs
      unsubs.push(
        onSnapshot(
          ref,
          (snap) => {
            if (snap.exists()) {
              setConfig(snap.data());
            } else {
              // fallback seguro (sem theme/cor)
              setConfig({
                brand: "Lira Glow",
                logoUrl: "",
                locale: { currencySymbol: "R$", locale: "pt-BR" },
                commission: { minPayout: 0 },
                pdf: { headerTitle: "", includeLogo: false },
                links: { domain: "", utmParam: "vendedor" },
                integrations: {
                  shopify: { enabled: false, store: "", token: "" },
                  bling: { enabled: false, apiKey: "" },
                },
              });
            }
          },
          (e) => setSubErr(e)
        )
      );
    } catch (e) {
      setSubErr(e);
    }

    // ---- VENDEDORES ----
    if (role === "admin") {
      const qVend = query(collection(db, "vendedores"));
      unsubs.push(
        onSnapshot(
          qVend,
          (snap) => setVendedores(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (e) => setSubErr(e)
        )
      );
    } else {
      // seller: assina apenas seu doc
      if (vendedorId) {
        const ref = doc(db, "vendedores", vendedorId);
        unsubs.push(
          onSnapshot(
            ref,
            (snap) => {
              if (snap.exists()) setVendedores([{ id: snap.id, ...snap.data() }]);
              else setVendedores([]);
            },
            (e) => setSubErr(e)
          )
        );
      } else {
        setVendedores([]);
      }
    }

    // ---- VENDAS ----
    if (role === "admin") {
      const qV = query(collection(db, "vendas"));
      unsubs.push(
        onSnapshot(
          qV,
          (snap) => setVendas(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (e) => setSubErr(e)
        )
      );
    } else if (vendedorId) {
      const qV = query(collection(db, "vendas"), where("vendedor_id", "==", vendedorId));
      unsubs.push(
        onSnapshot(
          qV,
          (snap) => setVendas(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (e) => setSubErr(e)
        )
      );
    } else {
      setVendas([]);
    }

    // ---- PAGAMENTOS ----
    if (role === "admin") {
      const qPg = query(collection(db, "pagamentos"));
      unsubs.push(
        onSnapshot(
          qPg,
          (snap) => setPagamentos(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (e) => setSubErr(e)
        )
      );
    } else if (vendedorId) {
      const qPg = query(collection(db, "pagamentos"), where("vendedor_id", "==", vendedorId));
      unsubs.push(
        onSnapshot(
          qPg,
          (snap) => setPagamentos(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (e) => setSubErr(e)
        )
      );
    } else {
      setPagamentos([]);
    }

    setReady(true);
    return () => unsubs.forEach((u) => u && u());
  }, [user, role, vendedorId, authLoading]);

  // ---------------- Ações (Config) ----------------
  async function saveConfig(patch) {
    try {
      const ref = doc(db, "configs", "app"); // <<< MESMO caminho da leitura
      await setDoc(ref, { ...patch, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) {
      console.error("saveConfig error:", e.code, e.message);
      throw e;
    }
  }

  // ---------------- Ações (Vendas) ----------------
  async function addVenda(data) {
    let payload = { ...data, createdAt: serverTimestamp() };

    // preencher vendedor se necessário
    if (!payload.vendedor_id) {
      if (role === "seller" && vendedorId) {
        payload.vendedor_id = vendedorId;
        const vendDoc = await getDoc(doc(db, "vendedores", vendedorId));
        payload.vendedor_nome = vendDoc.exists()
          ? vendDoc.data().nome || vendedorId
          : vendedorId;
      } else if (role === "admin") {
        if (!vendedores.length) throw new Error("Cadastre um vendedor primeiro.");
        payload.vendedor_id = vendedores[0].id;
        payload.vendedor_nome = vendedores[0].nome || vendedores[0].id;
      }
    }

    if (payload.valor != null) payload.valor = Number(payload.valor);
    if (!payload.data) {
      const d = new Date();
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      payload.data = `${yyyy}-${mm}-${dd}`;
    }
    if (!payload.status) payload.status = "Pendente";
    if (typeof payload.pago === "undefined") payload.pago = false;

    await addDoc(collection(db, "vendas"), payload);
  }

  async function togglePagoVenda(vendaId, pago) {
    await updateDoc(doc(db, "vendas", vendaId), {
      pago: !!pago,
      updatedAt: serverTimestamp(),
    });
  }

  async function seedVendas(n = 5) {
    let vendTargetId = vendedorId;
    let vendTargetNome = null;

    if (role === "seller") {
      if (!vendedorId) throw new Error("Seller sem vendedorId vinculado.");
      const vendDoc = await getDoc(doc(db, "vendedores", vendedorId));
      vendTargetNome = vendDoc.exists() ? vendDoc.data().nome || vendedorId : vendedorId;
    } else {
      const snap = await getDocs(query(collection(db, "vendedores"), limit(1)));
      if (snap.empty) throw new Error("Cadastre ao menos um vendedor antes de gerar vendas.");
      const d = snap.docs[0];
      vendTargetId = d.id;
      vendTargetNome = d.data().nome || d.id;
    }

    const hoje = new Date();
    const yyyy = hoje.getFullYear();
    const mm = String(hoje.getMonth() + 1).padStart(2, "0");
    const dd = String(hoje.getDate()).padStart(2, "0");

    const base = [
      { cliente: "Ana", produto: "Kit Glow", valor: 129.9, status: "Entregue" },
      { cliente: "Bruno", produto: "Serum", valor: 89.9, status: "Transporte" },
      { cliente: "Clara", produto: "Máscara", valor: 59.9, status: "Pendente" },
      { cliente: "Davi", produto: "Hidratante", valor: 99.9, status: "Entregue" },
      { cliente: "Eva", produto: "Sabonete", valor: 39.9, status: "Cancelado" },
    ];

    for (let i = 0; i < n; i++) {
      const item = base[i % base.length];
      await addDoc(collection(db, "vendas"), {
        data: `${yyyy}-${mm}-${dd}`,
        cliente: item.cliente,
        produto: item.produto,
        valor: item.valor,
        status: item.status,
        pago: false,
        vendedor_id: vendTargetId,
        vendedor_nome: vendTargetNome,
        createdAt: serverTimestamp(),
      });
    }
  }

  // ---------------- Ações (Vendedores - CRUD) ----------------
  async function createVendedor(id, data) {
    const ref = doc(db, "vendedores", id);
    const payload = {
      nome: "",
      cpf: "",
      endereco: "",
      instagram: "",
      tiktok: "",
      youtube: "",
      data_nascimento: "",
      pix_chave: "",
      comissao_tipo: "fixa",         // "fixa" | "variavel"
      comissao_percentual: 10,       // se fixa
      comissao_tabela: [             // default se variavel
        { min: 0, max: 999.99, percentual: 8 },
        { min: 1000, max: 4999.99, percentual: 10 },
        { min: 5000, max: null, percentual: 12 },
      ],
      meta_mensal: 5000,
      ativo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...data,
    };
    await setDoc(ref, payload, { merge: true });
    return id;
  }

  async function updateVendedor(id, patch) {
    const ref = doc(db, "vendedores", id);
    await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() });
  }

  async function deleteVendedor(id) {
    await deleteDoc(doc(db, "vendedores", id));
  }

  // ---------------- Context value ----------------
  const value = useMemo(
    () => ({
      // dados
      vendedores,
      vendas,
      pagamentos,
      config,
      ready,
      subErr,
      // ações
      saveConfig,
      addVenda,
      togglePagoVenda,
      seedVendas,
      // vendedores CRUD
      createVendedor,
      updateVendedor,
      deleteVendedor,
    }),
    [vendedores, vendas, pagamentos, config, ready, subErr]
  );

  return <MockCtx.Provider value={value}>{children}</MockCtx.Provider>;
}

export function useMock() {
  return useContext(MockCtx);
}
