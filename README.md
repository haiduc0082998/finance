# Finance

Web quản lý thu chi, công nợ, lương và tiền thu dự án. HTML/CSS/JS thuần, không cần cài gói.

**Bản hiện tại: V0.2 (nghiệm thu).** Đăng nhập Google, phân quyền, dữ liệu đồng bộ qua Firebase `finance-b5abd`. Nút “Xem thử dữ liệu mẫu” chạy riêng trên máy người xem, không đụng dữ liệu thật.

- Yêu cầu: [docs/YEU-CAU.md](docs/YEU-CAU.md)
- Phiếu nghiệm thu: [docs/NGHIEM-THU.md](docs/NGHIEM-THU.md)

## Mở trang

Trang: https://haiduc0082998.github.io/finance/ (GitHub Pages, nhánh `main`, thư mục `/ (root)`). Mỗi lần đẩy code lên `main`, trang tự cập nhật sau khoảng vài phút.

Chạy trên máy: `python3 -m http.server`, rồi mở http://localhost:8000 (mở thẳng `index.html` sẽ không chạy).

## Cài Firebase một lần

1. Authentication → Sign-in method → bật **Google**.
2. Firestore Database → Create database → `asia-southeast1` → Production mode.
3. Firestore Database → Rules → xóa hết, dán toàn bộ `firestore.rules` → **Publish**. Làm lại mỗi khi tệp này đổi.
4. Authentication → Settings → Authorized domains → có `haiduc0082998.github.io`.

Chủ sở hữu khai báo ở hai nơi, phải giống nhau: `isOwner()` trong `firestore.rules` và `OWNER_EMAILS` trong `js/firebase-config.mjs`.

## Vai trò

| Vai trò | Thu chi, công nợ, dự án | Lương | Người dùng |
|---|---|---|---|
| Chủ sở hữu | Xem, sửa | Xem, sửa | Quản lý |
| Kế toán | Xem, sửa | Xem, sửa | Không |
| Nhập thu chi | Xem, sửa | Không thấy | Không |
| Chỉ xem | Xem | Không thấy | Không |

Khoản lương nằm ở bảng riêng `salaryTx`. Người không có quyền lương thấy tổng chưa gồm lương, và app báo rõ điều đó.
Chỉ chủ sở hữu và kế toán được sửa quỹ, xóa dự án và tải bản sao lưu.

## Quy trình

Yêu cầu → Code → Đẩy lên GitHub → Khách nghiệm thu → Khách gửi đánh giá → sửa và lặp lại.

## Cấu trúc

- `js/core.mjs`: công thức và kiểm tra số liệu
- `js/cloud.mjs`, `js/firebase-config.mjs`: đăng nhập và đồng bộ Firebase
- `js/store.mjs`: nơi lưu của bản xem thử
- `firestore.rules`: luật phân quyền trên máy chủ
- `js/app.mjs`: giao diện
- `js/sample.mjs`: dữ liệu mẫu, tên và số tiền đều bịa
- `tests/`: chạy `node --test tests/*.test.mjs`

## Lưu ý

Repo này công khai. **Không đưa số liệu, tên nhân viên, lương hay bản sao lưu thật lên đây.**
