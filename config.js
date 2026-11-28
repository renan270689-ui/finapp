// ============================================================
//  CONFIGURAÇÃO DO APP
// ============================================================
// 1) Cole abaixo a configuração do seu projeto Firebase
//    (Console Firebase > Configurações do projeto > Seus apps > App da Web).
// 2) Enquanto ficar vazio, o app roda em MODO DEMONSTRAÇÃO:
//    os dados ficam só neste navegador (ótimo para testar/apresentar).
// ============================================================

export const firebaseConfig = {
  apiKey: "AIzaSyBsn34W2SKie_LM2nDd_AmaGBIQnh13YFM",
  authDomain: "adois-financas.firebaseapp.com",
  projectId: "adois-financas",
  storageBucket: "adois-financas.firebasestorage.app",
  messagingSenderId: "251188379498",
  appId: "1:251188379498:web:ec279a8f1f0efa5a30ef13",
};

// Opcional — notificações com o app FECHADO (push).
// Firebase Console > Configurações do projeto > Cloud Messaging >
// "Certificados push da Web" > Gerar par de chaves > copie a chave pública.
export const vapidKey = "";

export const APP_NAME = "A Dois";
export const APP_TAGLINE = "Finanças do casal, em tempo real";

// Leitura de nota fiscal por foto (Firebase AI Logic / Gemini). Tenta na ordem.
export const AI_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.8-flash"];

// App Check (proteção contra abuso da IA). Deixe vazio se não estiver configurado.
export const APP_CHECK_SITE_KEY = "6LeRDjYuAAAAAKG-cXS7_dxkTAkGo5K-ctKDO3RX";
