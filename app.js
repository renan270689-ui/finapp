// ============================================================
//  A Dois — Finanças do Casal
//  App web/PWA: lançamentos compartilhados em tempo real,
//  notificações entre os membros e painel financeiro.
// ============================================================
import { firebaseConfig, vapidKey, APP_NAME, APP_TAGLINE, AI_MODELS, APP_CHECK_SITE_KEY } from './config.js';

const VERSION = '1.3.0';
const DEMO = !firebaseConfig || !firebaseConfig.apiKey;

/* ------------------------------------------------------------
 *  Utilitários
 * ---------------------------------------------------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (c) => BRL.format((c || 0) / 100);
const moneyShort = (c) => {
  const v = Math.abs(c || 0) / 100;
  const s = v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + 'mi' : v >= 1e3 ? (v / 1e3).toFixed(1).replace('.', ',') + 'k' : v.toFixed(0);
  return (c < 0 ? '-' : '') + s;
};
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const curYM = () => todayStr().slice(0, 7);
const ymOf = (s) => (s || '').slice(0, 7);
function addMonthsYM(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  m += n; y += Math.floor((m - 1) / 12); m = (((m - 1) % 12) + 12) % 12 + 1;
  return `${y}-${pad(m)}`;
}
function addMonthsDate(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const ym = addMonthsYM(`${y}-${pad(m)}`, n);
  const [ny, nm] = ym.split('-').map(Number);
  const last = new Date(ny, nm, 0).getDate();
  return `${ym}-${pad(Math.min(d, last))}`;
}
const lastDay = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const WEEK = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const monthLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
const shortMonth = (ym) => MONTHS[+ym.slice(5) - 1].slice(0, 3);
const fmtDate = (s) => { const [, m, d] = s.split('-'); return `${d}/${m}`; };
function dayHeader(s) {
  const t = todayStr();
  const [y, m, d] = s.split('-').map(Number);
  const wd = WEEK[new Date(y, m - 1, d).getDay()];
  if (s === t) return `Hoje · ${wd}`;
  if (s === addDays(t, 1)) return `Amanhã · ${wd}`;
  if (s === addDays(t, -1)) return `Ontem · ${wd}`;
  return `${pad(d)} de ${MONTHS[m - 1].toLowerCase()} · ${wd}`;
}
function addDays(s, n) { const [y, m, d] = s.split('-').map(Number); const dt = new Date(y, m - 1, d + n); return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`; }
function relTime(ms) {
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}
const parseMoney = (str) => parseInt(String(str).replace(/\D/g, '') || '0', 10);
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
function genCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(6))].map((x) => a[x % a.length]).join('');
}
const initials = (n) => (n || '?').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

/* ------------------------------------------------------------
 *  Categorias padrão
 * ---------------------------------------------------------- */
const DEFAULT_CATS = {
  despesa: [
    { id: 'moradia', name: 'Moradia', icon: '🏠', color: '#6366f1' },
    { id: 'mercado', name: 'Mercado', icon: '🛒', color: '#10b981' },
    { id: 'contas', name: 'Água, luz e internet', icon: '💡', color: '#f59e0b' },
    { id: 'restaurante', name: 'Restaurantes', icon: '🍽️', color: '#ef4444' },
    { id: 'transporte', name: 'Transporte', icon: '🚗', color: '#3b82f6' },
    { id: 'saude', name: 'Saúde', icon: '💊', color: '#ec4899' },
    { id: 'educacao', name: 'Educação', icon: '📚', color: '#8b5cf6' },
    { id: 'lazer', name: 'Lazer', icon: '🎉', color: '#14b8a6' },
    { id: 'compras', name: 'Compras', icon: '🛍️', color: '#f97316' },
    { id: 'assinaturas', name: 'Assinaturas', icon: '📺', color: '#a855f7' },
    { id: 'cartao', name: 'Cartão de crédito', icon: '💳', color: '#0ea5e9' },
    { id: 'pets', name: 'Pets', icon: '🐾', color: '#84cc16' },
    { id: 'impostos', name: 'Impostos e taxas', icon: '🧾', color: '#64748b' },
    { id: 'doacoes', name: 'Doações', icon: '🙏', color: '#d946ef' },
    { id: 'outros_d', name: 'Outros', icon: '📦', color: '#94a3b8' },
  ],
  receita: [
    { id: 'salario', name: 'Salário', icon: '💼', color: '#059669' },
    { id: 'extra', name: 'Renda extra', icon: '💰', color: '#16a34a' },
    { id: 'investimentos', name: 'Investimentos', icon: '📈', color: '#0d9488' },
    { id: 'reembolso', name: 'Reembolso', icon: '↩️', color: '#22c55e' },
    { id: 'outros_r', name: 'Outros', icon: '➕', color: '#65a30d' },
  ],
};
const PAY = [
  { id: 'pix', t: 'Pix', icon: '⚡' },
  { id: 'debito', t: 'Débito', icon: '💳' },
  { id: 'credito', t: 'Crédito', icon: '💳' },
  { id: 'dinheiro', t: 'Dinheiro', icon: '💵' },
  { id: 'boleto', t: 'Boleto', icon: '🧾' },
];
const payLabel = (id) => (PAY.find((p) => p.id === id) || {}).t || '';
const EXTRA_COLORS = ['#f43f5e', '#06b6d4', '#eab308', '#7c3aed', '#22d3ee', '#fb923c', '#4ade80'];

/* ------------------------------------------------------------
 *  Backend: MODO DEMONSTRAÇÃO (localStorage, sincroniza entre abas)
 * ---------------------------------------------------------- */
function demoBackend() {
  const KEY = 'adois_demo_db_v1';
  const ME = 'adois_demo_me';
  const load = () => ls.get(KEY) || { household: null, txs: {}, activity: [] };
  let db = load();
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  const save = () => { ls.set(KEY, db); emit(); };
  window.addEventListener('storage', (e) => { if (e.key === KEY) { db = load(); emit(); } });
  const sub = (fn) => { listeners.add(fn); fn(); return () => listeners.delete(fn); };
  const setPath = (obj, path, val) => { const p = path.split('.'); let o = obj; while (p.length > 1) { const k = p.shift(); o[k] = o[k] || {}; o = o[k]; } o[p[0]] = val; };
  const pushAct = (act) => { if (!act) return; db.activity.unshift({ id: rid(), ...act, ts: Date.now() }); db.activity = db.activity.slice(0, 80); };
  let onAuthCb = () => {};
  const getMe = () => { try { return JSON.parse(sessionStorage.getItem(ME)); } catch { return null; } };

  return {
    demo: true,
    init(cb) { onAuthCb = cb; cb(getMe()); },
    async signInDemo(name) {
      const slug = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
      const u = { uid: 'u_' + (slug || rid()), name, email: '' };
      sessionStorage.setItem(ME, JSON.stringify(u));
      onAuthCb(u);
    },
    async signOut() { sessionStorage.removeItem(ME); onAuthCb(null); },
    async getProfile(u) {
      db = load();
      return { name: u.name, householdId: db.household && db.household.members.includes(u.uid) ? db.household.id : null };
    },
    async setName(u, name) { u.name = name; sessionStorage.setItem(ME, JSON.stringify(u)); if (db.household) { db.household.memberNames[u.uid] = name; save(); } },
    async createHousehold(u, name, seed) {
      const code = genCode();
      db = { household: { id: 'demo', name, members: [u.uid], memberNames: { [u.uid]: u.name }, owner: u.uid, inviteCode: code, categories: DEFAULT_CATS, initialBalance: 0 }, txs: {}, activity: [] };
      if (seed) sampleData(u).forEach((t) => { const id = rid(); db.txs[id] = { ...t, id, createdAt: Date.now() }; });
      pushAct({ uid: u.uid, name: u.name, action: 'create', title: `${u.name} criou o espaço`, body: name });
      save();
      return 'demo';
    },
    async joinHousehold(u, code) {
      db = load();
      if (!db.household || db.household.inviteCode !== code.toUpperCase()) throw new Error('Código inválido. Confira com quem te convidou.');
      if (!db.household.members.includes(u.uid)) db.household.members.push(u.uid);
      db.household.memberNames[u.uid] = u.name;
      pushAct({ uid: u.uid, name: u.name, action: 'join', title: `${u.name} entrou no espaço`, body: 'Agora vocês compartilham os lançamentos' });
      save();
      return db.household.id;
    },
    subscribeHousehold(hid, cb) { return sub(() => cb(db.household ? { ...db.household } : null)); },
    subscribeTxs(hid, cb) { return sub(() => cb(Object.values(db.txs).map((t) => ({ ...t })))); },
    subscribeActivity(hid, cb) { return sub(() => cb(db.activity.map((a) => ({ ...a })))); },
    async addTxs(hid, txs, act) { db = load(); txs.forEach((t) => { const id = rid(); db.txs[id] = { ...t, id, createdAt: Date.now(), updatedAt: Date.now() }; }); pushAct(act); save(); },
    async updateTxs(hid, updates, act) { db = load(); updates.forEach(({ id, patch }) => { if (db.txs[id]) db.txs[id] = { ...db.txs[id], ...patch, updatedAt: Date.now() }; }); pushAct(act); save(); },
    async deleteTxs(hid, ids, act) { db = load(); ids.forEach((id) => delete db.txs[id]); pushAct(act); save(); },
    async updateHousehold(hid, patch) { db = load(); Object.entries(patch).forEach(([k, v]) => setPath(db.household, k, v)); save(); },
    async regenerateInvite(hid) { db = load(); db.household.inviteCode = genCode(); save(); return db.household.inviteCode; },
    async log(hid, act) { db = load(); pushAct(act); save(); },
    async readReceipt() { throw new Error('A leitura de nota fiscal funciona com o app conectado ao Firebase (fora do modo demonstração).'); },
    async enablePush() { return false; },
    async resetDemo() { localStorage.removeItem(KEY); sessionStorage.removeItem(ME); location.reload(); },
  };
}

/* ------------------------------------------------------------
 *  Backend: FIREBASE (Auth + Firestore em tempo real + FCM)
 * ---------------------------------------------------------- */
