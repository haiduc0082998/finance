# Finance

Web quản lý thu chi, công nợ, lương và tiền thu dự án. HTML/CSS/JS thuần, không cần cài gói.

**Bản hiện tại: V0.1 (nghiệm thu).** Dữ liệu lưu trên trình duyệt đang dùng, chưa có đăng nhập và chưa đồng bộ giữa các máy. Dữ liệu mở sẵn là dữ liệu mẫu.

- Yêu cầu: [docs/YEU-CAU.md](docs/YEU-CAU.md)
- Phiếu nghiệm thu: [docs/NGHIEM-THU.md](docs/NGHIEM-THU.md)

## Mở trang

Trang: https://haiduc0082998.github.io/finance/ (GitHub Pages, nhánh `main`, thư mục `/ (root)`). Mỗi lần đẩy code lên `main`, trang tự cập nhật sau khoảng vài phút.

Chạy trên máy: `python3 -m http.server`, rồi mở http://localhost:8000 (mở thẳng `index.html` sẽ không chạy).

## Quy trình

Yêu cầu → Code → Đẩy lên GitHub → Khách nghiệm thu → Khách gửi đánh giá → sửa và lặp lại.

## Cấu trúc

- `js/core.mjs`: công thức và kiểm tra số liệu
- `js/store.mjs`: nơi lưu (sẽ thay bằng Firebase)
- `js/app.mjs`: giao diện
- `js/sample.mjs`: dữ liệu mẫu, tên và số tiền đều bịa
- `tests/`: chạy `node --test tests/*.test.mjs`

## Lưu ý

Repo này công khai. **Không đưa số liệu, tên nhân viên, lương hay bản sao lưu thật lên đây.**
