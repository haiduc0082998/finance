// Lưu trên Firebase: mỗi dòng dữ liệu là một tài liệu Firestore, mọi máy tự cập nhật theo thời gian thực.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, writeBatch, serverTimestamp, setDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { firebaseConfig, OWNER_EMAILS } from './firebase-config.mjs';
import { toCollections, fromCollections, diffCollections, stable, PAY_COLS, OPEN_COLS } from './core.mjs';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let stops = []; let base = {}; let user = null; let pending = 0;
const stopAll = () => { stops.forEach((f) => f()); stops = []; base = {}; };

export const pendingWrites = () => pending;
export const signIn = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return signInWithPopup(auth, p); };
export const logout = () => signOut(auth);

/** fn(null) khi chưa đăng nhập; fn({email, role}) khi có người; role = '' nếu chưa được cấp quyền. */
export function watchUser(fn, onErr) {
  let stopRole = () => {};
  onAuthStateChanged(auth, (u) => {
    stopRole(); stopRole = () => {}; stopAll(); user = u;
    if (!u) return fn(null);
    const email = (u.email || '').toLowerCase();
    if (OWNER_EMAILS.includes(email)) return fn({ email, role: 'owner' });
    stopRole = onSnapshot(doc(db, 'users', email), (s) => { stopAll(); fn({ email, role: s.exists() ? s.data().role : '' }); }, onErr);
  });
}

/** Nghe mọi bảng mà vai trò này được đọc. Chỉ gọi onData khi đã có đủ các bảng. */
export function openData(canPay, onData, onErr) {
  stopAll();
  const cols = canPay ? [...OPEN_COLS, ...PAY_COLS] : OPEN_COLS;
  const got = {};
  stops = cols.map((c) => onSnapshot(collection(db, c), (snap) => {
    const m = {};
    snap.forEach((d) => { const { by, at, ...rest } = d.data(); m[d.id] = stable({ ...rest, id: d.id }); });
    got[c] = m;
    if (cols.every((x) => got[x])) { base = got; onData(fromCollections(base)); }
  }, onErr));
}
export const reload = () => fromCollections(base);

/** Chỉ ghi những dòng đã đổi so với bản mới nhất từ máy chủ. */
export async function saveCloud(data) {
  const ops = diffCollections(base, toCollections(data));
  const email = user.email.toLowerCase();
  pending++;
  try {
    for (let i = 0; i < ops.length; i += 400) {
      const b = writeBatch(db);
      for (const o of ops.slice(i, i + 400)) {
        const ref = doc(db, o.col, o.id);
        if (o.value) b.set(ref, { ...JSON.parse(o.value), by: email, at: serverTimestamp() }); else b.delete(ref);
      }
      await b.commit();
    }
  } finally { pending--; }
}

export const watchUsers = (fn, onErr) => { const s = onSnapshot(collection(db, 'users'), (q) => { const l = []; q.forEach((d) => l.push({ id: d.id, ...d.data() })); fn(l); }, onErr); stops.push(s); };
export const setUser = (email, role, name) => setDoc(doc(db, 'users', email), { role, name });
export const removeUser = (email) => deleteDoc(doc(db, 'users', email));