async function firebaseBackend() {
  const V = '12.19.0';
  const base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-auth.js'),
    import(base + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(firebaseConfig);
  if (APP_CHECK_SITE_KEY) {
    try {
      const AC = await import(base + 'firebase-app-check.js');
      AC.initializeAppCheck(app, { provider: new AC.ReCaptchaEnterpriseProvider(APP_CHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
    } catch (e) { console.warn('App Check', e); }
  }
  const auth = A.getAuth(app);
  A.setPersistence(auth, A.browserLocalPersistence).catch(() => {});
  let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch { db = F.getFirestore(app); }
  const now = F.serverTimestamp;
  const toMs = (v) => (v && v.toMillis ? v.toMillis() : typeof v === 'number' ? v : Date.now());
  const opts = { serverTimestamps: 'estimate' };
  const hhRef = (hid) => F.doc(db, 'households', hid);
  const txCol = (hid) => F.collection(db, 'households', hid, 'transactions');
  const actCol = (hid) => F.collection(db, 'households', hid, 'activity');
  let pendingName = null;
  const onErr = (where) => (e) => { console.error(where, e); toast('Erro de sincronização', e.code === 'permission-denied' ? 'Sem permissão para acessar estes dados.' : e.message, 'bad'); };
  const addAct = (batch, hid, act) => { if (act) batch.set(F.doc(actCol(hid)), { ...act, ts: now() }); };

  return {
    demo: false,
    init(cb) {
      A.getRedirectResult(auth).catch(() => {});
      A.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, name: u.displayName || pendingName || (u.email || '').split('@')[0] || 'Você', email: u.email } : null));
    },
    signIn: (e, p) => A.signInWithEmailAndPassword(auth, e, p),
    async signUp(name, e, p) {
      pendingName = name;
      const c = await A.createUserWithEmailAndPassword(auth, e, p);
      await A.updateProfile(c.user, { displayName: name });
    },
    async signInGoogle() {
      const prov = new A.GoogleAuthProvider();
      try { await A.signInWithPopup(auth, prov); }
      catch (e) { if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) await A.signInWithRedirect(auth, prov); else throw e; }
    },
    resetPassword: (e) => A.sendPasswordResetEmail(auth, e),
    signOut: () => A.signOut(auth),
    async getProfile(u) {
      const ref = F.doc(db, 'users', u.uid);
      const s = await F.getDoc(ref).catch(() => null);
      const d = s && s.exists() ? s.data() : {};
      const name = d.name || pendingName || u.name;
      if (!d.name) await F.setDoc(ref, { name, email: u.email || '' }, { merge: true });
      return { name, householdId: d.householdId || null };
    },
    async setName(u, name, hid) {
      await F.setDoc(F.doc(db, 'users', u.uid), { name }, { merge: true });
      if (auth.currentUser) A.updateProfile(auth.currentUser, { displayName: name }).catch(() => {});
      if (hid) await F.updateDoc(hhRef(hid), { [`memberNames.${u.uid}`]: name });
    },
    async createHousehold(u, name) {
      const ref = F.doc(F.collection(db, 'households'));
      const code = genCode();
      const b = F.writeBatch(db);
      b.set(ref, { name, members: [u.uid], memberNames: { [u.uid]: u.name }, owner: u.uid, inviteCode: code, categories: DEFAULT_CATS, initialBalance: 0, createdAt: now() });
      b.set(F.doc(db, 'invites', code), { hid: ref.id });
      b.set(F.doc(db, 'users', u.uid), { householdId: ref.id, name: u.name }, { merge: true });
      await b.commit();
      // atividade só depois que o espaço existe (as regras checam a participação)
      F.setDoc(F.doc(actCol(ref.id)), { uid: u.uid, name: u.name, action: 'create', title: `${u.name} criou o espaço`, body: name, ts: now() }).catch(() => {});
      return ref.id;
    },
    async joinHousehold(u, code) {
      code = code.trim().toUpperCase();
      const inv = await F.getDoc(F.doc(db, 'invites', code));
      if (!inv.exists()) throw new Error('Código inválido. Confira com quem te convidou.');
      const hid = inv.data().hid;
      await F.updateDoc(hhRef(hid), { members: F.arrayUnion(u.uid), [`memberNames.${u.uid}`]: u.name, joinCode: code });
      const b = F.writeBatch(db);
      b.set(F.doc(db, 'users', u.uid), { householdId: hid }, { merge: true });
      b.set(F.doc(actCol(hid)), { uid: u.uid, name: u.name, action: 'join', title: `${u.name} entrou no espaço`, body: 'Agora vocês compartilham os lançamentos', ts: now() });
      await b.commit();
      return hid;
    },
    subscribeHousehold(hid, cb) {
      return F.onSnapshot(hhRef(hid), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), (e) => { console.error(e); cb(null); });
    },
    subscribeTxs(hid, cb) {
      return F.onSnapshot(txCol(hid), (s) => cb(s.docs.map((d) => { const x = d.data(opts); return { ...x, id: d.id, createdAt: toMs(x.createdAt), updatedAt: toMs(x.updatedAt) }; })), onErr('txs'));
    },
    subscribeActivity(hid, cb) {
      const q = F.query(actCol(hid), F.orderBy('ts', 'desc'), F.limit(60));
      return F.onSnapshot(q, (s) => cb(s.docs.map((d) => { const x = d.data(opts); return { ...x, id: d.id, ts: toMs(x.ts) }; })), onErr('activity'));
    },
    async addTxs(hid, txs, act) {
      const b = F.writeBatch(db);
      txs.forEach((t) => b.set(F.doc(txCol(hid)), { ...t, createdAt: now(), updatedAt: now() }));
      addAct(b, hid, act);
      await b.commit();
    },
    async updateTxs(hid, updates, act) {
      const b = F.writeBatch(db);
      updates.forEach(({ id, patch }) => b.update(F.doc(txCol(hid), id), { ...patch, updatedAt: now() }));
      addAct(b, hid, act);
      await b.commit();
    },
    async deleteTxs(hid, ids, act) {
      const b = F.writeBatch(db);
      ids.forEach((id) => b.delete(F.doc(txCol(hid), id)));
      addAct(b, hid, act);
      await b.commit();
    },
    updateHousehold: (hid, patch) => F.updateDoc(hhRef(hid), patch),
    log: (hid, act) => F.setDoc(F.doc(actCol(hid)), { ...act, ts: now() }),
    async regenerateInvite(hid, old) {
      const code = genCode();
      const b = F.writeBatch(db);
      b.update(hhRef(hid), { inviteCode: code });
      b.set(F.doc(db, 'invites', code), { hid });
      if (old) b.delete(F.doc(db, 'invites', old));
      await b.commit();
      return code;
    },
    async readReceipt(base64, mimeType, catList) {
      const AI = await import(base + 'firebase-ai.js');
      const ai = AI.getAI(app, { backend: new AI.GoogleAIBackend() });
      const Sc = AI.Schema;
      const schema = Sc.object({
        properties: {
          ok: Sc.boolean(),
          estabelecimento: Sc.string(),
          valorTotal: Sc.number(),
          data: Sc.string(),
          categoria: Sc.enumString({ enum: catList.map((c) => c.id) }),
          formaPagamento: Sc.enumString({ enum: ['pix', 'debito', 'credito', 'dinheiro', 'boleto', 'desconhecido'] }),
          itens: Sc.string(),
        },
      });
      const prompt = `Você lê fotos de notas e cupons fiscais brasileiros (NFC-e, cupom SAT, NF-e, recibos, comprovantes de pagamento).
Extraia os dados e responda em JSON:
- ok: false se a imagem não for um documento de compra/pagamento legível (nesse caso preencha os demais campos com valores vazios/0).
Preencha SEMPRE todos os campos.
- estabelecimento: nome comercial curto da loja/empresa (ex.: "Supermercado Confiança", "Drogasil", "Posto Shell"). Evite razão social longa com LTDA/S.A.
- valorTotal: valor TOTAL efetivamente pago, em reais, número com ponto decimal (ex.: 123.45). Use "VALOR A PAGAR"/"TOTAL" após descontos, nunca subtotal nem troco.
- data: data da compra no formato AAAA-MM-DD.
- categoria: escolha o id mais adequado desta lista: ${catList.map((c) => `${c.id} = ${c.name}`).join('; ')}.
- formaPagamento: pix, debito, credito, dinheiro ou boleto, se estiver escrito no documento; senão "desconhecido".
- itens: resumo de até 80 caracteres dos principais itens comprados (ex.: "Arroz, feijão, carne, produtos de limpeza").`;
      let lastErr;
      for (const model of AI_MODELS || ['gemini-2.5-flash']) {
        try {
          const m = AI.getGenerativeModel(ai, { model, generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 } });
          const r = await Promise.race([
            m.generateContent([prompt, { inlineData: { data: base64, mimeType } }]),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: a leitura demorou demais')), 30000)),
          ]);
          return JSON.parse(r.response.text());
        } catch (e) {
          lastErr = e;
          if (!/not found|404|not supported|no longer available|is not available|deprecated|timeout/i.test(e.message || '')) throw e;
        }
      }
      throw lastErr;
    },
    async enablePush(hid, u, reg) {
      if (!vapidKey || !reg) return false;
      const M = await import(base + 'firebase-messaging.js');
      if (!(await M.isSupported())) return false;
      const token = await M.getToken(M.getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
      if (!token) return false;
      await F.setDoc(F.doc(db, 'households', hid, 'tokens', token), { uid: u.uid, ua: navigator.userAgent.slice(0, 140), updatedAt: now() });
      return true;
    },
  };
}

/* ------------------------------------------------------------
 *  Dados de exemplo (modo demonstração)
 * ---------------------------------------------------------- */
function sampleData(u) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const out = [];
  const t = todayStr();
  const base = { createdBy: u.uid, createdByName: u.name, responsavel: 'ambos', notes: '' };
  for (let k = -5; k <= 1; k++) {
    const ym = addMonthsYM(curYM(), k);
    const mk = (day, type, description, category, amount, extra = {}) => {
      const dueDate = `${ym}-${pad(Math.min(day, +lastDay(ym).slice(8)))}`;
      const isPaid = dueDate < t || (dueDate === t && rnd() > 0.5);
      out.push({ ...base, type, description, category, amount, dueDate, status: isPaid ? 'pago' : 'pendente', paidAt: isPaid ? dueDate : null, ...extra });
    };
    mk(5, 'receita', 'Salário', 'salario', 720000, { responsavel: u.uid, recurring: true });
    mk(5, 'receita', 'Salário (cônjuge)', 'salario', 540000, { recurring: true });
    mk(10, 'despesa', 'Aluguel', 'moradia', 230000, { recurring: true });
    mk(12, 'despesa', 'Condomínio', 'moradia', 68000, { recurring: true });
    mk(15, 'despesa', 'Energia elétrica', 'contas', 19000 + Math.round(rnd() * 9000));
    mk(15, 'despesa', 'Internet + celular', 'contas', 18990, { recurring: true });
    mk(20, 'despesa', 'Fatura do cartão', 'cartao', 140000 + Math.round(rnd() * 80000));
    mk(8, 'despesa', 'Plano de saúde', 'saude', 89000, { recurring: true });
    mk(3, 'despesa', 'Streaming', 'assinaturas', 5590, { recurring: true });
    if (k <= 0) {
      mk(2, 'despesa', 'Mercado do mês', 'mercado', 62000 + Math.round(rnd() * 20000));
      mk(17, 'despesa', 'Feira e hortifrúti', 'mercado', 14000 + Math.round(rnd() * 6000));
      mk(9, 'despesa', 'Combustível', 'transporte', 25000 + Math.round(rnd() * 8000));
      mk(22, 'despesa', 'Jantar fora', 'restaurante', 16000 + Math.round(rnd() * 10000));
      mk(25, 'despesa', 'Farmácia', 'saude', 6000 + Math.round(rnd() * 7000));
      mk(26, 'despesa', 'Dízimo / doação', 'doacoes', 30000);
      if (rnd() > 0.5) mk(18, 'receita', 'Freela', 'extra', 120000);
    }
  }
  // uma conta atrasada para mostrar o alerta
  out.push({ ...base, type: 'despesa', description: 'IPTU (parcela)', category: 'impostos', amount: 21400, dueDate: addDays(t, -3), status: 'pendente', paidAt: null, installment: { n: 9, total: 10 } });
  return out;
}

/* ------------------------------------------------------------
 *  Estado
 * ---------------------------------------------------------- */
let B = null;
const S = {
  user: null, hid: null, hh: null, txs: [], act: [],
  month: curYM(), view: 'painel',
  f: { type: 'all', status: 'all', q: '' }, contasTab: 'pagar',
  seen: new Set(), actReady: false, swReg: null, installEvt: null, pushOn: false,
  online: navigator.onLine, flashIds: new Set(),
};
let unsubs = [];

const cats = () => (S.hh && S.hh.categories) || DEFAULT_CATS;
const allCats = () => [...cats().despesa, ...cats().receita];
const catOf = (t) => allCats().find((c) => c.id === t.category) || { name: 'Outros', icon: '📦', color: '#94a3b8' };
const isPaid = (t) => t.status === 'pago';
const memberName = (uid) => (S.hh && S.hh.memberNames && S.hh.memberNames[uid]) || 'Membro';
const respName = (t) => (!t.responsavel || t.responsavel === 'ambos' ? 'Ambos' : memberName(t.responsavel));
const firstName = (n) => (n || '').split(' ')[0];
const sum = (a) => a.reduce((s, t) => s + (t.amount || 0), 0);
const sign = (t) => (t.type === 'receita' ? 1 : -1);

/* ------------------------------------------------------------
 *  Cálculos do painel
 * ---------------------------------------------------------- */
function monthStats(ym) {
  const t = todayStr();
  const L = S.txs.filter((x) => ymOf(x.dueDate) === ym);
  const rec = L.filter((x) => x.type === 'receita');
  const des = L.filter((x) => x.type === 'despesa');
  return {
    list: L, rec, des,
    recTotal: sum(rec), recPaid: sum(rec.filter(isPaid)),
    desTotal: sum(des), desPaid: sum(des.filter(isPaid)),
    aPagar: des.filter((x) => !isPaid(x)),
    aReceber: rec.filter((x) => !isPaid(x)),
    atrasadas: des.filter((x) => !isPaid(x) && x.dueDate < t),
  };
}
/* --- Saldos ---------------------------------------------------------
 * Com contas bancárias cadastradas, o "saldo atual" é o saldo informado de
 * cada banco + o que foi pago/recebido no app DEPOIS da última atualização
 * daquele banco. Sem contas, usa o saldo inicial + tudo que já foi pago.
 * O saldo de qualquer fim de mês sai do saldo atual, considerando os
 * lançamentos pelo vencimento — assim o saldo final de um mês é exatamente
 * o saldo anterior do mês seguinte.
 * ------------------------------------------------------------------- */
