// Cloud Function (opcional): envia push para o(s) outro(s) membro(s)
// sempre que alguém lança, edita, paga ou exclui algo.
// Requer o plano Blaze do Firebase (pago por uso — o uso de um casal fica no limite gratuito).
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();

// IMPORTANTE: use a MESMA região em que você criou o banco Firestore.
// São Paulo = 'southamerica-east1'. Se escolheu "nam5 (us-central)", use 'us-central1'.
const REGION = 'southamerica-east1';

exports.notifyPartner = onDocumentCreated({ document: 'households/{hid}/activity/{aid}', region: REGION }, async (event) => {
  const a = event.data && event.data.data();
  if (!a) return;
  const { hid } = event.params;
  const db = getFirestore();

  const snap = await db.collection(`households/${hid}/tokens`).get();
  const tokens = snap.docs.filter((d) => d.data().uid !== a.uid).map((d) => d.id);
  if (!tokens.length) return;

  const res = await getMessaging().sendEachForMulticast({
    tokens,
    data: { title: String(a.title || 'A Dois'), body: String(a.body || ''), url: './', tag: `act-${event.params.aid}` },
    webpush: { headers: { Urgency: 'high', TTL: '86400' } },
  });

  // Remove tokens de aparelhos desinstalados / expirados
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error && r.error.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument') dead.push(tokens[i]);
  });
  await Promise.all(dead.map((t) => db.doc(`households/${hid}/tokens/${t}`).delete()));
});
