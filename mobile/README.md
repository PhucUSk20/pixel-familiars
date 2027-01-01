# Spark Mobile

Bản thử Lantern Valley dùng trực tiếp mã 3D của Spark. Game chạy offline với các pet dựng sẵn. Nhật ký di vật, điềm trời và quan hệ giữa pet được lưu trên thiết bị. Các mẫu GLB đã nhập vào VS Code nằm trong bộ sưu tập riêng của người dùng.

## Bộ sưu tập riêng

Trên Mac, chạy `npm run personal` trong thư mục mobile để đóng gói các GLB đã nhập vào VS Code và đồng bộ bản Android. Chỉ dùng gói này trên thiết bị cá nhân. Bộ sưu tập được chụp tại lúc build. Để cập nhật, chạy lại lệnh và build lại APK. Mặc định game vẽ ở độ phân giải màn hình và nhắm tới 60 FPS. Nút FPS hiển thị số khung hình đo được và mục tiêu, chạm để đổi giữa 60, 30, 24 và 12 FPS.

## Chạy thử

Cài Node.js 22 trở lên. Từ thư mục gốc chạy `npm ci`. Trong thư mục `mobile` chạy `npm ci`, sau đó `npm run sync` để tạo trang game và cập nhật cả hai dự án Capacitor.

- Android dùng JDK 21, Android SDK 36 và Build Tools 36.0.0. Chạy `android/gradlew -p android assembleDebug`. APK nằm trong `android/app/build/outputs/apk/debug/`.
- iOS mở `ios/App/App.xcodeproj` trong Xcode. Chọn trình giả lập hoặc cấu hình đội ký ứng dụng của bạn để chạy trên iPhone.
- Kiểm tra kiểu bằng `node ../node_modules/typescript/bin/tsc -p tsconfig.json`. Chạy `npm test` với Chrome để kiểm tra cảm ứng, bay, khoang tim, nhật thực và trở về trạng thái ngủ. Ảnh nằm trong `build/`.
- Chạy `../node_modules/.bin/tsx phone.test.mjs` để kiểm tra quét mã QR bằng camera mô phỏng, tự nối lại, đổi địa chỉ, chạy nền và quên máy.
- Sau `npm run personal`, chạy `node library.test.mjs` để kiểm tra bộ sưu tập, ngắm gần, công cụ và cài đặt.
- Chạy `android/gradlew -p android testDebugUnitTest` để kiểm tra phần mạng và phần canh chuông của Android.

## Kết nối Mac

Cần Spark 1.9 trên Android và Spark 0.42.81 trở lên trong VS Code. Chuông báo và danh sách phiên AI cần Spark 1.10 và 0.42.82. Hai máy dùng chung Wi-Fi.

1. Trong VS Code mở một thư mục tin cậy, chạy lệnh **Spark: Kết nối điện thoại**.
2. Trong game chọn **Mac → Quét mã**, cho phép camera và đưa mã vào khung hình. Mã có hiệu lực 2 phút.

Chỉ cần quét một lần. Những lần sau, mở VS Code có bảng Spark hoặc Pixel Familiars đang hiện rồi mở game là tự kết nối, kể cả khi Mac đổi địa chỉ IP. Extension không tự chạy lúc VS Code khởi động, nên bảng cần hiện ít nhất một lần. Khi rời game, điện thoại ngừng hỏi dữ liệu và tự nối lại lúc quay về. Chỉ số trên màn hình theo thứ tự 5 giờ, tuần, context còn lại. Dấu gạch ngang biểu thị dữ liệu chưa có. Claude cần bật tùy chọn `pixelPet.claudeRateLimits` để nhận số liệu quota nếu nguồn hỗ trợ.

- **Mất kết nối:** số liệu cũ mờ đi trong lúc nối lại. Sau bốn lần không được, bảng ẩn đi và game tìm Mac mỗi 15 giây.
- **Nhiều cửa sổ VS Code:** cửa sổ đã ghép gửi dữ liệu. Khi cửa sổ đó đóng, một cửa sổ khác thay sau khoảng 12 giây. Để chọn cửa sổ khác, chạy **Spark: Kết nối điện thoại → Gửi usage của cửa sổ này**.
- **Ngắt tạm:** nhấn dấu × trên bảng. Game vẫn nhớ Mac và nối lại ở lần mở sau, hoặc khi nhấn **Mac → Kết nối lại**.
- **Quên máy:** trên điện thoại nhấn ⚙ hoặc **Mac**, chọn **Quên Mac này** và chạm lần nữa. Trên Mac chạy **Spark: Quên điện thoại đã ghép**, lệnh này hủy khóa của mọi điện thoại.
- **Không tìm thấy Mac:** một số Wi-Fi công cộng hoặc mạng khách chặn các máy nhìn thấy nhau. Hãy dùng mạng khác, hoặc bật điểm phát Wi-Fi trên điện thoại rồi cho Mac vào mạng đó. Nếu macOS hỏi, cho phép VS Code nhận kết nối.