const accounts = () => (S.hh && Array.isArray(S.hh.accounts) ? S.hh.accounts : []);
const dateOfMs = (ms) => { const d = new Date(ms || 0); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
function paidAfter(t, anchorMs) {
  if (!isPaid(t)) return false;
  if (t.paidTs) return t.paidTs > anchorMs;
  return !!t.paidAt && t.paidAt > dateOfMs(anchorMs);
}
const flow = (list) => list.reduce((s, t) => s + sign(t) * t.amount, 0);
function accountBalance(a) {
  return (a.balance || 0) + flow(S.txs.filter((t) => t.accountId === a.id && paidAfter(t, a.updatedAt || 0)));
}
function balanceNow() {
  const acc = accounts();
  if (!acc.length) return (S.hh?.initialBalance || 0) + flow(S.txs.filter(isPaid));
  const ids = new Set(acc.map((a) => a.id));
  const anchor = Math.max(...acc.map((a) => a.updatedAt || 0));
  const unlinked = flow(S.txs.filter((t) => !ids.has(t.accountId) && paidAfter(t, anchor)));
  return acc.reduce((s, a) => s + accountBalance(a), 0) + unlinked;
}
// Saldo ao fim de um dia: saldo atual − pagos com vencimento depois + pendentes com vencimento até lá
function balanceAtEnd(dateStr) {
  const paidLater = flow(S.txs.filter((t) => isPaid(t) && t.dueDate > dateStr));
  const pendingUntil = flow(S.txs.filter((t) => !isPaid(t) && t.dueDate <= dateStr));
  return balanceNow() - paidLater + pendingUntil;
}
const balanceProjected = (ym) => balanceAtEnd(lastDay(ym));
const balancePrevious = (ym) => balanceAtEnd(lastDay(addMonthsYM(ym, -1)));
const overdueAll = () => S.txs.filter((t) => t.type === 'despesa' && !isPaid(t) && t.dueDate < todayStr()).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

/* ------------------------------------------------------------
 *  Toasts e notificações
 * ---------------------------------------------------------- */
function toast(title, body = '', kind = 'info', icon) {
  const box = $('#toasts');
  if (!box) return;
  const ico = icon || { ok: '✓', bad: '!', warn: '⚠️', info: '🔔' }[kind] || '🔔';
  const cls = { ok: 'bg-g', bad: 'bg-r', warn: 'bg-a', info: 'bg-p' }[kind] || 'bg-p';
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<div class="ti ${cls}">${esc(ico)}</div><div><b>${esc(title)}</b>${body ? `<span>${esc(body)}</span>` : ''}</div>`;
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  el.onclick = close;
  box.prepend(el);
  while (box.children.length > 3) box.lastChild.remove();
  setTimeout(close, kind === 'info' ? 5200 : 3400);
}

function handleActivity(list) {
  S.act = list;
  if (!S.actReady) {
    list.forEach((a) => S.seen.add(a.id));
    S.actReady = true;
  } else {
    const fresh = list.filter((a) => !S.seen.has(a.id)).reverse();
    fresh.forEach((a) => S.seen.add(a.id));
    const others = fresh.filter((a) => a.uid !== S.user.uid);
    if (others.length > 3) {
      notify(`${others.length} novas atualizações`, 'Toque no sininho para ver o que mudou', '🔔');
    } else {
      others.forEach((a) => notify(a.title, a.body, actIcon(a.action)));
    }
  }
  updateBell();
}
const actIcon = (a) => ({ add: '➕', edit: '✏️', pay: '✅', unpay: '↩️', delete: '🗑️', join: '👋', create: '🏡', bank: '🏦' }[a] || '🔔');

function notify(title, body, icon) {
  toast(title, body, 'info', icon);
  if (navigator.vibrate) try { navigator.vibrate(60); } catch {}
  // Se o push (FCM) estiver ativo, o service worker já mostra a notificação do sistema.
  if (document.hidden && !S.pushOn && 'Notification' in window && Notification.permission === 'granted') {
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/badge-72.png', tag: 'adois-' + Date.now() };
    if (S.swReg) S.swReg.showNotification(title, opts).catch(() => {});
    else try { new Notification(title, opts); } catch {}
  }
}
function unreadCount() {
  const last = ls.get(`adois_seen_${S.user?.uid}`, 0);
  return S.act.filter((a) => a.uid !== S.user?.uid && a.ts > last).length;
}
function updateBell() {
  const b = $('#bellBadge');
  if (!b) return;
  const n = unreadCount();
  b.textContent = n > 9 ? '9+' : n;
  b.classList.toggle('hidden', n === 0);
  if ('setAppBadge' in navigator) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch?.(() => {});
}

/* ------------------------------------------------------------
 *  Boot
 * ---------------------------------------------------------- */
function applyTheme() {
  const pref = ls.get('adois_theme', 'auto');
  const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0a0f1e' : '#4f46e5';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

async function registerSW() {
  if (!('serviceWorker' in navigator) || !/^https?:/.test(location.protocol)) return;
  try { S.swReg = await navigator.serviceWorker.register('./sw.js'); } catch (e) { console.info('SW indisponível', e.message); }
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; if (S.view === 'ajustes') render(); });
window.addEventListener('online', () => { S.online = true; renderTop(); });
window.addEventListener('offline', () => { S.online = false; renderTop(); });

async function boot() {
  applyTheme();
  registerSW();
  try {
    B = DEMO ? demoBackend() : await firebaseBackend();
  } catch (e) {
    console.error(e);
    $('#app').innerHTML = `<div class="auth"><div class="auth-card panel"><h3>Não foi possível iniciar</h3><p class="muted">Verifique sua conexão com a internet e a configuração do Firebase em <code>config.js</code>.</p><p class="small muted">${esc(e.message)}</p><button class="btn pri block" onclick="location.reload()">Tentar novamente</button></div></div>`;
    return;
  }
  B.init(onAuth);
}

let authSeq = 0;
async function onAuth(user) {
  const seq = ++authSeq;
  unsubs.forEach((f) => { try { f(); } catch {} });
  unsubs = [];
  Object.assign(S, { user, hid: null, hh: null, txs: [], act: [], actReady: false, seen: new Set() });
  closeSheet();
  if (!user) return renderAuth();
  renderSplash();
  try {
    const p = await B.getProfile(user);
    if (seq !== authSeq) return;
    S.user.name = p.name || user.name;
    if (!p.householdId) return renderOnboarding();
    startHousehold(p.householdId);
  } catch (e) {
    console.error(e);
    toast('Erro ao carregar perfil', e.message, 'bad');
    renderOnboarding();
  }
}

function startHousehold(hid) {
  S.hid = hid;
  renderShell();
  unsubs.push(B.subscribeHousehold(hid, (hh) => {
    if (!hh) { if (S.hh) toast('Você não tem mais acesso a este espaço', '', 'warn'); S.hh = null; return renderOnboarding(); }
    const first = !S.hh;
    S.hh = hh;
    if (first) {
      renderShell();
      if (new URLSearchParams(location.search).has('novo')) setTimeout(() => openTxForm(), 400);
    }
    render();
  }));
  unsubs.push(B.subscribeTxs(hid, (list) => {
    const prev = new Set(S.txs.map((t) => t.id));
    if (S.txs.length) list.forEach((t) => { if (!prev.has(t.id) && t.createdBy !== S.user.uid) S.flashIds.add(t.id); });
    S.txs = list;
    render();
  }));
  unsubs.push(B.subscribeActivity(hid, handleActivity));
  // Renova o token de push silenciosamente se a permissão já foi concedida
  if (!DEMO && vapidKey && 'Notification' in window && Notification.permission === 'granted') {
    const tryPush = async () => { try { if (!S.swReg) S.swReg = await navigator.serviceWorker?.ready; S.pushOn = await B.enablePush(hid, S.user, S.swReg); } catch (e) { console.warn('push', e); } };
    tryPush();
  }
}

/* ------------------------------------------------------------
 *  Telas: splash, login, onboarding
 * ---------------------------------------------------------- */
function renderSplash() { $('#app').innerHTML = `<div class="splash"><div class="logo-mark big"></div><p>Carregando…</p></div>`; }

const brandHTML = () => `<div class="brand"><div class="logo-mark big"></div><div><h1>${esc(APP_NAME)}</h1><p>${esc(APP_TAGLINE)}</p></div></div>`;

let authMode = 'login';
function renderAuth() {
  if (DEMO) {
    $('#app').innerHTML = `<div class="auth"><div class="auth-card">${brandHTML()}
      <form class="panel" data-form="demoLogin">
        <div class="row-between" style="margin-bottom:12px"><b>Entrar</b><span class="demo-tag">Modo demonstração</span></div>
        <label class="field"><span>Seu nome</span><input class="input" name="name" required maxlength="30" placeholder="Ex.: Renan" autocomplete="given-name"></label>
        <button class="btn pri block" type="submit">Entrar</button>
        <div class="note">Os dados ficam salvos só neste navegador. Para testar a sincronização, abra o app em <b>outra aba</b> e entre com outro nome. Para usar de verdade, em dois celulares, conecte o Firebase (veja o README).</div>
      </form></div></div>`;
    return;
  }
  const isNew = authMode === 'signup';
  $('#app').innerHTML = `<div class="auth"><div class="auth-card">${brandHTML()}
    <div class="panel">
      <div class="tabs"><button data-act="authMode" data-v="login" class="${!isNew ? 'on' : ''}">Entrar</button><button data-act="authMode" data-v="signup" class="${isNew ? 'on' : ''}">Criar conta</button></div>
      <form data-form="auth">
        ${isNew ? `<label class="field"><span>Seu nome</span><input class="input" name="name" required maxlength="30" autocomplete="given-name" placeholder="Como quer ser chamado"></label>` : ''}
        <label class="field"><span>E-mail</span><input class="input" name="email" type="email" required autocomplete="email" placeholder="voce@email.com"></label>
        <label class="field"><span>Senha</span><input class="input" name="password" type="password" required minlength="6" autocomplete="${isNew ? 'new-password' : 'current-password'}" placeholder="Mínimo 6 caracteres"></label>
        <button class="btn pri block" type="submit">${isNew ? 'Criar conta' : 'Entrar'}</button>
      </form>
      ${!isNew ? `<div style="text-align:center;margin-top:12px"><button class="link" data-act="resetPw">Esqueci minha senha</button></div>` : ''}
      <div class="divider">ou</div>
      <button class="btn block" data-act="google"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continuar com Google</button>
    </div></div></div>`;
}

const AUTH_ERR = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'Conta não encontrada.',
  'auth/email-already-in-use': 'Este e-mail já tem conta. Use "Entrar".', 'auth/weak-password': 'Senha fraca: use pelo menos 6 caracteres.',
  'auth/invalid-email': 'E-mail inválido.', 'auth/network-request-failed': 'Sem conexão com a internet.', 'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco.',
  'auth/popup-closed-by-user': 'Login cancelado.', 'auth/unauthorized-domain': 'Domínio não autorizado no Firebase (veja o README).',
};
const authMsg = (e) => AUTH_ERR[e.code] || e.message || 'Algo deu errado.';

function renderOnboarding() {
  const name = firstName(S.user?.name);
  $('#app').innerHTML = `<div class="auth"><div class="auth-card">${brandHTML()}
    <div class="onb-grid">
      <form class="panel" data-form="createHH">
        <h3>Olá, ${esc(name)}! Crie o espaço de vocês</h3>
        <p>Você cria e depois convida seu cônjuge com um código.</p>
        <label class="field"><span>Nome do espaço</span><input class="input" name="name" required maxlength="40" value="Casa de ${esc(name)}"></label>
        ${DEMO ? `<label class="check"><input type="checkbox" name="seed" checked> Carregar dados de exemplo</label>` : ''}
        <button class="btn pri block" type="submit">Criar espaço</button>
      </form>
      <form class="panel" data-form="joinHH">
        <h3>Recebeu um convite?</h3>
        <p>Digite o código de 6 letras que aparece em Ajustes no app do seu cônjuge.</p>
        <label class="field"><input class="input" name="code" required maxlength="6" minlength="6" placeholder="EX: K7P2QM" style="text-transform:uppercase;letter-spacing:.2em;font-weight:700;text-align:center" autocomplete="off"></label>
        <button class="btn block" type="submit">Entrar no espaço</button>
      </form>
      <div style="text-align:center"><button class="link" data-act="logout">Sair da conta</button></div>
    </div></div></div>`;
}

/* ------------------------------------------------------------
 *  Shell principal
 * ---------------------------------------------------------- */
const NAV = [
  { v: 'painel', ico: '📊', t: 'Painel' },
  { v: 'lanc', ico: '📋', t: 'Lançamentos' },
  { v: 'fab' },
  { v: 'contas', ico: '🗓️', t: 'Contas' },
  { v: 'ajustes', ico: '⚙️', t: 'Ajustes' },
];
function renderShell() {
  $('#app').innerHTML = `<div class="shell">
      <header class="top" id="top"></header>
      <main id="view"></main>
    </div>
    <nav class="nav"><div class="nav-in">${NAV.map((n) => n.v === 'fab'
      ? `<button class="fab" data-act="new" aria-label="Novo lançamento">+</button>`
      : `<button data-act="nav" data-v="${n.v}" id="nav-${n.v}"><span class="ico">${n.ico}</span>${n.t}</button>`).join('')}</div></nav>`;
}
function renderTop() {
  const top = $('#top');
  if (!top || !S.hh) return;
  const showMonth = S.view !== 'ajustes' && S.view !== 'parcelas';
  const isCur = S.month === curYM();
  top.innerHTML = `<div class="top-row">
      <div class="logo-mark"></div>
      <div><div class="hh-name">${esc(S.hh.name)}</div>
      <div class="hh-sub"><span class="dot ${S.online ? '' : 'off'}"></span>${S.online ? 'Sincronizado' : 'Offline — salva e envia depois'}${DEMO ? ' · <span class="demo-tag">demo</span>' : ''}</div></div>
      <button class="icon-btn" data-act="bell" aria-label="Atividades">🔔<span class="badge hidden" id="bellBadge">0</span></button>
    </div>
    ${showMonth ? `<div class="month-bar">
      <button class="arrow" data-act="month" data-d="-1" aria-label="Mês anterior">‹</button>
      <button class="month-label" data-act="monthToday">${monthLabel(S.month)}${!isCur ? '<small>voltar para o mês atual</small>' : ''}</button>
      <button class="arrow" data-act="month" data-d="1" aria-label="Próximo mês">›</button>
    </div>` : ''}`;
  updateBell();
}

let renderQueued = false;
function render() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; doRender(); });
}
function doRender() {
  if (!S.hh || !$('#view')) return;
  renderTop();
  $$('.nav [data-act="nav"]').forEach((b) => b.classList.toggle('on', b.dataset.v === S.view));
  const v = $('#view');
  if (S.view === 'painel') v.innerHTML = viewPainel();
  else if (S.view === 'lanc') { v.innerHTML = viewLanc(); renderLancList(); }
  else if (S.view === 'contas') v.innerHTML = viewContas();
  else if (S.view === 'parcelas') v.innerHTML = viewParcelas();
  else if (S.view === 'ajustes') { v.innerHTML = viewAjustes(); $$('.money-in', v).forEach((el) => bindMoneyInput(el, undefined, true)); }
  if (S.flashIds.size) setTimeout(() => S.flashIds.clear(), 1700);
}

/* ------------------------------------------------------------
 *  Item de lançamento
 * ---------------------------------------------------------- */
function txItem(t) {
  const c = catOf(t);
  const p = isPaid(t);
  const late = !p && t.type === 'despesa' && t.dueDate < todayStr();
  const stTxt = p ? (t.type === 'receita' ? 'Recebido' : 'Pago') : late ? 'Atrasada' : t.type === 'receita' ? 'A receber' : 'A pagar';
  const meta = [c.name, fmtDate(t.dueDate)];
  if (t.installment) meta.push(`${t.installment.n}/${t.installment.total}${t.antecipada ? ' antecipada' : ''}`);
  if (t.recurring) meta.push('🔁');
  const ac = t.accountId && accounts().find((a) => a.id === t.accountId);
  if (t.payMethod) meta.push(payLabel(t.payMethod));
  if (ac) meta.push(ac.name);
  meta.push(firstName(respName(t)));
  return `<div class="tx ${late ? 'late' : ''} ${p ? 'paid' : ''} ${S.flashIds.has(t.id) ? 'flash' : ''}" data-act="edit" data-id="${t.id}">
    <button class="chk ${p ? 'on' : ''}" data-act="toggle" data-id="${t.id}" aria-label="${p ? 'Marcar como pendente' : 'Marcar como pago'}">${p ? '✓' : ''}</button>
    <div class="ic" style="background:${c.color}22">${c.icon}</div>
    <div class="mid"><div class="ds">${esc(t.description)}</div><div class="meta">${meta.map(esc).join(' · ')}</div></div>
    <div class="amt ${t.type}">${t.type === 'despesa' ? '−' : '+'} ${money(t.amount)}<br><span class="st ${p ? 'ok' : late ? 'bad' : 'wait'}">${stTxt}</span></div>
  </div>`;
}
const emptyHTML = (ico, msg, cta = true) => `<div class="empty"><div class="e-ico">${ico}</div><div>${msg}</div>${cta ? `<button class="btn pri" style="margin-top:14px" data-act="new">+ Novo lançamento</button>` : ''}</div>`;

/* ------------------------------------------------------------
 *  View: Painel
 * ---------------------------------------------------------- */
function viewPainel() {
  const m = monthStats(S.month);
  const saldoMes = m.recPaid - m.desPaid;
  const previstoMes = m.recTotal - m.desTotal;
  const overdue = overdueAll();
  const pct = m.desTotal ? Math.round((m.desPaid / m.desTotal) * 100) : 0;
  const t = todayStr();
  const prox = m.aPagar.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);

  return `<div class="stack">
    ${overdue.length ? `<button class="alert" data-act="goContas" data-v="atrasadas"><span style="font-size:20px">⚠️</span><span class="grow">${overdue.length} conta${overdue.length > 1 ? 's' : ''} atrasada${overdue.length > 1 ? 's' : ''} · ${money(sum(overdue))}</span><span>›</span></button>` : ''}

    <div class="card hero">
      <div class="row-between" style="position:relative;z-index:1"><div class="lbl">${accounts().length ? 'Saldo atual nos bancos' : 'Saldo em conta hoje'}</div><button class="hero-btn" data-act="accounts">Ajustar saldos</button></div>
      <div class="big num">${money(balanceNow())}</div>
      <div class="hero-row">
        <div><span>Saldo previsto em ${MONTHS[+S.month.slice(5) - 1].toLowerCase()}</span><b class="num">${money(balanceProjected(S.month))}</b></div>
        <div><span>Previsto somando tudo</span><b class="num">${money(balanceNow() + flow(S.txs.filter((t) => !isPaid(t))))}</b></div>
      </div>
    </div>

    ${flowCardHTML(m)}
    ${banksCardHTML()}
    ${installmentsCardHTML()}

    <div class="kpis">
      <button class="kpi" data-act="goLanc" data-v="receita"><div class="k-top"><span class="k-ico bg-g">↑</span>Receitas</div><div class="k-val g num">${money(m.recTotal)}</div><div class="k-sub">${money(m.recPaid)} recebido</div></button>
      <button class="kpi" data-act="goLanc" data-v="despesa"><div class="k-top"><span class="k-ico bg-r">↓</span>Despesas</div><div class="k-val r num">${money(m.desTotal)}</div><div class="k-sub">${money(m.desPaid)} pago</div></button>
      <button class="kpi" data-act="goContas" data-v="pagar"><div class="k-top"><span class="k-ico bg-a">⏳</span>A pagar</div><div class="k-val num">${money(sum(m.aPagar))}</div><div class="k-sub">${m.aPagar.length} conta${m.aPagar.length !== 1 ? 's' : ''}</div></button>
      <button class="kpi" data-act="goContas" data-v="receber"><div class="k-top"><span class="k-ico bg-p">💰</span>A receber</div><div class="k-val num">${money(sum(m.aReceber))}</div><div class="k-sub">Balanço previsto ${previstoMes >= 0 ? '+' : ''}${moneyShort(previstoMes)}</div></button>
    </div>

    <div class="card">
      <h3>Contas do mês pagas <span class="num">${pct}%</span></h3>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="prog-legend"><span>${m.des.filter(isPaid).length} de ${m.des.length} pagas</span><span>Faltam ${money(m.desTotal - m.desPaid)}</span></div>
    </div>

    <div class="card">
      <h3>Próximas contas <button class="link" data-act="goContas" data-v="pagar">Ver todas</button></h3>
      ${prox.length ? `<div class="list">${prox.map(txItem).join('')}</div>` : `<div class="empty" style="padding:14px"><div class="e-ico">🎉</div>Nenhuma conta pendente neste mês.</div>`}
    </div>

    <div class="dash-2">
      <div class="card"><h3>Para onde foi o dinheiro</h3>${donutHTML(m.des)}</div>
      <div class="card"><h3>Últimos 6 meses</h3>${barsHTML()}</div>
    </div>

    ${splitHTML(m.des)}
    ${m.list.length === 0 && S.month >= ymOf(t) ? `<div class="card">${emptyHTML('🧾', 'Nenhum lançamento neste mês ainda.')}</div>` : ''}
  </div>`;
}

function flowCardHTML(m) {
  const ant = balancePrevious(S.month);
  const fim = balanceProjected(S.month);
  const mes = MONTHS[+S.month.slice(5) - 1].toLowerCase();
  const prox = MONTHS[+addMonthsYM(S.month, 1).slice(5) - 1].toLowerCase();
  return `<div class="card">
    <h3>Fluxo de ${mes}</h3>
    <div class="flow">
      <div><span>Saldo anterior <small>(fim de ${MONTHS[+addMonthsYM(S.month, -1).slice(5) - 1].toLowerCase()})</small></span><b class="num">${money(ant)}</b></div>
      <div><span>+ Receitas <small>${money(m.recPaid)} recebido</small></span><b class="num g">${money(m.recTotal)}</b></div>
      <div><span>− Despesas <small>${money(m.desPaid)} pago</small></span><b class="num r">${money(m.desTotal)}</b></div>
      <div class="tot"><span>= Saldo final previsto</span><b class="num ${fim < 0 ? 'r' : ''}">${money(fim)}</b></div>
    </div>
    <div class="small muted" style="margin-top:8px">O saldo final vira o saldo anterior de ${prox}.</div>
  </div>`;
}

function banksCardHTML() {
  const acc = accounts();
  if (!acc.length) return `<div class="card"><h3>🏦 Nossos bancos</h3><p class="muted small" style="margin:0 0 12px">Cadastre as contas de cada um para acompanhar o saldo real de vocês.</p><button class="btn pri block" data-act="accounts">Cadastrar contas bancárias</button></div>`;
  const owners = [...S.hh.members, 'ambos'].filter((o) => acc.some((a) => (a.owner || 'ambos') === o));
  return `<div class="card"><h3>🏦 Nossos bancos <button class="link" data-act="accounts">Atualizar saldos</button></h3>
    ${owners.map((o) => {
      const list = acc.filter((a) => (a.owner || 'ambos') === o);
      const tot = list.reduce((s, a) => s + accountBalance(a), 0);
      return `<div class="bank-group"><div class="row-between bank-owner"><b>${esc(o === 'ambos' ? 'Conta conjunta' : memberName(o))}</b><b class="num">${money(tot)}</b></div>
        ${list.map((a) => `<div class="bank-row"><span>${esc(a.name)}<small>${a.updatedAt ? 'atualizado ' + relTime(a.updatedAt) : ''}</small></span><b class="num ${accountBalance(a) < 0 ? 'r' : ''}">${money(accountBalance(a))}</b></div>`).join('')}</div>`;
    }).join('')}
  </div>`;
}

function openAccounts() {
  const acc = accounts();
  const ownerOpts = (sel) => [...S.hh.members.map((u) => [u, memberName(u)]), ['ambos', 'Conjunta']].map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
  openSheet(`<form data-form="accounts" autocomplete="off">
    <div class="sheet-h"><h2>Contas bancárias</h2><button type="button" class="x-btn" data-act="closeSheet">✕</button></div>
    <p class="small muted" style="margin:-4px 0 12px">Informe o saldo que aparece hoje no app do banco. Depois disso, o que vocês pagarem ou receberem no A Dois atualiza o saldo automaticamente.</p>
    <div id="accList">${acc.map((a) => `<div class="acc-edit" data-id="${a.id}">
        <div class="row-between"><b>${esc(a.name)}</b><button type="button" class="link small" data-act="delAccount" data-id="${a.id}" style="color:var(--red)">Remover</button></div>
        <div class="small muted" style="margin:2px 0 6px">${esc((a.owner || 'ambos') === 'ambos' ? 'Conta conjunta' : memberName(a.owner))} · hoje no app: ${money(accountBalance(a))}</div>
        <label class="field" style="margin:0"><span>Saldo atual no banco</span><input class="input money-in" name="bal_${a.id}" inputmode="numeric" value="${money(accountBalance(a))}" data-orig="${accountBalance(a)}"></label>
      </div>`).join('') || '<div class="empty" style="padding:12px">Nenhuma conta cadastrada ainda.</div>'}</div>
    ${acc.length ? '<button class="btn pri block" type="submit" style="margin:4px 0 18px">Salvar saldos</button>' : ''}
    <div class="acc-new"><b>Adicionar conta</b>
      <div class="two" style="margin-top:8px"><label class="field"><span>Banco / conta</span><input class="input" name="newName" maxlength="30" placeholder="Ex.: Nubank, Itaú"></label>
      <label class="field"><span>De quem</span><select class="input" name="newOwner">${ownerOpts(S.user.uid)}</select></label></div>
      <label class="field"><span>Saldo atual</span><input class="input money-in" name="newBal" inputmode="numeric" value="${money(0)}"></label>
      <button type="button" class="btn block" data-act="addAccount">+ Adicionar conta</button>
    </div>
  </form>`, (p) => $$('.money-in', p).forEach((el) => bindMoneyInput(el, undefined, true)));
}
const readMoney = (el) => parseMoney(el.value) * (el.value.includes('-') ? -1 : 1);

async function saveAccounts(list, act) {
  try {
    await B.updateHousehold(S.hid, { accounts: list });
    if (act) B.log(S.hid, act).catch(() => {});
  } catch (e) { toast('Não foi possível salvar', e.message, 'bad'); throw e; }
}

/* ---------- Parcelamentos ---------- */
function installmentSeries() {
  const by = {};
  S.txs.forEach((t) => { if (t.groupId && t.installment) (by[t.groupId] = by[t.groupId] || []).push(t); });
  return Object.entries(by).map(([gid, list]) => {
    list.sort((a, b) => a.installment.n - b.installment.n);
    const total = list[0].installment.total;
    const firstN = list[0].installment.n;
    const paidL = list.filter(isPaid), pend = list.filter((t) => !isPaid(t)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const ref = pend[0] || list[list.length - 1];
    return {
      gid, list, total, pend,
      desc: ref.description, type: ref.type, cat: catOf(ref), payMethod: ref.payMethod || '',
      paidCount: (firstN - 1) + paidL.length,
      remaining: pend.length, remainingSum: sum(pend),
      next: pend[0] || null, last: pend[pend.length - 1] || null,
      saved: list.reduce((s2, t) => s2 + (t.originalAmount ? t.originalAmount - t.amount : 0), 0),
    };
  }).sort((a, b) => (b.remaining > 0) - (a.remaining > 0) || (a.next?.dueDate || '').localeCompare(b.next?.dueDate || ''));
}
const ymLabelShort = (d) => `${shortMonth(ymOf(d)).toLowerCase()}/${d.slice(2, 4)}`;

function installmentsCardHTML() {
  const act = installmentSeries().filter((x) => x.remaining > 0 && x.type === 'despesa');
  if (!act.length) return '';
  const tot = act.reduce((s2, x) => s2 + x.remainingSum, 0);
  const lastDate = act.map((x) => x.last.dueDate).sort().pop();
  return `<button class="card inst-card" data-act="nav" data-v="parcelas">
    <div class="row-between"><b>📆 Parcelamentos</b><span class="link">Ver ›</span></div>
    <div class="inst-sum"><span>${act.length} ativo${act.length > 1 ? 's' : ''} · faltam</span><b class="num">${money(tot)}</b><span>até ${ymLabelShort(lastDate)}</span></div>
  </button>`;
}

function viewParcelas() {
  const all = installmentSeries();
  const act = all.filter((x) => x.remaining > 0), done = all.filter((x) => x.remaining === 0);
  const tot = act.filter((x) => x.type === 'despesa').reduce((s2, x) => s2 + x.remainingSum, 0);
  const card = (x) => {
    const pct = Math.round((x.paidCount / x.total) * 100);
    const credit = x.payMethod === 'credito';
    return `<div class="card inst">
      <div class="row-between"><div class="row-left"><span class="ic" style="background:${x.cat.color}22;width:36px;height:36px">${x.cat.icon}</span><div><b>${esc(x.desc)}</b><div class="small muted">${esc(x.cat.name)}${x.payMethod ? ' · ' + esc(payLabel(x.payMethod)) : ''}</div></div></div>
        <b class="num">${x.paidCount}/${x.total}</b></div>
      <div class="progress" style="margin:12px 0 8px"><i style="width:${pct}%"></i></div>
      ${x.remaining ? `<div class="inst-grid">
        <div><span>Faltam</span><b>${x.remaining} parcela${x.remaining > 1 ? 's' : ''}</b></div>
        <div><span>Saldo a pagar</span><b class="num">${money(x.remainingSum)}</b></div>
        <div><span>Próxima</span><b>${fmtDate(x.next.dueDate)} · ${money(x.next.amount)}</b></div>
        <div><span>Termina em</span><b>${ymLabelShort(x.last.dueDate)}</b></div>
      </div>
      ${x.saved > 0 ? `<div class="small g" style="margin-top:8px">Economia com antecipação: ${money(x.saved)}</div>` : ''}
      ${credit ? '<div class="small muted" style="margin-top:10px">💳 Compra no cartão de crédito: antecipação é feita pelo banco.</div>' : `<button class="btn block" style="margin-top:12px" data-act="anticipate" data-gid="${x.gid}">⏩ Antecipar parcelas</button>`}`
      : `<div class="small g">✓ Quitado${x.saved > 0 ? ` · economia de ${money(x.saved)}` : ''}</div>`}
    </div>`;
  };
  return `<div class="stack">
    <button class="link" data-act="nav" data-v="painel" style="text-align:left">‹ Voltar ao painel</button>
    <div class="card hero" style="padding:16px"><div class="lbl">Total ainda a pagar em parcelas</div><div class="big num" style="font-size:28px;margin-bottom:0">${money(tot)}</div></div>
    ${act.length ? act.map(card).join('') : `<div class="card">${emptyHTML('📆', 'Nenhum parcelamento em aberto. Ao lançar, escolha Repetição → Parcelada.', true)}</div>`}
    ${done.length ? `<div class="day-h"><span>Quitados</span></div>${done.map(card).join('')}` : ''}
  </div>`;
}

function openAnticipate(gid) {
  const x = installmentSeries().find((y) => y.gid === gid);
  if (!x || !x.remaining) return;
  const st = { k: 1, which: 'ultimas' };
  const lastAcct = ls.get(`adois_lastacct_${S.user.uid}`, '');
  const pick = () => (st.which === 'ultimas' ? x.pend.slice(-st.k) : x.pend.slice(0, st.k));
  openSheet(`<form data-form="anticipate" autocomplete="off">
    <div class="sheet-h"><h2>Antecipar parcelas</h2><button type="button" class="x-btn" data-act="closeSheet">✕</button></div>
    <div class="small muted" style="margin:-6px 0 12px"><b>${esc(x.desc)}</b> · faltam ${x.remaining} de ${x.total} (${money(x.remainingSum)})</div>
    <label class="field"><span>Quantas parcelas</span>
      <div class="stepper"><button type="button" data-d="-1">−</button><input class="input" name="k" type="number" min="1" max="${x.remaining}" value="1" inputmode="numeric"><button type="button" data-d="1">+</button><button type="button" class="chip" data-all>Todas (${x.remaining})</button></div></label>
    <div class="field"><span>Quais parcelas</span><div class="seg" id="antWhich"><button type="button" data-w="ultimas" class="on">Últimas</button><button type="button" data-w="proximas">Próximas</button></div>
      <div class="small muted" style="margin-top:6px">Em financiamento (ex.: carro), antecipar as <b>últimas</b> geralmente dá o maior desconto de juros e encurta o prazo.</div></div>
    <div class="ant-sel" id="antSel"></div>
    <label class="field"><span>Valor efetivamente pago (com desconto)</span><input class="input money-in" name="paidValue" inputmode="numeric"></label>
    <div class="amount-hint" id="antHint" style="text-align:left"></div>
    ${accounts().length ? `<label class="field"><span>Pago com a conta</span><select class="input" name="accountId"><option value="">Não informar</option>${accounts().map((a) => `<option value="${a.id}" ${a.id === lastAcct ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>` : ''}
    <button class="btn pri block" type="submit">Confirmar antecipação</button>
  </form>`, (p) => {
    const f = $('form', p);
    const val = f.paidValue;
    bindMoneyInput(val, () => hint());
    let userEdited = false;
    val.addEventListener('input', () => { userEdited = true; });
    const hint = () => {
      const sel = pick(), orig = sum(sel), paid = parseMoney(val.value);
      const d = orig - paid;
      $('#antHint', p).innerHTML = paid && d > 0 ? `<span class="g">Desconto de ${money(d)} (${((d / orig) * 100).toFixed(1).replace('.', ',')}%)</span>` : paid > orig ? '<span class="r">Valor maior que o das parcelas</span>' : '';
    };
    const refresh = () => {
      st.k = Math.min(x.remaining, Math.max(1, parseInt(f.k.value, 10) || 1));
      f.k.value = st.k;
      const sel = pick();
      $('#antSel', p).innerHTML = `<div class="small muted">Parcelas: ${sel.map((t) => `${t.installment.n}ª (${fmtDate(t.dueDate)})`).join(', ')}</div><div class="row-between" style="margin-top:4px"><span>Valor original</span><b class="num">${money(sum(sel))}</b></div>`;
      if (!userEdited) val.value = money(sum(sel));
      hint();
    };
    p.querySelector('.stepper').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      f.k.value = b.hasAttribute('data-all') ? x.remaining : (+f.k.value || 1) + +b.dataset.d;
      refresh();
    });
    f.k.addEventListener('input', refresh);
    $('#antWhich', p).addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (!b) return; st.which = b.dataset.w; $$('#antWhich button', p).forEach((y) => y.classList.toggle('on', y === b)); refresh(); });
    f._go = async () => {
      const sel = pick(), orig = sum(sel), paid = parseMoney(val.value);
      if (!paid) return toast('Informe o valor pago', '', 'warn');
      if (paid > orig) return toast('Valor maior que o das parcelas', 'Confira o valor pago', 'warn');
      const today = todayStr(), now = Date.now();
      const accountId = f.accountId ? f.accountId.value : '';
      let left = paid;
      const updates = sel.map((t, i) => {
        const amt = i === sel.length - 1 ? left : Math.round((t.amount * paid) / orig);
        left -= amt;
        return { id: t.id, patch: { status: 'pago', paidAt: today, paidTs: now, dueDate: today, originalDueDate: t.dueDate, originalAmount: t.originalAmount || t.amount, amount: amt, antecipada: true, ...(accountId ? { accountId } : {}), updatedBy: S.user.uid } };
      });
      closeSheet();
      try {
        await B.updateTxs(S.hid, updates, { uid: S.user.uid, name: S.user.name, action: 'pay', title: `${firstName(S.user.name)} antecipou ${sel.length} parcela${sel.length > 1 ? 's' : ''}`, body: `${x.desc} — ${money(paid)}${orig > paid ? ` (economia de ${money(orig - paid)})` : ''}` });
        toast('Antecipação registrada', orig > paid ? `Economia de ${money(orig - paid)}` : `${sel.length} parcela${sel.length > 1 ? 's' : ''} quitada${sel.length > 1 ? 's' : ''}`, 'ok');
      } catch (e) { toast('Não foi possível salvar', e.message, 'bad'); }
    };
    refresh();
  });
}

