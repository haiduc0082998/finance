// Dữ liệu MẪU để nghiệm thu. Tên và số tiền đều là bịa, không phải số liệu thật.
import { emptyData } from './core.mjs';

export function sampleData(today) {
  const day = (n) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
  const m0 = today.slice(0, 7);
  const m1 = new Date(Date.UTC(+m0.slice(0, 4), +m0.slice(5) - 2, 1)).toISOString().slice(0, 7);
  const d = emptyData();
  d.accounts = [{ id: 'q1', name: 'Ngân hàng', opening: 200000000 }, { id: 'q2', name: 'Tiền mặt', opening: 20000000 }];
  d.projects = [
    { id: 'p1', name: 'Dự án mẫu A', client: 'Khách mẫu 1', contract: 300000000 },
    { id: 'p2', name: 'Dự án mẫu B', client: 'Khách mẫu 2', contract: 180000000 },
    { id: 'p3', name: 'Dự án mẫu C', client: 'Khách mẫu 3', contract: 90000000 },
  ];
  const inst = (id, projectId, name, amount, due) => d.installments.push({ id, projectId, name, amount, due, note: '' });
  inst('i1', 'p1', 'Đợt 1 – Ký hợp đồng', 120000000, day(-70)); inst('i2', 'p1', 'Đợt 2 – Duyệt bản vẽ', 120000000, day(-12)); inst('i3', 'p1', 'Đợt 3 – Bàn giao', 60000000, day(30));
  inst('i4', 'p2', 'Đợt 1 – Ký hợp đồng', 90000000, day(-40)); inst('i5', 'p2', 'Đợt 2 – Bàn giao', 90000000, day(9)); inst('i6', 'p3', 'Đợt 1 – Ký hợp đồng', 45000000, day(4));
  d.payables = [
    { id: 'n1', party: 'Nhà cung cấp mẫu X', amount: 35000000, due: day(-5), projectId: 'p1', note: 'Vật tư' },
    { id: 'n2', party: 'Nhà cung cấp mẫu Y', amount: 12000000, due: day(12), projectId: 'p2', note: 'In ấn' },
  ];
  d.employees = [
    { id: 'e1', name: 'Nhân viên mẫu 1', title: 'Quản lý dự án', base: 20000000 },
    { id: 'e2', name: 'Nhân viên mẫu 2', title: 'Thiết kế', base: 15000000 },
    { id: 'e3', name: 'Nhân viên mẫu 3', title: 'Thiết kế', base: 13000000 },
  ];
  const slip = (id, month, employeeId, base, x, due) => d.payslips.push({ id, month, employeeId, base, allowance: 1000000, overtime: 0, bonus: 0, advance: 0, insurance: 0, tax: 0, other: 0, due, note: '', ...x });
  slip('l1', m1, 'e1', 20000000, {}, m0 + '-05'); slip('l2', m1, 'e2', 15000000, { overtime: 800000 }, m0 + '-05'); slip('l3', m1, 'e3', 13000000, {}, m0 + '-05');
  slip('l4', m0, 'e1', 20000000, { bonus: 3000000 }, day(12)); slip('l5', m0, 'e2', 15000000, { advance: 4000000 }, day(12)); slip('l6', m0, 'e3', 13000000, {}, day(12));
  const tx = (id, date, type, amount, category, x = {}) => d.transactions.push({ id, date, type, amount, category, accountId: 'q1', projectId: '', party: '', note: '', refKind: '', refId: '', ...x });
  tx('t1', day(-68), 'thu', 120000000, 'Thu dự án', { projectId: 'p1', party: 'Khách mẫu 1', refKind: 'receivable', refId: 'i1' });
  tx('t2', day(-38), 'thu', 90000000, 'Thu dự án', { projectId: 'p2', party: 'Khách mẫu 2', refKind: 'receivable', refId: 'i4' });
  tx('t3', day(-8), 'thu', 50000000, 'Thu dự án', { projectId: 'p1', party: 'Khách mẫu 1', refKind: 'receivable', refId: 'i2' });
  tx('t4', day(-45), 'chi', 18000000, 'Thuê văn phòng'); tx('t5', day(-15), 'chi', 18000000, 'Thuê văn phòng');
  tx('t6', day(-30), 'chi', 2400000, 'Vận chuyển', { accountId: 'q2', projectId: 'p1' }); tx('t7', day(-3), 'chi', 850000, 'Văn phòng phẩm', { accountId: 'q2' });
  tx('t8', day(-4), 'chi', 15000000, 'Trả nhà cung cấp', { projectId: 'p1', party: 'Nhà cung cấp mẫu X', refKind: 'payable', refId: 'n1' });
  const paid = m0 + '-05' <= today ? m0 + '-05' : today;
  tx('t9', paid, 'chi', 21000000, 'Lương', { party: 'Nhân viên mẫu 1', refKind: 'salary', refId: 'l1' }); tx('t10', paid, 'chi', 16800000, 'Lương', { party: 'Nhân viên mẫu 2', refKind: 'salary', refId: 'l2' });
  tx('t11', paid, 'chi', 7000000, 'Lương', { party: 'Nhân viên mẫu 3', refKind: 'salary', refId: 'l3' });
  return d;
}
