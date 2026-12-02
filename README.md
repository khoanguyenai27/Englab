# EngLab IELTS & Docs

Tự học tiếng Anh nền tảng dành cho học viên Việt Nam ở mức IELTS 2.5–3.0. Bản hiện tại có 240 bài chi tiết, phòng tài liệu tự nhập, 44 âm IPA, flashcard SRS và kiểm tra bấm giờ.

## Tải về và sử dụng

**[Tải EngLab-IELTS-Full-240.zip](https://github.com/khoanguyenai27/Englab/raw/refs/heads/main/EngLab-IELTS-Full-240.zip)**

1. Nhấn liên kết tải ZIP ở trên và lưu về máy.
2. Giải nén toàn bộ tệp ZIP vào một thư mục.
3. Mở thư mục vừa giải nén, nhấp đúp **index.html** để mở ứng dụng bằng Chrome hoặc Edge.
4. Chọn **Khóa học 240 bài** để bắt đầu bài 001, hoặc **Ôn tập & kiểm tra** để làm bài đầu vào.

Nếu trình duyệt mở trang xem tệp ZIP trên GitHub, nhấn **Download raw file** để tải về.

Ứng dụng chạy trực tiếp trên trình duyệt. Giữ các thư mục **css**, **js** và **assets** cạnh **index.html** sau khi giải nén. Cả tám chặng đều có bài học. Các mức band dùng để định hướng lộ trình.

Bản Pro UI có chế độ sáng/tối, dashboard phiên học hôm nay và luồng học 4 bước. Trong bài học, dùng phím mũi tên để chuyển bước. Với flashcard, dùng Space để lật và phím 1, 2, 3 để tự đánh giá.

## Cách học

- Mỗi bài có bốn tab gồm lý thuyết, luyện tập, nghe và nói, từ vựng.
- Nhấn dấu **+** cạnh từ để thêm vào sổ thẻ, rồi ôn trong mục **Ôn tập & kiểm tra**.
- Dán văn bản vào **Đọc tài liệu** để tách câu, nghe và lưu từ mới.
- Nhấn **Xuất tiến độ (.json)** để sao lưu. Dùng **Nhập tiến độ** khi chuyển máy hoặc trình duyệt.
- Khi ghi âm, cho phép trình duyệt truy cập micro. Nhận dạng giọng nói và đọc tài liệu tự nhập phụ thuộc hỗ trợ của trình duyệt và giọng tiếng Anh trên thiết bị.

Bộ câu mẫu, nghe chép và IPA có âm thanh tổng hợp Anh–Anh đi kèm. Tiến độ và ghi chú được lưu trên trình duyệt đang sử dụng.

## Hướng dẫn và kiểm thử

Hướng dẫn chi tiết nằm trong [HUONG_DAN.txt](HUONG_DAN.txt).

Để kiểm tra mã nguồn với Python 3 và Node.js đã có trong PATH, chạy trong thư mục dự án

```sh
python kiem_thu.py
```

Bộ kiểm thử dữ liệu xác nhận đủ 240 bài và 44 âm IPA. Kiểm thử DOM chạy các bước học, đường dẫn MP3 và câu đọc Web Speech, bài điền, ghép cụm, nghe bản đồ và đọc hiểu. Micro và dịch vụ giọng nói được mô phỏng trong bộ kiểm thử tương tác.

## Bốn chặng nâng cao

| Chặng | Bài | Mức định hướng | Nội dung |
| --- | --- | --- | --- |
| 5 | 121–150 | 4.5–5.0 | Cụm từ về giáo dục, môi trường, công nghệ, sức khỏe, kinh tế và đô thị hóa |
| 6 | 151–180 | 5.0–5.5 | Nghe từ khóa, nhận ra bẫy đổi ý, điền biểu mẫu và nghe bản đồ |
| 7 | 181–210 | 5.5–6.0 | Đọc lướt, quét chi tiết, phân biệt các đáp án đánh giá thông tin hoặc ý kiến và ghép tiêu đề |
| 8 | 211–240 | 6.0–6.5+ | Đảo ngữ, mệnh đề phân từ, văn phong học thuật và mười bài đọc tổng hợp tự biên soạn |

Ở bước **Luyện tập** của bài 151–240, chọn **Bài luyện IELTS**. Bài nghe có thể mở lời thoại sau khi nộp. Các bài đọc có đoạn văn tiếng Anh và bản dịch có thể mở khi cần.

## Sinh lại nội dung và kiểm thử 240 bài

Chạy các script sau với Python 3 để sinh lại nội dung và cập nhật tiêu đề, mục tiêu của bài 001–120.

```sh
python scripts/sinh_bai_031_120.py
python scripts/bien_tap_001_120.py
python scripts/sinh_bai_121_240.py
python kiem_thu.py
```

Bài 031–240 sử dụng giọng tiếng Anh trên trình duyệt. Chọn hoặc cài giọng tiếng Anh trong hệ điều hành khi cần. Tốc độ và nút lặp câu áp dụng cho cả Web Speech.

Để kiểm thử tương tác bằng DOM mô phỏng, cài jsdom trong môi trường phát triển rồi chạy

```sh
npm install --no-save --package-lock=false jsdom@26.1.0
python kiem_thu.py --tuong-tac
```
