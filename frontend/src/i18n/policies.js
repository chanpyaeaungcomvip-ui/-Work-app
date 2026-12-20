const en = {
  rulesTitle: 'Company Rules',
  rulesSub: 'Tasks, commission, wallet, VIP and Lucky Gift — as used in this app',
  termsTitle: 'Terms and Conditions',
  privacyTitle: 'Privacy Policy',
  back: 'Back',
  terms: [
    'You must be 18 or older to register and use this app.',
    'Daily Order Tasks, VIP levels, commission rates, and Lucky Gift rules are set by the platform and may change. A completed task keeps the commission rate that was active when that task started.',
    'Deposits need transfer proof and admin approval. Withdrawals go only to your linked verified bank. Minimum withdrawal is 8.00 USD. Fake proofs or abuse may freeze or ban the account.',
    'Finish today’s Order Tasks (including any extra VIP round) before withdrawing. Keep your login and transaction password secret. By creating an account you agree to these rules.',
  ],
  privacy: [
    'We collect account details (username, phone), wallet activity, task history, and Live Chat messages to run the service.',
    'Deposit screenshots are used only for verification. Chat photos and messages are visible to support staff.',
    'We do not sell your personal data. Access is limited to authorized admin and staff for operations and security.',
    'Contact Customer Service in Live Chat if you need help with your account data.',
  ],
  rules: [
    {
      slug: 'daily-task-limit',
      category: 'Tasks',
      title: 'Daily Order Tasks',
      body: 'Each VIP level has a daily order quota (Basic is 30). The quota resets at midnight, Yangon time. After you finish the first round, one extra round of the new level’s daily tasks can be granted that same day if you upgrade. You must finish every remaining task, including that extra round, before you can withdraw.',
    },
    {
      slug: 'products',
      category: 'Tasks',
      title: 'Order products',
      body: 'Each order shows a product priced at or below your available balance. The same product is not shown twice in the same day’s 30 (or extra) tasks.',
    },
    {
      slug: 'commission-base',
      category: 'Commission',
      title: 'Commission',
      body: 'Commission = order amount × your VIP commission rate. The rate locked when the task starts is the rate you keep. Lucky Gift orders use the commission assigned with that gift.',
    },
    {
      slug: 'lucky-gift',
      category: 'Lucky Gift',
      title: 'Lucky Gift',
      body: 'The system may randomly assign a Lucky Gift during your daily Order Tasks, with a required deposit (for example task 20 with 300 USD). Staff do not choose it. That amount is extra: profits from earlier tasks do not reduce it. Deposit the full amount, then submit. Until the Lucky Gift is completed you cannot start the next task.',
    },
    {
      slug: 'deposit-approval',
      category: 'Wallet',
      title: 'Deposits',
      body: 'Transfer in USD and upload proof. Admin must approve before the money is added to Available Balance. Only one pending deposit is allowed. Fake proofs can freeze or ban the account. Processing is usually 5–15 minutes.',
    },
    {
      slug: 'withdrawal-reserve',
      category: 'Wallet',
      title: 'Withdrawals',
      body: 'Minimum withdrawal is 8.00 USD to your linked verified bank only. Enter the transaction password from registration. The amount is reserved from Available Balance; if admin rejects, it returns. Only one pending withdrawal is allowed. Complete today’s Order Tasks first.',
    },
    {
      slug: 'level-upgrade',
      category: 'VIP',
      title: 'VIP levels',
      body: 'VIP level follows total approved deposits. Each level has a deposit range and a daily task quota. An extra task round is granted only once after you finish the first round that day.',
    },
    {
      slug: 'account',
      category: 'Account',
      title: 'Account rules',
      body: 'Keep your login and transaction password secret. Follow platform rules. Abuse, fake documents, or fraud may suspend the account. Use Live Chat for support.',
    },
  ],
};

