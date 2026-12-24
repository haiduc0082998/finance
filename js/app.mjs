import * as C from './core.mjs';
import { load, save, onOtherTab } from './store.mjs';
import { sampleData } from './sample.mjs';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { fmt, fmtDate } = C;
const vnd = (n) => `${fmt(n)} ₫`;
const now = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const mm = (m) => `${m.slice(5)}/${m.slice(0, 4)}`;

let first = { error: '' };
let data = C.emptyData();
// mode: 'gate' (màn hình vào), 'demo' (dữ liệu mẫu trên máy này), 'cloud' (Firebase)
const me = { mode: 'gate', role: '', email: '' };
let cloud = null; let users = []; let gateMsg = 'Đang kết nối…';
const PAY_VIEWS = ['pay-01', 'pay-02'];
const pay = () => C.canPay(me.role);
/** Người đang dùng có được làm thao tác này không. firestore.rules kiểm tra lại trên máy chủ. */
function may(act, x = {}) {
  if (['new', 'edit', 'del', 'tx', 'settle', 'payroll'].includes(act)) {
    if (!C.canEdit(me.role)) return false;
    if ((act === 'payroll' || x.kind === 'salary' || ['payslips', 'employees', 'accounts'].includes(x.col)) && !pay()) return false;
    if (act === 'del' && x.col === 'projects' && !pay()) return false;
  }
  if (['blank', 'sample'].includes(act)) return me.mode === 'demo';
  if (act === 'backup') return pay();
  if (['restore', 'userAdd', 'userDel'].includes(act)) return me.role === 'owner';
  return true;
}
const ui = { year: now().slice(0, 4), month: now().slice(0, 7), q: '', type: '', from: '', to: '', project: '', open: new Set() };

const find = (col, id) => data[col].find((x) => x.id === id);
const nameOf = (col, id) => find(col, id)?.name || '';

const NAV = [
  ['', [['cong-no', 'Công nợ', 'Phải thu và phải trả']]],
  ['01_FIN_GENERAL INCOME & EXPENSE', [['tong-hop', 'Tổng hợp thu chi và dòng tiền', ''], ['thu-chi', 'Theo dõi thu chi tổng', '']]],
  ['02_FIN_PAYROLL MANAGER', [['pay-01', 'Kế hoạch và chi lương', 'PAY_01_PAYROLL PLANNING PAYMENT'], ['pay-02', 'Bảng lương chi tiết', 'PAY_02_EMPLOYEE PAYROLL DETAILS']]],
  ['03_FIN_PROJECT INCOME', [['proj-01', 'Đợt thu dự án', 'PROJ_FIN_01_PAYMENT & COLLECTION'], ['proj-02', 'Phải thu theo dự án', 'PROJ_FIN_02_PROJECT_RECEIVABLE']]],
  ['Thiết lập', [['danh-muc', 'Dự án, nhân viên, quỹ', ''], ['du-lieu', 'Sao lưu dữ liệu', ''], ['nguoi-dung', 'Người dùng và quyền', '']]],
];
const allowed = (id) => !(PAY_VIEWS.includes(id) && !pay()) && !(id === 'nguoi-dung' && !(me.role === 'owner' && me.mode === 'cloud')) && !(id === 'du-lieu' && !pay());
const route = () => { const r = location.hash.slice(1); return VIEWS[r] && allowed(r) ? r : 'tong-hop'; };

/* ---------- mảnh giao diện ---------- */
const btn = (act, label, x = {}, cls = '') => !may(act, x) ? '' : `<button type="button" class="btn ${cls}" data-act="${act}" ${Object.entries(x).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(label)}</button>`;
const top = (h, p, acts = '') => `<header class="top"><div><h1>${esc(h)}</h1><p>${esc(p)}</p></div><div class="acts">${acts}</div></header>`;
const sums = (l) => `<div class="sums">${l.map(([k, v, c]) => `<div><span>${esc(k)}</span><b class="${c || ''}">${vnd(v)}</b></div>`).join('')}</div>`;
const EXPORT = btn('csv', 'Tải CSV') + btn('copy', 'Chép sang Sheets');
/** cols: [tiêu đề, kiểu 'n' là số]. rows: {c:[html], cls}. */
const table = (cols, rows, empty) => rows.length ? `<div class="scroll"><table><thead><tr>${cols.map(([h, n]) => `<th class="${n || ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="${r.cls || ''}">${r.c.map((v, i) => `<td class="${cols[i][1] || ''}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="empty">${esc(empty)}</div>`;
const LABEL = { open: 'Chưa thanh toán', part: 'Còn một phần', done: 'Đã xong', over: 'Thanh toán thừa', late: 'Quá hạn' };
const stText = (s) => (s.state === 'late' ? `Quá hạn ${s.daysLate} ngày` : s.state === 'over' ? `Thừa ${fmt(-s.left)}` : LABEL[s.state]);
const st = (s) => `<span class="st ${s.state}">${stText(s)}</span>`;
const opts = (list, val, blank) => (blank == null ? '' : `<option value="">${esc(blank)}</option>`) + list.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('');
const named = (col) => data[col].map((x) => [x.id, x.name]);
const years = () => { const s = new Set([now().slice(0, 4), ui.year, ...data.transactions.map((t) => t.date.slice(0, 4))]); return [...s].sort().reverse().map((y) => [y, y]); };
const rowActs = (col, id, extra = '') => `${extra}${btn('edit', 'Sửa', { col, id }, 'sm')}${btn('del', 'Xóa', { col, id }, 'sm bad')}`;
const settleBtn = (kind, id, s) => (s.left > 0 ? btn('settle', { receivable: 'Ghi thu', payable: 'Ghi trả', salary: 'Ghi chi lương' }[kind], { kind, id }, 'sm main') : '');

function chart(rows) {
  const W = 900, H = 250, L = 62, B = 26, T = 12;
  const max = Math.max(1, ...rows.flatMap((r) => [r.thu, r.chi]));
  const p = 10 ** Math.floor(Math.log10(max)); const step = [0.25, 0.5, 1, 2, 2.5].map((k) => k * p).find((s) => max / s <= 5) || 2.5 * p;
  const topV = Math.ceil(max / step) * step; const y = (v) => T + (H - T - B) * (1 - v / topV);
  const short = (v) => (v >= 1e9 ? `${fmt(v / 1e9)} tỷ` : v >= 1e6 ? `${fmt(v / 1e6)} tr` : fmt(v));
  const cw = (W - L) / 12; const bw = 18;
  const bar = (x, v, c) => { if (!v) return ''; const h = Math.max(2, H - B - y(v)); const r = Math.min(4, h); const t = H - B - h; return `<path fill="${c}" d="M${x} ${H - B}V${t + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${H - B}z"/>`; };
  let g = ''; for (let v = 0; v <= topV + 1; v += step) g += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#dde3e8"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
  return `<div class="legend"><span><i style="background:var(--thu)"></i>Thu</span><span><i style="background:var(--chi)"></i>Chi</span></div><div class="chart"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Thu và chi theo tháng">${g}${rows.map((r, i) => { const x = L + i * cw; const m = x + cw / 2; const tip = `Tháng ${mm(r.month)}\nThu ${vnd(r.thu)}\nChi ${vnd(r.chi)}\nChênh lệch ${vnd(r.net)}`; return `<g class="m" tabindex="0" role="img" aria-label="${esc(tip)}" data-tip="${esc(tip)}"><rect class="hit" x="${x}" y="${T}" width="${cw}" height="${H - T}" fill="transparent"/>${bar(m - bw - 1, r.thu, 'var(--thu)')}${bar(m + 1, r.chi, 'var(--chi)')}<text x="${m}" y="${H - 8}" text-anchor="middle">T${i + 1}</text></g>`; }).join('')}</svg></div>`;
}

