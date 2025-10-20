// src/lib/firebaseSecondary.js
import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";

// 🔸 IMPORTANTE:
// Precisamos do mesmo firebaseConfig do seu app principal.
// Se no seu src/lib/firebase.js você NÃO exporta o objeto firebaseConfig,
// adicione: `export const firebaseConfig = { ... }`.
// Aqui, importamos ele:
import { firebaseConfig } from "./firebase"; // ajusta o caminho se estiver em outro arquivo

let secondaryApp = null;

/**
 * Retorna a instância de Auth de um app SECUNDÁRIO para não afetar a sessão do admin.
 */
function getSecondaryAuth() {
  if (!secondaryApp) {
    secondaryApp = initializeApp(firebaseConfig, "secondary");
  }
  return getAuth(secondaryApp);
}

/**
 * Cria um usuário no Authentication sem mexer na sessão do app principal (admin).
 * Retorna o objeto `user` com o `uid`.
 */
export async function createUserWithoutAffectingSession(email, password) {
  const auth2 = getSecondaryAuth();
  const cred = await createUserWithEmailAndPassword(auth2, email, String(password));
  // encerra a sessão do app secundário para não acumular logins
  await signOut(auth2);
  return cred.user;
}