const ja = {
  rulesTitle: '会社ルール',
  rulesSub: 'このアプリのタスク・手数料・ウォレット・VIP・Lucky Gift',
  termsTitle: '利用規約',
  privacyTitle: 'プライバシーポリシー',
  back: '戻る',
  terms: [
    '本アプリの登録・利用は18歳以上の方に限ります。',
    'デイリー注文タスク、VIPレベル、手数料率、Lucky Gift のルールはプラットフォームが定め、変更されることがあります。完了済みタスクは開始時点の手数料率を維持します。',
    '入金には送金証明と管理者承認が必要です。出金は連携済みの本人名義銀行口座のみ、最低 8.00 USD です。偽の証明や不正は凍結・停止の対象です。',
    '出金の前に、当日の注文タスク（VIP追加ラウンドを含む）を完了してください。ログインパスワードと取引パスワードは他人に知らせないでください。アカウント作成により本規約に同意したものとします。',
  ],
  privacy: [
    'サービス運営のため、ユーザー名、電話番号、ウォレット履歴、タスク履歴、ライブチャットを取り扱います。',
    '入金スクリーンショットは確認のみに使います。チャットの画像とメッセージはサポート担当が見られます。',
    '個人データを販売しません。アクセスは業務・セキュリティのための承認済み管理者・スタッフに限られます。',
    'アカウントデータについて不明な点はライブチャットのカスタマーサービスへご連絡ください。',
  ],
  rules: [
    {
      slug: 'daily-task-limit',
      category: 'タスク',
      title: 'デイリー注文タスク',
      body: 'VIPレベルごとに1日の注文上限があります（Basic は 30）。上限はヤンゴン時間の午前0時にリセットされます。1ラウンド完了後にレベルアップすると、同日に新レベルの追加ラウンドが1回付与されることがあります。出金の前に、追加ラウンドを含む残りタスクをすべて完了してください。',
    },
    {
      slug: 'products',
      category: 'タスク',
      title: '注文商品',
      body: '各注文は利用可能残高以下の価格の商品です。同じ日のタスク（追加ラウンド含む）で同じ商品は2回表示されません。',
    },
    {
      slug: 'commission-base',
      category: '手数料',
      title: '手数料',
      body: '手数料 ＝ 注文金額 × VIP手数料率。タスク開始時に確定した率が適用されます。Lucky Gift は当該ギフトに割り当てられた率を使います。',
    },
    {
      slug: 'lucky-gift',
      category: 'Lucky Gift',
      title: 'Lucky Gift',
      body: 'システムがデイリー注文タスクの途中で Lucky Gift をランダムに割り当てることがあります（例：20回目で 300 USD）。管理者が指定するものではありません。この金額は追加分で、それ以前のタスク利益では減りません。全額入金してから送信してください。完了するまで次のタスクは開始できません。',
    },
    {
      slug: 'deposit-approval',
      category: 'ウォレット',
      title: '入金',
      body: 'USD で送金し、証明をアップロードします。管理者承認後に利用可能残高へ入ります。保留中の入金は1件のみです。偽の証明は凍結・停止の対象です。処理は通常 5〜15 分です。',
    },
    {
      slug: 'withdrawal-reserve',
      category: 'ウォレット',
      title: '出金',
      body: '最低出金は 8.00 USD、連携済み確認済み銀行のみです。登録時の取引パスワードを入力します。申請時に残高から予約され、却下されると戻ります。保留中の出金は1件のみ。先に当日の注文タスクを完了してください。',
    },
    {
      slug: 'level-upgrade',
      category: 'VIP',
      title: 'VIPレベル',
      body: 'VIPは承認済み入金累計に従います。各レベルに入金レンジと1日タスク数が設定されます。追加ラウンドは、その日の1ラウンド完了後に1回だけ付与されます。',
    },
    {
      slug: 'account',
      category: 'アカウント',
      title: 'アカウント規則',
      body: 'ログインと取引パスワードは秘密にしてください。不正、偽書類、詐欺は停止の対象です。サポートはライブチャットをご利用ください。',
    },
  ],
};

