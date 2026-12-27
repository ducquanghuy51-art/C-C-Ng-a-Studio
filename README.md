# Cờ Cá Ngựa Studio

Trò chơi cờ cá ngựa dành cho 2–4 đội, hỗ trợ người chơi và máy, một hoặc hai xúc xắc, bốn chủ đề, quân ngựa 3D, âm thanh và lịch sử tua lại. Bản Android dùng Capacitor để chạy cùng mã React, TypeScript, Vite và Three.js của bản web.

## Chạy bản web

Cài Node.js 22.12 trở lên rồi chạy

```sh
npm ci
npm run dev
```

Mở địa chỉ được Vite hiển thị. Các lệnh kiểm tra và dựng web gồm

```sh
npm run lint
npm test
npm run build
```

## Dùng trên Android

Ứng dụng có mã `com.ducquanghuy51.cocangua`, tên **Cờ Cá Ngựa Studio** và phiên bản 1.0.0. Font, hình ảnh và âm thanh được đóng gói hoặc tạo trên thiết bị, không cần mạng để chơi. Nhấn vào quân sáng để di chuyển sau khi tung xúc xắc. Có thể xoay màn hình và dùng nút Back để tạm dừng hoặc về trang thiết lập.

Ván đang chơi, tối đa 120 mốc lịch sử, kết quả gần đây và cài đặt âm thanh/chủ đề được lưu trên thiết bị. Khi chuyển ứng dụng ra nền, ván tạm dừng. Nếu hệ thống đóng ứng dụng trong lúc hiệu ứng đang chạy, ván khôi phục từ trạng thái đã hoàn tất gần nhất.

## Dựng APK và AAB

1. Cài Android Studio, JDK 21, Android SDK Platform 36 và Build-Tools 36.0.0. Cài Platform-Tools nếu muốn kết nối thiết bị. Đặt `JAVA_HOME` và `ANDROID_HOME` phù hợp nếu dùng dòng lệnh.
2. Trong thư mục dự án, chạy

   ```sh
   npm ci
   npm run android:sync
   ```

3. Chạy `npm run android:open`, đợi Android Studio đồng bộ Gradle, chọn thiết bị rồi bấm Run. Để tạo bản phát hành có chữ ký, chọn **Build → Generate Signed Bundle / APK** và chọn khóa ký của bạn.
4. Hoặc dùng dòng lệnh từ thư mục `android`.

   Windows PowerShell

   ```powershell
   cd android
   .\gradlew.bat assembleDebug
   .\gradlew.bat bundleRelease
   ```

   macOS/Linux

   ```sh
   cd android
   chmod +x gradlew
   ./gradlew assembleDebug
   ./gradlew bundleRelease
   ```

APK debug nằm trong `android/app/build/outputs/apk/debug/`. AAB nằm trong `android/app/build/outputs/bundle/release/` và cần được ký bằng khóa phát hành trước khi phân phối. Sau mỗi thay đổi web, chạy lại `npm run android:sync` trước khi dựng Android.

## Dựng trên GitHub

Workflow **Android build** chạy khi đẩy lên `main` hoặc nhánh `feat/**`, khi mở pull request hoặc khi chạy thủ công. Tải artifact `cocangua-android` từ trang Actions của lần chạy để lấy APK debug và AAB chưa ký.

## Đồ họa

Android dùng WebGL cho bàn và xúc xắc 3D. Nếu thiết bị không hỗ trợ WebGL, ứng dụng chuyển sang quân SVG và mặt xúc xắc đơn giản để vẫn chơi được. Có thể tái tạo biểu tượng và màn khởi động bằng `python scripts/generate-android-art.py` sau khi cài Pillow.
