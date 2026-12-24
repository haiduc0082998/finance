// Phần tính toán thuần: không đụng tới giao diện hay nơi lưu, để kiểm thử được bằng node --test.
// Mọi số tiền là số nguyên VND. Ngày là chuỗi "YYYY-MM-DD".

export const KINDS = {
  receivable: { col: 'installments', type: 'thu', category: 'Thu dự án' },
  payable: { col: 'payables', type: 'chi', category: 'Trả nhà cung cấp' },
  salary: { col: 'payslips', type: 'chi', category: 'Lương' },
};

export const emptyData = () => ({
  version: 1, accounts: [], projects: [], installments: [], payables: [], employees: [], payslips: [], transactions: [],
});

export function parseMoney(text) {
  if (typeof text === 'number') return Number.isSafeInteger(text) ? text : NaN;
  let s = String(text ?? '').trim().replace(/\s|₫|đ|vnd/gi, '');
  if (s === '') return 0;
  // Dấu . hoặc , chỉ được dùng để ngăn cách hàng nghìn. "1.5" là không rõ nghĩa nên báo lỗi.
  if (!/^-?(\d+|\d{1,3}([.,]\d{3})+)$/.test(s)) return NaN;
  const n = Number(s.replace(/[.,]/g, ''));
  return Number.isSafeInteger(n) ? n : NaN;
}
export const fmt = (n) => new Intl.NumberFormat('vi-VN').format(n);
export const fmtDate = (d) => (d ? d.split('-').reverse().join('/') : '');
export const validDate = (d) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false;
  const t = new Date(d + 'T00:00:00Z');
  return !isNaN(t) && t.toISOString().slice(0, 10) === d;
};
export const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);

export const SLIP_PLUS = ['base', 'allowance', 'overtime', 'bonus'];
export const SLIP_MINUS = ['advance', 'insurance', 'tax', 'other'];
export const slipGross = (p) => sum(SLIP_PLUS, (k) => p[k] || 0);
export const slipDeduct = (p) => sum(SLIP_MINUS, (k) => p[k] || 0);
export const slipNet = (p) => slipGross(p) - slipDeduct(p);

export const amountOf = (kind, item) => (kind === 'salary' ? slipNet(item) : item.amount);

/** Tổng đã thu / đã chi cho một khoản, lấy từ sổ thu chi. exceptId: bỏ qua giao dịch đang sửa. */
export const settled = (data, kind, id, exceptId) =>
  sum(data.transactions.filter((t) => t.refKind === kind && t.refId === id && t.id !== exceptId), (t) => t.amount);

export function status(data, kind, item, today) {
  const amount = amountOf(kind, item);
  const paid = settled(data, kind, item.id);
  const left = amount - paid;
  let state = 'open';
  if (left < 0) state = 'over';
  else if (left === 0) state = 'done';
  else if (item.due && item.due < today) state = 'late';
  else if (paid > 0) state = 'part';
  const daysLate = state === 'late' ? Math.round((Date.parse(today) - Date.parse(item.due)) / 864e5) : 0;
  return { amount, paid, left, state, daysLate };
}

const signed = (t) => (t.type === 'thu' ? t.amount : -t.amount);

export function balances(data, upTo = '9999-12-31') {
  return data.accounts.map((a) => ({
    ...a,
    balance: a.opening + sum(data.transactions.filter((t) => t.accountId === a.id && t.date <= upTo), signed),
  }));
}

/** Dòng tiền 12 tháng: đầu kỳ + thu − chi = cuối kỳ. */
export function cashflow(data, year) {
  const before = data.transactions.filter((t) => t.date < `${year}-01-01`);
  let open = sum(data.accounts, (a) => a.opening) + sum(before, signed);
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    const tx = data.transactions.filter((t) => t.date.startsWith(month));
    const thu = sum(tx.filter((t) => t.type === 'thu'), (t) => t.amount);
    const chi = sum(tx.filter((t) => t.type === 'chi'), (t) => t.amount);
    const row = { month, open, thu, chi, net: thu - chi, close: open + thu - chi };
    open = row.close;
    return row;
  });
}