const ko = {
  rulesTitle: '회사 규정',
  rulesSub: '이 앱의 작업, 수수료, 지갑, VIP, Lucky Gift',
  termsTitle: '이용약관',
  privacyTitle: '개인정보처리방침',
  back: '뒤로',
  terms: [
    '이 앱은 18세 이상만 가입하고 사용할 수 있습니다.',
    '일일 주문 작업, VIP 레벨, 수수료율, Lucky Gift 규칙은 플랫폼이 정하며 변경될 수 있습니다. 완료된 작업은 시작 당시 수수료율을 유지합니다.',
    '입금은 이체 증빙과 관리자 승인이 필요합니다. 출금은 연결된 인증 은행으로만, 최소 8.00 USD입니다. 가짜 증빙이나 부정 이용은 정지될 수 있습니다.',
    '출금 전에 오늘의 주문 작업(VIP 추가 라운드 포함)을 완료하세요. 로그인 및 거래 비밀번호를 비밀로 하세요. 가입 시 본 약관에 동의합니다.',
  ],
  privacy: [
    '서비스 운영을 위해 사용자 이름, 전화번호, 지갑 내역, 작업 기록, 라이브 채팅을 수집합니다.',
    '입금 스크린샷은 확인에만 사용합니다. 채팅 사진과 메시지는 지원 직원이 볼 수 있습니다.',
    '개인정보를 판매하지 않습니다. 접근은 운영·보안을 위한 승인된 관리자/직원으로 제한됩니다.',
    '계정 데이터 문의는 라이브 채팅 고객센터로 연락하세요.',
  ],
  rules: [
    {
      slug: 'daily-task-limit',
      category: '작업',
      title: '일일 주문 작업',
      body: 'VIP 레벨마다 하루 주문 한도가 있습니다(Basic 30회). 한도는 양곤 시간 자정에 초기화됩니다. 첫 라운드 완료 후 레벨이 오르면 그날 새 레벨의 추가 라운드가 한 번 주어질 수 있습니다. 출금 전에 추가 라운드를 포함한 남은 작업을 모두 완료해야 합니다.',
    },
    {
      slug: 'products',
      category: '작업',
      title: '주문 상품',
      body: '각 주문은 사용 가능 잔액 이하 가격의 상품입니다. 같은 날 작업(추가 라운드 포함)에서 같은 상품은 두 번 나오지 않습니다.',
    },
    {
      slug: 'commission-base',
      category: '수수료',
      title: '수수료',
      body: '수수료 = 주문 금액 × VIP 수수료율. 작업 시작 시 확정된 율이 적용됩니다. Lucky Gift는 해당 선물에 배정된 율을 사용합니다.',
    },
    {
      slug: 'lucky-gift',
      category: 'Lucky Gift',
      title: 'Lucky Gift',
      body: '시스템이 일일 주문 작업 중에 Lucky Gift를 무작위로 부여할 수 있습니다(예: 20회에 300 USD). 관리자가 지정하는 것이 아닙니다. 이 금액은 추가분이며 이전 작업 수익으로 줄지 않습니다. 전액을 입금한 뒤 제출하세요. 완료 전에는 다음 작업을 시작할 수 없습니다.',
    },
    {
      slug: 'deposit-approval',
      category: '지갑',
      title: '입금',
      body: 'USD로 이체하고 증빙을 업로드합니다. 관리자 승인 후 사용 가능 잔액에 반영됩니다. 대기 중인 입금은 1건만 가능합니다. 가짜 증빙은 정지될 수 있습니다. 처리 시간은 보통 5–15분입니다.',
    },
    {
      slug: 'withdrawal-reserve',
      category: '지갑',
      title: '출금',
      body: '최소 출금은 8.00 USD이며 연결된 인증 은행만 가능합니다. 가입 시 거래 비밀번호를 입력합니다. 신청 시 잔액에서 예약되고, 거절되면 반환됩니다. 대기 출금은 1건만. 먼저 오늘의 주문 작업을 완료하세요.',
    },
    {
      slug: 'level-upgrade',
      category: 'VIP',
      title: 'VIP 레벨',
      body: 'VIP는 승인된 총 입금액을 따릅니다. 각 레벨에 입금 구간과 일일 작업 수가 있습니다. 추가 라운드는 그날 첫 라운드 완료 후 한 번만 부여됩니다.',
    },
    {
      slug: 'account',
      category: '계정',
      title: '계정 규칙',
      body: '로그인 및 거래 비밀번호를 비밀로 하세요. 부정, 위조 서류, 사기는 정지될 수 있습니다. 지원은 라이브 채팅을 이용하세요.',
    },
  ],
};

