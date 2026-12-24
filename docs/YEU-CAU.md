# Yêu cầu – Finance

Nhận ngày 24/12/2026.

## Chức năng chính

1. Quản lý thu chi, công nợ
2. Lương bổng
3. Finance

| Mã | Bảng | Trang trong app | V0.1 |
|---|---|---|---|
| 3.1 | **01_FIN_GENERAL INCOME & EXPENSE** | | |
| 3.1.1 | Tổng hợp thu chi và dòng tiền | Tổng hợp thu chi và dòng tiền | Có |
| 3.1.2 | Theo dõi thu chi tổng | Theo dõi thu chi tổng | Có |
| 3.2 | **02_FIN_PAYROLL MANAGER** | | |
| 3.2.1 | PAY_01_PAYROLL PLANNING PAYMENT | Kế hoạch và chi lương | Có |
| 3.2.2 | PAY_02_EMPLOYEE PAYROLL DETAILS | Bảng lương chi tiết | Có |
| 3.3 | **03_FIN_PROJECT INCOME** | | |
| 3.3.1 | PROJ_FIN_01_PAYMENT & COLLECTION | Đợt thu dự án | Có |
| 3.3.2 | PROJ_FIN_02_PROJECT_RECEIVABLE | Phải thu theo dự án | Có, chờ khách bổ sung nội dung |
| – | Dùng cùng ClickUp và Google Sheets | Tải CSV, Chép sang Sheets | Một phần: chỉ xuất ra, chưa nối tự động |

## Đã thêm ở V0.2

- Đăng nhập Google, bốn vai trò, lương chỉ hiện với chủ sở hữu và kế toán (cần khách xác nhận cách chia vai trò).
- Dữ liệu đồng bộ giữa các máy.

## Cách tính đang dùng (cần khách xác nhận)

- Mọi khoản thu, trả, chi lương đều ghi vào một sổ thu chi chung. Các bảng khác tính từ sổ này.
- Cuối kỳ = đầu kỳ + thu − chi. Cuối kỳ tháng này là đầu kỳ tháng sau.
- Còn phải thu của dự án = giá trị hợp đồng − đã thu.
- Quá hạn = đã qua ngày đến hạn mà còn tiền chưa thu hoặc chưa trả. Đúng ngày hạn chưa tính là quá hạn.
- Thực lĩnh = lương cơ bản + phụ cấp + tăng ca + thưởng − tạm ứng − bảo hiểm − thuế TNCN − khấu trừ khác. Bảo hiểm và thuế nhập tay.
- Tạm ứng ở bảng lương chỉ trừ vào thực lĩnh. Lúc đưa tiền tạm ứng phải ghi một khoản chi riêng trong sổ thu chi.

## Chưa làm

- Nối tự động với ClickUp và Google Sheets (chờ khách chốt chiều đồng bộ).
- Nhập dữ liệu có sẵn từ Google Sheets.