function donutHTML(des) {
  if (!des.length) return `<div class="empty" style="padding:18px">Sem despesas neste mês.</div>`;
  const by = {};
  des.forEach((t) => { by[t.category] = (by[t.category] || 0) + t.amount; });
  const total = sum(des);
  let rows = Object.entries(by).map(([id, v]) => ({ c: catOf({ category: id }), v })).sort((a, b) => b.v - a.v);
  if (rows.length > 6) { const rest = rows.slice(5); rows = rows.slice(0, 5); rows.push({ c: { name: 'Demais', color: '#94a3b8' }, v: rest.reduce((s, r) => s + r.v, 0) }); }
  const R = 52, C = 2 * Math.PI * R;
  let off = 0;
  const arcs = rows.map((r) => {
    const len = (r.v / total) * C;
    const gap = rows.length > 1 ? 2 : 0;
    const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${r.c.color}" stroke-width="18" stroke-dasharray="${Math.max(len - gap, 0.1)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${esc(r.c.name)}: ${money(r.v)}</title></circle>`;
    off += len;
    return s;
  }).join('');
  return `<div class="donut-wrap">
    <svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="Despesas por categoria">${arcs}
      <text x="70" y="64" text-anchor="middle" class="donut-center">Total</text>
      <text x="70" y="82" text-anchor="middle" class="donut-total">${moneyShort(total)}</text></svg>
    <div class="legend">${rows.map((r) => `<div><i style="background:${r.c.color}"></i><span>${esc(r.c.name)}<span class="pct">${Math.round((r.v / total) * 100)}%</span></span><b class="num small">${money(r.v)}</b></div>`).join('')}</div>
  </div>`;
}

function barsHTML() {
  const months = Array.from({ length: 6 }, (_, i) => addMonthsYM(S.month, i - 5));
  const data = months.map((ym) => { const m = monthStats(ym); return { ym, r: m.recTotal, d: m.desTotal }; });
  const max = Math.max(1, ...data.flatMap((x) => [x.r, x.d]));
  const W = 320, H = 150, top = 14, bottom = 22, ch = H - top - bottom, gw = W / 6, bw = 14;
  const bars = data.map((x, i) => {
    const cx = gw * i + gw / 2;
    const hr = (x.r / max) * ch, hd = (x.d / max) * ch;
    return `<g>
      <rect x="${cx - bw - 1.5}" y="${top + ch - hr}" width="${bw}" height="${Math.max(hr, 1)}" rx="4" fill="var(--green)" opacity="${x.ym === S.month ? 1 : .55}"><title>Receitas ${monthLabel(x.ym)}: ${money(x.r)}</title></rect>
      <rect x="${cx + 1.5}" y="${top + ch - hd}" width="${bw}" height="${Math.max(hd, 1)}" rx="4" fill="var(--red)" opacity="${x.ym === S.month ? 1 : .55}"><title>Despesas ${monthLabel(x.ym)}: ${money(x.d)}</title></rect>
      <text x="${cx}" y="${H - 6}" text-anchor="middle" class="${x.ym === S.month ? 'cur' : ''}">${shortMonth(x.ym)}</text>
    </g>`;
  }).join('');
  const grid = [0.5, 1].map((f) => `<line x1="0" x2="${W}" y1="${top + ch - f * ch}" y2="${top + ch - f * ch}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="0" y="${top + ch - f * ch - 3}">${moneyShort(max * f)}</text>`).join('');
  return `<div class="bars"><svg viewBox="0 0 ${W} ${H}">${grid}${bars}</svg>
    <div class="chart-legend"><span><i style="background:var(--green)"></i>Receitas</span><span><i style="background:var(--red)"></i>Despesas</span></div></div>`;
}

function splitHTML(des) {
  if (!des.length || !S.hh) return '';
  const keys = [...S.hh.members, 'ambos'];
  const total = sum(des);
  const rows = keys.map((k) => ({ k, v: sum(des.filter((t) => (t.responsavel || 'ambos') === k)) })).filter((r) => r.v > 0);
  if (rows.length < 2 && rows[0]?.k === 'ambos') return '';
  return `<div class="card"><h3>Despesas por responsável</h3><div class="hbar">${rows.map((r, i) => `<div class="row"><div class="t"><span>${esc(r.k === 'ambos' ? 'Ambos / casa' : memberName(r.k))}</span><b class="num">${money(r.v)}</b></div><div class="track"><i style="width:${(r.v / total) * 100}%;background:${['var(--pri)', '#ec4899', '#94a3b8'][i % 3]}"></i></div></div>`).join('')}</div></div>`;
}

/* ------------------------------------------------------------
 *  View: Lançamentos
 * ---------------------------------------------------------- */
function viewLanc() {
  const m = monthStats(S.month);
  const chip = (k, v, t) => `<button class="chip ${S.f[k] === v ? 'on' : ''}" data-act="filter" data-k="${k}" data-v="${v}">${t}</button>`;
  return `<div class="stack">
    <div class="summary-row">
      <div><span>Receitas</span><b class="g">${money(m.recTotal)}</b></div>
      <div><span>Despesas</span><b class="r">${money(m.desTotal)}</b></div>
      <div><span>Balanço</span><b>${money(m.recTotal - m.desTotal)}</b></div>
    </div>
    <input class="input" id="q" type="search" placeholder="🔎 Buscar por descrição, categoria ou pessoa" value="${esc(S.f.q)}">
    <div class="chips">${chip('type', 'all', 'Tudo')}${chip('type', 'despesa', 'Despesas')}${chip('type', 'receita', 'Receitas')}<span style="width:6px;flex:none"></span>${chip('status', 'all', 'Todos')}${chip('status', 'pendente', 'Pendentes')}${chip('status', 'pago', 'Pagos')}</div>
    <div id="txList"></div>
  </div>`;
}
function renderLancList() {
  const box = $('#txList');
  if (!box) return;
  const q = S.f.q.trim().toLowerCase();
  let L = S.txs.filter((t) => ymOf(t.dueDate) === S.month);
  if (S.f.type !== 'all') L = L.filter((t) => t.type === S.f.type);
  if (S.f.status !== 'all') L = L.filter((t) => t.status === S.f.status);
  if (q) L = L.filter((t) => `${t.description} ${catOf(t).name} ${respName(t)} ${t.notes || ''} ${t.createdByName || ''}`.toLowerCase().includes(q));
  L.sort((a, b) => b.dueDate.localeCompare(a.dueDate) || (b.createdAt || 0) - (a.createdAt || 0));
  if (!L.length) { box.innerHTML = emptyHTML('🧾', q || S.f.type !== 'all' || S.f.status !== 'all' ? 'Nada encontrado com esses filtros.' : 'Nenhum lançamento neste mês.'); return; }
  const groups = [];
  L.forEach((t) => { const g = groups[groups.length - 1]; if (g && g.d === t.dueDate) g.items.push(t); else groups.push({ d: t.dueDate, items: [t] }); });
  box.innerHTML = groups.map((g) => {
    const bal = g.items.reduce((s, t) => s + sign(t) * t.amount, 0);
    return `<div class="day-h"><span>${dayHeader(g.d)}</span><span class="num">${bal >= 0 ? '+' : ''}${money(bal)}</span></div>${g.items.map(txItem).join('')}`;
  }).join('');
}

/* ------------------------------------------------------------
 *  View: Contas (a pagar / atrasadas / pagas / a receber)
 * ---------------------------------------------------------- */
function viewContas() {
  const m = monthStats(S.month);
  const overdue = overdueAll();
  const tabs = {
    pagar: { t: 'A pagar', list: m.aPagar.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate)), empty: ['🎉', 'Nenhuma conta a pagar neste mês.'] },
    atrasadas: { t: 'Atrasadas', list: overdue, empty: ['👏', 'Nenhuma conta atrasada. Tudo em dia!'] },
    pagas: { t: 'Pagas', list: m.des.filter(isPaid).sort((a, b) => (b.paidAt || b.dueDate).localeCompare(a.paidAt || a.dueDate)), empty: ['🧾', 'Nenhuma conta paga neste mês ainda.'] },
    receber: { t: 'A receber', list: m.aReceber.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate)), empty: ['💰', 'Nada a receber pendente neste mês.'] },
  };
  const cur = tabs[S.contasTab] || tabs.pagar;
  return `<div class="stack">
    <div class="seg">${Object.entries(tabs).map(([k, v]) => `<button class="${S.contasTab === k ? 'on' : ''}" data-act="contasTab" data-v="${k}">${v.t}<br><span class="cnt">${v.list.length} · ${moneyShort(sum(v.list))}</span></button>`).join('')}</div>
    ${S.contasTab === 'atrasadas' ? `<div class="note" style="margin:0">Mostra contas vencidas de <b>todos os meses</b>.</div>` : ''}
    ${cur.list.length ? `<div class="card" style="padding:12px"><div class="row-between" style="padding:2px 4px 10px"><b>${cur.t}</b><b class="num">${money(sum(cur.list))}</b></div><div class="list">${cur.list.map(txItem).join('')}</div></div>` : `<div class="card">${emptyHTML(cur.empty[0], cur.empty[1], S.contasTab !== 'atrasadas')}</div>`}
  </div>`;
}

