# EngLab IELTS & Docs

Tự học tiếng Anh nền tảng dành cho học viên Việt Nam ở mức IELTS 2.5–3.0. Bản Chặng 1 có 30 bài chi tiết, phòng tài liệu tự nhập, 44 âm IPA, flashcard SRS và kiểm tra bấm giờ.

## Tải về và sử dụng

**[Tải EngLab-IELTS-Pro-UI.zip](https://github.com/khoanguyenai27/Englab/raw/refs/heads/main/EngLab-IELTS-Pro-UI.zip)**

1. Nhấn liên kết tải ZIP ở trên và lưu về máy.
2. Giải nén toàn bộ tệp ZIP vào một thư mục.
3. Mở thư mục vừa giải nén, nhấp đúp **index.html** để mở ứng dụng bằng Chrome hoặc Edge.
4. Chọn **Khóa học 240 bài** để bắt đầu bài 001, hoặc **Ôn tập & Thi thử** để làm bài kiểm tra đầu vào.

Nếu trình duyệt mở trang xem tệp ZIP trên GitHub, nhấn **Download raw file** để tải về.

Ứng dụng chạy trực tiếp trên trình duyệt. Giữ các thư mục **css**, **js** và **assets** cạnh **index.html** sau khi giải nén. Chặng 2–8 sẽ hiển thị thông báo chờ nạp dữ liệu.

Bản Pro UI có chế độ sáng/tối, dashboard phiên học hôm nay và luồng học 4 bước. Trong bài học, dùng phím mũi tên để chuyển bước. Với flashcard, dùng Space để lật và phím 1, 2, 3 để tự đánh giá.

## Cách học

- Mỗi bài có bốn tab gồm lý thuyết, luyện tập, nghe và nói, từ vựng.
- Nhấn dấu **+** cạnh từ để thêm vào sổ thẻ, rồi ôn trong phòng **Ôn tập & Thi thử**.
- Dán văn bản vào **Phòng tài liệu** để tách câu, nghe và lưu từ mới.
- Nhấn **Xuất tiến độ (.json)** để sao lưu. Dùng **Nhập tiến độ** khi chuyển máy hoặc trình duyệt.
- Khi ghi âm, cho phép trình duyệt truy cập micro. Nhận dạng giọng nói và đọc tài liệu tự nhập phụ thuộc hỗ trợ của trình duyệt và giọng tiếng Anh trên thiết bị.

Bộ câu mẫu, nghe chép và IPA có âm thanh tổng hợp Anh–Anh đi kèm. Tiến độ và ghi chú được lưu trên trình duyệt đang sử dụng.

## Hướng dẫn và kiểm thử

Hướng dẫn chi tiết nằm trong [HUONG_DAN.txt](HUONG_DAN.txt).

Để kiểm tra mã nguồn với Python 3 và Node.js đã có trong PATH, chạy trong thư mục dự án

```sh
python kiem_thu.py
```

Bộ kiểm thử dữ liệu đã đạt 30/30 bài và 44/44 âm IPA. Bản Pro UI đã đạt 9/9 nhóm kiểm thử tương tác DOM riêng cho giao diện mới. Micro và dịch vụ giọng nói được mô phỏng trong bộ kiểm thử tương tác.