const obligations = (kind) => data[C.KINDS[kind].col].map((i) => ({ ...i, ...C.status(data, kind, i, now()) }));
const byDue = (a, b) => (a.left <= 0) - (b.left <= 0) || (a.due < b.due ? -1 : 1);

/* ---------- các bảng: trả về html và dữ liệu xuất ---------- */
const VIEWS = {
  'tong-hop'() {
    const rows = C.cashflow(data, ui.year); const bal = C.balances(data, now());
    const thu = C.sum(rows, (r) => r.thu), chi = C.sum(rows, (r) => r.chi);
    const cat = (type) => { const l = C.byCategory(data, ui.year, type); const tot = C.sum(l, (x) => x.amount); return table([['Danh mục'], ['Số tiền', 'n'], ['Tỉ lệ', 'n']], l.map((x) => ({ c: [esc(x.category), fmt(x.amount), `${(x.amount / tot * 100).toFixed(1).replace('.', ',')}%`] })), `Năm ${ui.year} chưa có khoản ${type}.`); };
    return {
      html: top('Tổng hợp thu chi và dòng tiền', `Năm ${ui.year}`, `<select aria-label="Năm" data-ui="year" style="width:auto">${opts(years(), ui.year)}</select>${EXPORT}`)
        + sums([['Số dư hiện tại', C.sum(bal, (a) => a.balance)], [`Tổng thu ${ui.year}`, thu], [`Tổng chi ${ui.year}`, chi], ['Chênh lệch', thu - chi]])
        + `<section class="card"><h3>Thu và chi theo tháng</h3>${chart(rows)}</section>`
        + `<section class="card"><h3>Dòng tiền từng tháng</h3>${table([['Tháng'], ['Đầu kỳ', 'n'], ['Thu', 'n'], ['Chi', 'n'], ['Chênh lệch', 'n'], ['Cuối kỳ', 'n']], [...rows.map((r) => ({ cls: r.month === now().slice(0, 7) ? 'now' : '', c: [mm(r.month), ...[r.open, r.thu, r.chi, r.net, r.close].map(fmt)] })), { cls: 'total', c: ['Cả năm', fmt(rows[0].open), fmt(thu), fmt(chi), fmt(thu - chi), fmt(rows[11].close)] }])}</section>`
        + `<div class="two"><section class="card"><h3>Thu theo danh mục</h3>${cat('thu')}</section><section class="card"><h3>Chi theo danh mục</h3>${cat('chi')}</section><section class="card"><h3>Số dư từng quỹ hôm nay</h3>${table([['Quỹ'], ['Số dư', 'n']], bal.map((a) => ({ c: [esc(a.name), fmt(a.balance)] })), 'Chưa có quỹ.')}</section></div>`,
      out: [['Tháng', 'Đầu kỳ', 'Thu', 'Chi', 'Chênh lệch', 'Cuối kỳ'], ...rows.map((r) => [mm(r.month), r.open, r.thu, r.chi, r.net, r.close])],
    };
  },
  'thu-chi'() {
    const q = ui.q.toLowerCase();
    const l = data.transactions.filter((t) => (!ui.type || t.type === ui.type) && (!ui.from || t.date >= ui.from) && (!ui.to || t.date <= ui.to) && (!ui.project || t.projectId === ui.project)
      && (!q || [t.category, t.party, t.note, nameOf('projects', t.projectId)].join(' ').toLowerCase().includes(q))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const thu = C.sum(l.filter((t) => t.type === 'thu'), (t) => t.amount), chi = C.sum(l.filter((t) => t.type === 'chi'), (t) => t.amount);
    return {
      html: top('Theo dõi thu chi tổng', `${l.length} giao dịch theo bộ lọc`, btn('tx', 'Thêm khoản thu', { type: 'thu' }, 'main') + btn('tx', 'Thêm khoản chi', { type: 'chi' }, 'main') + EXPORT)
        + sums([['Tổng thu', thu], ['Tổng chi', chi], ['Chênh lệch', thu - chi]])
        + `<section class="card"><div class="filters"><label>Tìm kiếm<input type="search" data-ui="q" value="${esc(ui.q)}" placeholder="Danh mục, đối tượng…"></label><label>Loại<select data-ui="type">${opts([['thu', 'Thu'], ['chi', 'Chi']], ui.type, 'Tất cả')}</select></label><label>Dự án<select data-ui="project">${opts(named('projects'), ui.project, 'Tất cả')}</select></label><label>Từ ngày<input type="date" data-ui="from" value="${esc(ui.from)}"></label><label>Đến ngày<input type="date" data-ui="to" value="${esc(ui.to)}"></label></div>`
        + table([['Ngày'], ['Nội dung'], ['Đối tượng'], ['Quỹ'], ['Thu', 'n'], ['Chi', 'n'], ['', 'do']], l.map((t) => ({ c: [fmtDate(t.date), `${esc(t.category)}<small>${esc([nameOf('projects', t.projectId), t.note].filter(Boolean).join(' · '))}</small>`, esc(t.party), esc(nameOf('accounts', t.accountId)), t.type === 'thu' ? fmt(t.amount) : '', t.type === 'chi' ? fmt(t.amount) : '', rowActs('transactions', t.id)] })), 'Không có giao dịch nào khớp bộ lọc.') + '</section>',
      out: [['Ngày', 'Loại', 'Danh mục', 'Đối tượng', 'Dự án', 'Quỹ', 'Số tiền', 'Ghi chú'], ...l.map((t) => [t.date, t.type === 'thu' ? 'Thu' : 'Chi', t.category, t.party, nameOf('projects', t.projectId), nameOf('accounts', t.accountId), t.amount, t.note])],
    };
  },
  'cong-no'() {
    const r = obligations('receivable').filter((x) => x.left !== 0).sort(byDue), p = obligations('payable').sort(byDue);
    const late = (l) => C.sum(l.filter((x) => x.state === 'late'), (x) => x.left); const open = (l) => C.sum(l, (x) => Math.max(0, x.left));
    const who = (i) => find('projects', i.projectId) || {};
    return {
      html: top('Công nợ', 'Khoản quá hạn nằm trên cùng', btn('new', 'Thêm khoản phải trả', { col: 'payables' }, 'main') + EXPORT)
        + sums([['Còn phải thu theo đợt', open(r)], ['Phải thu quá hạn', late(r), 'late'], ['Còn phải trả', open(p)], ['Phải trả quá hạn', late(p), 'late']])
        + `<section class="card"><h3>Phải thu từ khách</h3>${table([['Dự án'], ['Đợt thu'], ['Hạn'], ['Còn lại', 'n'], ['Tình trạng'], ['', 'do']], r.map((i) => ({ c: [`${esc(who(i).name)}<small>${esc(who(i).client)}</small>`, esc(i.name), fmtDate(i.due), fmt(i.left), st(i), settleBtn('receivable', i.id, i)] })), 'Không còn khoản phải thu.')}</section>`
        + `<section class="card"><h3>Phải trả nhà cung cấp</h3>${table([['Đối tượng'], ['Hạn'], ['Phải trả', 'n'], ['Đã trả', 'n'], ['Còn lại', 'n'], ['Tình trạng'], ['', 'do']], p.map((i) => ({ c: [`${esc(i.party)}<small>${esc([nameOf('projects', i.projectId), i.note].filter(Boolean).join(' · '))}</small>`, fmtDate(i.due), fmt(i.amount), fmt(i.paid), fmt(i.left), st(i), rowActs('payables', i.id, settleBtn('payable', i.id, i))] })), 'Chưa có khoản phải trả.')}</section>`,
      out: [['Loại', 'Đối tượng', 'Dự án', 'Nội dung', 'Hạn', 'Số tiền', 'Đã thanh toán', 'Còn lại', 'Tình trạng'], ...r.map((i) => ['Phải thu', who(i).client || '', who(i).name || '', i.name, i.due, i.amount, i.paid, i.left, stText(i)]), ...p.map((i) => ['Phải trả', i.party, nameOf('projects', i.projectId), i.note, i.due, i.amount, i.paid, i.left, stText(i)])],
    };
  },
  'pay-01'() {
    const l = obligations('salary').filter((p) => p.month === ui.month);
    return {
      html: top('Kế hoạch và chi lương', `PAY_01 · Kỳ lương ${mm(ui.month)}`, monthPick() + btn('payroll', 'Lập bảng lương tháng', {}, 'main') + EXPORT)
        + sums([['Tổng thực lĩnh', C.sum(l, (p) => p.amount)], ['Đã chi', C.sum(l, (p) => p.paid)], ['Còn phải chi', C.sum(l, (p) => p.left)]])
        + `<section class="card">${table([['Nhân viên'], ['Ngày dự kiến chi'], ['Thực lĩnh', 'n'], ['Đã chi', 'n'], ['Còn lại', 'n'], ['Tình trạng'], ['', 'do']], l.map((p) => ({ c: [`${esc(nameOf('employees', p.employeeId))}<small>${esc(find('employees', p.employeeId)?.title)}</small>`, fmtDate(p.due), fmt(p.amount), fmt(p.paid), fmt(p.left), st(p), settleBtn('salary', p.id, p)] })), 'Tháng này chưa có bảng lương. Bấm “Lập bảng lương tháng” để tạo cho mọi nhân viên.')}</section>`,
      out: [['Kỳ lương', 'Nhân viên', 'Ngày dự kiến chi', 'Thực lĩnh', 'Đã chi', 'Còn lại', 'Tình trạng'], ...l.map((p) => [mm(p.month), nameOf('employees', p.employeeId), p.due, p.amount, p.paid, p.left, stText(p)])],
    };
  },
  'pay-02'() {
    const l = data.payslips.filter((p) => p.month === ui.month); const keys = [...C.SLIP_PLUS, ...C.SLIP_MINUS];
    return {
      html: top('Bảng lương chi tiết', `PAY_02 · Kỳ lương ${mm(ui.month)}`, monthPick() + btn('new', 'Thêm một nhân viên', { col: 'payslips' }, 'main') + EXPORT)
        + `<section class="card">${table([['Nhân viên'], ...keys.map((k) => [SLIP[k], 'n']), ['Thực lĩnh', 'n'], ['', 'do']], l.length ? [...l.map((p) => ({ c: [`${esc(nameOf('employees', p.employeeId))}<small>${esc(p.note)}</small>`, ...keys.map((k) => fmt(p[k])), `<b>${fmt(C.slipNet(p))}</b>`, rowActs('payslips', p.id)] })), { cls: 'total', c: ['Tổng', ...keys.map((k) => fmt(C.sum(l, (p) => p[k]))), fmt(C.sum(l, C.slipNet)), ''] }] : [], 'Tháng này chưa có bảng lương. Vào “Kế hoạch và chi lương” để lập cho cả tháng.')}<p style="color:var(--soft);margin:12px 0 0">Thực lĩnh = lương cơ bản + phụ cấp + tăng ca + thưởng − tạm ứng − bảo hiểm − thuế − khấu trừ khác. Bảo hiểm và thuế nhập tay, app không tự tính.</p></section>`,
      out: [['Kỳ lương', 'Nhân viên', ...keys.map((k) => SLIP[k]), 'Thực lĩnh', 'Ghi chú'], ...l.map((p) => [mm(p.month), nameOf('employees', p.employeeId), ...keys.map((k) => p[k]), C.slipNet(p), p.note])],
    };
  },
  'proj-01'() {
    const l = obligations('receivable').filter((i) => !ui.project || i.projectId === ui.project).sort(byDue);
    return {
      html: top('Đợt thu dự án', 'PROJ_FIN_01 · Kế hoạch thanh toán và tiền đã thu', btn('new', 'Thêm đợt thu', { col: 'installments' }, 'main') + EXPORT)
        + sums([['Tổng các đợt', C.sum(l, (i) => i.amount)], ['Đã thu', C.sum(l, (i) => i.paid)], ['Còn phải thu', C.sum(l, (i) => i.left)]])
        + `<section class="card"><div class="filters"><label>Dự án<select data-ui="project">${opts(named('projects'), ui.project, 'Tất cả')}</select></label></div>${table([['Dự án'], ['Đợt thu'], ['Hạn'], ['Số tiền', 'n'], ['Đã thu', 'n'], ['Còn lại', 'n'], ['Tình trạng'], ['', 'do']], l.map((i) => ({ c: [esc(nameOf('projects', i.projectId)), `${esc(i.name)}<small>${esc(i.note)}</small>`, fmtDate(i.due), fmt(i.amount), fmt(i.paid), fmt(i.left), st(i), rowActs('installments', i.id, settleBtn('receivable', i.id, i))] })), 'Chưa có đợt thu nào.')}</section>`,
      out: [['Dự án', 'Khách hàng', 'Đợt thu', 'Hạn', 'Số tiền', 'Đã thu', 'Còn lại', 'Tình trạng', 'Ghi chú'], ...l.map((i) => [nameOf('projects', i.projectId), find('projects', i.projectId)?.client || '', i.name, i.due, i.amount, i.paid, i.left, stText(i), i.note])],
    };
  },
  'proj-02'() {
    const l = data.projects.map((p) => ({ p, s: C.projectSummary(data, p, now()) }));
    return {
      html: top('Phải thu theo dự án', 'PROJ_FIN_02 · Bấm vào dự án để xem từng đợt', btn('new', 'Thêm dự án', { col: 'projects' }, 'main') + EXPORT)
        + sums([['Tổng giá trị hợp đồng', C.sum(l, (x) => x.p.contract)], ['Đã thu', C.sum(l, (x) => x.s.collected)], ['Còn phải thu', C.sum(l, (x) => x.p.contract - x.s.collected)], ['Quá hạn', C.sum(l, (x) => x.s.late), 'late']])
        + `<section class="card">${l.map(({ p, s }) => `<details data-id="${esc(p.id)}" ${ui.open.has(p.id) ? 'open' : ''}><summary><span><b>${esc(p.name)}</b><small>${esc(p.client)}</small></span><span><small>Hợp đồng</small>${fmt(p.contract)}</span><span><small>Đã thu</small>${fmt(s.collected)}</span><span><small>Còn phải thu</small>${fmt(p.contract - s.collected)}</span><span class="${s.late ? 'late-t' : ''}"><small>Quá hạn</small>${fmt(s.late)}</span></summary>${s.unplanned ? `<p class="late-t">${s.unplanned > 0 ? `Còn ${vnd(s.unplanned)} trong hợp đồng chưa chia vào đợt thu nào.` : `Tổng các đợt đang vượt hợp đồng ${vnd(-s.unplanned)}.`}</p>` : ''}${table([['Đợt thu'], ['Hạn'], ['Số tiền', 'n'], ['Đã thu', 'n'], ['Còn lại', 'n'], ['Tình trạng'], ['', 'do']], s.items.map((i) => ({ c: [esc(i.name), fmtDate(i.due), fmt(i.amount), fmt(i.paid), fmt(i.left), st(i), settleBtn('receivable', i.id, i)] })), 'Chưa có đợt thu.')}<p>Đã chi cho dự án: <b>${vnd(s.spent)}</b> · Đã thu trừ đã chi: <b>${vnd(s.collected - s.spent)}</b></p>${btn('new', 'Thêm đợt thu', { col: 'installments', project: p.id }, 'sm')}</details>`).join('') || '<div class="empty">Chưa có dự án nào.</div>'}</section>`,
      out: [['Dự án', 'Khách hàng', 'Giá trị hợp đồng', 'Đã chia đợt', 'Đã thu', 'Còn phải thu', 'Quá hạn', 'Đã chi'], ...l.map(({ p, s }) => [p.name, p.client, p.contract, s.planned, s.collected, p.contract - s.collected, s.late, s.spent])],
    };
  },
  'danh-muc'() {
    const block = (col, title, cols, map) => `<section class="card"><header class="top"><h3>${title}</h3>${btn('new', 'Thêm', { col }, 'sm main')}</header>${table([...cols, ['', 'do']], data[col].map((x) => ({ c: [...map(x), rowActs(col, x.id)] })), 'Chưa có dòng nào.')}</section>`;
    return { html: top('Dự án, nhân viên, quỹ', 'Nhập ở đây trước, các bảng khác sẽ chọn từ danh sách này')
      + block('projects', 'Dự án', [['Tên'], ['Khách hàng'], ['Giá trị hợp đồng', 'n']], (x) => [esc(x.name), esc(x.client), fmt(x.contract)])
      + (!pay() ? '' : block('employees', 'Nhân viên', [['Tên'], ['Chức danh'], ['Lương cơ bản', 'n']], (x) => [esc(x.name), esc(x.title), fmt(x.base)]))
      + block('accounts', 'Quỹ và tài khoản', [['Tên'], ['Số dư ban đầu', 'n']], (x) => [esc(x.name), fmt(x.opening)]) };
  },
  'du-lieu'() {
    return { html: top('Sao lưu dữ liệu', me.mode === 'cloud' ? 'Dữ liệu lưu trên Firebase và tự đồng bộ. Bản sao lưu dùng khi cần phục hồi.' : 'Dữ liệu mẫu chỉ lưu trên trình duyệt này')
      + `<section class="card"><h3>Sao lưu và phục hồi</h3><p>Tệp sao lưu có cả lương. Cất ở nơi riêng tư, không đưa lên GitHub.</p><div class="acts">${btn('backup', 'Tải bản sao lưu', {}, 'main')}${btn('restore', 'Phục hồi từ tệp')}</div><input type="file" id="file" accept="application/json,.json" hidden></section>`
      + (me.mode !== 'demo' ? '' : `<section class="card"><h3>Làm lại từ đầu</h3><p>Hai nút này thay toàn bộ dữ liệu đang có.</p><div class="acts">${btn('blank', 'Xóa hết, bắt đầu trống', {}, 'bad')}${btn('sample', 'Nạp lại dữ liệu mẫu', {}, 'bad')}</div></section>`) };
  },
  'nguoi-dung'() {
    return { html: top('Người dùng và quyền', 'Thêm email Google của người cần vào app', btn('userAdd', 'Thêm người', {}, 'main'))
      + `<section class="card">${table([['Người dùng'], ['Vai trò'], ['', 'do']], [{ c: [`${esc(me.email)}<small>Bạn</small>`, C.ROLES.owner, ''] }, ...users.map((u) => ({ c: [`${esc(u.name || u.id)}<small>${esc(u.id)}</small>`, esc(C.ROLES[u.role] || u.role), btn('userAdd', 'Sửa', { id: u.id }, 'sm') + btn('userDel', 'Gỡ quyền', { id: u.id }, 'sm bad')] }))])}</section>`
      + `<section class="card"><h3>Từng vai trò làm được gì</h3>${table([['Vai trò'], ['Thu chi, công nợ, dự án'], ['Lương'], ['Quản lý người dùng']], [['Chủ sở hữu', 'Xem và sửa', 'Xem và sửa', 'Có'], ['Kế toán', 'Xem và sửa', 'Xem và sửa', 'Không'], ['Nhập thu chi', 'Xem và sửa', 'Không thấy', 'Không'], ['Chỉ xem', 'Xem', 'Không thấy', 'Không']].map((c) => ({ c })))}</section>` };
  },
};
const monthPick = () => `<input type="month" aria-label="Kỳ lương" data-ui="month" value="${esc(ui.month)}" style="width:auto">`;
const SLIP = { base: 'Lương cơ bản', allowance: 'Phụ cấp', overtime: 'Tăng ca', bonus: 'Thưởng', advance: 'Tạm ứng', insurance: 'Bảo hiểm', tax: 'Thuế TNCN', other: 'Khấu trừ khác' };

/* ---------- vẽ ---------- */
let view;
function gate() {
  document.body.classList.add('gate'); $('#nav').innerHTML = '';
  const noRole = me.email && !me.role;
  $('#main').innerHTML = `<section class="card door"><h1>Finance</h1><p>Thu chi, công nợ, lương và tiền thu dự án</p>${gateMsg ? `<p class="msg" role="status">${esc(gateMsg)}</p>` : ''}${noRole ? `<p>Tài khoản <b>${esc(me.email)}</b> chưa được cấp quyền. Hãy gửi email này cho chủ sở hữu để được thêm vào.</p>` : ''}<div class="acts">${me.email ? btn('logout', 'Đổi tài khoản', {}, 'main') : btn('login', 'Đăng nhập bằng Google', {}, 'main')}${btn('demo', 'Xem thử dữ liệu mẫu')}</div></section>`;
}
function render() {
  if (me.mode === 'gate') return gate();
  document.body.classList.remove('gate');
  const r = route(); view = VIEWS[r]();
  $('#nav').innerHTML = `<div class="brand">Finance</div><div class="ver">${me.mode === 'demo' ? 'Bản xem thử V0.2' : `${esc(me.email)}<br>${esc(C.ROLES[me.role])}`}</div>${NAV.map(([h, all]) => [h, all.filter(([id]) => allowed(id))]).filter(([, l]) => l.length).map(([h, l]) => `${h ? `<h2>${esc(h)}</h2>` : ''}${l.map(([id, t, s]) => `<a href="#${id}" ${id === r ? 'aria-current="page"' : ''}>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</a>`).join('')}`).join('')}<div class="who">${me.mode === 'demo' ? btn('leave', 'Đăng nhập dùng thật', {}, 'sm') : btn('logout', 'Đăng xuất', {}, 'sm')}</div>`;
  $('#main').innerHTML = (data.sample ? `<div class="note"><span>Đang xem <b>dữ liệu mẫu</b>, không phải số liệu thật.</span>${btn('blank', 'Xóa mẫu, nhập số liệu của tôi', {}, 'sm')}</div>` : '')
    + (me.mode === 'cloud' && !data.accounts.length ? `<div class="note"><span>Chưa có quỹ nào. ${pay() ? 'Hãy vào <a href="#danh-muc">Dự án, nhân viên, quỹ</a> để thêm quỹ trước khi ghi thu chi.' : 'Hãy nhờ kế toán thêm quỹ trước.'}</span></div>` : '')
    + (!pay() && ['tong-hop', 'thu-chi'].includes(r) ? '<div class="note"><span>Số liệu trên trang này <b>chưa gồm các khoản lương</b>, vì tài khoản của bạn không có quyền xem lương. Số dư vì vậy có thể cao hơn thực tế.</span></div>' : '') + view.html;
  const ch = $('.chart'); if (ch) ch.scrollLeft = +now().slice(5, 7) > 6 ? ch.scrollWidth : 0;
}
let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3500); }
function commit(msg) {
  if (me.mode === 'cloud') {
    const p = cloud.saveCloud(data); render(); toast(navigator.onLine ? 'Đang lưu…' : 'Đang mất mạng. Giữ trang mở, app sẽ lưu khi có mạng.');
    p.then(() => toast(msg), (e) => { console.error(e); data = cloud.reload(); render(); toast(e.code === 'permission-denied' ? 'Chưa lưu được: máy chủ từ chối. Kiểm tra quyền và luật Firestore.' : 'Chưa lưu được. Hãy kiểm tra mạng rồi thử lại.'); });
    return;
  }
  const ok = save(data); render(); toast(ok ? msg : 'Chưa lưu được: trình duyệt chặn hoặc hết bộ nhớ.');
}