export function byCategory(data, year, type) {
  const m = new Map();
  for (const t of data.transactions) {
    if (t.type === type && t.date.startsWith(String(year))) m.set(t.category, (m.get(t.category) || 0) + t.amount);
  }
  return [...m].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
}

export function projectSummary(data, project, today) {
  const items = data.installments.filter((i) => i.projectId === project.id).map((i) => ({ ...i, ...status(data, 'receivable', i, today) }));
  const planned = sum(items, (i) => i.amount);
  const collected = sum(items, (i) => i.paid);
  return {
    items, planned, collected, left: planned - collected,
    late: sum(items.filter((i) => i.state === 'late'), (i) => i.left),
    unplanned: project.contract - planned,
    spent: sum(data.transactions.filter((t) => t.type === 'chi' && t.projectId === project.id), (t) => t.amount),
  };
}

/** Trả về câu báo lỗi, hoặc '' nếu giao dịch hợp lệ. */
export function checkTransaction(data, t) {
  if (!validDate(t.date)) return 'Ngày không hợp lệ.';
  if (!Number.isSafeInteger(t.amount) || t.amount <= 0) return 'Số tiền phải là số nguyên lớn hơn 0, ví dụ 1.500.000.';
  if (!data.accounts.some((a) => a.id === t.accountId)) return 'Hãy chọn quỹ hoặc tài khoản.';
  if (!t.category) return 'Hãy nhập danh mục.';
  if (t.refKind) {
    const item = data[KINDS[t.refKind].col].find((x) => x.id === t.refId);
    if (!item) return 'Khoản công nợ gốc không còn tồn tại.';
    const left = amountOf(t.refKind, item) - settled(data, t.refKind, t.refId, t.id);
    if (t.amount > left) return `Số tiền vượt phần còn lại (${fmt(left)} ₫).`;
  }
  return '';
}

/** Không cho xóa thứ đang được nơi khác dùng, để số liệu không bị lệch. */
export function whyNotDelete(data, col, id) {
  const has = (c, f) => data[c].some(f);
  const kind = Object.keys(KINDS).find((k) => KINDS[k].col === col);
  if (kind && has('transactions', (t) => t.refKind === kind && t.refId === id)) return 'Khoản này đã có giao dịch thu/chi. Hãy xóa các giao dịch đó trong sổ trước.';
  if (col === 'accounts' && has('transactions', (t) => t.accountId === id)) return 'Quỹ này đã có giao dịch.';
  if (col === 'projects' && (has('installments', (x) => x.projectId === id) || has('payables', (x) => x.projectId === id) || has('transactions', (x) => x.projectId === id))) return 'Dự án này đang có đợt thu, khoản phải trả hoặc giao dịch.';
  if (col === 'employees' && has('payslips', (x) => x.employeeId === id)) return 'Nhân viên này đã có bảng lương.';
  return '';
}

/** Kiểm tra tệp sao lưu trước khi thay toàn bộ dữ liệu. */
export function checkBackup(d) {
  const base = emptyData();
  if (!d || typeof d !== 'object' || d.version !== 1) return 'Tệp không phải bản sao lưu của app này.';
  const ids = {};
  for (const k of Object.keys(base)) {
    if (k === 'version') continue;
    if (!Array.isArray(d[k])) return `Tệp thiếu phần "${k}".`;
    if (d[k].some((x) => !x || typeof x.id !== 'string' || !/^[\w-]+$/.test(x.id))) return `Phần "${k}" có dòng sai mã.`;
    ids[k] = new Set(d[k].map((x) => x.id));
    if (ids[k].size !== d[k].length) return `Phần "${k}" có mã bị trùng.`;
  }
  const money = (v) => Number.isSafeInteger(v);
  if (d.accounts.some((a) => !money(a.opening)) || d.projects.some((p) => !money(p.contract)) || d.employees.some((e) => !money(e.base))) return 'Có số tiền không hợp lệ.';
  if (d.installments.some((i) => !money(i.amount) || !validDate(i.due) || !ids.projects.has(i.projectId))) return 'Có đợt thu không hợp lệ.';
  if (d.payables.some((i) => !money(i.amount) || !validDate(i.due) || (i.projectId && !ids.projects.has(i.projectId)))) return 'Có khoản phải trả không hợp lệ.';
  if (d.payslips.some((p) => !/^\d{4}-\d{2}$/.test(p.month) || !ids.employees.has(p.employeeId) || [...SLIP_PLUS, ...SLIP_MINUS].some((k) => !money(p[k])))) return 'Có bảng lương không hợp lệ.';
  for (const t of d.transactions) {
    if (!['thu', 'chi'].includes(t.type) || (t.refKind && !KINDS[t.refKind]) || (t.projectId && !ids.projects.has(t.projectId))) return 'Có giao dịch không hợp lệ.';
    const e = checkTransaction(d, t);
    if (e) return `Giao dịch ${t.date || ''}: ${e}`;
  }
  return '';
}