const ms = {
  rulesTitle: 'Peraturan syarikat',
  rulesSub: 'Tugasan, komisen, dompet, VIP dan Lucky Gift dalam aplikasi ini',
  termsTitle: 'Terma dan Syarat',
  privacyTitle: 'Dasar Privasi',
  back: 'Kembali',
  terms: [
    'Anda mesti berumur 18 tahun ke atas untuk daftar dan guna aplikasi ini.',
    'Tugasan pesanan harian, tahap VIP, kadar komisen dan Lucky Gift ditetapkan platform dan boleh berubah. Tugasan yang sudah siap mengekalkan kadar semasa ia bermula.',
    'Deposit perlukan bukti pindahan dan kelulusan admin. Pengeluaran hanya ke bank disahkan yang dipautkan. Minimum 8.00 USD. Bukti palsu atau penyalahgunaan boleh bekukan atau haramkan akaun.',
    'Siapkan Tugasan Pesanan hari ini (termasuk pusingan VIP tambahan) sebelum keluarkan wang. Simpan kata laluan log masuk dan transaksi. Dengan mencipta akaun, anda bersetuju dengan terma ini.',
  ],
  privacy: [
    'Kami kumpul nama pengguna, telefon, aktiviti dompet, sejarah tugasan dan sembang Live Chat untuk menjalankan perkhidmatan.',
    'Tangkapan skrin deposit digunakan untuk pengesahan sahaja. Gambar dan mesej sembang dilihat kakitangan sokongan.',
    'Kami tidak jual data peribadi. Akses terhad kepada admin/staf yang dibenarkan untuk operasi dan keselamatan.',
    'Hubungi Khidmat Pelanggan dalam Live Chat jika anda perlukan bantuan data akaun.',
  ],
  rules: [
    {
      slug: 'daily-task-limit',
      category: 'Tugasan',
      title: 'Tugasan pesanan harian',
      body: 'Setiap tahap VIP ada kuota pesanan harian (Basic 30). Kuota diset semula tengah malam waktu Yangon. Selepas pusingan pertama siap, satu pusingan tambahan tahap baharu boleh diberi pada hari yang sama jika anda naik tahap. Siapkan semua tugasan tinggal termasuk pusingan tambahan sebelum keluarkan wang.',
    },
    {
      slug: 'products',
      category: 'Tugasan',
      title: 'Produk pesanan',
      body: 'Setiap pesanan menunjukkan produk pada atau bawah baki tersedia. Produk yang sama tidak dipaparkan dua kali dalam tugasan hari yang sama.',
    },
    {
      slug: 'commission-base',
      category: 'Komisen',
      title: 'Komisen',
      body: 'Komisen = jumlah pesanan × kadar komisen VIP. Kadar semasa tugasan bermula dikekalkan. Lucky Gift guna kadar yang ditetapkan bersama hadiah itu.',
    },
    {
      slug: 'lucky-gift',
      category: 'Lucky Gift',
      title: 'Lucky Gift',
      body: 'Sistem boleh secara rawak memberikan Lucky Gift semasa tugasan pesanan harian (contoh tugasan 20 dengan 300 USD). Ia bukan pilihan admin. Amaun itu tambahan: keuntungan tugasan awal tidak mengurangkannya. Deposit penuh kemudian hantar. Sehingga siap, tugasan seterusnya tidak boleh dimulakan.',
    },
    {
      slug: 'deposit-approval',
      category: 'Dompet',
      title: 'Deposit',
      body: 'Pindah dalam USD dan muat naik bukti. Admin mesti lulus sebelum wang masuk Baki Tersedia. Hanya satu deposit tertunggu. Bukti palsu boleh bekukan akaun. Proses biasanya 5–15 minit.',
    },
    {
      slug: 'withdrawal-reserve',
      category: 'Dompet',
      title: 'Pengeluaran',
      body: 'Minimum 8.00 USD ke bank disahkan yang dipautkan sahaja. Masukkan kata laluan transaksi semasa daftar. Amaun dikhaskan dari baki; jika ditolak, dikembalikan. Hanya satu pengeluaran tertunggu. Siapkan tugasan hari ini dahulu.',
    },
    {
      slug: 'level-upgrade',
      category: 'VIP',
      title: 'Tahap VIP',
      body: 'Tahap VIP ikut jumlah deposit diluluskan. Setiap tahap ada julat deposit dan kuota tugasan harian. Pusingan tambahan diberi sekali sahaja selepas pusingan pertama hari itu siap.',
    },
    {
      slug: 'account',
      category: 'Akaun',
      title: 'Peraturan akaun',
      body: 'Rahsiakan kata laluan log masuk dan transaksi. Penipuan atau dokumen palsu boleh gantung akaun. Guna Live Chat untuk sokongan.',
    },
  ],
};