/* ---------- biểu mẫu ---------- */
/** fields: {k, label, type: text|money|date|month|select, options, req, wide, neg}. onOk(giá trị) trả về câu lỗi hoặc ''. */
function form(title, desc, fields, val, onOk, okText = 'Lưu', live) {
  const d = $('#dlg');
  d.innerHTML = `<form novalidate><h2 id="dlgTitle">${esc(title)}</h2>${desc ? `<p>${esc(desc)}</p>` : ''}<div class="fields">${fields.map((f) => `<label class="${f.wide ? 'w' : ''}">${esc(f.label)}${f.type === 'select' ? `<select name="${f.k}">${opts(f.options, val[f.k], f.blank)}</select>` : `<input name="${f.k}" ${f.type === 'money' ? 'inputmode="numeric" autocomplete="off"' : ''} ${f.list ? 'list="dl"' : ''} type="${f.type === 'date' || f.type === 'month' ? f.type : 'text'}" maxlength="200" value="${esc(f.type === 'money' ? (val[f.k] == null ? '' : fmt(val[f.k])) : val[f.k])}">`}</label>`).join('')}${live ? '<div class="net" aria-live="polite"></div>' : ''}</div><datalist id="dl">${[...new Set(data.transactions.map((t) => t.category))].map((c) => `<option value="${esc(c)}">`).join('')}</datalist><div class="err" role="alert"></div><div class="acts">${`<button class="btn main">${esc(okText)}</button>`}${btn('close', 'Hủy')}</div></form>`;
  const el = d.firstChild;
  const read = () => { const v = {}; for (const f of fields) { const raw = el.elements[f.k].value.trim(); v[f.k] = f.type === 'money' ? C.parseMoney(raw) : raw; } return v; };
  const refresh = () => { if (live) el.querySelector('.net').textContent = live(read()); };
  el.addEventListener('input', refresh); refresh();
  el.addEventListener('focusout', (e) => { const f = fields.find((x) => x.k === e.target.name); if (f?.type === 'money' && e.target.value.trim()) { const n = C.parseMoney(e.target.value); if (!Number.isNaN(n)) e.target.value = fmt(n); } });
  el.addEventListener('submit', (e) => {
    e.preventDefault(); const v = read(); let err = '';
    for (const f of fields) {
      if (f.req && v[f.k] === '') err = `Hãy nhập “${f.label}”.`;
      else if (f.type === 'money' && Number.isNaN(v[f.k])) err = `“${f.label}” phải là số nguyên, ví dụ 1.500.000.`;
      else if (f.type === 'money' && !f.neg && v[f.k] < 0) err = `“${f.label}” không được âm.`;
      else if (f.type === 'date' && !C.validDate(v[f.k])) err = `“${f.label}” chưa đúng ngày.`;
      else if (f.type === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v[f.k])) err = `“${f.label}” chưa đúng, ví dụ 2026-12.`;
      if (err) { el.elements[f.k].focus(); break; }
    }
    err = err || onOk(v); if (err) { el.querySelector('.err').textContent = err; return; }
    d.close();
  });
  d.showModal();
}
const confirmBox = (title, desc, okText, fn) => form(title, desc, [], {}, () => { fn(); return ''; }, okText);

