# Hiên Nhà Bun: tài khoản, chế độ khách và đồng bộ nhiều thiết bị

Tài liệu cho nhà phát triển, gồm 4 phần: kết quả rà soát dự án, kiến trúc đã làm, các bước bạn **phải tự cấu hình** (Supabase, GitHub Pages) và trạng thái kiểm thử.
Tài liệu không chứa khóa hay mật khẩu nào. Đừng dán khóa bí mật vào cuộc trò chuyện, vào mã nguồn hay vào tệp này.

---

## 1. Rà soát dự án (trước khi sửa)

| Mục | Hiện trạng |
|---|---|
| Khung ứng dụng | Web tĩnh, JavaScript thuần (không framework, không bước build). Các tệp `js/*.js` dạng IIFE, dùng chung không gian tên `window.B`. Hình vẽ là SVG sinh bằng mã. |
| Triển khai | Trước đây: Vercel lấy mã từ GitHub (`main`). Từ 14/12/2026: GitHub Pages, tự đưa lên mỗi khi `main` thay đổi (`.github/workflows/pages.yml`). |
| Supabase / xác thực | Chưa có. |
| localStorage | `hien-nha-bun:v1` là **toàn bộ** trạng thái trò chơi trong một đối tượng JSON (khoảng vài trăm KB), kèm bản dự phòng `hien-nha-bun:v1:backup` được ghi khi sang ngày mới. |
| IndexedDB | Cơ sở dữ liệu `hien-nha-bun` (phiên bản 2) có 2 kho: `photos` chứa ảnh tường ảnh (Blob JPEG) và `audio` chứa nhạc người dùng tự nhập. |
| Thú cưng | `S.bun`: chỉ số, cân nặng, quần áo, bộ đếm, căng thẳng. `S.pets[]`: bạn đồng hành cùng đồ dùng riêng. `S.generations[]`: các thế hệ Bun. |
| Công việc và kế hoạch | `S.tasks[]`, `S.dayPlan`, `S.nextPlan`, `S.plan` (giờ giấc), `S.learn` (học thời lượng), `S.history{}` (tối đa 400 ngày). |
| Xu | `S.coins`, `S.debt`. Mọi thay đổi số xu đều đi qua `B.earn`, `B.spend` và `B.refund` trong `state.js`. `S.ledger[]` là sổ chi tiêu để hiển thị. |
| Đồ đạc và phòng | `S.house`: `owned`, `placed`, `pos` (vị trí kéo thả), `stored`, cấp nhà. `S.pantry` là tủ đồ ăn. |
| Ảnh và nhạc | Danh sách ảnh nằm trong `S.photos[]`, còn ảnh thật nằm trong IndexedDB. Nhạc tự nhập nằm trong IndexedDB `audio`, cấu hình trong `S.audio`. |
| Cài đặt và tiến trình | `S.settings`, `S.audio`, `S.music`, `S.achievements`, `S.memories`, `S.streak`, `S.totals`. |
| Sao lưu | Xuất và nhập tệp JSON (kèm ảnh dạng data URL), có kiểm tra định dạng. |

**Dữ liệu then chốt cần giữ:** toàn bộ `hien-nha-bun:v1` và kho ảnh. Nhạc tự nhập được giữ trên từng máy và không đưa lên mây, vì dung lượng lớn và có thể dính bản quyền.

**Rủi ro khi chuyển sang tài khoản và cách xử lý:**
- **Trạng thái là một khối JSON lớn, logic trò chơi chạy trong trình duyệt.** Giữ nguyên mô hình đó, chia khối thành 11 "phần" và chỉ gửi phần đã đổi.
- **Mô phỏng chạy theo thời gian thực** (`lastTick`). Thiết bị nào mở cũng tự tính tiếp từ bản mới nhất, nên những thay đổi chỉ do thời gian trôi không cần gửi lên.
- **Hai thiết bị cùng sửa.** Mỗi lần lưu có số phiên bản `rev`. Lưu với `rev` cũ sẽ bị từ chối và người dùng được hỏi giữ bản nào.
- **Xu không thể tin hoàn toàn vào trình duyệt.** Dùng sổ xu bất biến trên máy chủ có mã giao dịch duy nhất. Số dư do máy chủ tính.

---

## 2. Kiến trúc đã làm