const th = {
  rulesTitle: 'กฎของบริษัท',
  rulesSub: 'งาน ค่าคอมมิชชัน กระเป๋าเงิน VIP และ Lucky Gift ตามแอปนี้',
  termsTitle: 'ข้อกำหนดและเงื่อนไข',
  privacyTitle: 'นโยบายความเป็นส่วนตัว',
  back: 'กลับ',
  terms: [
    'ต้องมีอายุ 18 ปีขึ้นไปจึงจะสมัครและใช้แอปนี้ได้',
    'งานสั่งซื้อรายวัน ระดับ VIP อัตราค่าคอมมิชชัน และ Lucky Gift กำหนดโดยแพลตฟอร์มและอาจเปลี่ยนได้ งานที่เสร็จแล้วใช้อัตรา ณ เวลาที่เริ่มงาน',
    'การฝากต้องมีหลักฐานโอนและผู้ดูแลอนุมัติ การถอนไปเฉพาะบัญชีธนาคารที่ยืนยันแล้ว ขั้นต่ำ 8.00 USD หลักฐานปลอมหรือการใช้ในทางผิดอาจถูกระงับบัญชี',
    'ทำ Order Task ของวันนี้ให้ครบ (รวมรอบ VIP พิเศษ) ก่อนถอนเงิน เก็บรหัสผ่านเข้าสู่ระบบและรหัสทำรายการเป็นความลับ การสร้างบัญชีถือว่ายอมรับข้อกำหนดนี้',
  ],
  privacy: [
    'เรารวบรวมชื่อผู้ใช้ โทรศัพท์ ประวัติกระเป๋าเงิน ประวัติงาน และแชทสด เพื่อให้บริการ',
    'สลิปฝากเงินใช้เพื่อตรวจสอบเท่านั้น รูปและข้อความแชทเจ้าหน้าที่ซัพพอร์ตมองเห็นได้',
    'เราไม่ขายข้อมูลส่วนบุคคล การเข้าถึงจำกัดเฉพาะแอดมิน/พนักงานที่ได้รับอนุญาต',
    'ติดต่อฝ่ายบริการลูกค้าในแชทสดหากต้องการความช่วยเหลือเรื่องข้อมูลบัญชี',
  ],
  rules: [
    {
      slug: 'daily-task-limit',
      category: 'งาน',
      title: 'งานสั่งซื้อรายวัน',
      body: 'แต่ละระดับ VIP มีโควตางานต่อวัน (Basic 30) รีเซ็ตเที่ยงคืนตามเวลาย่างกุ้ง หลังจบรอบแรก หากอัประดับ อาจได้รอบพิเศษของระดับใหม่อีกหนึ่งรอบในวันเดียวกัน ต้องทำงานที่เหลือรวมรอบพิเศษให้ครบก่อนถอนเงิน',
    },
    {
      slug: 'products',
      category: 'งาน',
      title: 'สินค้าในออเดอร์',
      body: 'แต่ละออเดอร์เป็นสินค้าราคาไม่เกินยอดที่ใช้ได้ สินค้าชิ้นเดียวกันจะไม่ขึ้นซ้ำในงานวันเดียวกัน',
    },
    {
      slug: 'commission-base',
      category: 'ค่าคอมมิชชัน',
      title: 'ค่าคอมมิชชัน',
      body: 'ค่าคอมมิชชัน = ยอดออเดอร์ × อัตรา VIP อัตราตอนเริ่มงานคืออัตราที่ใช้ Lucky Gift ใช้อัตราที่กำหนดพร้อมของขวัญนั้น',
    },
    {
      slug: 'lucky-gift',
      category: 'Lucky Gift',
      title: 'Lucky Gift',
      body: 'ระบบอาจสุ่มมอบ Lucky Gift ระหว่างงานสั่งซื้อรายวัน (เช่น งานที่ 20 เป็น 300 USD) ไม่ใช่แอดมินเป็นผู้เลือก ยอดนี้เป็นยอดเพิ่ม กำไรงานก่อนหน้าไม่ลด ท่านต้องฝากเต็มจำนวนแล้วส่ง จนกว่าจะเสร็จจะเริ่มงานถัดไปไม่ได้',
    },
    {
      slug: 'deposit-approval',
      category: 'กระเป๋าเงิน',
      title: 'ฝากเงิน',
      body: 'โอนเป็น USD แล้วอัปโหลดหลักฐาน แอดมินอนุมัติแล้วเงินเข้ายอดที่ใช้ได้ ฝากที่รออนุมัติได้ครั้งละ 1 รายการ หลักฐานปลอมอาจถูกระงับ ใช้เวลาประมาณ 5–15 นาที',
    },
    {
      slug: 'withdrawal-reserve',
      category: 'กระเป๋าเงิน',
      title: 'ถอนเงิน',
      body: 'ถอนขั้นต่ำ 8.00 USD ไปธนาคารที่ยืนยันแล้วเท่านั้น ใส่รหัสทำรายการตอนสมัคร ยอดจะถูกกันจากยอดที่ใช้ได้ หากปฏิเสธจะคืน รออนุมัติได้ครั้งละ 1 รายการ ต้องทำงานวันนี้ให้ครบก่อน',
    },
    {
      slug: 'level-upgrade',
      category: 'VIP',
      title: 'ระดับ VIP',
      body: 'VIP ตามยอดฝากที่อนุมัติแล้ว แต่ละระดับมีช่วงฝากและโควตางานรายวัน รอบพิเศษให้ครั้งเดียวหลังจบรอบแรกของวันนั้น',
    },
    {
      slug: 'account',
      category: 'บัญชี',
      title: 'กฎบัญชี',
      body: 'เก็บรหัสเข้าสู่ระบบและรหัสทำรายการเป็นความลับ การทุจริตหรือเอกสารปลอมอาจถูกระงับ ใช้แชทสดสำหรับช่วยเหลือ',
    },
  ],
};