const F = {
  projects: { title: 'dự án', fields: () => [{ k: 'name', label: 'Tên dự án', req: 1, wide: 1 }, { k: 'client', label: 'Khách hàng' }, { k: 'contract', label: 'Giá trị hợp đồng (₫)', type: 'money' }] },
  employees: { title: 'nhân viên', fields: () => [{ k: 'name', label: 'Tên nhân viên', req: 1, wide: 1 }, { k: 'title', label: 'Chức danh' }, { k: 'base', label: 'Lương cơ bản (₫)', type: 'money' }] },
  accounts: { title: 'quỹ', fields: () => [{ k: 'name', label: 'Tên quỹ hoặc tài khoản', req: 1 }, { k: 'opening', label: 'Số dư ban đầu (₫)', type: 'money', neg: 1 }] },
  installments: { title: 'đợt thu', need: ['projects', 'dự án'], kind: 'receivable', fields: () => [{ k: 'projectId', label: 'Dự án', type: 'select', options: named('projects'), wide: 1 }, { k: 'name', label: 'Tên đợt', req: 1, wide: 1 }, { k: 'amount', label: 'Số tiền (₫)', type: 'money' }, { k: 'due', label: 'Hạn thu', type: 'date' }, { k: 'note', label: 'Ghi chú', wide: 1 }] },
  payables: { title: 'khoản phải trả', kind: 'payable', fields: () => [{ k: 'party', label: 'Trả cho ai', req: 1, wide: 1 }, { k: 'amount', label: 'Số tiền (₫)', type: 'money' }, { k: 'due', label: 'Hạn trả', type: 'date' }, { k: 'projectId', label: 'Dự án', type: 'select', options: named('projects'), blank: 'Không thuộc dự án', wide: 1 }, { k: 'note', label: 'Ghi chú', wide: 1 }] },
  payslips: { title: 'bảng lương', need: ['employees', 'nhân viên'], kind: 'salary', fields: () => [{ k: 'employeeId', label: 'Nhân viên', type: 'select', options: named('employees'), wide: 1 }, { k: 'month', label: 'Kỳ lương', type: 'month' }, { k: 'due', label: 'Ngày dự kiến chi', type: 'date' }, ...Object.entries(SLIP).map(([k, l]) => ({ k, label: `${l} (₫)`, type: 'money' })), { k: 'note', label: 'Ghi chú', wide: 1 }], live: (v) => { const n = C.slipNet(v); return Number.isNaN(n) ? '' : `Thực lĩnh: ${vnd(n)}`; } },
};

