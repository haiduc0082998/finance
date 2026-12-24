import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.mjs';
import { sampleData } from '../js/sample.mjs';
const T = '2026-12-24';

test('đọc số tiền kiểu Việt Nam, từ chối số mơ hồ', () => {
  assert.equal(C.parseMoney('1.500.000'), 1500000);
  assert.equal(C.parseMoney('1,500,000 đ'), 1500000);
  assert.equal(C.parseMoney('1500000'), 1500000);
  assert.equal(C.parseMoney(''), 0);
  for (const s of ['1.5', '12.34', 'abc', '1e6']) assert.ok(Number.isNaN(C.parseMoney(s)), s);
});
test('dữ liệu mẫu hợp lệ ở mọi ngày trong năm', () => {
  for (let i = 0; i < 366; i++) {
    const d = new Date(Date.UTC(2027, 0, 1) + i * 864e5).toISOString().slice(0, 10);
    assert.equal(C.checkBackup(sampleData(d)), '', d);
  }
});
test('dòng tiền nối liền các tháng và khớp số dư quỹ', () => {
  const d = sampleData(T); const r = C.cashflow(d, 2026);
  for (let i = 1; i < 12; i++) assert.equal(r[i].open, r[i - 1].close);
  assert.equal(r[11].close, C.sum(C.balances(d), (a) => a.balance));
  assert.equal(C.cashflow(d, 2027)[0].open, r[11].close);
});
test('công nợ dự án: thu một phần, quá hạn', () => {
  const d = sampleData(T); const s = C.projectSummary(d, d.projects[0], T);
  assert.deepEqual([s.planned, s.collected, s.left, s.late, s.unplanned], [300000000, 170000000, 130000000, 70000000, 0]);
  assert.equal(s.items[1].daysLate, 12); assert.equal(s.items[0].state, 'done');
});
test('đến hạn hôm nay chưa phải quá hạn', () => {
  const d = sampleData(T); d.installments[2].due = T;
  assert.equal(C.status(d, 'receivable', d.installments[2], T).state, 'open');
});
test('thực lĩnh = cộng − trừ', () => assert.equal(C.slipNet({ base: 15, allowance: 1, overtime: 2, bonus: 3, advance: 4, insurance: 1, tax: 1, other: 1 }), 14));
test('không cho thu quá số còn lại; sửa giao dịch không tự tính trùng', () => {
  const d = sampleData(T); const t = d.transactions.find((x) => x.id === 't3');
  assert.equal(C.checkTransaction(d, { ...t, amount: 120000000 }), '');
  assert.match(C.checkTransaction(d, { ...t, amount: 120000001 }), /vượt/);
  assert.match(C.checkTransaction(d, { ...t, id: 'moi', amount: 70000001 }), /vượt/);
});
test('không xóa thứ đang dùng', () => {
  const d = sampleData(T);
  assert.ok(C.whyNotDelete(d, 'installments', 'i1')); assert.equal(C.whyNotDelete(d, 'installments', 'i3'), '');
  assert.ok(C.whyNotDelete(d, 'projects', 'p3')); assert.ok(C.whyNotDelete(d, 'accounts', 'q1')); assert.ok(C.whyNotDelete(d, 'employees', 'e1'));
});
test('sao lưu hỏng bị từ chối', () => {
  assert.ok(C.checkBackup({})); assert.ok(C.checkBackup(null));
  const d = sampleData(T); d.projects[0].id = '"><img>'; assert.ok(C.checkBackup(d));
  const e = sampleData(T); e.transactions[0].amount = '5'; assert.ok(C.checkBackup(e));
});
test('CSV chặn công thức, giữ số âm', () => {
  assert.equal(C.toCSV([['=1+1', -5, 'a,"b"']]), '\ufeff\'=1+1,-5,"a,""b"""');
});

test('khoản lương được cất riêng, kể cả khoản ghi tay', () => {
  const d = sampleData(T); d.transactions.push({ id: 'x', category: 'Thưởng lương tháng 13', refKind: '' });
  const c = C.toCollections(d);
  assert.ok(c.salaryTx.t9 && c.salaryTx.x); assert.ok(!c.transactions.t9 && !c.transactions.x);
});
test('tách rồi ghép lại không mất dòng nào', () => {
  const d = sampleData(T); const c = C.toCollections(d); const back = C.fromCollections(c);
  assert.equal(C.checkBackup(back), ''); assert.deepEqual(C.diffCollections(c, C.toCollections(back)), []);
});
test('chỉ ghi dòng đã đổi; người không có quyền lương không xóa nhầm lương', () => {
  const d = sampleData(T); const base = C.toCollections(d);
  for (const k of C.PAY_COLS) delete base[k];
  const mine = C.fromCollections(base); mine.payables[0].note = 'mới';
  const ops = C.diffCollections(base, C.toCollections(mine));
  assert.deepEqual(ops.map((o) => [o.col, o.id]), [['payables', 'n1']]);
});
test('đổi danh mục sang lương thì chuyển bảng', () => {
  const d = sampleData(T); const base = C.toCollections(d); d.transactions.find((t) => t.id === 't4').category = 'Lương';
  const ops = C.diffCollections(base, C.toCollections(d));
  assert.deepEqual(ops.map((o) => [o.col, o.id, !!o.value]), [['transactions', 't4', false], ['salaryTx', 't4', true]]);
});
test('hai người cùng ghi một khoản thì hiện thanh toán thừa', () => {
  const d = sampleData(T); d.transactions.push({ ...d.transactions[0], id: 'trung' });
  const s = C.status(d, 'receivable', d.installments[0], T); assert.equal(s.state, 'over'); assert.equal(s.left, -120000000);
});
