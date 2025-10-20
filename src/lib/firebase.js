import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

/**
 * ⚙️ CONFIGURAÇÃO DO FIREBASE
 * Copie os dados do seu projeto no console:
 * Firebase Console → Configurações do projeto → Suas apps → SDK de configuração
 */

// 🔹 Exporte o config para ser usado no app secundário também
export const firebaseConfig = {
  apiKey: "AIzaSyByFlhRASDF2XICwbiqgrYF_6XaEUzZzoA",
  authDomain: "painel-lira-glow.firebaseapp.com",
  projectId: "painel-lira-glow",
  storageBucket: "painel-lira-glow.appspot.com",
  messagingSenderId: "1085515661187",
  appId: "1:1085515661187:web:bed5d0649f9826be5540b6"
};

// 🔹 Inicializa o app principal
export const app = initializeApp(firebaseConfig);

// 🔹 Inicializa Auth e Firestore
export const auth = getAuth(app);
export const db = getFirestore(app);