```
Trình duyệt                                   Supabase (Postgres + Auth + Storage)
───────────                                   ────────────────────────────────────
Cổng chào (js/account.js)                     auth.users  (email + mật khẩu tự đặt, mật khẩu được băm)
 ├─ Khách  → localStorage "hien-nha-bun:v1"  (không cần mạng, như cũ)
 └─ Đăng nhập / Tạo tài khoản / Quên mật khẩu ▶ phiên đăng nhập do supabase-js tự lưu
Tài khoản → ngăn đệm "hien-nha-bun:acct:<id>" (mở được khi mất mạng)
 js/sync.js: phần đã đổi + giao dịch xu ───▶ rpc save_game(base_rev, sections, events)
                                            ◀─ rev mới + số dư do máy chủ tính
 kiểm tra rev mỗi phút / khi quay lại trang ◀─ game_saves.rev  → tải bản mới nếu máy rảnh tay
 ảnh tường ảnh ─────────────────────────────▶ storage "photos/<user_id>/<id>.jpg" (riêng tư)
```

**Bảng** (xem `supabase/migrations/20261121000000_accounts_sync.sql`):
- `game_saves`: mỗi tài khoản một dòng, giữ `rev` để phát hiện xung đột.
- `game_sections`: các phần `core, bun, house, tasks, history, memories, health, pets, media, settings, misc` dạng `jsonb`, tối đa 5 MB mỗi phần.
- `coin_events`: sổ xu bất biến (chỉ thêm, không sửa, không xóa).
  - `unique(user_id, event_id)` để chống cộng trùng.
  - Trigger kiểm tra giới hạn mỗi giao dịch, trần 6000 xu mỗi 24 giờ, và mỗi tài khoản chỉ một số dư mở đầu.
- `migrations`: ghi nhận lần chuyển dữ liệu khách theo `migration_id`, nên chạy lại cũng không nhân đôi.
- `profiles`: hồ sơ tối thiểu.
- Không tạo bảng cho dữ liệu tĩnh như cửa tiệm hay món ăn.

**Bảo mật:**
- **RLS:** bật trên mọi bảng. Chính sách SELECT, INSERT và UPDATE chỉ áp dụng cho `auth.uid()`.
  - Không có chính sách DELETE.
  - Vai `anon` bị thu hồi mọi quyền.
  - Sổ xu không có quyền UPDATE hay DELETE.
- **Các hàm:** đều là `SECURITY INVOKER` (RLS vẫn áp dụng) với `search_path = ''`, chỉ vai `authenticated` được gọi.
- **Kho ảnh:** riêng tư, mỗi người chỉ đọc và ghi trong thư mục `<user_id>/`.
- **Khóa ở trình duyệt:** chỉ có URL và khóa **publishable/anon**, lấy từ `config.json` do GitHub Actions tạo lúc triển khai (từ hai Repository variables).
  - Quy trình triển khai và `js/cloud.js` đều từ chối khóa có dạng `service_role` hoặc `sb_secret_`.
- **Không cần quyền đặc biệt:** không có Edge Function hay khóa `service_role` nào được dùng, vì không thao tác nào cần quyền vượt RLS.
- **Phiên đăng nhập:** do supabase-js quản lý (luồng PKCE, tự làm mới token). Ứng dụng không tự lưu bí mật nào.
- **Thư viện ngoài:** `supabase-js@2.118.0` tải từ jsDelivr có khóa toàn vẹn SRI.

**Giới hạn cần biết:**
- Luật trò chơi (thưởng bao nhiêu xu cho việc gì) vẫn chạy trong trình duyệt. Máy chủ bảo đảm sổ xu không sửa được, không cộng trùng, từng giao dịch hợp lệ và không vượt trần mỗi ngày. Máy chủ **không** tự kiểm chứng việc bạn có làm xong công việc hay không; trò chơi năng suất tự khai báo không có cách nào kiểm chứng điều đó.
- Khi hai thiết bị xung đột và bạn chọn "Giữ dữ liệu trên thiết bị này", giao dịch xu của thiết bị kia vẫn còn trong sổ xu (không mất, không trùng). Riêng thay đổi khác của thiết bị kia, ví dụ công việc, sẽ được thay bằng bản bạn chọn.