const zh = {
  rulesTitle: '公司规则',
  rulesSub: '本应用的任务、佣金、钱包、VIP 与 Lucky Gift',
  termsTitle: '条款与条件',
  privacyTitle: '隐私政策',
  back: '返回',
  terms: [
    '注册并使用本应用须年满 18 周岁。',
    '每日订单任务、VIP 等级、佣金比例和 Lucky Gift 由平台设定，可能调整。已完成任务保留该任务开始时的佣金比例。',
    '充值需转账凭证并经管理员审核。提现仅能到已绑定并核验的银行账户，最低 8.00 USD。虚假凭证或违规可能导致冻结或封禁。',
    '提现前须完成当日订单任务（含 VIP 额外一轮）。请妥善保管登录密码和交易密码。创建账户即表示同意本条款。',
  ],
  privacy: [
    '我们收集用户名、手机号、钱包流水、任务记录和在线客服聊天，用于运营服务。',
    '充值截图仅用于核验。聊天图片和消息客服可见。',
    '我们不出售个人数据。仅授权管理员/员工因运营与安全需要访问。',
    '如需处理账户数据，请通过在线客服联系。',
  ],
  rules: [
    {
      slug: 'daily-task-limit',
      category: '任务',
      title: '每日订单任务',
      body: '每个 VIP 等级有每日订单额度（Basic 为 30）。额度按仰光时间午夜重置。完成第一轮后若升级，当天可获得新等级额外一轮。提现前须完成剩余全部任务（含额外一轮）。',
    },
    {
      slug: 'products',
      category: '任务',
      title: '订单商品',
      body: '每笔订单商品价格不超过可用余额。同一天的任务（含额外一轮）中同一商品不会出现两次。',
    },
    {
      slug: 'commission-base',
      category: '佣金',
      title: '佣金',
      body: '佣金 = 订单金额 × VIP 佣金比例。以任务开始时锁定的比例为准。Lucky Gift 使用该礼物所分配的比例。',
    },
    {
      slug: 'lucky-gift',
      category: 'Lucky Gift',
      title: 'Lucky Gift',
      body: '系统可能在每日订单任务中随机发放 Lucky Gift（例如第 20 次 300 USD），并非管理员指定。该金额为额外充值，前面任务利润不会抵扣。须充值全额后再提交。完成前不能开始下一任务。',
    },
    {
      slug: 'deposit-approval',
      category: '钱包',
      title: '充值',
      body: '以 USD 转账并上传凭证。管理员通过后计入可用余额。待审充值同时只能有一笔。虚假凭证可能冻结账户。处理通常 5–15 分钟。',
    },
    {
      slug: 'withdrawal-reserve',
      category: '钱包',
      title: '提现',
      body: '最低提现 8.00 USD，仅到已绑定核验银行。输入注册时的交易密码。申请时从可用余额冻结，拒绝则退回。待审提现同时只能有一笔。须先完成当日订单任务。',
    },
    {
      slug: 'level-upgrade',
      category: 'VIP',
      title: 'VIP 等级',
      body: 'VIP 按已通过的累计充值划分。每级有充值区间和每日任务数。额外一轮仅在当天完成第一轮后发放一次。',
    },
    {
      slug: 'account',
      category: '账户',
      title: '账户规则',
      body: '请保密登录密码和交易密码。欺诈或伪造材料可能导致停用。请使用在线客服。',
    },
  ],
};