const STALE = 'Dòng này vừa được người khác sửa hoặc xóa. Hãy đóng và mở lại để xem bản mới.';
function editItem(col, id, preset = {}) {
  const f = F[col]; const old = id && find(col, id);
  if (f.need && !data[f.need[0]].length) return toast(`Hãy thêm ${f.need[1]} trước, trong mục “Dự án, nhân viên, quỹ”.`);
  const seen = old && JSON.stringify(old);
  const val = old ? { ...old } : { due: now(), month: ui.month, ...preset };
  form(`${old ? 'Sửa' : 'Thêm'} ${f.title}`, '', f.fields(), val, (v) => {
    const cur = old && find(col, id);
    if (old && JSON.stringify(cur) !== seen) return STALE;
    const next = { ...old, ...v, id: old ? old.id : uid() };
    if (col === 'payslips' && data.payslips.some((p) => p.id !== next.id && p.month === next.month && p.employeeId === next.employeeId)) return 'Nhân viên này đã có bảng lương trong tháng đó.';
    if (f.kind) {
      const amount = C.amountOf(f.kind, next); const paid = old ? C.settled(data, f.kind, old.id) : 0;
      if (amount < 0 || (col !== 'payslips' && amount === 0)) return col === 'payslips' ? 'Thực lĩnh đang bị âm, hãy kiểm tra các khoản trừ.' : 'Số tiền phải lớn hơn 0.';
      if (amount < paid) return `Đã thanh toán ${vnd(paid)}, không thể giảm xuống thấp hơn số đó.`;
      if (paid && (old.projectId !== next.projectId || old.employeeId !== next.employeeId)) return 'Khoản này đã có giao dịch nên không đổi được dự án hoặc nhân viên.';
    }
    if (cur) Object.assign(cur, next); else data[col].push(next);
    if (col === 'payslips') ui.month = next.month;
    commit('Đã lưu.'); return '';
  }, 'Lưu', f.live);
}