**Hành vi người dùng:**
- **Người mới:** thấy cổng chào với 3 nút: "Vào nhà với tư cách khách" (nổi bật nhất), "Đăng nhập", "Tạo tài khoản mới".
- **Tài khoản:** email + mật khẩu tự đặt (ít nhất 8 ký tự, có chữ và số), người dùng tự nhớ. Quên thì bấm "Quên mật khẩu?", nhận mã 6 số qua email và đặt mật khẩu mới ngay trong ứng dụng. Đang đăng nhập thì đổi mật khẩu trong hộp "Tài khoản và đồng bộ".
- **Người đang dùng sẵn trên máy:** vào thẳng như trước, chỉ thấy **một lần** lời nhắc nhẹ về tài khoản.
- **Khách → tài khoản:** vào Cài đặt hoặc nút đám mây, mục "Đồng bộ và lưu tài khoản", chọn Đăng nhập hoặc Tạo tài khoản mới.
  - Tài khoản trống: xem tóm tắt dữ liệu, xác nhận, rồi tải ảnh lên. Sau đó toàn bộ thế giới được ghi trong **một giao dịch** và đối chiếu từng phần với bản gửi đi. Chỉ khi khớp mới đánh dấu đã chuyển. Bản khách trên máy được giữ nguyên.
  - Tài khoản đã có dữ liệu: không gộp, không ghi đè. Có các lựa chọn "Sử dụng dữ liệu trên tài khoản", "Xem lại dữ liệu đang có trên thiết bị" (bảng so sánh) và "Lưu bản sao lưu trước khi xử lý".
  - Bị gián đoạn: dữ liệu trên máy còn nguyên. Thử lại dùng **cùng mã chuyển**, máy chủ nhận ra thì không tạo bản trùng.
- **Trạng thái đồng bộ:** chấm màu trên nút đám mây và trong hộp "Tài khoản và đồng bộ". Các trạng thái là "Đang đồng bộ...", "Đã đồng bộ.", "Chưa đồng bộ.", "Đồng bộ thất bại." kèm nút "Thử lại", và giờ đồng bộ thành công lần cuối.
- **Đăng xuất:** nếu đã đồng bộ hết thì dữ liệu tài khoản bị xóa khỏi máy, để giữ riêng tư trên máy dùng chung. Nếu còn thay đổi chưa gửi thì giữ lại để gửi khi đăng nhập lại.

---

## 3. Việc bạn cần tự cấu hình

Thứ tự: Supabase, rồi GitHub (Pages và hai biến cấu hình). Không cần Google Cloud hay Vercel nữa.
Khuyên dùng **hai dự án Supabase**: một để thử trên máy, một cho bản thật.

### 3.1. Tạo dự án Supabase và chạy lược đồ
1. Vào https://supabase.com/dashboard và tạo dự án mới. Chọn vùng gần người dùng, ví dụ Singapore.
2. Vào **SQL Editor** → New query, dán toàn bộ `supabase/migrations/20261121000000_accounts_sync.sql` rồi bấm **Run**. Chạy lại nhiều lần vẫn an toàn.
3. Lấy 2 giá trị **công khai** ở **Project Settings → API Keys** (hoặc **Data API**):
   - **Project URL**: `https://<project-ref>.supabase.co`
   - **Publishable key** `sb_publishable_…`, hoặc khóa **anon** (legacy).
   - **Không** lấy `service_role` hay `sb_secret_…`, ứng dụng không cần chúng.

### 3.2. Cấu hình đăng nhập bằng email và mật khẩu (Authentication)
1. **URL Configuration**
   - **Site URL**: `https://nghuybao.github.io/Hi-n-Nh-Bun/`
   - **Redirect URLs**: thêm `https://nghuybao.github.io/Hi-n-Nh-Bun/**` và, ở dự án thử, `http://localhost:5173/**`.
   - Ứng dụng không dùng đường liên kết trong thư (chỉ dùng mã 6 số), nhưng Supabase vẫn cần hai mục này.
2. **Sign In / Providers → Email**
   - Bật **Email**. Tắt các nhà cung cấp khác (Google...) nếu đã bật trước đây.
   - **Minimum password length**: 8. Ở **Password requirements** chọn "Letters and digits" cho khớp với ứng dụng.
   - **Email OTP Length**: 6. **Email OTP Expiration**: khoảng 600 giây (10 phút).
   - **Confirm email**: chọn một trong hai:
     - **Tắt** (đơn giản nhất): tạo tài khoản xong là vào luôn. Đổi lại, ai cũng có thể đăng ký bằng email không phải của mình. Chỉ chủ thật của email mới nhận được mã đặt lại mật khẩu, nên tài khoản vẫn an toàn.
     - **Bật**: sau khi tạo tài khoản, người dùng phải nhập mã 6 số gửi qua email. Ứng dụng đã có sẵn màn hình nhập mã này.