const my = {
  rulesTitle: 'ကုမ္ပဏီ စည်းမျဉ်း',
  rulesSub: 'ဤအက်ပ်ရှိ တာဝန်၊ ကော်မရှင်၊ ပိုက်ဆံအိတ်၊ VIP နှင့် Lucky Gift',
  termsTitle: 'စည်းကမ်းနှင့် သတ်မှတ်ချက်များ',
  privacyTitle: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ',
  back: 'နောက်သို့',
  terms: [
    'ဤအက်ပ်ကို စာရင်းသွင်း အသုံးပြုရန် အသက် ၁၈ နှစ်နှင့်အထက် ဖြစ်ရမည်။',
    'နေ့စဉ် Order Task၊ VIP အဆင့်၊ ကော်မရှင်နှုန်းနှင့် Lucky Gift စည်းမျဉ်းများကို ပလက်ဖောင်းက သတ်မှတ်ပြီး ပြောင်းလဲနိုင်သည်။ ပြီးသွားသော တာဝန်သည် စတင်ချိန်က နှုန်းကို ဆက်သုံးသည်။',
    'ငွေသွင်းရန် ပြေစာနှင့် admin အတည်ပြုချက် လိုသည်။ ငွေထုတ်သည် ချိတ်ထားသော အတည်ပြုပြီး ဘဏ်သို့သာ၊ အနည်းဆုံး 8.00 USD။ အတုပြေစာ သို့မဟုတ် အလွဲသုံးစားမှုကြောင့် အကောင့် ရပ်/ပိတ်နိုင်သည်။',
    'ငွေထုတ်မီ ယနေ့ Order Task (VIP အပိုအကြိမ် အပါ) ပြည့်အောင် လုပ်ပါ။ လော့ဂ်အင်နှင့် ငွေလွှဲ စကားဝှက်ကို လျှို့ဝှက်ထားပါ။ အကောင့်ဖွင့်ခြင်းဖြင့် ဤစည်းကမ်းကို သဘောတူသည်။',
  ],
  privacy: [
    'ဝန်ဆောင်မှုအတွက် အသုံးပြုသူအမည်၊ ဖုန်း၊ ပိုက်ဆံအိတ် လှုပ်ရှားမှု၊ တာဝန်မှတ်တမ်းနှင့် Live Chat ကို စုဆောင်းသည်။',
    'ငွေသွင်း ဓာတ်ပုံကို စစ်ဆေးရန်သာ သုံးသည်။ ချတ်ပုံနှင့် စာများကို ဝန်ဆောင်မှုဝန်ထမ်း မြင်နိုင်သည်။',
    'ကိုယ်ရေးအချက်အလက် ရောင်းချခြင်း မရှိပါ။ လုပ်ငန်းနှင့် လုံခြုံရေးအတွက် ခွင့်ပြုထားသော admin/ဝန်ထမ်းသာ ကြည့်နိုင်သည်။',
    'အကောင့်အချက်အလက် အကူအညီလိုပါက Live Chat မှ ဖောက်သည်ဝန်ဆောင်မှုကို ဆက်သွယ်ပါ။',
  ],
  rules: [
    {
      slug: 'daily-task-limit',
      category: 'တာဝန်',
      title: 'နေ့စဉ် Order Task',
      body: 'VIP အဆင့်တိုင်းတွင် နေ့စဉ် အော်ဒါခွင့်ရှိသည် (Basic သည် ၃၀)။ ရန်ကုန်အချိန် သန်းခေါင်တွင် ပြန်စသည်။ ပထမအကျော့ ပြီးပြီး အဆင့်တက်ပါက ထိုနေ့တွင် အဆင့်သစ်၏ အပိုအကျော့ တစ်ကြိမ် ရနိုင်သည်။ ငွေထုတ်မီ အပိုအကျော့ အပါ အကြွင်းမဲ့ ပြီးအောင် လုပ်ရမည်။',
    },
    {
      slug: 'products',
      category: 'တာဝန်',
      title: 'အော်ဒါ ကုန်ပစ္စည်း',
      body: 'အော်ဒါတိုင်းသည် သုံးနိုင်သော လက်ကျန်နှင့် မကျော်သော ဈေးနှုန်းရှိ ပစ္စည်းဖြစ်သည်။ တစ်နေ့တာ တာဝန် (အပိုအကျော့ အပါ) တွင် တူညီသော ပစ္စည်း နှစ်ခါ မပေါ်ပါ။',
    },
    {
      slug: 'commission-base',
      category: 'ကော်မရှင်',
      title: 'ကော်မရှင်',
      body: 'ကော်မရှင် = အော်ဒါပမာဏ × VIP ကော်မရှင်နှုန်း။ တာဝန်စတင်ချိန်က နှုန်းကို သုံးသည်။ Lucky Gift သည် ထိုလက်ဆောင်နှင့်အတူ သတ်မှတ်ထားသော နှုန်းဖြစ်သည်။',
    },
    {
      slug: 'lucky-gift',
      category: 'Lucky Gift',
      title: 'Lucky Gift',
      body: 'Lucky Gift ကို admin က ရွေးတာ မဟုတ်ပါ။ စနစ်က နေ့စဉ် Order Task အတွင်း ကျပန်း ပေးနိုင်သည် (ဥပမာ အကြိမ် ၂၀ တွင် 300 USD)။ ထိုပမာဏသည် အပိုငွေသွင်းဖြစ်ပြီး အရင်တာဝန် အမြတ်နှင့် မလျော့ပါ။ အပြည့်သွင်းပြီးမှ တင်ရမည်။ မပြီးမချင်း နောက်တာဝန် စ၍ မရပါ။',
    },
    {
      slug: 'deposit-approval',
      category: 'ပိုက်ဆံအိတ်',
      title: 'ငွေသွင်း',
      body: 'USD လွှဲပြီး ပြေစာ တင်ပါ။ Admin အတည်ပြုမှ သုံးနိုင်သော လက်ကျန်ထဲ ဝင်သည်။ ဆိုင်းငံ့ ငွေသွင်း တစ်ကြိမ်သာ ရှိနိုင်သည်။ အတုပြေစာကြောင့် အကောင့်ပိတ်နိုင်သည်။ လုပ်ငန်းစဉ် ၅–၁၅ မိနစ်ခန့်။',
    },
    {
      slug: 'withdrawal-reserve',
      category: 'ပိုက်ဆံအိတ်',
      title: 'ငွေထုတ်',
      body: 'အနည်းဆုံး 8.00 USD၊ ချိတ်ထားသော အတည်ပြုပြီး ဘဏ်သို့သာ။ စာရင်းသွင်းစဉ် ငွေလွှဲ စကားဝှက် ထည့်ရသည်။ တောင်းဆိုချိန်တွင် လက်ကျန်မှ ကြိုတင်ထားပြီး ငြင်းလျှင် ပြန်ဝင်သည်။ ဆိုင်းငံ့ ငွေထုတ် တစ်ကြိမ်သာ။ ယနေ့ Order Task အရင်ပြည့်အောင် လုပ်ပါ။',
    },
    {
      slug: 'level-upgrade',
      category: 'VIP',
      title: 'VIP အဆင့်',
      body: 'VIP သည် အတည်ပြုပြီး ငွေသွင်းစုစုပေါင်းအရ ဖြစ်သည်။ အဆင့်တိုင်းတွင် ငွေသွင်းအပိုင်းနှင့် နေ့စဉ် တာဝန်အရေအတွက် ရှိသည်။ အပိုအကျော့ကို ထိုနေ့ ပထမအကျော့ ပြီးမှ တစ်ကြိမ်သာ ပေးသည်။',
    },
    {
      slug: 'account',
      category: 'အကောင့်',
      title: 'အကောင့် စည်းမျဉ်း',
      body: 'လော့ဂ်အင်နှင့် ငွေလွှဲ စကားဝှက်ကို လျှို့ဝှက်ထားပါ။ လိမ်လည်မှု သို့မဟုတ် စာရွက်အတုကြောင့် အကောင့် ရပ်နိုင်သည်။ အကူအညီအတွက် Live Chat သုံးပါ။',
    },
  ],
};