/* ------------------------------------------------------------
 *  View: Ajustes
 * ---------------------------------------------------------- */
function viewAjustes() {
  const hh = S.hh;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const theme = ls.get('adois_theme', 'auto');
  const custom = (type) => cats()[type].filter((c) => c.id.startsWith('c_'));
  return `<div class="stack">
    <div class="card set-group">
      <h3 style="margin:0">👥 Nosso espaço</h3>
      <form data-form="hhName" class="inline-form" style="grid-template-columns:1fr auto"><input class="input" name="name" value="${esc(hh.name)}" maxlength="40"><button class="btn">Salvar</button></form>
      <div class="members">${hh.members.map((u, i) => `<div class="member"><span class="avatar ${i % 2 ? 'b' : ''}">${esc(initials(memberName(u)))}</span>${esc(memberName(u))}${u === S.user.uid ? ' <span class="muted small">(você)</span>' : ''}</div>`).join('')}</div>
      <div><div class="small muted" style="margin-bottom:6px">Código de convite — envie para seu cônjuge entrar</div>
        <div class="code-box"><b>${esc(hh.inviteCode)}</b><div style="display:flex;gap:6px"><button class="btn sm" data-act="copyCode">Copiar</button>${navigator.share ? `<button class="btn sm pri" data-act="shareCode">Enviar</button>` : ''}</div></div>
        <div style="margin-top:8px"><button class="link small" data-act="regenCode">Gerar novo código</button></div></div>
    </div>

    <div class="card set-group">
      <h3 style="margin:0">🙂 Meu perfil</h3>
      <form data-form="myName" class="inline-form" style="grid-template-columns:1fr auto"><input class="input" name="name" value="${esc(S.user.name)}" maxlength="30"><button class="btn">Salvar</button></form>
      ${S.user.email ? `<div class="small muted">${esc(S.user.email)}</div>` : ''}
    </div>

    <div class="card set-group">
      <h3 style="margin:0">🔔 Notificações</h3>
      <div class="small muted">${perm === 'granted' ? (S.pushOn ? 'Ativas — você recebe avisos mesmo com o app fechado.' : DEMO ? 'Ativas enquanto o app estiver aberto ou em segundo plano.' : vapidKey ? 'Permitidas. Toque em ativar para registrar este aparelho.' : 'Ativas com o app aberto/em segundo plano. Para receber com o app fechado, configure o push (README).') : perm === 'denied' ? 'Bloqueadas no navegador. Libere nas configurações do site.' : perm === 'unsupported' ? (isIOS && !standalone ? 'No iPhone, primeiro instale o app na Tela de Início (Compartilhar → Adicionar à Tela de Início).' : 'Este navegador não suporta notificações.') : 'Receba um aviso quando seu cônjuge lançar algo.'}</div>
      ${perm !== 'denied' && perm !== 'unsupported' && !S.pushOn ? `<button class="btn pri" data-act="enableNotif">Ativar notificações neste aparelho</button>` : ''}
    </div>

    <div class="card set-group">
      <h3 style="margin:0">🏦 Contas bancárias</h3>
      <div class="small muted">${accounts().length ? `${accounts().length} conta${accounts().length > 1 ? 's' : ''} cadastrada${accounts().length > 1 ? 's' : ''} · total ${money(balanceNow())}` : 'Cadastre os bancos de cada um e informe o saldo atual.'}</div>
      <button class="btn pri" data-act="accounts">${accounts().length ? 'Gerenciar contas e saldos' : 'Cadastrar contas bancárias'}</button>
    </div>

    ${accounts().length ? '' : `<div class="card set-group">
      <h3 style="margin:0">💵 Saldo inicial (sem contas cadastradas)</h3>
      <div class="small muted">Quanto vocês tinham em conta ao começar a usar o app. Entra no "Saldo em conta hoje".</div>
      <form data-form="initBal" class="inline-form" style="grid-template-columns:1fr auto"><input class="input money-in" name="v" inputmode="numeric" value="${money(hh.initialBalance || 0)}"><button class="btn">Salvar</button></form>
    </div>`}

    <div class="card set-group">
      <h3 style="margin:0">🏷️ Categorias personalizadas</h3>
      ${['despesa', 'receita'].map((ty) => `<div><div class="small muted" style="margin-bottom:6px">${ty === 'despesa' ? 'Despesas' : 'Receitas'}</div><div class="cat-list">${custom(ty).map((c) => `<span class="cat-pill">${c.icon} ${esc(c.name)}<button data-act="delCat" data-type="${ty}" data-id="${c.id}" aria-label="Remover">×</button></span>`).join('') || '<span class="small muted">Nenhuma ainda.</span>'}</div></div>`).join('')}
      <form data-form="addCat" class="inline-form" style="grid-template-columns:58px 1fr 110px"><input class="input" name="icon" maxlength="4" value="⭐" style="text-align:center"><input class="input" name="name" placeholder="Nova categoria" maxlength="24" required><select class="input" name="type"><option value="despesa">Despesa</option><option value="receita">Receita</option></select><button class="btn" style="grid-column:1/-1">Adicionar categoria</button></form>
    </div>

    <div class="card set-group">
      <h3 style="margin:0">🎨 Aparência</h3>
      <div class="seg">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, t]) => `<button class="${theme === k ? 'on' : ''}" data-act="theme" data-v="${k}">${t}</button>`).join('')}</div>
    </div>

    <div class="card set-group">
      <h3 style="margin:0">📱 App e dados</h3>
      ${standalone ? '<div class="small muted">App instalado neste aparelho ✓</div>' : S.installEvt ? `<button class="btn pri" data-act="install">Instalar app na tela inicial</button>` : isIOS ? '<div class="small muted">Para instalar no iPhone: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</div>' : '<div class="small muted">Para instalar: no menu do navegador, toque em "Instalar app" ou "Adicionar à tela inicial".</div>'}
      <div class="two"><button class="btn" data-act="export" data-v="month">Exportar mês (CSV)</button><button class="btn" data-act="export" data-v="all">Exportar tudo (CSV)</button></div>
      ${DEMO ? `<button class="btn danger" data-act="resetDemo">Apagar dados da demonstração</button>` : ''}
      <button class="btn" data-act="logout">Sair da conta</button>
    </div>
    <div class="foot">${esc(APP_NAME)} v${VERSION}${DEMO ? ' · modo demonstração' : ''}</div>
  </div>`;
}