function editTx(t, title, desc) {
  if (!data.accounts.length) return toast('Hãy thêm quỹ hoặc tài khoản trước, trong mục “Dự án, nhân viên, quỹ”.');
  const linked = !!t.refKind; const seen = t.id && JSON.stringify(t);
  form(title, desc, [{ k: 'date', label: 'Ngày', type: 'date' }, { k: 'amount', label: 'Số tiền (₫)', type: 'money' }, { k: 'accountId', label: 'Quỹ', type: 'select', options: named('accounts') },
    ...(linked ? [] : [{ k: 'category', label: 'Danh mục', req: 1, list: 1 }, { k: 'party', label: 'Đối tượng' }, { k: 'projectId', label: 'Dự án', type: 'select', options: named('projects'), blank: 'Không thuộc dự án' }]),
    { k: 'note', label: 'Ghi chú', wide: 1 }], t, (v) => {
    const next = { projectId: '', party: '', note: '', refKind: '', refId: '', ...t, ...v, id: t.id || uid() };
    if (seen && JSON.stringify(find('transactions', t.id)) !== seen) return STALE;
    if (!pay() && C.isSalary(next)) return 'Tài khoản của bạn không có quyền ghi khoản lương.';
    const e = C.checkTransaction(data, next); if (e) return e;
    const i = data.transactions.findIndex((x) => x.id === next.id);
    if (i >= 0) data.transactions[i] = next; else data.transactions.push(next);
    commit('Đã ghi vào sổ thu chi.'); return '';
  });
}