export const POLICY_LANGS = ['en', 'ja', 'ko', 'ms', 'th', 'zh', 'my'];
const ALL = { en, ja, ko, ms, th, zh, my };

function clonePolicy(src) {
  return {
    rulesTitle: src.rulesTitle,
    rulesSub: src.rulesSub,
    termsTitle: src.termsTitle,
    privacyTitle: src.privacyTitle,
    back: src.back,
    terms: [...(src.terms || [])],
    privacy: [...(src.privacy || [])],
    rules: (src.rules || []).map((r) => ({ ...r })),
  };
}

export function getPolicyDefaults(lang) {
  return clonePolicy(ALL[lang] || ALL.en);
}

export function getPolicy(lang, overlay) {
  const base = clonePolicy(ALL[lang] || ALL.en);
  const pack = overlay && typeof overlay === 'object' ? overlay[lang] || overlay : null;
  if (!pack || typeof pack !== 'object') return base;
  return {
    ...base,
    rulesTitle: pack.rulesTitle || base.rulesTitle,
    rulesSub: pack.rulesSub || base.rulesSub,
    termsTitle: pack.termsTitle || base.termsTitle,
    privacyTitle: pack.privacyTitle || base.privacyTitle,
    terms: Array.isArray(pack.terms) && pack.terms.length ? pack.terms.map(String) : base.terms,
    privacy: Array.isArray(pack.privacy) && pack.privacy.length ? pack.privacy.map(String) : base.privacy,
    rules:
      Array.isArray(pack.rules) && pack.rules.length
        ? pack.rules.map((r) => ({
            slug: r.slug || 'rule',
            category: r.category || '',
            title: r.title || '',
            body: r.body || '',
          }))
        : base.rules,
  };
}
