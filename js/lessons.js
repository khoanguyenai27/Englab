"use strict";
window.STAGES = Array.from({length: 8}, (_, i) => window["STAGE_" + (i + 1)]);
window.LESSONS = window.STAGES.flat();
window.PLACEMENT = [
  [
    "Một bạn đang giới thiệu thói quen. Chọn câu đúng.",
    [
      "She reads at home.",
      "She read at home every day.",
      "She reading at home."
    ],
    0,
    "Với she và thói quen ở hiện tại, thêm -s vào read.",
    16
  ],
  [
    "Chọn từ có âm /ɪ/ ngắn.",
    [
      "sheep",
      "seat",
      "ship"
    ],
    2,
    "Ship /ʃɪp/ có âm /ɪ/. Sheep và seat có /iː/.",
    2
  ],
  [
    "Điền vào “We ___ two maps.”",
    [
      "has",
      "have",
      "having"
    ],
    1,
    "We đi với have khi nói điều mình có.",
    15
  ],
  [
    "Trong “My sister cooks rice”, từ nào cho biết việc làm?",
    [
      "sister",
      "rice",
      "cooks"
    ],
    2,
    "Cooks là việc chị ấy làm. Rice là thứ được nấu.",
    11
  ],
  [
    "Bạn vừa nhận tin “I am waiting outside.” Người gửi đang làm gì?",
    [
      "Đang chờ bên ngoài",
      "Đã về nhà",
      "Ngày nào cũng chờ"
    ],
    0,
    "Am waiting cho thấy việc đang diễn ra.",
    21
  ],
  [
    "Điền vào “Yesterday, Nam ___ the bus.”",
    [
      "takes",
      "took",
      "take"
    ],
    1,
    "Yesterday chỉ quá khứ. Take đổi thành took.",
    25
  ],
  [
    "Thông báo ghi “The room opens at nine.” Phòng mở cửa lúc nào?",
    [
      "Chín giờ",
      "Bây giờ",
      "Sau chín giờ"
    ],
    0,
    "At nine là đúng chín giờ. Opens diễn tả lịch mở cửa.",
    20
  ],
  [
    "Chọn lời hứa cho ngày mai.",
    [
      "I called you yesterday.",
      "I am calling now.",
      "I will call you tomorrow."
    ],
    2,
    "Will + call diễn đạt điều bạn hứa sẽ làm.",
    28
  ],
  [
    "Chọn câu hỏi về hôm qua.",
    [
      "Do you walk home?",
      "Did you walk home?",
      "Will you walk home?"
    ],
    1,
    "Did đặt thời gian ở quá khứ. Walk giữ nguyên.",
    26
  ],
  [
    "Điền vào “There are three ___ on the desk.”",
    [
      "books",
      "book",
      "a book"
    ],
    0,
    "Three báo hiệu nhiều hơn một. Book cần -s.",
    5
  ],
  [
    "Trong “Lan is tired”, tired cho biết điều gì?",
    [
      "Một đồ vật",
      "Tên người",
      "Lan cảm thấy thế nào"
    ],
    2,
    "Tired tả trạng thái mệt. Is nối Lan với trạng thái đó.",
    13
  ],
  [
    "Bạn thường đi bộ, nhưng lúc này đang ngồi. Chọn lời tả ngay lúc nói.",
    [
      "I usually walk.",
      "I am sitting down.",
      "I walked home."
    ],
    1,
    "Am sitting diễn tả điều đang xảy ra khi nói.",
    23
  ]
];
