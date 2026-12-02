"""Sinh bài 031–120 từ giáo án đã biên soạn. Chạy python scripts/sinh_bai_031_120.py."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
RECORDS = ['Một căn phòng sáng và yên tĩnh|The room ~ is ~ bright and quiet.|Căn phòng sáng và yên tĩnh.|Dùng is để nối căn '
 'phòng với đặc điểm; hai từ miêu tả nối bằng and.|The room bright and quiet.|I can study here after work.|Tôi có '
 'thể học ở đây sau giờ làm.|room,quiet,study',
 'Tính từ đứng trước tên đồ vật|We ~ need ~ a comfortable chair.|Chúng tôi cần một chiếc ghế thoải mái.|Khi đặc '
 'điểm đi cùng đồ vật, đặt comfortable trước chair; a đứng trước cả cụm.|We need a chair comfortable.|The old '
 'chair hurts my back.|Chiếc ghế cũ làm lưng tôi đau.|need,comfortable,chair',
 'Phân biệt người thấy chán và việc gây chán|The students ~ are ~ bored with the long talk.|Các học viên thấy '
 'chán bài nói dài.|Bored tả cảm giác của người; boring tả thứ gây cảm giác ấy.|The students are boring with the '
 'long talk.|The speaker repeats the same point.|Người nói lặp lại cùng một ý.|student,bored,talk',
 'Mô tả cách làm việc bằng trạng từ|Mai ~ speaks ~ clearly during the presentation.|Mai nói rõ ràng trong bài '
 'thuyết trình.|Clearly cho biết Mai nói như thế nào; thêm ly vào clear để miêu tả cách nói.|Mai speaks clear '
 'during the presentation.|Everyone can follow her main idea.|Mọi người có thể theo được ý chính của cô '
 'ấy.|speak,clearly,presentation',
 'Cẩn thận với good và well|My brother ~ cooks ~ very well.|Anh trai tôi nấu ăn rất giỏi.|Good thường tả người '
 'hoặc vật; well cho biết một việc được làm tốt ra sao.|My brother cooks very good.|His vegetable soup tastes '
 'good.|Món súp rau của anh ấy có vị ngon.|cook,well,soup',
 'Đặt mức độ trước từ miêu tả|The instructions ~ are ~ quite simple.|Các hướng dẫn khá đơn giản.|Quite đứng trước '
 'simple để giảm mức khẳng định; very simple nhấn mạnh mức đơn giản hơn.|The instructions are simple quite.|New '
 'users can follow each step.|Người mới có thể làm theo từng bước.|instruction,simple,user',
 'At đi với một giờ cụ thể|The workshop ~ begins ~ at half past eight.|Buổi thực hành bắt đầu lúc tám giờ '
 'rưỡi.|Dùng at trước giờ cụ thể; half past eight nghĩa là tám giờ ba mươi.|The workshop begins in half past '
 'eight.|Please arrive ten minutes early.|Vui lòng đến sớm mười phút.|workshop,begin,early',
 'On đi với ngày và thứ|Our team ~ meets ~ on Friday morning.|Nhóm chúng tôi gặp nhau vào sáng thứ Sáu.|Khi có '
 'một ngày cụ thể như Friday morning, dùng on trước cả cụm.|Our team meets at Friday morning.|We discuss the '
 'weekly plan.|Chúng tôi trao đổi kế hoạch trong tuần.|team,meet,plan',
 'In đi với tháng và năm|The new course ~ starts ~ in September.|Khóa học mới bắt đầu vào tháng Chín.|Dùng in cho '
 'tháng, năm hoặc mùa; September là tháng chứ chưa phải một ngày cụ thể.|The new course starts on '
 'September.|Registration opens in August.|Việc đăng ký mở vào tháng Tám.|course,start,registration',
 'Phân biệt at và in khi nói nơi chốn|Lan ~ waits ~ at the bus stop.|Lan đợi ở trạm xe buýt.|At xem trạm xe là '
 'điểm hẹn; in thường nhấn mạnh ở bên trong một không gian.|Lan waits on the bus stop.|Her brother is in the '
 'waiting room.|Anh trai cô ấy đang ở trong phòng chờ.|wait,stop,brother',
 'Dùng between và next to để chỉ đường|The pharmacy ~ is ~ between the bank and the cafe.|Hiệu thuốc nằm giữa '
 'ngân hàng và quán cà phê.|Between cần hai mốc nối bằng and; next to chỉ sát bên một mốc.|The pharmacy is '
 'between the bank to the cafe.|The bank is next to the station.|Ngân hàng nằm cạnh nhà ga.|pharmacy,bank,station',
 'Phân biệt đi đến và ở tại|We ~ walk ~ to the museum after lunch.|Chúng tôi đi bộ đến bảo tàng sau bữa trưa.|To '
 'chỉ đích đến của chuyển động; at dùng khi đã ở tại điểm đó.|We walk at the museum after lunch.|Our guide is '
 'waiting at the entrance.|Hướng dẫn viên đang chờ ở lối vào.|walk,museum,entrance',
 'So sánh hai đồ vật với đuôi er|This bag ~ is ~ lighter than my old bag.|Chiếc túi này nhẹ hơn chiếc túi cũ của '
 'tôi.|Với light, thêm er thành lighter; than giới thiệu vật dùng để so sánh.|This bag is more lighter than my '
 'old bag.|It is easier to carry on the train.|Nó dễ mang lên tàu hơn.|bag,lighter,carry',
 'So sánh với more và tính từ dài|Online lessons ~ are ~ more convenient than evening classes.|Các buổi học trực '
 'tuyến tiện hơn các lớp buổi tối.|Convenient có nhiều nhịp nên dùng more convenient; giữ than trước đối tượng so '
 'sánh.|Online lessons are convenienter than evening classes.|Students can join from home.|Học viên có thể tham '
 'gia từ nhà.|lesson,convenient,class',
 'Nhận diện better và worse|The new timetable ~ is ~ better than the old one.|Thời khóa biểu mới tốt hơn thời '
 'khóa biểu cũ.|Good đổi thành better khi so sánh; bad đổi thành worse; tránh thêm more trước hai từ này.|The new '
 'timetable is more better than the old one.|There is more time for lunch.|Có nhiều thời gian ăn trưa '
 'hơn.|timetable,better,time',
 'Chọn tốt nhất trong cả nhóm|This route ~ is ~ the shortest way to school.|Tuyến đường này là đường ngắn nhất '
 'đến trường.|So một lựa chọn với cả nhóm thì dùng the shortest; the báo hiệu lựa chọn đứng đầu về độ ngắn.|This '
 'route is the most shortest way to school.|It takes only fifteen minutes.|Đi đường này chỉ mất mười lăm '
 'phút.|route,shortest,school',
 'Dùng as để nói hai mức bằng nhau|The blue line ~ is ~ as long as the red line.|Đường màu xanh dài bằng đường '
 'màu đỏ.|Giữ as ở cả trước và sau long; cách này nói hai độ dài bằng nhau.|The blue line is as longer as the red '
 'line.|Both lines measure ten centimetres.|Cả hai đường đều dài mười xăng-ti-mét.|blue,line,long',
 'Mô tả khác biệt về số lượng|The city ~ has ~ fewer parks than the town.|Thành phố có ít công viên hơn thị '
 'trấn.|Parks đếm được từng cái nên dùng fewer; với lượng nước hoặc tiền dùng less.|The city has less parks than '
 'the town.|Residents want more green spaces.|Cư dân muốn thêm không gian xanh.|city,park,resident',
 'Can diễn đạt khả năng hiện tại|My sister ~ can explain ~ the chart clearly.|Em gái tôi có thể giải thích biểu '
 'đồ rõ ràng.|Sau can dùng nguyên từ explain; khả năng thuộc hiện tại và không thêm s theo sister.|My sister can '
 'explains the chart clearly.|She practises with a simple graph.|Cô ấy luyện tập với một đồ thị đơn '
 'giản.|explain,chart,graph',
 'Could kể khả năng ngày trước|I ~ could swim ~ when I was six.|Tôi đã biết bơi khi sáu tuổi.|Could nói khả năng '
 'trong một giai đoạn đã qua; swim đứng nguyên sau could.|I could swam when I was six.|My father taught me at the '
 'local pool.|Bố đã dạy tôi ở bể bơi địa phương.|swim,father,pool',
 'Nhờ giúp lịch sự bằng could|You ~ could check ~ my answer before class.|Bạn có thể kiểm tra câu trả lời của tôi '
 'trước giờ học.|You could check là một gợi ý nhẹ; khi hỏi nhờ trực tiếp, đảo thành Could you check my '
 'answer?|You could to check my answer before class.|Could you explain the last step?|Bạn có thể giải thích bước '
 'cuối không?|check,answer,step',
 'Should để khuyên một việc nên làm|You ~ should review ~ these words tonight.|Bạn nên ôn những từ này tối '
 'nay.|Should thể hiện lời khuyên; review giữ nguyên vì should đã đứng phía trước.|You should reviews these words '
 'tonight.|A short review can help you remember.|Một lượt ôn ngắn có thể giúp bạn nhớ.|review,word,remember',
 'Must cho quy định bắt buộc|Visitors ~ must wear ~ a badge inside the building.|Khách phải đeo thẻ bên trong tòa '
 'nhà.|Must wear diễn đạt nghĩa vụ trong quy định; giữ wear nguyên dạng sau must.|Visitors must wearing a badge '
 'inside the building.|The receptionist provides a visitor badge.|Lễ tân cung cấp thẻ '
 'khách.|visitor,wear,building',
 'Must not và do not have to|You ~ must not park ~ near the emergency exit.|Bạn không được đỗ xe gần cửa thoát '
 'hiểm.|Must not là cấm làm; do not have to chỉ rằng không bắt buộc làm.|You do not have to park near the '
 'emergency exit.|You do not have to pay on Sundays.|Bạn không phải trả phí vào các Chủ nhật.|park,emergency,exit',
 'Have to khi hoàn cảnh đòi hỏi|She ~ has to finish ~ the report today.|Cô ấy phải hoàn thành báo cáo hôm '
 'nay.|Với she ở hiện tại, have to đổi thành has to; finish sau to giữ nguyên.|She have to finish the report '
 'today.|The manager needs it tomorrow morning.|Quản lý cần nó sáng mai.|finish,report,manager',
 'Might khi chưa chắc chắn|The train ~ might arrive ~ late because of the rain.|Tàu có thể đến muộn vì trời '
 'mưa.|Might báo một khả năng chưa chắc; arrive không thêm s sau might.|The train might arrives late because of '
 'the rain.|We should check the departure board.|Chúng ta nên kiểm tra bảng giờ khởi hành.|train,arrive,rain',
 'Mô tả biểu đồ tăng|The number of students ~ rises ~ from forty to sixty.|Số học viên tăng từ bốn mươi lên sáu '
 'mươi.|From nêu điểm đầu và to nêu điểm cuối; the number là một con số nên dùng rises.|The number of students '
 'rise from forty to sixty.|The chart covers two school years.|Biểu đồ bao quát hai năm học.|number,rise,student',
 'Mô tả mức giảm|Bus use ~ falls ~ by ten percent in June.|Việc sử dụng xe buýt giảm mười phần trăm trong tháng '
 'Sáu.|By nêu mức chênh lệch; to nêu giá trị cuối; falls by ten percent khác falls to ten percent.|Bus use falls '
 'to ten percent in June.|Fewer commuters travel during the holiday.|Ít người đi làm di chuyển hơn trong kỳ '
 'nghỉ.|fall,percent,commuter',
 'So sánh hai cột trong biểu đồ|Group A ~ spends ~ more time reading than Group B.|Nhóm A dành nhiều thời gian '
 'đọc hơn nhóm B.|Spends time reading diễn đạt dành thời gian đọc; more time than so lượng thời gian của hai '
 'nhóm.|Group A spends more time to read than Group B.|Group B watches more television.|Nhóm B xem tivi nhiều '
 'hơn.|group,spend,reading',
 'Tóm tắt một biểu đồ đơn giản|Overall, bus travel ~ is ~ the most popular choice.|Nhìn chung, đi xe buýt là lựa '
 'chọn phổ biến nhất.|Overall mở một nhận xét bao quát; the most popular chọn một phương tiện nổi bật giữa nhiều '
 'lựa chọn.|Overall, bus travel is most popular choice.|It accounts for half of all journeys.|Nó chiếm một nửa '
 'tổng số chuyến đi.|travel,popular,choice',
 'Who nối người với việc họ làm|The teacher who lives nearby ~ runs ~ our reading club.|Giáo viên sống gần đây '
 'điều hành câu lạc bộ đọc của chúng tôi.|Who lives nearby giúp xác định giáo viên nào; runs mới là việc chính '
 'của cả câu.|The teacher who live nearby runs our reading club.|She opens the club every Saturday.|Cô ấy mở câu '
 'lạc bộ mỗi thứ Bảy.|teacher,reading,club',
 'Which mô tả một đồ vật|The book which I borrowed ~ explains ~ basic economics.|Cuốn sách tôi đã mượn giải thích '
 'kinh tế học cơ bản.|Which I borrowed chỉ cuốn sách cụ thể; bỏ cuốn sách khỏi ý nhỏ để tránh lặp it.|The book '
 'which I borrowed it explains basic economics.|Its examples are easy to follow.|Các ví dụ trong sách dễ theo '
 'dõi.|book,explain,example',
 'That thay cho người hoặc vật cần xác định|The course that starts tomorrow ~ includes ~ speaking practice.|Khóa '
 'học bắt đầu ngày mai có phần luyện nói.|That starts tomorrow giúp chọn đúng khóa học; starts đi với một '
 'course.|The course that start tomorrow includes speaking practice.|There are twelve learners in the group.|Có '
 'mười hai người học trong nhóm.|course,start,practice',
 'Where gắn thông tin với địa điểm|The library where I study ~ closes ~ at six.|Thư viện nơi tôi học đóng cửa lúc '
 'sáu giờ.|Where thay cho ý ở nơi đó; tránh chèn thêm there sau study.|The library where I study there closes at '
 'six.|I usually leave before the staff.|Tôi thường rời đi trước nhân viên.|library,study,staff',
 'Whose cho biết đồ vật thuộc về ai|The student whose bag is missing ~ needs ~ some help.|Học viên có túi bị mất '
 'cần được giúp đỡ.|Whose đứng ngay trước bag để nối học viên với chiếc túi của người ấy.|The student who bag is '
 'missing needs some help.|Her keys are inside the bag.|Chìa khóa của cô ấy ở trong túi.|student,bag,help',
 'Không lặp người sau who|The nurse who helped my father ~ works ~ at this hospital.|Y tá đã giúp bố tôi làm việc '
 'tại bệnh viện này.|Who đã thay cho người làm helped; tránh thêm she ngay sau who.|The nurse who she helped my '
 'father works at this hospital.|My father remembers her kind words.|Bố tôi nhớ những lời tử tế của cô '
 'ấy.|father,work,word',
 'Bỏ that khi người ấy nhận hành động|The tickets I booked yesterday ~ are ~ in my email.|Những chiếc vé tôi đặt '
 'hôm qua nằm trong email.|Trong I booked the tickets, tickets nhận việc đặt nên có thể bỏ that trước I.|The '
 'tickets I booked them yesterday are in my email.|Please print them before the trip.|Vui lòng in chúng trước '
 'chuyến đi.|ticket,book,trip',
 'Dấu phẩy cho thông tin thêm về người|Mai, who speaks English well, ~ helps ~ new visitors.|Mai, người nói tiếng '
 'Anh giỏi, giúp các vị khách mới.|Tên Mai đã xác định người; thông tin thêm đặt giữa hai dấu phẩy và dùng '
 'who.|Mai, that speaks English well, helps new visitors.|She welcomes them at the front desk.|Cô ấy đón họ ở '
 'quầy lễ tân.|speak,help,visitor',
 'Which bổ sung thông tin về vật|Our museum, which opened last year, ~ attracts ~ many students.|Bảo tàng của '
 'chúng tôi, mở cửa năm ngoái, thu hút nhiều học viên.|Thông tin thêm về bảo tàng đặt trong hai dấu phẩy; dùng '
 'which trong dạng câu này.|Our museum, that opened last year, attracts many students.|The science room is '
 'especially popular.|Phòng khoa học đặc biệt được yêu thích.|museum,year,student',
 'Đọc câu dài bằng cách tìm việc chính|The guide who met us at the station ~ carries ~ a blue folder.|Hướng dẫn '
 'viên đón chúng tôi ở nhà ga mang một tập hồ sơ xanh.|Tạm che who met us at the station; khung còn lại là The '
 'guide carries a blue folder.|The guide who met us at the station carry a blue folder.|The folder contains our '
 'travel plan.|Tập hồ sơ chứa kế hoạch chuyến đi của chúng tôi.|guide,station,plan',
 'Rút gọn phần người đang làm việc|Students waiting outside ~ can enter ~ the classroom now.|Các học viên đang '
 'chờ bên ngoài có thể vào lớp ngay.|Students who are waiting đổi thành students waiting; chỉ bỏ who are khi phần '
 'còn lại mô tả cùng những người ấy.|Students waited outside can enter the classroom now.|The teacher has opened '
 'the door.|Giáo viên đã mở cửa.|student,wait,classroom',
 'Rút gọn phần đồ vật được làm|The forms sent yesterday ~ need ~ your signature.|Các mẫu đơn được gửi hôm qua cần '
 'chữ ký của bạn.|Forms which were sent đổi thành forms sent; sent cho thấy các mẫu đơn nhận hành động gửi.|The '
 'forms sending yesterday need your signature.|Please sign each page at the bottom.|Vui lòng ký ở cuối từng '
 'trang.|form,send,page',
 'Bị động hiện tại cho một quy trình|The rooms ~ are cleaned ~ every morning.|Các phòng được dọn mỗi sáng.|Đưa '
 'thứ được dọn lên trước; rooms có nhiều nên dùng are cleaned.|The rooms is cleaned every morning.|The staff '
 'start work at seven.|Nhân viên bắt đầu làm lúc bảy giờ.|room,clean,staff',
 'Bị động quá khứ cho việc đã xong|The bridge ~ was built ~ in 1998.|Cây cầu được xây vào năm 1998.|Bridge nhận '
 'việc xây; thời điểm 1998 đã qua nên dùng was built.|The bridge was build in 1998.|It connects the village to '
 'the town.|Nó nối ngôi làng với thị trấn.|bridge,build,town',
 'Bị động khi việc đang diễn ra|The road ~ is being repaired ~ near the station.|Con đường đang được sửa gần nhà '
 'ga.|Is being repaired vừa giữ ý đang diễn ra vừa cho biết con đường nhận việc sửa.|The road is repairing near '
 'the station.|Drivers must use a different route.|Người lái xe phải dùng tuyến đường khác.|road,repair,route',
 'Bị động khi việc vừa hoàn tất|The results ~ have been published ~ on the college website.|Các kết quả đã được '
 'công bố trên website trường.|Have been published nối kết quả hiện có với việc công bố đã xong; results có nhiều '
 'nên dùng have.|The results has been published on the college website.|Students can check their scores '
 'online.|Học viên có thể kiểm tra điểm trực tuyến.|result,publish,website',
 'Bị động cho kế hoạch tương lai|The new library ~ will be opened ~ next month.|Thư viện mới sẽ được mở cửa vào '
 'tháng sau.|Sau will cần be rồi opened để cho thấy thư viện nhận hành động mở.|The new library will opened next '
 'month.|Local residents will attend the ceremony.|Cư dân địa phương sẽ dự buổi lễ.|library,open,resident',
 'Bị động với can và must|All answers ~ must be written ~ in black ink.|Tất cả câu trả lời phải được viết bằng '
 'mực đen.|Must giữ nghĩa bắt buộc; be written cho thấy answers là thứ được viết.|All answers must written in '
 'black ink.|Pencil marks may be difficult to read.|Nét bút chì có thể khó đọc.|answer,write,ink',
 'Khi nào cần nói người thực hiện|The portrait ~ was painted ~ by a local artist.|Bức chân dung được vẽ bởi một '
 'họa sĩ địa phương.|By giới thiệu người thực hiện khi danh tính người ấy đáng nói; phần chính vẫn là was '
 'painted.|The portrait was painted from a local artist.|The artist also teaches at our school.|Họa sĩ cũng dạy ở '
 'trường chúng tôi.|portrait,paint,artist',
 'Đọc quy trình với các câu bị động|The bottles ~ are washed ~ before they are filled.|Các chai được rửa trước '
 'khi được đổ đầy.|Quy trình chú trọng thứ được xử lý; are washed và are filled đều giữ bottles làm đối tượng '
 'nhận việc.|The bottles are wash before they are filled.|The filled bottles are packed in boxes.|Các chai đã đổ '
 'đầy được đóng vào hộp.|bottle,wash,box',
 'Điều kiện có thể xảy ra trong tương lai|If it rains, we ~ will move ~ the lesson indoors.|Nếu trời mưa, chúng '
 'tôi sẽ chuyển buổi học vào trong nhà.|Sau if dùng rains ở hiện tại; phần kết quả dùng will move cho điều sẽ '
 'làm.|If it will rain, we will move the lesson indoors.|The hall has enough space for everyone.|Hội trường có đủ '
 'chỗ cho mọi người.|rain,move,lesson',
 'Đảo vị trí hai ý của câu điều kiện|We ~ will miss ~ the bus if we leave late.|Chúng ta sẽ lỡ xe buýt nếu rời đi '
 'muộn.|Có thể nói kết quả trước; if we leave late vẫn dùng leave ở hiện tại.|We will miss the bus if we will '
 'leave late.|Let us get ready now.|Chúng ta hãy chuẩn bị ngay.|miss,bus,leave',
 'Unless mang nghĩa trừ khi|You ~ will lose ~ your place unless you confirm today.|Bạn sẽ mất chỗ trừ khi xác '
 'nhận hôm nay.|Unless you confirm tương đương if you do not confirm; tránh thêm not khiến nghĩa đổi hướng.|You '
 'will lose your place unless you do not confirm today.|A short email is enough to confirm.|Một email ngắn là đủ '
 'để xác nhận.|lose,place,confirm',
 'Điều kiện giả định về hiện tại|If I had more time, I ~ would join ~ the reading club.|Nếu có thêm thời gian, '
 'tôi sẽ tham gia câu lạc bộ đọc.|Had cho thấy đang tưởng tượng một hoàn cảnh khác hiện tại; kết quả dùng would '
 'join.|If I have more time, I would join the reading club.|My evening job keeps me busy.|Công việc buổi tối '
 'khiến tôi bận rộn.|time,join,club',
 'Lời khuyên với if I were you|If I were you, I ~ would check ~ the train times.|Nếu là bạn, tôi sẽ kiểm tra giờ '
 'tàu.|If I were you là cách đặt mình vào vị trí người nghe; would check đưa lời khuyên nhẹ.|If I am you, I would '
 'check the train times.|The timetable changes during the holiday.|Thời khóa biểu thay đổi trong kỳ '
 'nghỉ.|check,train,timetable',
 'Phân biệt khả năng thật và giả định|If the fee were lower, more students ~ would attend ~ the course.|Nếu phí '
 'thấp hơn, nhiều học viên hơn sẽ tham gia khóa học.|Were lower mô tả mức phí tưởng tượng khác hiện tại; would '
 'attend là kết quả giả định.|If the fee were lower, more students will attend the course.|The current price is '
 'too high for some families.|Giá hiện tại quá cao với một số gia đình.|fee,student,course',
 'Sau enjoy dùng dạng ing|My classmates ~ enjoy reading ~ short stories together.|Các bạn cùng lớp tôi thích đọc '
 'truyện ngắn cùng nhau.|Enjoy đứng trước một hoạt động ở dạng ing; dùng enjoy reading thành một cụm.|My '
 'classmates enjoy to read short stories together.|They discuss the ending after each story.|Họ trao đổi đoạn kết '
 'sau mỗi truyện.|classmate,reading,story',
 'Sau decide dùng to và động từ|Lan ~ decided to take ~ an evening course.|Lan đã quyết định học một khóa buổi '
 'tối.|Decided nêu quyết định trong quá khứ; to take nêu việc được quyết định làm.|Lan decided taking an evening '
 'course.|The first lesson begins next Tuesday.|Buổi học đầu tiên bắt đầu thứ Ba tới.|decide,take,course',
 'Sau giới từ dùng ing|We ~ are interested ~ in learning about local history.|Chúng tôi quan tâm đến việc tìm '
 'hiểu lịch sử địa phương.|Sau in, hoạt động learn đổi thành learning; học cả cụm interested in learning.|We are '
 'interested in learn about local history.|The museum offers a weekend tour.|Bảo tàng cung cấp chuyến tham quan '
 'cuối tuần.|learn,history,museum',
 'Nói mục đích bằng to|She ~ visits ~ the library to prepare for her test.|Cô ấy đến thư viện để chuẩn bị cho bài '
 'kiểm tra.|To prepare trả lời câu hỏi đến để làm gì; giữ visits là việc chính của câu.|She visits the library '
 'for prepare for her test.|She needs a quiet place to revise.|Cô ấy cần một nơi yên tĩnh để ôn '
 'tập.|visit,prepare,test',
 'However mở một ý tương phản|The course is useful. However, the fee ~ is ~ quite high.|Khóa học hữu ích. Tuy '
 'nhiên, phí khá cao.|However nối sang nhận xét trái chiều; tách hai câu bằng dấu chấm rồi đặt dấu phẩy sau '
 'However.|The course is useful, however the fee is quite high.|Some students need financial support.|Một số học '
 'viên cần hỗ trợ tài chính.|course,fee,student',
 'But nối hai ý trong một câu|The flat ~ is ~ small but comfortable.|Căn hộ nhỏ nhưng thoải mái.|But đặt giữa hai '
 'đặc điểm trái chiều; small và comfortable cùng tả the flat.|The flat is small but however comfortable.|It has '
 'enough space for one person.|Nó có đủ chỗ cho một người.|flat,comfortable,space',
 'Although mở ý nhượng bộ|Although the room is small, it ~ has ~ enough light.|Dù phòng nhỏ, nó có đủ ánh '
 'sáng.|Although báo trước một điểm hạn chế; phần sau nêu điều vẫn đúng, tránh thêm but.|Although the room is '
 'small, but it has enough light.|Large windows face the garden.|Các cửa sổ lớn hướng ra vườn.|room,light,window',
 'Despite đi với tên việc hoặc vật|Despite the rain, the visitors ~ enjoyed ~ the tour.|Dù trời mưa, các vị khách '
 'vẫn thích chuyến tham quan.|Sau despite dùng the rain hoặc hoạt động dạng ing; tránh đặt ngay một câu đầy đủ '
 'sau despite.|Despite it rained, the visitors enjoyed the tour.|The guide provided waterproof maps.|Hướng dẫn '
 'viên đã cung cấp bản đồ chống nước.|rain,visitor,tour',
 'In spite of giữ đủ ba từ|In spite of the noise, Mai ~ finished ~ her report.|Dù có tiếng ồn, Mai vẫn hoàn thành '
 'báo cáo.|In spite of đi cùng tên sự việc; giữ đủ of trước the noise.|In spite the noise, Mai finished her '
 'report.|She worked in a crowded cafe.|Cô ấy làm việc ở một quán cà phê đông người.|noise,finish,report',
 'Whereas so hai nhóm trực tiếp|City residents drive daily, whereas villagers ~ often walk ~ to nearby shops.|Cư '
 'dân thành phố lái xe hằng ngày, trong khi dân làng thường đi bộ đến cửa hàng gần đó.|Whereas đặt hai nhóm với '
 'hai thói quen khác nhau cạnh nhau; sau nó cần đủ người và việc.|City residents drive daily, whereas walking to '
 'nearby shops.|The comparison concerns daily shopping trips.|Phép so sánh nói về các chuyến mua sắm hằng '
 'ngày.|resident,walk,shop',
 'While diễn đạt sự đối lập|Group A prefers buses, while Group B ~ chooses ~ trains.|Nhóm A thích xe buýt, trong '
 'khi nhóm B chọn tàu.|Trong so sánh hai nhóm, while có thể mang nghĩa trong khi đó; đọc cả hai ý để nhận ra '
 'nghĩa.|Group A prefers buses, while Group B choosing trains.|The survey asked one hundred travellers.|Khảo sát '
 'đã hỏi một trăm người đi lại.|group,bus,train',
 'In contrast chuyển sang nhóm khác|The town has few parks. In contrast, the city ~ offers ~ many green '
 'spaces.|Thị trấn có ít công viên. Ngược lại, thành phố cung cấp nhiều không gian xanh.|In contrast ở đầu câu '
 'mới giúp đổi điểm nhìn sang nhóm có đặc điểm đối lập.|The town has few parks. In contrast the city offer many '
 'green spaces.|Residents use the parks for exercise.|Cư dân dùng công viên để tập thể dục.|town,city,park',
 'Because nêu lý do bằng cả một ý|Many learners ~ study ~ online because they work during the day.|Nhiều người '
 'học trực tuyến vì họ đi làm ban ngày.|Sau because cần người hoặc vật cùng việc xảy ra; they work giải thích lựa '
 'chọn học trực tuyến.|Many learners study online because their daytime jobs are.|Evening travel can also be '
 'expensive.|Việc đi lại buổi tối cũng có thể đắt đỏ.|learner,study,work',
 'Because of nêu lý do bằng cụm từ|The match ~ was cancelled ~ because of heavy rain.|Trận đấu bị hủy vì mưa '
 'lớn.|Because of nhận một cụm như heavy rain; because nhận một câu như it rained heavily.|The match was '
 'cancelled because of it rained heavily.|The players returned home early.|Các cầu thủ về nhà '
 'sớm.|match,cancel,rain',
 'Therefore nêu kết quả hợp lý|The road is closed. Therefore, drivers ~ must use ~ another route.|Đường bị đóng. '
 'Vì vậy, người lái xe phải dùng tuyến khác.|Therefore dẫn tới kết quả từ thông tin trước; dùng dấu chấm để tách '
 'hai câu trong mẫu này.|The road is closed. Therefore, drivers must to use another route.|Signs direct traffic '
 'towards the bridge.|Biển báo hướng xe cộ về phía cầu.|road,route,bridge',
 'As a result cho thấy hệ quả|Demand increased. As a result, the company ~ hired ~ more staff.|Nhu cầu tăng. Kết '
 'quả là công ty thuê thêm nhân viên.|As a result giới thiệu việc xảy ra sau do nguyên nhân trước đó; hired đặt '
 'câu chuyện trong quá khứ.|Demand increased. As a result, the company hire more staff.|The extra workers handled '
 'more orders.|Những công nhân bổ sung xử lý thêm đơn hàng.|demand,company,staff',
 'So nối kết quả trong câu ngắn|The bus was late, so we ~ missed ~ the first talk.|Xe buýt trễ nên chúng tôi bỏ '
 'lỡ bài nói đầu tiên.|So nối trực tiếp nguyên nhân với kết quả; câu này kể chuyện đã xảy ra nên dùng missed.|The '
 'bus was late, so we miss the first talk.|We arrived during the coffee break.|Chúng tôi đến vào giờ nghỉ uống cà '
 'phê.|bus,miss,talk',
 'Lead to đi với kết quả là một sự việc|Better transport ~ can lead ~ to lower travel costs.|Giao thông tốt hơn '
 'có thể dẫn đến chi phí đi lại thấp hơn.|Trong lead to, to là phần của cụm dẫn đến; sau đó có thể đặt lower '
 'travel costs.|Better transport can lead lower travel costs.|Cheaper tickets help regular commuters.|Vé rẻ hơn '
 'giúp những người đi làm thường xuyên.|transport,travel,cost',
 'Result in nói điều được tạo ra|Heavy traffic ~ results ~ in longer journeys.|Giao thông đông đúc dẫn đến các '
 'hành trình dài hơn.|Result in nêu kết quả; result from nêu nguyên nhân, nên cần chọn đúng hướng ý.|Heavy '
 'traffic results from longer journeys.|Commuters spend more time on the road.|Người đi làm dành nhiều thời gian '
 'hơn trên đường.|traffic,journey,time',
 'Thêm ý cùng hướng bằng moreover|The centre is affordable. Moreover, it ~ offers ~ free lessons.|Trung tâm có '
 'giá phải chăng. Hơn nữa, nó cung cấp các buổi học miễn phí.|Moreover thêm một lợi điểm cùng hướng; offers vẫn '
 'cần s vì người thực hiện là it.|The centre is affordable. Moreover, it offer free lessons.|Local families can '
 'join the weekend programme.|Các gia đình địa phương có thể tham gia chương trình cuối tuần.|centre,offer,lesson',
 'In addition để bổ sung thông tin|The library lends books. In addition, it ~ provides ~ internet access.|Thư '
 'viện cho mượn sách. Ngoài ra, nó cung cấp quyền truy cập internet.|In addition mở một câu bổ sung; khi muốn nối '
 'với tên một việc dùng in addition to.|The library lends books. In addition to, it provides internet '
 'access.|Students can use the computers for research.|Học viên có thể dùng máy tính để nghiên '
 'cứu.|library,provide,access',
 'Also đặt gần việc cần thêm|The school ~ also offers ~ evening classes.|Trường cũng cung cấp các lớp buổi '
 'tối.|Also thường đứng trước động từ thường như offers; với is thì đặt sau is.|The school offers also evening '
 'classes every.|These classes suit people with daytime jobs.|Các lớp này phù hợp với người làm việc ban '
 'ngày.|school,offer,class',
 'For example minh họa nhận xét chung|Public spaces support learning. For example, libraries ~ provide ~ quiet '
 'study areas.|Không gian công cộng hỗ trợ việc học. Ví dụ, thư viện cung cấp khu học yên tĩnh.|For example báo '
 'rằng trường hợp sau minh họa nhận xét trước; tránh dùng nó thay cho kết quả.|Public spaces support learning. '
 'For example libraries provides quiet study areas.|Museums can also teach children about history.|Bảo tàng cũng '
 'có thể dạy trẻ về lịch sử.|space,library,study',
 'Such as dẫn vào các ví dụ cụ thể|The club ~ organises ~ activities such as swimming and cycling.|Câu lạc bộ tổ '
 'chức các hoạt động như bơi và đạp xe.|Such as đứng trước danh sách ví dụ; swimming và cycling đều là tên hoạt '
 'động.|The club organises activities such as swim and cycling.|Members can try a different activity each '
 'week.|Thành viên có thể thử hoạt động khác mỗi tuần.|club,activity,swim',
 'Thay important bằng một từ gần nghĩa|Reliable transport ~ is ~ essential for local workers.|Giao thông đáng tin '
 'cậy là thiết yếu với người lao động địa phương.|Essential gần với very important và nhấn mạnh sự cần thiết; giữ '
 'đối tượng và mức khẳng định phù hợp khi viết lại.|Reliable transport is an essential for local workers.|Workers '
 'need to arrive on time.|Người lao động cần đến đúng giờ.|transport,essential,worker',
 'Thay people bằng nhóm người chính xác|Local residents ~ use ~ the park every evening.|Cư dân địa phương dùng '
 'công viên mỗi tối.|Residents chỉ những người sống tại nơi đó; chỉ thay people bằng residents khi ngữ cảnh xác '
 'nhận nơi ở.|Local residence use the park every evening.|Many families live within walking distance.|Nhiều gia '
 'đình sống ở khoảng cách đi bộ được.|resident,use,park',
 'Thay cách nói tăng bằng rise|The number of visitors ~ rose ~ steadily during May.|Số lượng khách tăng đều trong '
 'tháng Năm.|Increase có thể đổi thành rise khi con số tự tăng; quá khứ của rise là rose.|The number of visitors '
 'rised steadily during May.|The museum extended its opening hours.|Bảo tàng đã kéo dài giờ mở '
 'cửa.|number,visitor,rise',
 'Thay decrease bằng fall đúng ngữ cảnh|Average travel time ~ fell ~ after the new bridge opened.|Thời gian đi '
 'lại trung bình giảm sau khi cầu mới mở.|Fall diễn đạt một mức tự giảm; kể quá khứ bằng fell, giữ nguyên đại '
 'lượng thời gian khi viết lại.|Average travel time felt after the new bridge opened.|The journey now takes '
 'twenty minutes.|Chuyến đi hiện mất hai mươi phút.|travel,time,bridge',
 'Viết lại động từ bằng cụm danh từ|There ~ was ~ a sharp increase in bus use.|Có một sự tăng mạnh trong việc sử '
 'dụng xe buýt.|Bus use increased sharply đổi thành a sharp increase in bus use; sharply đổi thành sharp để tả '
 'increase.|There was a sharply increase in bus use.|The increase followed a reduction in ticket prices.|Sự tăng '
 'diễn ra sau một đợt giảm giá vé.|increase,bus,use',
 'Đổi chủ động thành bị động giữ nguyên ý|The new classrooms ~ were built ~ by local workers.|Các phòng học mới '
 'được xây bởi lao động địa phương.|Từ Local workers built the new classrooms, đưa classrooms lên trước và đổi '
 'built thành were built.|The new classrooms was built by local workers.|The work finished before the autumn '
 'term.|Công việc hoàn thành trước học kỳ mùa thu.|classroom,build,worker',
 'Đổi bị động sang chủ động|The college ~ published ~ the results yesterday.|Trường đã công bố kết quả hôm '
 'qua.|The results were published by the college đổi thành The college published the results; giữ yesterday và '
 'thời quá khứ.|The college was published the results yesterday.|Students received an email notification.|Học '
 'viên nhận được email thông báo.|college,publish,result',
 'Đổi because sang because of|The flight ~ was delayed ~ because of strong winds.|Chuyến bay bị chậm vì gió '
 'mạnh.|Because the winds were strong đổi thành because of strong winds; chuyển câu có were thành cụm tên sự '
 'việc.|The flight was delayed because of the winds were strong.|Passengers waited in the departure hall.|Hành '
 'khách chờ ở sảnh khởi hành.|flight,delay,wind',
 'Đổi although sang despite|Despite the high fee, the course ~ attracted ~ many learners.|Dù phí cao, khóa học '
 'vẫn thu hút nhiều người.|Although the fee was high đổi thành despite the high fee; không giữ cả was sau '
 'despite.|Despite the fee was high, the course attracted many learners.|Students valued the small class '
 'sizes.|Học viên đánh giá cao quy mô lớp nhỏ.|fee,course,learner',
 'Tóm tắt và viết lại mà giữ nguyên số liệu|Overall, the number of train users ~ increased ~ from fifty to '
 'seventy.|Nhìn chung, số người đi tàu tăng từ năm mươi lên bảy mươi.|Có thể viết Train use rose from fifty to '
 'seventy; giữ nguyên phương tiện, chiều thay đổi và hai con số.|Overall, the number of train users increased '
 'from seventy to fifty.|This was a rise of twenty users.|Đây là mức tăng hai mươi người dùng.|number,train,user']

LEXICON = {'access': ('/ˈaksɛs/', 'quyền truy cập'),
 'activity': ('/aktˈɪvɪti/', 'hoạt động'),
 'answer': ('/ˈansə/', 'câu trả lời'),
 'arrive': ('/ɐɹˈaɪv/', 'đến nơi'),
 'artist': ('/ˈɑːtɪst/', 'họa sĩ'),
 'bag': ('/bˈaɡ/', 'túi'),
 'bank': ('/bˈaŋk/', 'ngân hàng'),
 'begin': ('/bɪɡˈɪn/', 'bắt đầu'),
 'better': ('/bˈɛtə/', 'tốt hơn'),
 'blue': ('/blˈuː/', 'màu xanh dương'),
 'book': ('/bˈʊk/', 'sách; đặt chỗ'),
 'bored': ('/bˈɔːd/', 'thấy chán'),
 'bottle': ('/bˈɒtəl/', 'chai'),
 'box': ('/bˈɒks/', 'hộp'),
 'bridge': ('/bɹˈɪdʒ/', 'cầu'),
 'brother': ('/bɹˈʌðə/', 'anh hoặc em trai'),
 'build': ('/bˈɪld/', 'xây dựng'),
 'building': ('/bˈɪldɪŋ/', 'tòa nhà'),
 'bus': ('/bˈʌs/', 'xe buýt'),
 'cancel': ('/kˈansəl/', 'hủy'),
 'carry': ('/kˈaɹi/', 'mang'),
 'centre': ('/sˈɛntə/', 'trung tâm'),
 'chair': ('/tʃˈeə/', 'ghế'),
 'chart': ('/tʃˈɑːt/', 'biểu đồ'),
 'check': ('/tʃˈɛk/', 'kiểm tra'),
 'choice': ('/tʃˈɔɪs/', 'lựa chọn'),
 'city': ('/sˈɪti/', 'thành phố'),
 'class': ('/klˈas/', 'lớp học'),
 'classmate': ('/klˈasmeɪt/', 'bạn cùng lớp'),
 'classroom': ('/klˈasɹuːm/', 'phòng học'),
 'clean': ('/klˈiːn/', 'dọn sạch'),
 'clearly': ('/klˈiəli/', 'một cách rõ ràng'),
 'club': ('/klˈʌb/', 'câu lạc bộ'),
 'college': ('/kˈɒlɪdʒ/', 'trường cao đẳng'),
 'comfortable': ('/kˈʌmftəbəl/', 'thoải mái'),
 'commuter': ('/kəmjˈuːtə/', 'người đi làm thường xuyên'),
 'company': ('/kˈʌmpəni/', 'công ty'),
 'confirm': ('/kənfˈɜːm/', 'xác nhận'),
 'convenient': ('/kənvˈiːnɪənt/', 'tiện lợi'),
 'cook': ('/kˈʊk/', 'nấu ăn'),
 'cost': ('/kˈɒst/', 'chi phí'),
 'course': ('/kˈɔːs/', 'khóa học'),
 'decide': ('/dɪsˈaɪd/', 'quyết định'),
 'delay': ('/dɪlˈeɪ/', 'trì hoãn'),
 'demand': ('/dɪmˈand/', 'nhu cầu'),
 'early': ('/ˈɜːlɪ/', 'sớm'),
 'emergency': ('/ɪmˈɜːdʒənsi/', 'tình huống khẩn cấp'),
 'entrance': ('/ˈɛntɹəns/', 'lối vào'),
 'essential': ('/ɪsˈɛnʃəl/', 'thiết yếu'),
 'example': ('/ɛɡzˈampəl/', 'ví dụ'),
 'exit': ('/ˈɛɡzɪt/', 'lối ra'),
 'explain': ('/ɛksplˈeɪn/', 'giải thích'),
 'fall': ('/fˈɔːl/', 'giảm; rơi'),
 'father': ('/fˈɑːðə/', 'bố'),
 'fee': ('/fˈiː/', 'phí'),
 'finish': ('/fˈɪnɪʃ/', 'hoàn thành'),
 'flat': ('/flˈat/', 'căn hộ'),
 'flight': ('/flˈaɪt/', 'chuyến bay'),
 'form': ('/fˈɔːm/', 'mẫu đơn'),
 'graph': ('/ɡɹˈaf/', 'đồ thị'),
 'group': ('/ɡɹˈuːp/', 'nhóm'),
 'guide': ('/ɡˈaɪd/', 'hướng dẫn viên'),
 'help': ('/hˈɛlp/', 'giúp đỡ'),
 'history': ('/hˈɪstəɹi/', 'lịch sử'),
 'increase': ('/ˈɪŋkɹiːs/', 'sự tăng; tăng'),
 'ink': ('/ˈɪŋk/', 'mực viết'),
 'instruction': ('/ɪnstɹˈʌkʃən/', 'hướng dẫn'),
 'join': ('/dʒˈɔɪn/', 'tham gia'),
 'journey': ('/dʒˈɜːni/', 'hành trình'),
 'learn': ('/lˈɜːn/', 'học'),
 'learner': ('/lˈɜːnə/', 'người học'),
 'leave': ('/lˈiːv/', 'rời đi'),
 'lesson': ('/lˈɛsən/', 'bài học'),
 'library': ('/lˈaɪbɹəɹi/', 'thư viện'),
 'light': ('/lˈaɪt/', 'ánh sáng; nhẹ'),
 'lighter': ('/lˈaɪtə/', 'nhẹ hơn'),
 'line': ('/lˈaɪn/', 'đường; dòng'),
 'long': ('/lˈɒŋ/', 'dài'),
 'lose': ('/lˈuːz/', 'mất'),
 'manager': ('/mˈanɪdʒə/', 'người quản lý'),
 'match': ('/mˈatʃ/', 'trận đấu'),
 'meet': ('/mˈiːt/', 'gặp'),
 'miss': ('/mˈɪs/', 'bỏ lỡ'),
 'move': ('/mˈuːv/', 'di chuyển'),
 'museum': ('/mjuːzˈiəm/', 'bảo tàng'),
 'need': ('/nˈiːd/', 'cần'),
 'noise': ('/nˈɔɪz/', 'tiếng ồn'),
 'number': ('/nˈʌmbə/', 'số lượng'),
 'offer': ('/ˈɒfə/', 'cung cấp'),
 'open': ('/ˈəʊpən/', 'mở'),
 'page': ('/pˈeɪdʒ/', 'trang'),
 'paint': ('/pˈeɪnt/', 'vẽ bằng màu'),
 'park': ('/pˈɑːk/', 'công viên; đỗ xe'),
 'percent': ('/pəsˈɛnt/', 'phần trăm'),
 'pharmacy': ('/fˈɑːməsi/', 'hiệu thuốc'),
 'place': ('/plˈeɪs/', 'chỗ; nơi'),
 'plan': ('/plˈan/', 'kế hoạch'),
 'pool': ('/pˈuːl/', 'bể bơi'),
 'popular': ('/pˈɒpjʊlə/', 'phổ biến'),
 'portrait': ('/pˈɔːtɹeɪt/', 'chân dung'),
 'practice': ('/pɹˈaktɪs/', 'sự luyện tập'),
 'prepare': ('/pɹɪpˈeə/', 'chuẩn bị'),
 'presentation': ('/pɹˌɛzəntˈeɪʃən/', 'bài thuyết trình'),
 'provide': ('/pɹəvˈaɪd/', 'cung cấp'),
 'publish': ('/pˈʌblɪʃ/', 'công bố'),
 'quiet': ('/kwˈaɪət/', 'yên tĩnh'),
 'rain': ('/ɹˈeɪn/', 'mưa'),
 'reading': ('/ɹˈiːdɪŋ/', 'việc đọc'),
 'registration': ('/ɹˌɛdʒɪstɹˈeɪʃən/', 'đăng ký'),
 'remember': ('/ɹɪmˈɛmbə/', 'nhớ'),
 'repair': ('/ɹɪpˈeə/', 'sửa chữa'),
 'report': ('/ɹɪpˈɔːt/', 'báo cáo'),
 'resident': ('/ɹˈɛzɪdənt/', 'cư dân'),
 'result': ('/ɹɪzˈʌlt/', 'kết quả'),
 'review': ('/ɹɪvjˈuː/', 'ôn lại'),
 'rise': ('/ɹˈaɪz/', 'tăng'),
 'road': ('/ɹˈəʊd/', 'đường bộ'),
 'room': ('/ɹˈuːm/', 'phòng'),
 'route': ('/ɹˈuːt/', 'tuyến đường'),
 'school': ('/skˈuːl/', 'trường học'),
 'send': ('/sˈɛnd/', 'gửi'),
 'shop': ('/ʃˈɒp/', 'cửa hàng'),
 'shortest': ('/ʃˈɔːtɪst/', 'ngắn nhất'),
 'simple': ('/sˈɪmpəl/', 'đơn giản'),
 'soup': ('/sˈuːp/', 'súp'),
 'space': ('/spˈeɪs/', 'không gian'),
 'speak': ('/spˈiːk/', 'nói'),
 'spend': ('/spˈɛnd/', 'dành; tiêu'),
 'staff': ('/stˈaf/', 'nhân viên'),
 'start': ('/stˈɑːt/', 'bắt đầu'),
 'station': ('/stˈeɪʃən/', 'nhà ga'),
 'step': ('/stˈɛp/', 'bước'),
 'stop': ('/stˈɒp/', 'trạm; dừng'),
 'story': ('/stˈɔːɹi/', 'truyện'),
 'student': ('/stjˈuːdənt/', 'học viên'),
 'study': ('/stˈʌdi/', 'học'),
 'swim': ('/swˈɪm/', 'bơi'),
 'take': ('/tˈeɪk/', 'lấy; đi bằng'),
 'talk': ('/tˈɔːk/', 'bài nói'),
 'teacher': ('/tˈiːtʃə/', 'giáo viên'),
 'team': ('/tˈiːm/', 'nhóm'),
 'test': ('/tˈɛst/', 'bài kiểm tra'),
 'ticket': ('/tˈɪkɪt/', 'vé'),
 'time': ('/tˈaɪm/', 'thời gian'),
 'timetable': ('/tˈaɪmteɪbəl/', 'thời khóa biểu'),
 'tour': ('/tˈʊə/', 'chuyến tham quan'),
 'town': ('/tˈaʊn/', 'thị trấn'),
 'traffic': ('/tɹˈafɪk/', 'giao thông'),
 'train': ('/tɹˈeɪn/', 'tàu'),
 'transport': ('/tɹˈanspɔːt/', 'vận tải'),
 'travel': ('/tɹˈavəl/', 'việc đi lại'),
 'trip': ('/tɹˈɪp/', 'chuyến đi'),
 'use': ('/jˈuːs/', 'dùng'),
 'user': ('/jˈuːzə/', 'người dùng'),
 'visit': ('/vˈɪzɪt/', 'đến thăm'),
 'visitor': ('/vˈɪzɪtə/', 'khách'),
 'wait': ('/wˈeɪt/', 'đợi'),
 'walk': ('/wˈɔːk/', 'đi bộ'),
 'wash': ('/wˈɒʃ/', 'rửa'),
 'wear': ('/wˈeə/', 'mặc; đeo'),
 'website': ('/wˈɛbsaɪt/', 'trang web'),
 'well': ('/wˈɛl/', 'một cách tốt'),
 'wind': ('/wˈɪnd/', 'gió'),
 'window': ('/wˈɪndəʊ/', 'cửa sổ'),
 'word': ('/wˈɜːd/', 'từ'),
 'work': ('/wˈɜːk/', 'làm việc'),
 'worker': ('/wˈɜːkə/', 'người lao động'),
 'workshop': ('/wˈɜːkʃɒp/', 'buổi thực hành'),
 'write': ('/ɹˈaɪt/', 'viết'),
 'year': ('/jˈiə/', 'năm')}

def tokens(text):
    return re.findall(r"[A-Za-z]+(?:['-][A-Za-z]+)*", text)

def chunks(subject, verb, rest):
    result = []
    # Keep a fronted condition or connector separate from the subject.
    if ". " in subject:
        before, subject = subject.rsplit(". ", 1)
        result.append(["Cụm bổ nghĩa", before + ".", "Ý trước tạo ngữ cảnh cho điều nói tiếp."])
    if ", " in subject and not re.search(r", (who|which) ", subject):
        before, subject = subject.rsplit(", ", 1)
        result.append(["Cụm bổ nghĩa", before + ",", "Phần mở đầu nêu điều kiện hoặc nối với ý trước."])
    result.extend([
        ["Chủ ngữ", subject, "Hỏi ai hoặc điều gì thực hiện hay mang trạng thái: " + subject + "."],
        ["Động từ", verb, "Cụm việc hoặc trạng thái chính là " + verb + "; giữ đầy đủ các từ hỗ trợ trong cụm này."],
        ["Cụm bổ nghĩa", rest, "Đọc liền cụm này để giữ thông tin hoàn chỉnh cho ý chính."]
    ])
    return result

def make_lesson(number, raw):
    title, frame, vi, rule, wrong, extra, extra_vi, vocabulary = raw.split("|")
    subject, verb, rest = frame.split(" ~ ")
    model = " ".join([subject, verb, rest])
    main = tokens(verb)[-1]
    # Keep auxiliary phrases intact in the sentence-analysis exercise.
    gap_word = tokens(verb)[0]
    gap_verb = re.sub(r"\b" + re.escape(gap_word) + r"\b", "___", verb, count=1)
    gap = " ".join([subject, gap_verb, rest])
    choices = [wrong, extra]
    correct = number % 3
    choices.insert(correct, model)
    verb_options = [subject, rest.rstrip(".")]
    verb_correct = (number + 1) % 3
    verb_options.insert(verb_correct, verb)
    cards = []
    for word in vocabulary.split(","):
        ipa, meaning = LEXICON[word]
        sequence = tokens(model)
        position = next((i for i,w in enumerate(sequence) if w.lower().startswith(word.rstrip("e"))), 0)
        collocation = " ".join(sequence[max(0,position-1):min(len(sequence),position+3)])
        cards.append([word, ipa, meaning, collocation, model])
    sound_word = tokens(verb)[-1]
    if sound_word.endswith("ed"):
        ending = "Giữ đuôi -ed trong " + sound_word + ". Đuôi này có thể là /t/, /d/ hoặc /ɪd/ tùy âm ngay trước nó; đọc chậm cả cụm " + verb + "."
    elif sound_word.endswith("s"):
        ending = "Giữ chữ s cuối trong " + sound_word + ". Khi đọc, đuôi có thể là /s/, /z/ hoặc /ɪz/ tùy âm trước nó; nghe mẫu rồi nhại cả cụm " + verb + "."
    else:
        ending = "Đọc trọn từ " + sound_word + ", đặc biệt phụ âm cuối nếu có. Giữ nhịp từ này trong cả cụm " + verb + " thay vì thêm một tiếng tiếng Việt sau nó."
    return {
        "id": number, "title": title,
        "skill": "IELTS" if number >= 91 or 57 <= number <= 60 else "Ngữ pháp",
        "goal": "Dùng câu để diễn đạt đúng ý: " + vi,
        "intro": [
            "Trong bài này, bạn muốn nói: “" + vi + "” Hãy đọc câu tiếng Anh “" + model + "” và xác định phần thông tin đang được nhấn mạnh. " + rule,
            "Luyện từng lượt: nghe câu một lần, đọc phần “" + subject + "”, nối sang “" + verb + "”, rồi đọc “" + rest + "”. Tự dịch lại toàn câu bằng ý của mình. Đối chiếu câu “" + wrong + "” với câu mẫu để nhìn thấy chỗ cần sửa trước khi làm bài."
        ],
        "model": model, "translation": vi,
        "parts": chunks(subject, verb, rest),
        "traps": [
            ["Viết “" + wrong + "” khi muốn diễn đạt “" + vi + "”.", "Sửa thành “" + model + "” " + rule],
            ["Dịch rời từng từ khiến cụm “" + verb + "” bị tách hoặc phần “" + rest.rstrip(".") + "” bị chuyển sai vị trí.", "Giữ thứ tự các cụm như mẫu: " + subject + " | " + verb + " | " + rest + " Phần giải nghĩa của cả câu là “" + vi + "”. Hãy đọc một cụm trong một nhịp rồi nối liền."],
            ["Đọc lướt khiến người nghe không nhận rõ cụm “" + verb + "”.", ending]
        ],
        "dialogue": [[model, vi], [extra, extra_vi]],
        "document": [model + " " + extra, vi + " " + extra_vi],
        "mcq": ["Chọn câu diễn đạt chính xác ý sau: “" + vi + "”", choices, correct, rule + " Câu đúng là “" + model + "”"],
        "gap": [gap, gap_word, "Chỗ trống đứng trong cụm “" + verb + "”. " + rule],
        "gapHint": "Giữ đúng nghĩa “" + vi + "”. Hoàn thành cụm chỉ việc hoặc trạng thái chính.",
        "builder": model, "builderVi": vi,
        "verb": [model, verb_options, verb_correct, "Cụm “" + verb + "” nêu việc hoặc trạng thái chính của “" + subject + "”. Các phần còn lại nêu người, vật hoặc thông tin đi kèm."],
        "listening": [[model, vi], [extra, extra_vi]],
        "vocab": cards
    }

def main():
    assert len(RECORDS) == 90
    rows = [make_lesson(i, raw) for i, raw in enumerate(RECORDS, 31)]
    for stage in (2, 3, 4):
        selected = [r for r in rows if (stage-1)*30 < r["id"] <= stage*30]
        assert len(selected) == 30
        (ROOT / "js" / f"stage{stage}.js").write_text(
            f"window.STAGE_{stage} = " + json.dumps(selected, ensure_ascii=False, indent=2) + ";\n",
            encoding="utf-8")
    print("Đã sinh đủ 90 bài từ 031 đến 120.")

if __name__ == "__main__":
    main()
