// Se usar .js, troque os imports para require()



function isAdminContext(context: functions.https.CallableContext) {
  const uid = context.auth?.uid;
  if (!uid) return false;
  // Atenção: Leitura em tempo de execução das regras do Firestore:
  // Apenas admin (users/{uid}.role == "admin") pode usar as functions.
  return admin
    .firestore()
    .doc(`users/${uid}`)
    .get()
    .then((snap) => snap.exists && snap.data()?.role === "admin");
}

/**
 * Cria:
 * - Doc em vendedores/{novoId} (com email opcional)
 * - Usuário no Auth (email/senha)
 * - Doc em users/{uid} com role "seller" e vendedorId
 * - Atualiza vendedores/{novoId}.userUid = uid
 */

 

  const vendData = {
    nome: vendedor.nome || "",
    comissao_percentual: Number(vendedor.comissao_percentual || 0),
    meta_mensal: Number(vendedor.meta_mensal || 0),
    email,
    ativo: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  // 1) cria doc do vendedor
  const vendRef = await admin.firestore().collection("vendedores").add(vendData);
  const vendedorId = vendRef.id;

  try {
    // 2) cria auth user
    const userRecord = await admin.auth().createUser({
      email,
      password: String(senha),
      emailVerified: false,
      disabled: false,
    });
    const uid = userRecord.uid;

    // 3) cria perfil em users/{uid}
    await admin.firestore().doc(`users/${uid}`).set({
      role: "seller",
      vendedorId,
      ativo: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 4) grava o uid dentro do vendedor (facilita exclusão futura)
    await vendRef.set(
      {
        userUid: uid,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { vendedorId, uid };

    // rollback do doc vendedor se algo falhar

  }
;


  // busca uid pelo vendedor, se não veio
  let userUid = uid || null;
  if (!userUid) {
    // tentar vendors.userUid
    const vendSnap = await admin.firestore().doc(`vendedores/${vendedorId}`).get();
    if (vendSnap.exists) {
      userUid = vendSnap.data()?.userUid || null;
    }
  }
  if (!userUid) {
    // tentar users query
    const q = await admin
      .firestore()
      .collection("users")
      .where("vendedorId", "==", vendedorId)
      .limit(1)
      .get();
    if (!q.empty) userUid = q.docs[0].id;
  }

  // 1) deletar auth user (se houver)
  if (userUid) {
    await admin
      .auth()
      .deleteUser(userUid)
      .catch(() => null);
    await admin
      .firestore()
      .doc(`users/${userUid}`)
      .delete()
      .catch(() => null);
  }

  // 2) deletar subcoleções do vendedor (se existirem)
  const vendRef = admin.firestore().doc(`vendedores/${vendedorId}`);
  const subs = await vendRef.listCollections();
  for (const col of subs) {
    const snap = await col.get();
    const batch = admin.firestore().batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  // 3) deletar o doc do vendedor
  await vendRef.delete().catch(() => null);

  return { ok: true, deletedUid: userUid || null, vendedorId };
});