Kết nối chỉ truyền số liệu và trạng thái đang làm việc qua mạng nội bộ, và được mã hóa bằng khóa trong mã QR. Điện thoại giữ khóa trong Android Keystore, Mac giữ trong kho bí mật của VS Code, tối đa bốn điện thoại. Khi đã ghép, VS Code mở một cổng trên mạng nội bộ và chỉ trả lời thiết bị có khóa. Chưa ghép điện thoại nào thì không có cổng nào mở.

Sau khi ghép đôi, thanh usage nằm bên dưới cảnh Spark. Khi xoay ngang, nhấn **Sang phải** hoặc **Xuống dưới** để đổi vị trí. Spark ghi nhớ vị trí cho lần chơi tiếp theo. Nhấn **Chi tiết** để xem thời gian đặt lại quota và phân bổ token, hoặc nhấn **Mac** để ẩn và hiện cả bảng. Spark cũng nhớ việc bạn ẩn bảng.

## Chuông báo xong task

Khi Claude hoặc Codex xong một lượt, điện thoại hiện tên phiên vừa xong, rung nhẹ và chuông vàng trên đảo ngân lên. Phiên đang chờ duyệt hoặc gặp lỗi cũng được báo. Âm thanh mặc định tắt, bật bằng nút loa hoặc trong **Cài đặt → Âm thanh**. Nhấn **Nghe thử chuông** để kiểm tra.

- **Khi rời game:** bật **Cài đặt → Hoạt động → Báo cả khi tắt màn hình** và cho phép Spark gửi thông báo. Android giữ một thông báo thường trực có nút **Dừng** trong lúc canh. Tính năng này mặc định tắt, tốn thêm pin và cần Android 8 trở lên. Không thấy Mac trong 20 phút thì Spark tự ngừng canh.
- **Máy Xiaomi:** HyperOS đóng băng Spark vài giây sau khi rời game. Nhấn **Cho phép chạy nền** ngay dưới công tắc và chọn **Không hạn chế** (No restrictions). Nếu điện thoại vẫn chặn, Spark nhắc ở lần mở sau. Nút dọn dẹp ứng dụng cũng dừng việc canh cho tới khi mở lại Spark.
- **Phiên nào được báo:** các phiên mà cửa sổ VS Code đang gửi dữ liệu theo dõi. Trạng thái chờ duyệt chỉ có khi công cụ ghi lại nó.
- **Riêng tư:** chỉ có loại công cụ, số thứ tự, tên mô hình, trạng thái và thời gian được gửi. Tên cuộc trò chuyện, prompt và câu trả lời không rời khỏi Mac. Điện thoại chỉ xem, không điều khiển được phiên.

## Pet và cài đặt

- **Nút bàn chân** mở bộ sưu tập: tìm theo tên, lọc theo thế hệ, cho pet ở lại đảo hoặc ẩn đi. Trang của từng pet có các dạng, hệ, kích thước, chiêu thức, quan hệ và nút **Xem trên đảo** để ngắm gần.
- **Nút thanh trượt** mở cài đặt: Thế giới (mùa, lễ hội, Cổ Thần, thiên tai, tàn tích, điềm trời), Linh hồn, Âm thanh, Hoạt động và Hệ thống. Mọi lựa chọn được lưu trên điện thoại.
- **Nút máy ảnh** hiện thanh công cụ: đổi đảo, tham quan, theo pet, tự xoay, đổi dạng, thách đấu và tìm di vật.

`npm run personal` vẽ ảnh chân dung cho từng dạng bằng chính mô hình trong bộ sưu tập, và chỉ vẽ lại mô hình đã đổi.

## Điều khiển

Chọn **Khám phá**. Kéo joystick bên trái để di chuyển, vuốt trên cảnh vật để xoay hướng nhìn. Giữ **Bay** hoặc **Hạ** để chỉnh độ cao. Khi đến gần pet có thể cưỡi, nút **Cưỡi** hiện ra. Chạm tên kỹ năng để tung chiêu.

Nhấn **Đến tim** khi núi đã hiện ra. Sau khi đáp xuống vai, đi theo đường vàng đến tinh thể, nhấn **Đánh thức**. Khi Cổ Thần xuất hiện, chọn một sự kiện trên thanh phía trên. Đến gần tinh thể hoặc mắt Cổ Thần để **Trấn an**.