/* ------------------------------------------------------------
 *  Bottom sheet
 * ---------------------------------------------------------- */
let sheetOnClose = null;
function openSheet(html, onMount) {
  const sh = $('#sheet');
  const panel = $('.sheet-panel', sh);
  panel.innerHTML = `<div class="grabber"></div>${html}`;
  panel.scrollTop = 0;
  sh.classList.add('open');
  sh.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  onMount && onMount(panel);
}
function closeSheet() {
  const sh = $('#sheet');
  if (!sh || !sh.classList.contains('open')) return;
  sh.classList.remove('open');
  sh.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

function confirmSheet(title, msg, buttons) {
  return new Promise((resolve) => {
    sheetOnClose = () => resolve(null);
    openSheet(`<div class="sheet-h"><h2>${esc(title)}</h2></div><p class="muted" style="margin:0">${msg}</p>
      <div class="confirm-btns">${buttons.map((b, i) => `<button class="btn block ${b.cls || ''}" data-cb="${i}">${esc(b.t)}</button>`).join('')}<button class="btn block" data-cb="-1">Cancelar</button></div>`,
    (p) => $$('[data-cb]', p).forEach((el) => el.addEventListener('click', () => { const i = +el.dataset.cb; sheetOnClose = null; closeSheet(); resolve(i < 0 ? null : buttons[i].v); })));
  });
}

/* ------------------------------------------------------------
 *  Formulário de lançamento
 * ---------------------------------------------------------- */
function openTxForm(tx = null, preset = {}) {
  const editing = !!tx;
  const st = {
    type: tx?.type || preset.type || 'despesa',
    category: tx?.category || null,
    rec: 'none',
    parcMode: 'parcela',
    pay: tx?.payMethod || '',
  };
  const defaultDate = editing ? tx.dueDate : S.month === curYM() ? todayStr() : `${S.month}-01`;
  const respOpts = [...S.hh.members.map((u) => [u, memberName(u)]), ['ambos', 'Ambos / casa']];
  const resp = tx?.responsavel || 'ambos';
  const lastAcct = ls.get(`adois_lastacct_${S.user.uid}`, '');
  const defAcct = tx ? tx.accountId || '' : accounts().some((a) => a.id === lastAcct) ? lastAcct : '';
  const acctOwner = (a) => ((a.owner || 'ambos') === 'ambos' ? 'conjunta' : firstName(memberName(a.owner)));

  openSheet(`<form data-form="tx" autocomplete="off">
    <div class="sheet-h"><h2>${editing ? 'Editar lançamento' : 'Novo lançamento'}</h2><button type="button" class="x-btn" data-act="closeSheet" aria-label="Fechar">✕</button></div>
    <div class="type-toggle"><button type="button" data-t="despesa" class="despesa">↓ Despesa</button><button type="button" data-t="receita" class="receita">↑ Receita</button></div>
    ${!editing ? `<button type="button" class="scan-btn" id="scanBtn"><span class="scan-ico">📷</span><span><b>Fotografar nota fiscal</b><small>O app lê valor, loja, data e categoria</small></span></button>
    <input type="file" accept="image/*" id="scanInput" hidden>
    <div class="scan-status hidden" id="scanStatus"></div>` : ''}
    <input class="amount-input" name="amount" inputmode="numeric" value="${money(tx?.amount || 0)}" aria-label="Valor">
    <div class="amount-hint" id="amtHint"></div>
    <label class="field"><span>Descrição</span><input class="input" name="description" required maxlength="80" value="${esc(tx?.description || '')}" placeholder="Ex.: Conta de luz, Mercado, Salário…" list="descList"></label>
    <datalist id="descList">${[...new Set(S.txs.map((t) => t.description))].slice(0, 60).map((d) => `<option value="${esc(d)}">`).join('')}</datalist>
    <div class="field"><span>Categoria</span><div class="cat-grid" id="catGrid"></div></div>
    <div class="field" id="payField"><span>Forma de pagamento</span><div class="pay-chips" id="payChips">${PAY.map((o) => `<button type="button" class="chip" data-p="${o.id}">${o.icon} ${o.t}</button>`).join('')}</div></div>
    <div class="two">
      <label class="field"><span id="dateLbl">Vencimento</span><input class="input" type="date" name="dueDate" required value="${defaultDate}"></label>
      <label class="field"><span>Responsável</span><select class="input" name="responsavel">${respOpts.map(([v, t]) => `<option value="${esc(v)}" ${v === resp ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    </div>
    ${accounts().length ? `<label class="field"><span>Conta bancária</span><select class="input" name="accountId"><option value="">Não informar</option>${accounts().map((a) => `<option value="${a.id}" ${a.id === defAcct ? 'selected' : ''}>${esc(a.name)} · ${esc(acctOwner(a))}</option>`).join('')}</select></label>` : ''}
    <label class="toggle-row"><span id="paidLbl">Já foi pago</span><span class="switch"><input type="checkbox" name="paid" ${tx ? (isPaid(tx) ? 'checked' : '') : ''}><span></span></span></label>
    ${!editing ? `<div class="two">
      <label class="field"><span>Repetição</span><select class="input" name="rec"><option value="none">Não repete</option><option value="mensal">Todo mês (12 meses)</option><option value="parcelada">Parcelada</option></select></label>
      <label class="field hidden" id="parcWrap"><span>Total de parcelas</span><input class="input" type="number" name="parcelas" min="2" max="120" value="2" inputmode="numeric"></label>
    </div>
    <div class="parc-extra hidden" id="parcExtra">
      <div class="field"><span>O valor informado é</span><div class="seg" id="parcMode"><button type="button" data-m="parcela" class="on">De cada parcela</button><button type="button" data-m="total">Total da compra</button></div></div>
      <label class="field"><span>Esta é a parcela nº <small class="muted">(para financiamento já em andamento)</small></span><input class="input" type="number" name="parcStart" min="1" max="120" value="1" inputmode="numeric"></label>
    </div>` : ''}
    ${editing && tx.groupId ? `<label class="check"><input type="checkbox" name="applyFuture"> Aplicar também às próximas desta série</label>` : ''}
    <label class="field"><span>Observações (opcional)</span><textarea class="input" name="notes" maxlength="300" rows="2">${esc(tx?.notes || '')}</textarea></label>
    ${editing ? `<div class="small muted" style="margin:-4px 0 12px">Lançado por ${esc(tx.createdByName || memberName(tx.createdBy))}${tx.createdAt ? ' · ' + relTime(tx.createdAt) : ''}</div>` : ''}
    <div class="actions ${editing ? '' : 'one'}">${editing ? `<button type="button" class="btn danger" data-act="delTx" data-id="${tx.id}">Excluir</button>` : ''}<button class="btn pri block" type="submit">${editing ? 'Salvar alterações' : 'Adicionar'}</button></div>
  </form>`, (p) => {
    const form = $('form', p);
    const amt = form.amount;
    const sync = () => {
      $$('.type-toggle button', p).forEach((b) => b.classList.toggle('on', b.dataset.t === st.type));
      amt.className = `amount-input ${st.type}`;
      const list = cats()[st.type];
      if (!list.some((c) => c.id === st.category)) st.category = list[0].id;
      $('#catGrid', p).innerHTML = list.map((c) => `<button type="button" class="cat-opt ${c.id === st.category ? 'on' : ''}" data-c="${c.id}"><span class="e">${c.icon}</span>${esc(c.name)}</button>`).join('');
      $('#paidLbl', p).textContent = st.type === 'receita' ? 'Já foi recebido' : 'Já foi pago';
      $('#dateLbl', p).textContent = st.type === 'receita' ? 'Data de recebimento' : 'Vencimento';
      hint();
    };
    const hint = () => {
      const v = parseMoney(amt.value);
      const h = $('#amtHint', p);
      if (st.rec === 'parcelada') {
        const n = Math.max(2, +form.parcelas.value || 2);
        const start = Math.min(n, Math.max(1, +form.parcStart.value || 1));
        const per = st.parcMode === 'total' ? Math.floor(v / n) : v;
        const qtd = n - start + 1;
        h.textContent = v ? `${n}x de ${money(per)} · serão lançadas ${qtd} parcela${qtd > 1 ? 's' : ''} (${start} a ${n}) = ${money(per * qtd)}` : st.parcMode === 'total' ? 'Informe o valor TOTAL da compra' : 'Informe o valor de CADA parcela';
      }
      else if (st.rec === 'mensal') h.textContent = 'Será lançado nos próximos 12 meses';
      else h.textContent = '';
    };
    $('.type-toggle', p).addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { st.type = b.dataset.t; sync(); } });
    $('#catGrid', p).addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { st.category = b.dataset.c; $$('.cat-opt', p).forEach((x) => x.classList.toggle('on', x === b)); } });
    const syncPay = () => $$('#payChips .chip', p).forEach((x) => x.classList.toggle('on', x.dataset.p === st.pay));
    $('#payChips', p).addEventListener('click', (e) => {
      const b = e.target.closest('[data-p]');
      if (!b) return;
      st.pay = st.pay === b.dataset.p ? '' : b.dataset.p;
      if (['pix', 'debito', 'dinheiro'].includes(st.pay) && !editing) form.paid.checked = true;
      $('#payField', p).classList.remove('pulse');
      syncPay();
    });
    syncPay();
    if (!editing) bindReceiptScan(p, form, st, sync, syncPay);
    // Máscara tipo "caixa eletrônico": os dígitos entram sempre pela direita
    bindMoneyInput(amt, hint);
    if (form.rec) form.rec.addEventListener('change', () => { st.rec = form.rec.value; $('#parcWrap', p).classList.toggle('hidden', st.rec !== 'parcelada'); $('#parcExtra', p).classList.toggle('hidden', st.rec !== 'parcelada'); hint(); });
    if (form.parcelas) form.parcelas.addEventListener('input', hint);
    if (form.parcStart) form.parcStart.addEventListener('input', hint);
    const pm = $('#parcMode', p);
    if (pm) pm.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; st.parcMode = b.dataset.m; $$('button', pm).forEach((x) => x.classList.toggle('on', x === b)); hint(); });
    // auto-categoria quando a descrição já existe
    form.description.addEventListener('change', () => {
      const prev = S.txs.filter((t) => t.description.toLowerCase() === form.description.value.trim().toLowerCase()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
      if (prev && !editing) { st.type = prev.type; st.category = prev.category; if (!parseMoney(amt.value)) amt.value = money(prev.amount); sync(); }
    });
    form._st = st;
    form._tx = tx;
    sync();
    if (!editing) setTimeout(() => amt.focus(), 300);
  });
}

// Reduz a foto (até 1600px, JPEG) antes de enviar para leitura. A foto não é salva.
async function shrinkImage(file) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Formato de imagem não suportado. Tente tirar a foto de novo.')); i.src = URL.createObjectURL(file); });
  }
  const w = src.width, h = src.height, k = Math.min(1, 1600 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82).split(',')[1];
}

function receiptErrorMsg(e) {
  const m = (e && (e.code || '') + ' ' + (e.message || '')) || '';
  if (/app-?check/i.test(m)) return 'A proteção App Check bloqueou a leitura. Me avise para ajustar a configuração.';
  if (/429|quota|exhausted|rate/i.test(m)) return 'Limite gratuito de leituras atingido por agora. Tente em alguns minutos ou preencha à mão.';
  if (/timeout/i.test(m)) return 'A leitura demorou demais. Tente de novo em instantes ou preencha à mão.';
  if (/network|fetch|offline/i.test(m) || !navigator.onLine) return 'Sem internet para ler a nota. Preencha à mão ou tente de novo.';
  return e && e.message ? e.message : 'Não foi possível ler a nota.';
}

function bindReceiptScan(p, form, st, sync, syncPay) {
  const btn = $('#scanBtn', p), inp = $('#scanInput', p), box = $('#scanStatus', p);
  if (!btn) return;
  const status = (html, kind) => { box.className = `scan-status ${kind || ''}`; box.innerHTML = html; };
  btn.addEventListener('click', () => inp.click());
  inp.addEventListener('change', async () => {
    const file = inp.files && inp.files[0];
    inp.value = '';
    if (!file) return;
    btn.disabled = true;
    status('<span class="spin"></span> Lendo a nota fiscal…', 'loading');
    try {
      const b64 = await shrinkImage(file);
      const r = await B.readReceipt(b64, 'image/jpeg', cats().despesa);
      if (!r || r.ok === false || !r.valorTotal) throw new Error('Não consegui ler esta nota. Tente uma foto mais nítida, com a nota inteira, reta e bem iluminada.');
      st.type = 'despesa';
      const cents = Math.round(Number(r.valorTotal) * 100);
      form.amount.value = money(cents);
      if (r.estabelecimento) form.description.value = String(r.estabelecimento).slice(0, 80);
      if (r.categoria && cats().despesa.some((c) => c.id === r.categoria)) st.category = r.categoria;
      const t = todayStr();
      if (/^\d{4}-\d{2}-\d{2}$/.test(r.data || '') && r.data <= addDays(t, 1) && r.data >= addDays(t, -400)) form.dueDate.value = r.data;
      else form.dueDate.value = t;
      form.paid.checked = true;
      if (r.itens && !form.notes.value.trim()) form.notes.value = String(r.itens).slice(0, 300);
      if (PAY.some((o) => o.id === r.formaPagamento)) st.pay = r.formaPagamento;
      sync(); syncPay();
      const cat = cats().despesa.find((c) => c.id === st.category);
      status(`<b>✓ Nota lida</b> ${esc(form.description.value)} · ${money(cents)} · ${cat ? cat.icon + ' ' + esc(cat.name) : ''}<br><span>${st.pay ? 'Forma de pagamento identificada: ' + esc(payLabel(st.pay)) + '. Confira e salve.' : 'Agora é só informar como foi pago 👇'}</span>`, 'ok');
      const pf = $('#payField', p);
      if (!st.pay) pf.classList.add('pulse');
      pf.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      console.error(e);
      status(`⚠️ ${esc(receiptErrorMsg(e))}`, 'bad');
    } finally { btn.disabled = false; }
  });
}

// Campo de valor estilo "caixa eletrônico": cada dígito entra pela direita,
// independentemente de onde estiver o cursor.
function bindMoneyInput(el, onChange = () => {}, allowNeg = false) {
  const caretEnd = () => setTimeout(() => { try { el.setSelectionRange(el.value.length, el.value.length); } catch {} });
  const set = (cents, neg) => { el.value = (neg && cents ? '-' : '') + money(cents); el.dataset.neg = neg ? '1' : ''; caretEnd(); onChange(); };
  el.addEventListener('beforeinput', (e) => {
    const neg = el.dataset.neg === '1';
    const cur = parseMoney(el.value);
    if (e.inputType === 'insertText' && e.data) {
      e.preventDefault();
      if (allowNeg && e.data.includes('-')) return set(cur, !neg);
      const d = e.data.replace(/\D/g, '');
      if (!d) return;
      const next = parseInt(String(cur) + d, 10);
      if (next <= 99999999999) set(next, neg);
    } else if (e.inputType === 'deleteContentBackward' || e.inputType === 'deleteContentForward') {
      e.preventDefault();
      set(Math.floor(cur / 10), neg);
    } else if (e.inputType === 'deleteByCut' || e.inputType === 'deleteWordBackward' || e.inputType === 'deleteSoftLineBackward') {
      e.preventDefault();
      set(0, false);
    }
  });
  // Fallback (colar, autocompletar, navegadores antigos)
  el.addEventListener('input', () => { const neg = allowNeg && el.value.includes('-'); set(parseMoney(el.value), neg); });
  ['focus', 'click'].forEach((ev) => el.addEventListener(ev, caretEnd));
  el.dataset.neg = allowNeg && el.value.trim().startsWith('-') ? '1' : '';
}

async function saveTx(form) {
  const st = form._st, tx = form._tx;
  const amount = parseMoney(form.amount.value);
  const description = form.description.value.trim();
  if (amount <= 0) { form.amount.classList.add('shake'); setTimeout(() => form.amount.classList.remove('shake'), 400); return toast('Informe um valor', '', 'warn'); }
  if (!description) return;
  const paid = form.paid.checked;
  const dueDate = form.dueDate.value;
  const accountId = form.accountId ? form.accountId.value : tx?.accountId || '';
  if (form.accountId) ls.set(`adois_lastacct_${S.user.uid}`, accountId);
  const fields = { type: st.type, description, category: st.category, amount, responsavel: form.responsavel.value, notes: form.notes.value.trim(), accountId, payMethod: st.pay || '' };
  const nowTs = Date.now();
  const me = S.user;
  const tipo = st.type === 'receita' ? 'uma receita' : 'uma despesa';

  try {
    if (tx) {
      const patch = { ...fields, dueDate, status: paid ? 'pago' : 'pendente', paidAt: paid ? (isPaid(tx) ? tx.paidAt || todayStr() : todayStr()) : null, paidTs: paid ? (isPaid(tx) ? tx.paidTs || null : nowTs) : null, updatedBy: me.uid };
      const updates = [{ id: tx.id, patch }];
      if (form.applyFuture?.checked && tx.groupId) {
        S.txs.filter((x) => x.groupId === tx.groupId && x.id !== tx.id && x.dueDate > tx.dueDate).forEach((x) => updates.push({ id: x.id, patch: { ...fields, updatedBy: me.uid } }));
      }
      closeSheet();
      await B.updateTxs(S.hid, updates, { uid: me.uid, name: me.name, action: 'edit', title: `${firstName(me.name)} editou ${tipo}`, body: `${description} — ${money(amount)}${updates.length > 1 ? ` (${updates.length} lançamentos)` : ''}` });
      toast('Lançamento atualizado', '', 'ok');
    } else {
      const base = { ...fields, createdBy: me.uid, createdByName: me.name };
      let list = [];
      if (st.rec === 'mensal') {
        const groupId = rid();
        for (let i = 0; i < 12; i++) list.push({ ...base, dueDate: addMonthsDate(dueDate, i), status: i === 0 && paid ? 'pago' : 'pendente', paidAt: i === 0 && paid ? todayStr() : null, paidTs: i === 0 && paid ? nowTs : null, recurring: true, groupId });
      } else if (st.rec === 'parcelada') {
        const n = Math.min(120, Math.max(2, parseInt(form.parcelas.value, 10) || 2));
        const start = Math.min(n, Math.max(1, parseInt(form.parcStart.value, 10) || 1));
        const byTotal = st.parcMode === 'total';
        const per = byTotal ? Math.floor(amount / n) : amount, rest = byTotal ? amount - per * n : 0;
        const groupId = rid();
        for (let k = start; k <= n; k++) {
          const i = k - start;
          list.push({ ...base, amount: per + (k === 1 ? rest : 0), dueDate: addMonthsDate(dueDate, i), status: i === 0 && paid ? 'pago' : 'pendente', paidAt: i === 0 && paid ? todayStr() : null, paidTs: i === 0 && paid ? nowTs : null, installment: { n: k, total: n }, groupId });
        }
      } else {
        list = [{ ...base, dueDate, status: paid ? 'pago' : 'pendente', paidAt: paid ? todayStr() : null, paidTs: paid ? nowTs : null }];
      }
      closeSheet();
      const extra = st.rec === 'parcelada' ? ` (${list.length} parcela${list.length > 1 ? 's' : ''})` : st.rec === 'mensal' ? ' (mensal)' : '';
      await B.addTxs(S.hid, list, { uid: me.uid, name: me.name, action: 'add', title: `${firstName(me.name)} lançou ${tipo}`, body: `${description} — ${money(amount)}${extra}` });
      toast(st.type === 'receita' ? 'Receita adicionada' : 'Despesa adicionada', list.length > 1 ? `${list.length} lançamentos criados` : '', 'ok');
      if (ymOf(dueDate) !== S.month) { S.month = ymOf(dueDate); render(); }
    }
  } catch (e) {
    console.error(e);
    toast('Não foi possível salvar', e.message, 'bad');
  }
}

async function togglePaid(id) {
  const t = S.txs.find((x) => x.id === id);
  if (!t) return;
  const me = S.user;
  const nowPaid = !isPaid(t);
  const patch = { status: nowPaid ? 'pago' : 'pendente', paidAt: nowPaid ? todayStr() : null, paidTs: nowPaid ? Date.now() : null, updatedBy: me.uid };
  // atualização otimista
  Object.assign(t, patch); render();
  const verb = nowPaid ? (t.type === 'receita' ? 'marcou como recebido' : 'pagou') : 'reabriu';
  try {
    await B.updateTxs(S.hid, [{ id, patch }], { uid: me.uid, name: me.name, action: nowPaid ? 'pay' : 'unpay', title: `${firstName(me.name)} ${verb}`, body: `${t.description} — ${money(t.amount)}` });
  } catch (e) { toast('Não foi possível atualizar', e.message, 'bad'); }
}

async function deleteTx(id) {
  const t = S.txs.find((x) => x.id === id);
  if (!t) return;
  closeSheet();
  await new Promise((r) => setTimeout(r, 260));
  let ids = [id];
  if (t.groupId) {
    const fut = S.txs.filter((x) => x.groupId === t.groupId && x.dueDate >= t.dueDate);
    const all = S.txs.filter((x) => x.groupId === t.groupId);
    const choice = await confirmSheet('Excluir lançamento', `"${esc(t.description)}" faz parte de uma série.`, [
      { t: 'Excluir só este', v: 'one', cls: 'danger' },
      ...(fut.length > 1 ? [{ t: `Este e os próximos (${fut.length})`, v: 'fut', cls: 'danger' }] : []),
      ...(all.length > fut.length ? [{ t: `Toda a série (${all.length})`, v: 'all', cls: 'danger' }] : []),
    ]);
    if (!choice) return;
    if (choice === 'fut') ids = fut.map((x) => x.id);
    if (choice === 'all') ids = all.map((x) => x.id);
  } else {
    const ok = await confirmSheet('Excluir lançamento?', `"${esc(t.description)}" — ${money(t.amount)} será removido para vocês dois.`, [{ t: 'Excluir', v: true, cls: 'danger' }]);
    if (!ok) return;
  }
  const me = S.user;
  try {
    await B.deleteTxs(S.hid, ids, { uid: me.uid, name: me.name, action: 'delete', title: `${firstName(me.name)} excluiu ${ids.length > 1 ? ids.length + ' lançamentos' : 'um lançamento'}`, body: `${t.description} — ${money(t.amount)}` });
    toast('Lançamento excluído', '', 'ok');
  } catch (e) { toast('Não foi possível excluir', e.message, 'bad'); }
}

/* ------------------------------------------------------------
 *  Atividades (sininho)
 * ---------------------------------------------------------- */
function openActivity() {
  const last = ls.get(`adois_seen_${S.user.uid}`, 0);
  ls.set(`adois_seen_${S.user.uid}`, Date.now());
  updateBell();
  const items = S.act.slice(0, 50);
  openSheet(`<div class="sheet-h"><h2>Atividades</h2><button class="x-btn" data-act="closeSheet">✕</button></div>
    ${items.length ? items.map((a) => `<div class="act-item ${a.uid !== S.user.uid && a.ts > last ? 'unread' : ''}"><div class="ic bg-p" style="width:34px;height:34px;font-size:15px">${actIcon(a.action)}</div><div><div class="t">${esc(a.title)}</div><div class="b">${esc(a.body || '')}</div><div class="small muted">${relTime(a.ts)}</div></div></div>`).join('') : '<div class="empty">Nenhuma atividade ainda.</div>'}`);
}

/* ------------------------------------------------------------
 *  Exportação CSV (padrão Excel BR: ; e vírgula decimal)
 * ---------------------------------------------------------- */
function exportCSV(scope) {
  let L = S.txs.slice();
  if (scope === 'month') L = L.filter((t) => ymOf(t.dueDate) === S.month);
  L.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const br = (d) => (d ? d.split('-').reverse().join('/') : '');
  const head = ['Vencimento', 'Tipo', 'Descrição', 'Categoria', 'Valor', 'Status', 'Pago em', 'Responsável', 'Lançado por', 'Parcela', 'Observações'];
  const rows = L.map((t) => [br(t.dueDate), t.type === 'receita' ? 'Receita' : 'Despesa', t.description, catOf(t).name, ((sign(t) * t.amount) / 100).toFixed(2).replace('.', ','), isPaid(t) ? 'Pago' : 'Pendente', br(t.paidAt), respName(t), t.createdByName || '', t.installment ? `${t.installment.n}/${t.installment.total}` : '', t.notes || '']);
  const csv = '﻿' + [head, ...rows].map((r) => r.map(q).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `adois_${scope === 'month' ? S.month : 'completo'}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  toast('Arquivo exportado', `${rows.length} lançamentos`, 'ok');
}

/* ------------------------------------------------------------
 *  Ações (delegação de eventos)
 * ---------------------------------------------------------- */
const actions = {
  nav: (el) => { S.view = el.dataset.v; window.scrollTo({ top: 0 }); render(); },
  new: () => openTxForm(null, S.view === 'lanc' && S.f.type !== 'all' ? { type: S.f.type } : {}),
  edit: (el) => { const t = S.txs.find((x) => x.id === el.dataset.id); if (t) openTxForm(t); },
  toggle: (el) => togglePaid(el.dataset.id),
  delTx: (el) => deleteTx(el.dataset.id),
  month: (el) => { S.month = addMonthsYM(S.month, +el.dataset.d); render(); },
  monthToday: () => { S.month = curYM(); render(); },
  filter: (el) => { S.f[el.dataset.k] = el.dataset.v; render(); },
  contasTab: (el) => { S.contasTab = el.dataset.v; render(); },
  goContas: (el) => { S.view = 'contas'; S.contasTab = el.dataset.v; window.scrollTo({ top: 0 }); render(); },
  goLanc: (el) => { S.view = 'lanc'; S.f.type = el.dataset.v; S.f.status = 'all'; window.scrollTo({ top: 0 }); render(); },
  bell: openActivity,
  accounts: openAccounts,
  anticipate: (el) => openAnticipate(el.dataset.gid),
  addAccount: async (el) => {
    const f = el.closest('form');
    const name = f.newName.value.trim();
    if (!name) { f.newName.focus(); return toast('Informe o nome do banco', '', 'warn'); }
    const a = { id: 'a_' + rid(), name, owner: f.newOwner.value, balance: readMoney(f.newBal), updatedAt: Date.now(), updatedBy: S.user.uid };
    try {
      await saveAccounts([...accounts(), a], { uid: S.user.uid, name: S.user.name, action: 'bank', title: `${firstName(S.user.name)} cadastrou uma conta`, body: `${name} — ${money(a.balance)}` });
      toast('Conta adicionada', `${name} — ${money(a.balance)}`, 'ok');
      openAccounts();
    } catch {}
  },
  delAccount: async (el) => {
    const a = accounts().find((x) => x.id === el.dataset.id);
    if (!a) return;
    closeSheet();
    await new Promise((r) => setTimeout(r, 260));
    const ok = await confirmSheet('Remover conta?', `"${esc(a.name)}" sai do saldo de vocês. Os lançamentos não são apagados.`, [{ t: 'Remover', v: true, cls: 'danger' }]);
    if (ok) { try { await saveAccounts(accounts().filter((x) => x.id !== a.id)); toast('Conta removida', '', 'ok'); } catch {} }
    openAccounts();
  },
  closeSheet,
  authMode: (el) => { authMode = el.dataset.v; renderAuth(); },
  google: async () => { try { await B.signInGoogle(); } catch (e) { toast('Não foi possível entrar', authMsg(e), 'bad'); } },
  resetPw: async () => {
    const email = $('[name=email]')?.value.trim();
    if (!email) return toast('Digite seu e-mail acima', 'Depois toque em "Esqueci minha senha"', 'warn');
    try { await B.resetPassword(email); toast('E-mail enviado', 'Confira sua caixa de entrada para redefinir a senha', 'ok'); } catch (e) { toast('Erro', authMsg(e), 'bad'); }
  },
  logout: async () => { const ok = await confirmSheet('Sair da conta?', 'Seus dados continuam salvos na nuvem.', [{ t: 'Sair', v: true, cls: 'danger' }]); if (ok) B.signOut(); },
  copyCode: async () => { try { await navigator.clipboard.writeText(S.hh.inviteCode); toast('Código copiado', S.hh.inviteCode, 'ok'); } catch { toast('Código', S.hh.inviteCode, 'info'); } },
  shareCode: async () => {
    const url = location.href.split('#')[0].split('?')[0];
    try { await navigator.share({ title: APP_NAME, text: `Entre no nosso espaço "${S.hh.name}" no ${APP_NAME}! Crie sua conta e use o código de convite: ${S.hh.inviteCode}`, url }); } catch {}
  },
  regenCode: async () => {
    const ok = await confirmSheet('Gerar novo código?', 'O código atual deixa de funcionar. Quem já está no espaço continua.', [{ t: 'Gerar novo código', v: true, cls: 'pri' }]);
    if (!ok) return;
    try { await B.regenerateInvite(S.hid, S.hh.inviteCode); toast('Novo código gerado', '', 'ok'); } catch (e) { toast('Erro', e.message, 'bad'); }
  },
  enableNotif: async () => {
    if (!('Notification' in window)) return toast('Notificações indisponíveis', 'No iPhone, instale o app na Tela de Início primeiro.', 'warn');
    const p = await Notification.requestPermission();
    if (p !== 'granted') { render(); return toast('Permissão não concedida', 'Você pode liberar depois nas configurações do navegador.', 'warn'); }
    if (!DEMO && vapidKey) {
      try { if (!S.swReg) S.swReg = await navigator.serviceWorker?.ready; S.pushOn = await B.enablePush(S.hid, S.user, S.swReg); } catch (e) { console.warn(e); toast('Push não registrado', e.message, 'warn'); }
    }
    toast('Notificações ativadas', S.pushOn ? 'Inclusive com o app fechado' : 'Com o app aberto ou em segundo plano', 'ok');
    render();
  },
  theme: (el) => { ls.set('adois_theme', el.dataset.v); applyTheme(); render(); },
  install: async () => { if (!S.installEvt) return; S.installEvt.prompt(); await S.installEvt.userChoice.catch(() => {}); S.installEvt = null; render(); },
  export: (el) => exportCSV(el.dataset.v),
  delCat: async (el) => {
    const { type, id } = el.dataset;
    const used = S.txs.some((t) => t.category === id);
    const ok = await confirmSheet('Remover categoria?', used ? 'Lançamentos com esta categoria passarão a aparecer como "Outros".' : 'Ela será removida para vocês dois.', [{ t: 'Remover', v: true, cls: 'danger' }]);
    if (!ok) return;
    const c = JSON.parse(JSON.stringify(cats()));
    c[type] = c[type].filter((x) => x.id !== id);
    B.updateHousehold(S.hid, { categories: c }).catch((e) => toast('Erro', e.message, 'bad'));
  },
  resetDemo: async () => { const ok = await confirmSheet('Apagar demonstração?', 'Todos os dados de teste deste navegador serão apagados.', [{ t: 'Apagar tudo', v: true, cls: 'danger' }]); if (ok) B.resetDemo(); },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  fn(el, e);
});

const forms = {
  demoLogin: (f) => B.signInDemo(f.name.value.trim()),
  auth: async (f) => {
    const btn = $('button[type=submit]', f);
    btn.disabled = true;
    try {
      if (authMode === 'signup') await B.signUp(f.name.value.trim(), f.email.value.trim(), f.password.value);
      else await B.signIn(f.email.value.trim(), f.password.value);
    } catch (e) { toast('Não foi possível entrar', authMsg(e), 'bad'); btn.disabled = false; }
  },
  createHH: async (f) => {
    const btn = $('button[type=submit]', f); btn.disabled = true;
    try { const hid = await B.createHousehold(S.user, f.name.value.trim(), f.seed?.checked); startHousehold(hid); }
    catch (e) { toast('Não foi possível criar', e.message, 'bad'); btn.disabled = false; }
  },
  joinHH: async (f) => {
    const btn = $('button[type=submit]', f); btn.disabled = true;
    try { const hid = await B.joinHousehold(S.user, f.code.value.trim().toUpperCase()); startHousehold(hid); toast('Bem-vindo(a)!', 'Agora vocês compartilham tudo em tempo real', 'ok'); }
    catch (e) { toast('Não foi possível entrar', e.code === 'permission-denied' ? 'Código inválido ou espaço cheio.' : e.message, 'bad'); btn.disabled = false; }
  },
  tx: (f) => saveTx(f),
  anticipate: (f) => f._go && f._go(),
  accounts: async (f) => {
    const now = Date.now();
    const changed = [];
    const list = accounts().map((a) => {
      const el = f[`bal_${a.id}`];
      if (!el) return a;
      const v = readMoney(el);
      if (v === +el.dataset.orig) return a;
      changed.push(`${a.name}: ${money(v)}`);
      return { ...a, balance: v, updatedAt: now, updatedBy: S.user.uid };
    });
    closeSheet();
    if (!changed.length) return toast('Nenhum saldo alterado', '', 'info', '🏦');
    try {
      await saveAccounts(list, { uid: S.user.uid, name: S.user.name, action: 'bank', title: `${firstName(S.user.name)} atualizou os saldos`, body: changed.join(' · ') });
      toast('Saldos atualizados', `${changed.length} conta${changed.length > 1 ? 's' : ''}`, 'ok');
    } catch {}
  },
  hhName: (f) => { const v = f.name.value.trim(); if (v) B.updateHousehold(S.hid, { name: v }).then(() => toast('Nome atualizado', '', 'ok')).catch((e) => toast('Erro', e.message, 'bad')); },
  myName: async (f) => { const v = f.name.value.trim(); if (!v) return; try { await B.setName(S.user, v, S.hid); S.user.name = v; toast('Perfil atualizado', '', 'ok'); render(); } catch (e) { toast('Erro', e.message, 'bad'); } },
  initBal: (f) => B.updateHousehold(S.hid, { initialBalance: parseMoney(f.v.value) * (f.v.value.includes('-') ? -1 : 1) }).then(() => toast('Saldo inicial salvo', '', 'ok')).catch((e) => toast('Erro', e.message, 'bad')),
  addCat: (f) => {
    const type = f.type.value, name = f.name.value.trim(), icon = f.icon.value.trim() || '⭐';
    if (!name) return;
    const c = JSON.parse(JSON.stringify(cats()));
    const n = c[type].filter((x) => x.id.startsWith('c_')).length;
    c[type].splice(c[type].length - 1, 0, { id: 'c_' + rid(), name, icon, color: EXTRA_COLORS[n % EXTRA_COLORS.length] });
    B.updateHousehold(S.hid, { categories: c }).then(() => toast('Categoria criada', `${icon} ${name}`, 'ok')).catch((e) => toast('Erro', e.message, 'bad'));
  },
};
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  forms[f.dataset.form]?.(f);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { S.f.q = e.target.value; renderLancList(); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.hh) { if (S.month !== curYM() && S._lastCur && S._lastCur !== curYM()) S.month = curYM(); S._lastCur = curYM(); render(); } });

boot();