/** Bảng → CSV cho Google Sheets và ClickUp. Ô chữ bắt đầu bằng = + - @ được chặn để không thành công thức. */
const cell = (v) => {
  if (typeof v === 'number') return String(v);
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
};
export const toCSV = (rows) => '\ufeff' + rows.map((r) => r.map((v) => { const s = cell(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
export const toTSV = (rows) => rows.map((r) => r.map((v) => cell(v).replace(/[\t\n\r]+/g, ' ')).join('\t')).join('\n');

/* ---------- tách dữ liệu thành các bảng trên Firestore ---------- */
export const OPEN_COLS = ['accounts', 'projects', 'installments', 'payables', 'transactions'];
export const PAY_COLS = ['employees', 'payslips', 'salaryTx'];
/** Khoản lương được cất riêng để người không có quyền xem lương không đọc được, kể cả khoản ghi tay. */
export const isSalary = (t) => t.refKind === 'salary' || /lương|luong/i.test(String(t.category).normalize('NFC'));
/** JSON có thứ tự khóa cố định để so sánh hai bản. */
export const stable = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))));

export function toCollections(data) {
  const src = { ...data, transactions: data.transactions.filter((t) => !isSalary(t)), salaryTx: data.transactions.filter(isSalary) };
  return Object.fromEntries([...OPEN_COLS, ...PAY_COLS].map((c) => [c, Object.fromEntries(src[c].map((x) => [x.id, stable(x)]))]));
}
export function fromCollections(cols) {
  const list = (c) => Object.values(cols[c] || {}).map((v) => JSON.parse(v));
  const d = emptyData();
  for (const c of [...OPEN_COLS, ...PAY_COLS]) if (c !== 'salaryTx' && c !== 'transactions') d[c] = list(c);
  d.transactions = [...list('transactions'), ...list('salaryTx')];
  const name = (x) => x.name || x.month || '';
  for (const c of ['accounts', 'projects', 'employees']) d[c].sort((a, b) => name(a).localeCompare(name(b), 'vi'));
  for (const c of ['installments', 'payables']) d[c].sort((a, b) => (a.due < b.due ? -1 : 1));
  return d;
}
/** Danh sách thay đổi giữa bản máy chủ và bản mới. Bỏ qua bảng mà máy này chưa được đọc. */
export function diffCollections(base, next) {
  const ops = [];
  for (const col of Object.keys(next)) {
    const old = base[col];
    if (!old) { for (const id of Object.keys(next[col])) ops.push({ col, id, value: next[col][id] }); continue; }
    for (const id of Object.keys(next[col])) if (old[id] !== next[col][id]) ops.push({ col, id, value: next[col][id] });
    for (const id of Object.keys(old)) if (!(id in next[col])) ops.push({ col, id, value: null });
  }
  return ops;
}

/* ---------- vai trò ---------- */
export const ROLES = { owner: 'Chủ sở hữu', ketoan: 'Kế toán', thuchi: 'Nhập thu chi', xem: 'Chỉ xem' };
export const canPay = (r) => r === 'owner' || r === 'ketoan';
export const canEdit = (r) => canPay(r) || r === 'thuchi';
