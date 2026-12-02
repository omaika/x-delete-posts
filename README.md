# x-delete-posts

Script chạy trong Console trình duyệt để xóa hàng loạt bài đăng, trả lời và hủy repost trên X (Twitter) của chính bạn.

## Cách dùng
1. Đăng nhập x.com, mở trang hồ sơ của bạn (`x.com/<tên_người_dùng>`). Tab **Replies** để xóa trả lời, tab **Posts** để xóa bài đăng.
2. Mở DevTools > Console, dán nội dung `xoa-bai-dang-x.js`, nhấn Enter.
3. Dừng: gõ `window.__stopXDelete = true`.

## Tùy chọn (đầu file)
- `excludeIds`: danh sách ID (hoặc URL) bài cần giữ lại.
- `keepPinned`: giữ bài đã ghim.
- `dryRun`: chỉ đếm, không xóa.

## Lưu ý
Xóa là vĩnh viễn. Hãy tải archive dữ liệu từ X trước nếu muốn giữ bản sao. Giao diện X thay đổi thường xuyên nên selector có thể cần cập nhật.
