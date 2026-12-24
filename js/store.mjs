// Nơi lưu dữ liệu. V0.1 lưu trên trình duyệt đang dùng.
// Khi gắn Firebase chỉ cần thay tệp này, giữ nguyên load() / save().
import { checkBackup } from './core.mjs';
const KEY = 'finance-v1';

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { return { data: null, error: 'Trình duyệt đang chặn bộ nhớ, dữ liệu sẽ mất khi đóng trang.' }; }
  if (!raw) return { data: null, error: '' };
  try {
    const data = JSON.parse(raw);
    const bad = checkBackup(data);
    if (!bad) return { data, error: '' };
    throw new Error(bad);
  } catch {
    // Giữ lại bản lỗi để còn cứu được, không ghi đè âm thầm.
    try { localStorage.setItem(KEY + '-loi', raw); } catch { /* bỏ qua */ }
    return { data: null, error: 'Dữ liệu đã lưu bị lỗi. Bản gốc được giữ ở khóa finance-v1-loi.' };
  }
}
export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}
/** Báo khi tab khác vừa lưu, để hai tab không ghi đè nhau. */
export const onOtherTab = (fn) => addEventListener('storage', (e) => { if (e.key === KEY) fn(); });