function settle(kind, id) {
  const k = C.KINDS[kind], item = find(k.col, id), s = C.status(data, kind, item, now());
  const party = kind === 'receivable' ? find('projects', item.projectId)?.client : kind === 'payable' ? item.party : nameOf('employees', item.employeeId);
  const label = kind === 'receivable' ? `${nameOf('projects', item.projectId)} – ${item.name}` : kind === 'salary' ? `${party}, kỳ ${mm(item.month)}` : party;
  editTx({ date: now(), amount: s.left, accountId: data.accounts[0]?.id, type: k.type, category: k.category, party: party || '', projectId: item.projectId || '', note: kind === 'receivable' ? item.name : kind === 'salary' ? `Lương ${mm(item.month)}` : item.note, refKind: kind, refId: id },
    { receivable: 'Ghi thu', payable: 'Ghi trả', salary: 'Ghi chi lương' }[kind], `${label}. Còn lại ${vnd(s.left)}.`);
}

function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const replaceAll = (d, msg) => { data = d; ui.project = ''; ui.open.clear(); commit(msg); };

const goGate = (msg = '') => { me.mode = 'gate'; gateMsg = msg; data = C.emptyData(); if ($('#dlg').open) $('#dlg').close(); render(); };
const mode = { get: () => { try { return localStorage.getItem('finance-mode'); } catch { return null; } }, set: (v) => { try { v ? localStorage.setItem('finance-mode', v) : localStorage.removeItem('finance-mode'); } catch { /* bỏ qua */ } } };
const ROLE_OPTS = Object.entries(C.ROLES).filter(([k]) => k !== 'owner');

const ACT = {
  login: async () => {
    if (!cloud) return toast('Chưa tải được Firebase. Hãy kiểm tra mạng rồi tải lại trang.');
    try { await cloud.signIn(); } catch (e) {
      console.error(e);
      const m = { 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/popup-blocked': 'Trình duyệt chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.', 'auth/operation-not-allowed': 'Firebase chưa bật đăng nhập Google.', 'auth/configuration-not-found': 'Firebase chưa bật Authentication.', 'auth/unauthorized-domain': 'Tên miền này chưa có trong Authorized domains của Firebase.' }[e.code];
      if (m !== '') goGate(m || `Không đăng nhập được (${e.code || 'lỗi lạ'}).`);
    }
  },
  logout: () => { if (cloud.pendingWrites()) return toast('Đang lưu dở, hãy đợi xong rồi đăng xuất.'); cloud.logout(); },
  demo: () => { mode.set('demo'); startDemo(); },
  leave: () => { mode.set(''); location.reload(); },
  userAdd: (d) => { const u = users.find((x) => x.id === d.id); form(u ? 'Sửa quyền' : 'Thêm người', u ? u.id : 'Người này đăng nhập bằng đúng email Google đã thêm.', [...(u ? [] : [{ k: 'email', label: 'Email Google', req: 1, wide: 1 }]), { k: 'name', label: 'Tên' }, { k: 'role', label: 'Vai trò', type: 'select', options: ROLE_OPTS }], u || { role: 'xem' }, (v) => {
    const email = u ? u.id : v.email.toLowerCase();
    if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email)) return 'Email chưa đúng.';
    if (email === me.email) return 'Đây là tài khoản chủ sở hữu.';
    if (!u && users.some((x) => x.id === email)) return 'Email này đã có trong danh sách.';
    cloud.setUser(email, v.role, v.name).then(() => toast('Đã lưu quyền.'), () => toast('Chưa lưu được quyền. Kiểm tra luật Firestore.')); return '';
  }); },
  userDel: (d) => confirmBox('Gỡ quyền người này?', `${d.id} sẽ không vào được dữ liệu nữa. Số liệu đã nhập vẫn giữ nguyên.`, 'Gỡ quyền', () => { cloud.removeUser(d.id).then(() => toast('Đã gỡ quyền.'), () => toast('Chưa gỡ được. Hãy thử lại.')); }),
  close: () => $('#dlg').close(),
  new: (d) => editItem(d.col, null, d.project ? { projectId: d.project } : {}),
  edit: (d) => { if (d.col === 'transactions') editTx(find(d.col, d.id), 'Sửa giao dịch', ''); else editItem(d.col, d.id); },
  del: (d) => { const why = C.whyNotDelete(data, d.col, d.id); if (why) return toast(why); confirmBox('Xóa dòng này?', 'Không thể hoàn tác sau khi xóa.', 'Xóa', () => { const again = C.whyNotDelete(data, d.col, d.id); if (again) return toast(again); data[d.col] = data[d.col].filter((x) => x.id !== d.id); commit('Đã xóa.'); }); },
  tx: (d) => editTx({ date: now(), type: d.type, accountId: data.accounts[0]?.id }, d.type === 'thu' ? 'Thêm khoản thu' : 'Thêm khoản chi', ''),
  settle: (d) => settle(d.kind, d.id),
  payroll: () => {
    if (!data.employees.length) return toast('Hãy thêm nhân viên trước, trong mục “Dự án, nhân viên, quỹ”.');
    form('Lập bảng lương tháng', 'Tạo dòng lương cho mọi nhân viên chưa có trong tháng, lấy sẵn lương cơ bản.', [{ k: 'month', label: 'Kỳ lương', type: 'month' }, { k: 'due', label: 'Ngày dự kiến chi', type: 'date' }], { month: ui.month, due: now() }, (v) => {
      const add = data.employees.filter((e) => !data.payslips.some((p) => p.month === v.month && p.employeeId === e.id));
      if (!add.length) return 'Mọi nhân viên đã có bảng lương trong tháng này.';
      for (const e of add) data.payslips.push({ id: uid(), month: v.month, employeeId: e.id, due: v.due, note: '', ...Object.fromEntries(Object.keys(SLIP).map((k) => [k, 0])), base: e.base });
      ui.month = v.month; commit(`Đã tạo ${add.length} dòng lương.`); return '';
    }, 'Tạo');
  },
  csv: () => { download(`${route()}-${now()}.csv`, C.toCSV(view.out), 'text/csv;charset=utf-8'); toast('Đã tải CSV. Mở bằng Google Sheets hoặc nhập vào ClickUp.'); },
  copy: async () => { try { await navigator.clipboard.writeText(C.toTSV(view.out)); toast('Đã chép. Mở Google Sheets và dán vào ô A1.'); } catch { toast('Trình duyệt chặn sao chép. Hãy dùng “Tải CSV”.'); } },
  backup: () => download(`finance-sao-luu-${now()}.json`, JSON.stringify(data, null, 1), 'application/json'),
  restore: () => $('#file').click(),
  blank: () => confirmBox('Xóa toàn bộ dữ liệu?', 'App sẽ trống, chỉ còn hai quỹ Ngân hàng và Tiền mặt với số dư 0. Không thể hoàn tác nếu chưa sao lưu.', 'Xóa hết', () => replaceAll({ ...C.emptyData(), accounts: [{ id: uid(), name: 'Ngân hàng', opening: 0 }, { id: uid(), name: 'Tiền mặt', opening: 0 }] }, 'Đã xóa. Bắt đầu từ mục “Dự án, nhân viên, quỹ”.')),
  sample: () => confirmBox('Nạp lại dữ liệu mẫu?', 'Dữ liệu đang có sẽ bị thay. Không thể hoàn tác nếu chưa sao lưu.', 'Nạp mẫu', () => replaceAll({ ...sampleData(now()), sample: true }, 'Đã nạp dữ liệu mẫu.')),
};