3. **Emails → Templates**: để thư gửi **mã 6 số** thay vì đường liên kết.
   - Mẫu **Reset Password** (bắt buộc, dùng cho "Quên mật khẩu"):
     - Tiêu đề: `Mã đặt lại mật khẩu Hiên Nhà Bun: {{ .Token }}`
     - Nội dung (HTML):
       ```html
       <div style="font-family:Arial,sans-serif;color:#4B3A2C">
         <h2 style="color:#6B4A32">Đặt lại mật khẩu</h2>
         <p>Nhập mã sau vào Hiên Nhà Bun để tạo mật khẩu mới:</p>
         <p style="font-size:30px;font-weight:700;letter-spacing:8px;color:#BF7430">{{ .Token }}</p>
         <p>Mã có hiệu lực trong 10 phút. Nếu bạn không yêu cầu, hãy bỏ qua thư này; mật khẩu cũ vẫn dùng được.</p>
       </div>
       ```
   - Mẫu **Confirm signup** (chỉ cần khi bật Confirm email): giống mẫu trên, đổi tiêu đề thành `Mã xác nhận Hiên Nhà Bun: {{ .Token }}` và câu "để tạo mật khẩu mới" thành "để hoàn tất tạo tài khoản".
   - Đừng để `{{ .ConfirmationURL }}` trong mẫu.
4. **Emails → SMTP Settings**: dịch vụ gửi thư mặc định của Supabase chỉ để thử. Nó gửi rất ít thư mỗi giờ và có thể chỉ gửi tới email thành viên dự án.
   - **Bản thật nên** cấu hình SMTP riêng, ví dụ Resend, Brevo hoặc Postmark, với tên miền gửi đã xác minh. Nếu không, nút "Quên mật khẩu" có thể không gửi được thư cho người khác.
   - Tên người gửi gợi ý: "Hiên Nhà Bun".
5. **Rate Limits**: giữ mặc định. Mỗi email chờ khoảng 60 giây mới gửi lại mã được; ứng dụng đếm ngược đúng 60 giây.

**Mật khẩu được lưu thế nào:** mật khẩu đi thẳng từ trình duyệt tới Supabase Auth qua HTTPS và được băm (bcrypt) ở đó. Ứng dụng không lưu mật khẩu ở đâu cả, kể cả localStorage. Không ai, kể cả bạn trong bảng điều khiển Supabase, xem lại được mật khẩu; quên thì chỉ có cách đặt lại.

### 3.3. GitHub Pages
1. Trên GitHub, vào kho `Hi-n-Nh-Bun` → **Settings → Pages** → mục **Build and deployment** → **Source** chọn **GitHub Actions**.
   - GitHub Pages miễn phí với kho công khai. Kho riêng tư cần gói GitHub Pro trở lên.
2. **Settings → Secrets and variables → Actions → tab Variables → New repository variable**, thêm 2 biến:
   - `SUPABASE_URL` = Project URL của dự án **bản thật**
   - `SUPABASE_PUBLISHABLE_KEY` = khóa publishable (hoặc anon) của dự án đó
   - Đây là giá trị công khai nên đặt ở **Variables**, không cần Secrets. Tuyệt đối không dùng khóa `service_role` hay `sb_secret_`; quy trình sẽ dừng nếu thấy khóa bí mật.
   - Chưa đặt hai biến này thì trang vẫn chạy, chỉ có chế độ khách.
3. Mỗi lần nhánh `main` thay đổi (gộp pull request hoặc đẩy thẳng), quy trình `.github/workflows/pages.yml` tự chạy:
   - Chỉ gói `index.html`, `css/`, `js/`, `assets/`. Các thư mục `tools/`, `tests/`, `supabase/`, `docs/` không được đưa lên.
   - Tạo `config.json` từ hai biến ở bước 2.
   - Đưa lên `https://nghuybao.github.io/Hi-n-Nh-Bun/` sau khoảng 1 phút. Xem tiến độ ở tab **Actions**.
   - Muốn chạy lại mà không cần đổi mã: tab Actions → "Đưa lên GitHub Pages" → **Run workflow**.
4. Kiểm tra: mở `https://nghuybao.github.io/Hi-n-Nh-Bun/config.json`. Phải thấy `{"enabled":true,"url":…,"key":"sb_publishable_…"}`.
5. **Vercel cũ:** các tệp riêng của Vercel (`api/config.js`, `vercel.json`) đã được bỏ. Nếu dự án Vercel vẫn nối với kho, nó sẽ tiếp tục dựng bản tĩnh nhưng chỉ có chế độ khách. Khi Pages chạy ổn, bạn có thể ngắt Vercel trong Vercel → Project → Settings → Git (hoặc xóa dự án).
   - Lưu ý: dữ liệu chế độ khách nằm trong trình duyệt **theo từng địa chỉ trang**. Dữ liệu khách ở `hiennhabun.vercel.app` không tự có ở địa chỉ GitHub Pages. Muốn mang sang: ở trang cũ vào Cài đặt → xuất tệp sao lưu, rồi ở trang mới vào Cài đặt → nhập tệp đó. Làm việc này **trước khi** ngắt Vercel.