/* ---------- sự kiện ---------- */
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && may(b.dataset.act, b.dataset)) ACT[b.dataset.act](b.dataset); });
document.addEventListener('input', (e) => { if (e.target.dataset.ui !== 'q') return; ui.q = e.target.value; const at = e.target.selectionStart; render(); const i = $('[data-ui=q]'); i.focus(); i.setSelectionRange(at, at); });
document.addEventListener('change', async (e) => {
  const k = e.target.dataset.ui;
  if (k && k !== 'q') { if (k === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) return render(); ui[k] = e.target.value; render(); $(`[data-ui=${k}]`)?.focus(); }
  if (e.target.id === 'file' && e.target.files[0]) {
    let d; try { d = JSON.parse(await e.target.files[0].text()); } catch { d = null; }
    e.target.value = ''; const bad = C.checkBackup(d); if (bad) return toast(bad);
    delete d.sample;
    confirmBox('Phục hồi bản sao lưu?', `Bản này có ${d.transactions.length} giao dịch và ${d.projects.length} dự án. Toàn bộ dữ liệu đang có${me.mode === 'cloud' ? ', của mọi người dùng,' : ''} sẽ bị thay.`, 'Phục hồi', () => replaceAll(d, 'Đã phục hồi.'));
  }
});
document.addEventListener('toggle', (e) => { const id = e.target.dataset?.id; if (id) ui.open[e.target.open ? 'add' : 'delete'](id); }, true);
const tip = (g, x, y) => { const t = $('#tip'); if (!g) { t.style.opacity = 0; return; } t.textContent = g.dataset.tip; t.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - t.offsetWidth - 8))}px`; t.style.top = `${Math.max(8, y - t.offsetHeight - 10)}px`; t.style.opacity = 1; };
document.addEventListener('pointermove', (e) => tip(e.target.closest?.('[data-tip]'), e.clientX, e.clientY));
document.addEventListener('focusin', (e) => { const g = e.target.closest('[data-tip]'); if (g) { const r = g.getBoundingClientRect(); tip(g, r.x, r.y + 40); } else tip(); });
$('#menuBtn').addEventListener('click', () => { const o = $('#nav').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); });
addEventListener('hashchange', () => { $('#nav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); render(); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); });
onOtherTab(() => { if (me.mode !== 'demo') return; const l = load(); if (l.data) { $('#dlg').close(); data = l.data; render(); toast('Đã cập nhật theo thay đổi ở tab khác.'); } });
addEventListener('beforeunload', (e) => { if (cloud?.pendingWrites()) e.preventDefault(); });

/* ---------- khởi động ---------- */
function startDemo() {
  first = load(); Object.assign(me, { mode: 'demo', role: 'owner', email: '' });
  data = first.data || { ...sampleData(now()), sample: true };
  render(); if (first.error) toast(first.error);
}
/** Vẽ lại khi có dữ liệu mới từ máy khác, giữ nguyên ô đang gõ. */
function refreshLive() {
  const a = document.activeElement; const k = a?.dataset?.ui; const pos = k === 'q' ? a.selectionStart : null;
  render();
  if (k) { const n = $(`[data-ui=${k}]`); n?.focus(); if (pos != null) n?.setSelectionRange(pos, pos); }
}
async function startCloud() {
  render();
  try { cloud = await import('./cloud.mjs'); } catch (e) { console.error(e); return goGate('Không tải được Firebase. Hãy kiểm tra mạng rồi tải lại trang.'); }
  const fail = (e) => { console.error(e); goGate(e.code === 'permission-denied' ? 'Máy chủ từ chối đọc dữ liệu. Chủ sở hữu cần dán firestore.rules vào Firebase rồi bấm Publish.' : e.code === 'not-found' || e.code === 'failed-precondition' ? 'Firebase chưa tạo Firestore Database.' : `Không đọc được dữ liệu (${e.code || 'lỗi lạ'}).`); };
  cloud.watchUser((u) => {
    if (me.mode === 'demo') return;
    Object.assign(me, { email: u?.email || '', role: C.ROLES[u?.role] ? u.role : '' }); users = [];
    if (!me.role) return goGate('');
    goGate('Đang tải dữ liệu…');
    cloud.openData(pay(), (d) => { me.mode = 'cloud'; data = d; refreshLive(); }, fail);
    if (me.role === 'owner') cloud.watchUsers((l) => { users = l; if (me.mode === 'cloud' && route() === 'nguoi-dung') render(); }, fail);
  }, fail);
}
if (mode.get() === 'demo') startDemo(); else startCloud();