### 3.4. Chạy thử trên máy
1. Chép `config.local.example.json` thành `config.local.json`. Tệp này đã được git bỏ qua.
2. Điền URL và khóa **publishable của dự án thử** vào tệp.
3. Chạy `powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Open`. Ứng dụng chạy ở `http://localhost:5173` và đọc cấu hình qua `/config.json`.
4. Xóa `config.local.json` thì ứng dụng quay về chỉ có chế độ khách.

### 3.5. Sau khi cấu hình: chạy kiểm thử bảo mật
1. Tạo ít nhất 2 tài khoản thử bằng hai email khác nhau.
2. **SQL Editor:** chạy `supabase/tests/rls_test.sql`. Mọi dòng phải là `PASS`. Tệp tự hoàn tác, không để lại dữ liệu.
3. **Trình duyệt:** đăng nhập ứng dụng ở `http://localhost:5173`, mở `http://localhost:5173/tests/security.html` rồi bấm "Chạy kiểm tra". Trang thử truy cập trái phép qua API thật và quét mã tìm khóa bí mật.

---

## 4. Trạng thái kiểm thử

**Đợt 14/12/2026: đăng nhập bằng mật khẩu, quên mật khẩu, tích việc lúc tối muộn.** Đã chạy thật trong ứng dụng; phần tài khoản chạy trên backend giả lập cục bộ (`tests/mock-supabase.js`), **không phải Supabase thật**.
- Cổng chào có 3 nút: khách, Đăng nhập, Tạo tài khoản mới.
- Tạo tài khoản: báo lỗi khi mật khẩu dưới 8 ký tự, khi hai lần nhập khác nhau, khi email đã có tài khoản (vẫn giữ những gì đã gõ). Tạo đúng thì vào thẳng nhà.
- Máy chủ bật xác nhận email: hiện màn hình nhập mã, báo lỗi khi mã không đủ 6 số, nhập đúng mã thì vào nhà.
- Đổi mật khẩu trong hộp "Tài khoản và đồng bộ": báo khi trùng mật khẩu cũ, đổi đúng thì báo thành công.
- Đăng xuất rồi đăng nhập bằng mật khẩu cũ: báo "Email hoặc mật khẩu chưa đúng".
- Quên mật khẩu: gửi mã, đếm ngược 60 giây trước khi gửi lại, mã sai bị từ chối, mã đúng + mật khẩu mới thì vào nhà. Đăng nhập lại bằng mật khẩu mới thấy lại đúng công việc đã đồng bộ.
- Khách → Tạo tài khoản trong hộp tài khoản → chuyển dữ liệu khách lên tài khoản → thấy đủ công việc.
- Không có `config.json` hợp lệ: cổng chỉ có chế độ khách, báo "Đăng nhập chưa được bật".
- Lúc 23:30, việc chưa xếp vừa vẫn có ô tích hoàn thành; lúc 00:40 hôm sau vẫn tính cho ngày hôm trước; sau 4 giờ sáng mới sang ngày mới và việc chưa xong được dời sang.
- Không có lỗi trong console.

**Đợt 21/11/2026** (luồng đồng bộ, vẫn dùng nguyên): chuyển dữ liệu khách kể cả ảnh, mất mạng giữa chừng, thử lại không tạo bản trùng, chỉ gửi phần đã đổi, hai thiết bị tự nhận thay đổi của nhau, xung đột có hộp chọn, tài khoản đã có dữ liệu thì không gộp xu, phần thưởng trùng mã chỉ tính một lần, đăng xuất xóa dữ liệu tài khoản khỏi máy, giao diện 375px không tràn ngang.

**Chưa chạy, cần dự án Supabase thật và GitHub Pages đã bật:**
- Thư đặt lại mật khẩu thật (và thư xác nhận nếu bật Confirm email), kể cả giới hạn gửi thật.
- `supabase/tests/rls_test.sql` và `tests/security.html` trên cơ sở dữ liệu thật.
- Quy trình GitHub Actions chạy thật và trang trên `nghuybao.github.io`.

Khi cấu hình xong, hãy chạy mục 3.5 và thử lại các luồng trên với dự án thật.
