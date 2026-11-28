import { composeHistoricalTranslation } from "@/i18n/ancientTranslations";
import type { SupportedLocale } from "@/i18n/messages";

/** Wallet flow copy, reviewed together to keep payment and recovery terms consistent. */
export const WALLET_UX_TRANSLATION_KEYS = [
  "Activity",
  "Appearance",
  "Back up",
  "Backup password",
  "Backup verified. Your wallet is ready to save on this device.",
  "Cancel setup",
  "Check payment status",
  "Checking recipient and fee…",
  "Choose the server used to connect your wallet to the network.",
  "Choose where to save your file. A lost backup password cannot be recovered.",
  "Confirm and send",
  "Confirm password",
  "Copied.",
  "Copy asset ID",
  "Copy failed. Try again.",
  "Copy transaction ID",
  "Dark",
  "Edit payment",
  "Execution",
  "File saved. Reopen it and enter its password to verify your backup.",
  "Finish",
  "Light",
  "Load more assets",
  "Loading activity…",
  "Loading transaction details…",
  "Maximum network fee",
  "Maximum total debit",
  "Network activity",
  "Network connection",
  "Network fee",
  "Network fee updated",
  "Next",
  "No activity yet. Your transfers will appear here.",
  "No assets yet. Receive funds to get started.",
  "No holding",
  "Open encrypted backup",
  "Page {page}",
  "Paste a wallet address or enter a registered alias.",
  "Payment confirmation unavailable",
  "Payment rejected",
  "Payment review unavailable",
  "Payment status is still being confirmed. Checking again will not send another payment.",
  "Payment submitted",
  "Please wait…",
  "Previous",
  "Protecting your wallet…",
  "QR save failed.",
  "QR saved.",
  "Receive funds",
  "Recent activity",
  "Recovery phrase is unavailable.",
  "Restore encrypted backup",
  "Review again",
  "Review payment",
  "Review the updated maximum amounts before confirming again.",
  "Review this payment again before sending.",
  "Review this wallet before saving it on this device.",
  "Review timed out. Review this payment again.",
  "Save QR",
  "Save encrypted backup",
  "Saving…",
  "Scan a wallet address QR.",
  "Server address",
  "Share this address with the sender. Make sure they use the same network.",
  "System",
  "The server must match your selected network before you can send funds.",
  "These are the maximum amounts you authorize. The final fee may be lower.",
  "This backup belongs to a different wallet.",
  "Transaction ID",
  "Transaction details",
  "Transaction details unavailable.",
  "Try again",
  "Unable to check the recipient and network fee.",
  "Unable to load activity.",
  "Unable to open backup.",
  "Unable to verify backup.",
  "Use at least 12 characters. Spaces and pasted passwords are supported.",
  "Verify backup",
  "View all activity",
  "View transaction details",
  "Waiting for confirmation",
  "Wallet address QR code",
  "Your network fee and maximum total will appear before you send.",
  "Your payment has a transaction reference. Its final status is not available yet.",
  "Unable to unlock this backup. Check the password and that the file is intact.",
  "A backup operation is still finishing. Please wait and try again.",
  "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.",
  "Passwords do not match.",
  "Wallet restoration is finishing. Please wait.",
  "Unlock the backup again before restoring this wallet.",
  "The wallet network changed. Unlock the backup again.",
  "Backup preview timed out. Unlock the backup again.",
  "The wallet or network changed. Review this payment again.",
  "Check pending transfers before preparing another payment.",
  "Invalid holdings page.",
  "Holdings changed while loading. Refresh your balances.",
  "This wallet exceeds the supported holdings limit.",
  "Rejection reason",
  "Block hash",
  "Check written backup",
  "Choose a backup method and verify it before continuing.",
  "Custom network",
  "Enter the requested words from your written backup.",
  "Show recovery words",
  "These words do not match. Check your written backup and try again.",
  "Transfers and network activity",
  "Word {number}",
  "Reviewing request...",
  "The wallet is checking this request before it asks for your approval.",
] as const;

type WalletUxKey = (typeof WALLET_UX_TRANSLATION_KEYS)[number];
type WalletUxTable = Record<WalletUxKey, string>;
type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;

const MODERN_TRANSLATIONS = {
  "ar-SA": {
    Activity: "السجل",
    Appearance: "المظهر",
    "Back up": "إنشاء نسخة احتياطية",
    "Backup password": "كلمة مرور النسخة الاحتياطية",
    "Backup verified. Your wallet is ready to save on this device.":
      "تم التحقق من النسخة الاحتياطية. يمكنك حفظ المحفظة على هذا الجهاز.",
    "Cancel setup": "إلغاء الإعداد",
    "Check payment status": "التحقق من حالة الدفع",
    "Checking recipient and fee…": "جارٍ التحقق من المستلم والرسوم…",
    "Choose the server used to connect your wallet to the network.":
      "اختر الخادم المستخدم لربط محفظتك بالشبكة.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "اختر مكان حفظ الملف. لا يمكن استعادة كلمة مرور النسخة الاحتياطية إذا فُقدت.",
    "Confirm and send": "تأكيد وإرسال",
    "Confirm password": "تأكيد كلمة المرور",
    "Copied.": "تم النسخ.",
    "Copy asset ID": "نسخ معرّف الأصل",
    "Copy failed. Try again.": "تعذّر النسخ. حاول مجددًا.",
    "Copy transaction ID": "نسخ معرّف المعاملة",
    Dark: "داكن",
    "Edit payment": "تعديل الدفع",
    Execution: "التنفيذ",
    "File saved. Reopen it and enter its password to verify your backup.":
      "تم حفظ الملف. افتحه مجددًا وأدخل كلمة مروره للتحقق من النسخة الاحتياطية.",
    Finish: "إنهاء",
    Light: "فاتح",
    "Load more assets": "تحميل المزيد من الأصول",
    "Loading activity…": "جارٍ تحميل السجل…",
    "Loading transaction details…": "جارٍ تحميل تفاصيل المعاملة…",
    "Maximum network fee": "الحد الأقصى لرسوم الشبكة",
    "Maximum total debit": "الحد الأقصى لإجمالي الخصم",
    "Network activity": "نشاط الشبكة",
    "Network connection": "اتصال الشبكة",
    "Network fee": "رسوم الشبكة",
    "Network fee updated": "تم تحديث رسوم الشبكة",
    Next: "التالي",
    "No activity yet. Your transfers will appear here.":
      "لا يوجد نشاط بعد. ستظهر تحويلاتك هنا.",
    "No assets yet. Receive funds to get started.":
      "لا توجد أصول بعد. استلم أموالًا للبدء.",
    "No holding": "لا توجد حيازة",
    "Open encrypted backup": "فتح نسخة احتياطية مشفّرة",
    "Page {page}": "الصفحة {page}",
    "Paste a wallet address or enter a registered alias.":
      "الصق عنوان محفظة أو أدخل اسمًا مستعارًا مسجّلًا.",
    "Payment confirmation unavailable": "تأكيد الدفع غير متاح",
    "Payment rejected": "رُفض الدفع",
    "Payment review unavailable": "مراجعة الدفع غير متاحة",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "لا تزال حالة الدفع قيد التأكيد. لن يؤدي التحقق مجددًا إلى إرسال دفعة أخرى.",
    "Payment submitted": "تم إرسال الدفع",
    "Please wait…": "يرجى الانتظار…",
    Previous: "السابق",
    "Protecting your wallet…": "جارٍ حماية محفظتك…",
    "QR save failed.": "تعذّر حفظ رمز QR.",
    "QR saved.": "تم حفظ رمز QR.",
    "Receive funds": "استلام أموال",
    "Recent activity": "النشاط الأخير",
    "Recovery phrase is unavailable.": "عبارة الاسترداد غير متاحة.",
    "Restore encrypted backup": "استعادة نسخة احتياطية مشفّرة",
    "Review again": "المراجعة مجددًا",
    "Review payment": "مراجعة الدفع",
    "Review the updated maximum amounts before confirming again.":
      "راجع الحدود القصوى للمبالغ بعد تحديثها قبل التأكيد مجددًا.",
    "Review this payment again before sending.":
      "راجع هذا الدفع مجددًا قبل إرساله.",
    "Review this wallet before saving it on this device.":
      "راجع هذه المحفظة قبل حفظها على هذا الجهاز.",
    "Review timed out. Review this payment again.":
      "انتهت مهلة المراجعة. راجع هذا الدفع مجددًا.",
    "Save QR": "حفظ رمز QR",
    "Save encrypted backup": "حفظ نسخة احتياطية مشفّرة",
    "Saving…": "جارٍ الحفظ…",
    "Scan a wallet address QR.": "امسح رمز QR لعنوان محفظة.",
    "Server address": "عنوان الخادم",
    "Share this address with the sender. Make sure they use the same network.":
      "شارك هذا العنوان مع المرسل. تأكد من استخدامه الشبكة نفسها.",
    System: "حسب النظام",
    "The server must match your selected network before you can send funds.":
      "يجب أن يتطابق الخادم مع الشبكة المحددة قبل أن تتمكن من إرسال الأموال.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "هذه هي المبالغ القصوى التي تسمح بها. قد تكون الرسوم النهائية أقل.",
    "This backup belongs to a different wallet.":
      "تعود هذه النسخة الاحتياطية إلى محفظة أخرى.",
    "Transaction ID": "معرّف المعاملة",
    "Transaction details": "تفاصيل المعاملة",
    "Transaction details unavailable.": "تفاصيل المعاملة غير متاحة.",
    "Try again": "المحاولة مجددًا",
    "Unable to check the recipient and network fee.":
      "تعذّر التحقق من المستلم ورسوم الشبكة.",
    "Unable to load activity.": "تعذّر تحميل السجل.",
    "Unable to open backup.": "تعذّر فتح النسخة الاحتياطية.",
    "Unable to verify backup.": "تعذّر التحقق من النسخة الاحتياطية.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "استخدم 12 حرفًا على الأقل. المسافات ولصق كلمات المرور مدعومان.",
    "Verify backup": "التحقق من النسخة الاحتياطية",
    "View all activity": "عرض كل النشاط",
    "View transaction details": "عرض تفاصيل المعاملة",
    "Waiting for confirmation": "في انتظار التأكيد",
    "Wallet address QR code": "رمز QR لعنوان المحفظة",
    "Your network fee and maximum total will appear before you send.":
      "ستظهر رسوم الشبكة والإجمالي الأقصى قبل الإرسال.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "أصبح لدفعتك مرجع معاملة. حالتها النهائية غير متاحة بعد.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "تعذّر فتح هذه النسخة الاحتياطية. تحقق من كلمة المرور وسلامة الملف.",
    "A backup operation is still finishing. Please wait and try again.":
      "لا تزال عملية النسخ الاحتياطي قيد الإنهاء. انتظر وحاول مجددًا.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "استخدم كلمة مرور لا تقل عن 12 حرفًا ولا تتجاوز 1024 بايت بترميز UTF-8.",
    "Passwords do not match.": "كلمتا المرور غير متطابقتين.",
    "Wallet restoration is finishing. Please wait.":
      "جارٍ إنهاء استعادة المحفظة. يرجى الانتظار.",
    "Unlock the backup again before restoring this wallet.":
      "افتح النسخة الاحتياطية مجددًا قبل استعادة هذه المحفظة.",
    "The wallet network changed. Unlock the backup again.":
      "تغيرت شبكة المحفظة. افتح النسخة الاحتياطية مجددًا.",
    "Backup preview timed out. Unlock the backup again.":
      "انتهت مهلة معاينة النسخة الاحتياطية. افتحها مجددًا.",
    "The wallet or network changed. Review this payment again.":
      "تغيرت المحفظة أو الشبكة. راجع هذا الدفع مجددًا.",
    "Check pending transfers before preparing another payment.":
      "تحقق من التحويلات المعلقة قبل إعداد دفعة أخرى.",
    "Invalid holdings page.": "صفحة الحيازات غير صالحة.",
    "Holdings changed while loading. Refresh your balances.":
      "تغيرت الحيازات أثناء التحميل. حدّث أرصدتك.",
    "This wallet exceeds the supported holdings limit.":
      "تتجاوز هذه المحفظة الحد المدعوم للحيازات.",
    "Rejection reason": "سبب الرفض",
    "Block hash": "بصمة الكتلة",
    "Check written backup": "التحقق من النسخة المكتوبة",
    "Choose a backup method and verify it before continuing.":
      "اختر طريقة النسخ الاحتياطي وتحقق منها قبل المتابعة.",
    "Custom network": "شبكة مخصصة",
    "Enter the requested words from your written backup.":
      "أدخل الكلمات المطلوبة من نسختك الاحتياطية المكتوبة.",
    "Show recovery words": "عرض كلمات الاسترداد",
    "These words do not match. Check your written backup and try again.":
      "الكلمات غير متطابقة. تحقق من النسخة المكتوبة وحاول مجددًا.",
    "Transfers and network activity": "التحويلات ونشاط الشبكة",
    "Word {number}": "الكلمة {number}",
    "Reviewing request...": "جارٍ مراجعة الطلب…",
    "The wallet is checking this request before it asks for your approval.":
      "تتحقق المحفظة من هذا الطلب قبل أن تطلب موافقتك.",
  },
  "az-AZ": {
    Activity: "Tarixçə",
    Appearance: "Görünüş",
    "Back up": "Ehtiyat nüsxə yarat",
    "Backup password": "Ehtiyat nüsxənin parolu",
    "Backup verified. Your wallet is ready to save on this device.":
      "Nüsxə yoxlanıldı. Pulqabını bu cihazda saxlaya bilərsiniz.",
    "Cancel setup": "Quraşdırmanı ləğv et",
    "Check payment status": "Ödənişin vəziyyətini yoxla",
    "Checking recipient and fee…": "Alıcı və komissiya yoxlanılır…",
    "Choose the server used to connect your wallet to the network.":
      "Pulqabını şəbəkəyə qoşacaq serveri seçin.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Faylın saxlanacağı yeri seçin. İtirilmiş ehtiyat nüsxə parolunu bərpa etmək mümkün deyil.",
    "Confirm and send": "Təsdiqlə və göndər",
    "Confirm password": "Parolu təsdiqlə",
    "Copied.": "Kopyalandı.",
    "Copy asset ID": "Aktivin ID-sini kopyala",
    "Copy failed. Try again.": "Kopyalama alınmadı. Yenidən cəhd edin.",
    "Copy transaction ID": "Əməliyyatın ID-sini kopyala",
    Dark: "Tünd",
    "Edit payment": "Ödənişi redaktə et",
    Execution: "İcra",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Fayl saxlanıldı. Nüsxəni yoxlamaq üçün onu yenidən açıb parolunu daxil edin.",
    Finish: "Bitir",
    Light: "Açıq",
    "Load more assets": "Daha çox aktiv yüklə",
    "Loading activity…": "Tarixçə yüklənir…",
    "Loading transaction details…": "Əməliyyat təfərrüatları yüklənir…",
    "Maximum network fee": "Maksimum şəbəkə komissiyası",
    "Maximum total debit": "Maksimum ümumi çıxılan məbləğ",
    "Network activity": "Şəbəkə fəaliyyəti",
    "Network connection": "Şəbəkə bağlantısı",
    "Network fee": "Şəbəkə komissiyası",
    "Network fee updated": "Şəbəkə komissiyası yeniləndi",
    Next: "Növbəti",
    "No activity yet. Your transfers will appear here.":
      "Hələ fəaliyyət yoxdur. Köçürmələriniz burada görünəcək.",
    "No assets yet. Receive funds to get started.":
      "Hələ aktiv yoxdur. Başlamaq üçün vəsait qəbul edin.",
    "No holding": "Aktiv yoxdur",
    "Open encrypted backup": "Şifrələnmiş nüsxəni aç",
    "Page {page}": "Səhifə {page}",
    "Paste a wallet address or enter a registered alias.":
      "Pulqabı ünvanını yapışdırın və ya qeydiyyatdan keçmiş ləqəb daxil edin.",
    "Payment confirmation unavailable": "Ödəniş təsdiqi əlçatan deyil",
    "Payment rejected": "Ödəniş rədd edildi",
    "Payment review unavailable": "Ödənişə baxış əlçatan deyil",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Ödənişin vəziyyəti hələ təsdiqlənir. Yenidən yoxlama başqa ödəniş göndərməyəcək.",
    "Payment submitted": "Ödəniş göndərildi",
    "Please wait…": "Gözləyin…",
    Previous: "Əvvəlki",
    "Protecting your wallet…": "Pulqabınız qorunur…",
    "QR save failed.": "QR kodu saxlanılmadı.",
    "QR saved.": "QR kodu saxlanıldı.",
    "Receive funds": "Vəsait qəbul et",
    "Recent activity": "Son fəaliyyət",
    "Recovery phrase is unavailable.": "Bərpa ifadəsi əlçatan deyil.",
    "Restore encrypted backup": "Şifrələnmiş nüsxəni bərpa et",
    "Review again": "Yenidən nəzərdən keçir",
    "Review payment": "Ödənişi nəzərdən keçir",
    "Review the updated maximum amounts before confirming again.":
      "Yenidən təsdiqləməzdən əvvəl yenilənmiş maksimum məbləğləri nəzərdən keçirin.",
    "Review this payment again before sending.":
      "Göndərməzdən əvvəl bu ödənişi yenidən nəzərdən keçirin.",
    "Review this wallet before saving it on this device.":
      "Bu cihazda saxlamazdan əvvəl pulqabını yoxlayın.",
    "Review timed out. Review this payment again.":
      "Baxış vaxtı bitdi. Ödənişi yenidən nəzərdən keçirin.",
    "Save QR": "QR kodunu saxla",
    "Save encrypted backup": "Şifrələnmiş nüsxəni saxla",
    "Saving…": "Saxlanılır…",
    "Scan a wallet address QR.": "Pulqabı ünvanının QR kodunu skan edin.",
    "Server address": "Server ünvanı",
    "Share this address with the sender. Make sure they use the same network.":
      "Bu ünvanı göndərənlə paylaşın. Eyni şəbəkədən istifadə etdiyinə əmin olun.",
    System: "Sistem",
    "The server must match your selected network before you can send funds.":
      "Vəsait göndərmək üçün server seçilmiş şəbəkəyə uyğun olmalıdır.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Bunlar icazə verdiyiniz maksimum məbləğlərdir. Son komissiya daha az ola bilər.",
    "This backup belongs to a different wallet.":
      "Bu nüsxə başqa pulqabıya aiddir.",
    "Transaction ID": "Əməliyyat ID-si",
    "Transaction details": "Əməliyyat təfərrüatları",
    "Transaction details unavailable.":
      "Əməliyyat təfərrüatları əlçatan deyil.",
    "Try again": "Yenidən cəhd et",
    "Unable to check the recipient and network fee.":
      "Alıcını və şəbəkə komissiyasını yoxlamaq mümkün deyil.",
    "Unable to load activity.": "Tarixçəni yükləmək mümkün deyil.",
    "Unable to open backup.": "Nüsxəni açmaq mümkün deyil.",
    "Unable to verify backup.": "Nüsxəni yoxlamaq mümkün deyil.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Ən azı 12 simvol istifadə edin. Boşluqlar və yapışdırılan parollar dəstəklənir.",
    "Verify backup": "Nüsxəni yoxla",
    "View all activity": "Bütün fəaliyyəti göstər",
    "View transaction details": "Əməliyyat təfərrüatlarını göstər",
    "Waiting for confirmation": "Təsdiq gözlənilir",
    "Wallet address QR code": "Pulqabı ünvanının QR kodu",
    "Your network fee and maximum total will appear before you send.":
      "Şəbəkə komissiyası və maksimum ümumi məbləğ göndərməzdən əvvəl göstəriləcək.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Ödənişinizin əməliyyat istinadı var. Son vəziyyəti hələ əlçatan deyil.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Bu nüsxənin kilidini açmaq mümkün deyil. Parolu və faylın bütövlüyünü yoxlayın.",
    "A backup operation is still finishing. Please wait and try again.":
      "Ehtiyat nüsxə əməliyyatı hələ tamamlanır. Gözləyin və yenidən cəhd edin.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Ən azı 12 simvol və ən çoxu 1024 UTF-8 baytı olan parol istifadə edin.",
    "Passwords do not match.": "Parollar uyğun gəlmir.",
    "Wallet restoration is finishing. Please wait.":
      "Pulqabının bərpası tamamlanır. Gözləyin.",
    "Unlock the backup again before restoring this wallet.":
      "Pulqabını bərpa etməzdən əvvəl nüsxənin kilidini yenidən açın.",
    "The wallet network changed. Unlock the backup again.":
      "Pulqabı şəbəkəsi dəyişdi. Nüsxənin kilidini yenidən açın.",
    "Backup preview timed out. Unlock the backup again.":
      "Nüsxənin önbaxış vaxtı bitdi. Kilidini yenidən açın.",
    "The wallet or network changed. Review this payment again.":
      "Pulqabı və ya şəbəkə dəyişdi. Ödənişi yenidən nəzərdən keçirin.",
    "Check pending transfers before preparing another payment.":
      "Başqa ödəniş hazırlamazdan əvvəl gözləyən köçürmələri yoxlayın.",
    "Invalid holdings page.": "Aktivlər səhifəsi etibarsızdır.",
    "Holdings changed while loading. Refresh your balances.":
      "Aktivlər yükləmə zamanı dəyişdi. Balansları yeniləyin.",
    "This wallet exceeds the supported holdings limit.":
      "Bu pulqabı dəstəklənən aktiv sayı limitini aşır.",
    "Rejection reason": "Rədd edilmə səbəbi",
    "Block hash": "Blok heşi",
    "Check written backup": "Yazılı nüsxəni yoxla",
    "Choose a backup method and verify it before continuing.":
      "Ehtiyat nüsxə üsulunu seçin və davam etməzdən əvvəl yoxlayın.",
    "Custom network": "Fərdi şəbəkə",
    "Enter the requested words from your written backup.":
      "Yazılı nüsxənizdən tələb olunan sözləri daxil edin.",
    "Show recovery words": "Bərpa sözlərini göstər",
    "These words do not match. Check your written backup and try again.":
      "Sözlər uyğun gəlmir. Yazılı nüsxəni yoxlayın və yenidən cəhd edin.",
    "Transfers and network activity": "Köçürmələr və şəbəkə fəaliyyəti",
    "Word {number}": "{number}-ci söz",
    "Reviewing request...": "Sorğu yoxlanılır…",
    "The wallet is checking this request before it asks for your approval.":
      "Pulqabı təsdiqinizi istəməzdən əvvəl bu sorğunu yoxlayır.",
  },
  "ca-ES": {
    Activity: "Activitat",
    Appearance: "Aparença",
    "Back up": "Fes una còpia",
    "Backup password": "Contrasenya de la còpia",
    "Backup verified. Your wallet is ready to save on this device.":
      "Còpia verificada. Pots desar la cartera en aquest dispositiu.",
    "Cancel setup": "Cancel·la la configuració",
    "Check payment status": "Comprova l’estat del pagament",
    "Checking recipient and fee…": "Comprovant el destinatari i la comissió…",
    "Choose the server used to connect your wallet to the network.":
      "Tria el servidor que connectarà la cartera a la xarxa.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Tria on vols desar el fitxer. Si perds la contrasenya de la còpia, no la podràs recuperar.",
    "Confirm and send": "Confirma i envia",
    "Confirm password": "Confirma la contrasenya",
    "Copied.": "Copiat.",
    "Copy asset ID": "Copia l’ID de l’actiu",
    "Copy failed. Try again.": "No s’ha pogut copiar. Torna-ho a provar.",
    "Copy transaction ID": "Copia l’ID de la transacció",
    Dark: "Fosc",
    "Edit payment": "Edita el pagament",
    Execution: "Execució",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Fitxer desat. Torna’l a obrir i introdueix la contrasenya per verificar la còpia.",
    Finish: "Finalitza",
    Light: "Clar",
    "Load more assets": "Carrega més actius",
    "Loading activity…": "Carregant l’activitat…",
    "Loading transaction details…": "Carregant els detalls de la transacció…",
    "Maximum network fee": "Comissió de xarxa màxima",
    "Maximum total debit": "Càrrec total màxim",
    "Network activity": "Activitat de la xarxa",
    "Network connection": "Connexió de xarxa",
    "Network fee": "Comissió de xarxa",
    "Network fee updated": "Comissió de xarxa actualitzada",
    Next: "Següent",
    "No activity yet. Your transfers will appear here.":
      "Encara no hi ha activitat. Les teves transferències apareixeran aquí.",
    "No assets yet. Receive funds to get started.":
      "Encara no hi ha actius. Rep fons per començar.",
    "No holding": "Sense tinença",
    "Open encrypted backup": "Obre una còpia xifrada",
    "Page {page}": "Pàgina {page}",
    "Paste a wallet address or enter a registered alias.":
      "Enganxa una adreça de cartera o introdueix un àlies registrat.",
    "Payment confirmation unavailable":
      "Confirmació del pagament no disponible",
    "Payment rejected": "Pagament rebutjat",
    "Payment review unavailable": "Revisió del pagament no disponible",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "L’estat del pagament encara s’està confirmant. Tornar-lo a comprovar no enviarà un altre pagament.",
    "Payment submitted": "Pagament enviat",
    "Please wait…": "Espera…",
    Previous: "Anterior",
    "Protecting your wallet…": "Protegint la cartera…",
    "QR save failed.": "No s’ha pogut desar el QR.",
    "QR saved.": "QR desat.",
    "Receive funds": "Rep fons",
    "Recent activity": "Activitat recent",
    "Recovery phrase is unavailable.": "Frase de recuperació no disponible.",
    "Restore encrypted backup": "Restaura una còpia xifrada",
    "Review again": "Torna a revisar",
    "Review payment": "Revisa el pagament",
    "Review the updated maximum amounts before confirming again.":
      "Revisa els imports màxims actualitzats abans de tornar a confirmar.",
    "Review this payment again before sending.":
      "Torna a revisar aquest pagament abans d’enviar-lo.",
    "Review this wallet before saving it on this device.":
      "Revisa aquesta cartera abans de desar-la en aquest dispositiu.",
    "Review timed out. Review this payment again.":
      "La revisió ha caducat. Torna a revisar aquest pagament.",
    "Save QR": "Desa el QR",
    "Save encrypted backup": "Desa una còpia xifrada",
    "Saving…": "Desant…",
    "Scan a wallet address QR.": "Escaneja el QR d’una adreça de cartera.",
    "Server address": "Adreça del servidor",
    "Share this address with the sender. Make sure they use the same network.":
      "Comparteix aquesta adreça amb el remitent. Assegura’t que utilitza la mateixa xarxa.",
    System: "Sistema",
    "The server must match your selected network before you can send funds.":
      "El servidor ha de coincidir amb la xarxa seleccionada per poder enviar fons.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Aquests són els imports màxims que autoritzes. La comissió final pot ser inferior.",
    "This backup belongs to a different wallet.":
      "Aquesta còpia pertany a una altra cartera.",
    "Transaction ID": "ID de la transacció",
    "Transaction details": "Detalls de la transacció",
    "Transaction details unavailable.":
      "Detalls de la transacció no disponibles.",
    "Try again": "Torna-ho a provar",
    "Unable to check the recipient and network fee.":
      "No es poden comprovar el destinatari i la comissió de xarxa.",
    "Unable to load activity.": "No es pot carregar l’activitat.",
    "Unable to open backup.": "No es pot obrir la còpia.",
    "Unable to verify backup.": "No es pot verificar la còpia.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Utilitza almenys 12 caràcters. S’admeten espais i contrasenyes enganxades.",
    "Verify backup": "Verifica la còpia",
    "View all activity": "Mostra tota l’activitat",
    "View transaction details": "Mostra els detalls de la transacció",
    "Waiting for confirmation": "Esperant confirmació",
    "Wallet address QR code": "Codi QR de l’adreça de la cartera",
    "Your network fee and maximum total will appear before you send.":
      "La comissió de xarxa i el total màxim es mostraran abans de l’enviament.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "El pagament té una referència de transacció. L’estat final encara no està disponible.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "No es pot desbloquejar aquesta còpia. Comprova la contrasenya i que el fitxer sigui íntegre.",
    "A backup operation is still finishing. Please wait and try again.":
      "Una operació de còpia encara s’està acabant. Espera i torna-ho a provar.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Utilitza una contrasenya d’almenys 12 caràcters i com a màxim 1024 bytes UTF-8.",
    "Passwords do not match.": "Les contrasenyes no coincideixen.",
    "Wallet restoration is finishing. Please wait.":
      "La restauració de la cartera s’està acabant. Espera.",
    "Unlock the backup again before restoring this wallet.":
      "Torna a desbloquejar la còpia abans de restaurar aquesta cartera.",
    "The wallet network changed. Unlock the backup again.":
      "La xarxa de la cartera ha canviat. Torna a desbloquejar la còpia.",
    "Backup preview timed out. Unlock the backup again.":
      "La previsualització de la còpia ha caducat. Torna-la a desbloquejar.",
    "The wallet or network changed. Review this payment again.":
      "La cartera o la xarxa han canviat. Torna a revisar aquest pagament.",
    "Check pending transfers before preparing another payment.":
      "Comprova les transferències pendents abans de preparar un altre pagament.",
    "Invalid holdings page.": "Pàgina de tinences no vàlida.",
    "Holdings changed while loading. Refresh your balances.":
      "Les tinences han canviat durant la càrrega. Actualitza els saldos.",
    "This wallet exceeds the supported holdings limit.":
      "Aquesta cartera supera el límit de tinences admès.",
    "Rejection reason": "Motiu del rebuig",
    "Block hash": "Hash del bloc",
    "Check written backup": "Comprova la còpia escrita",
    "Choose a backup method and verify it before continuing.":
      "Tria un mètode de còpia i verifica-la abans de continuar.",
    "Custom network": "Xarxa personalitzada",
    "Enter the requested words from your written backup.":
      "Introdueix les paraules demanades de la còpia escrita.",
    "Show recovery words": "Mostra les paraules de recuperació",
    "These words do not match. Check your written backup and try again.":
      "Les paraules no coincideixen. Comprova la còpia escrita i torna-ho a provar.",
    "Transfers and network activity": "Transferències i activitat de la xarxa",
    "Word {number}": "Paraula {number}",
    "Reviewing request...": "S’està revisant la sol·licitud…",
    "The wallet is checking this request before it asks for your approval.":
      "La cartera està comprovant aquesta sol·licitud abans de demanar-te l’aprovació.",
  },
  "cs-CZ": {
    Activity: "Historie",
    Appearance: "Vzhled",
    "Back up": "Zálohovat",
    "Backup password": "Heslo zálohy",
    "Backup verified. Your wallet is ready to save on this device.":
      "Záloha ověřena. Peněženku můžete uložit do tohoto zařízení.",
    "Cancel setup": "Zrušit nastavení",
    "Check payment status": "Zkontrolovat stav platby",
    "Checking recipient and fee…": "Kontrola příjemce a poplatku…",
    "Choose the server used to connect your wallet to the network.":
      "Vyberte server pro připojení peněženky k síti.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Vyberte, kam soubor uložit. Ztracené heslo zálohy nelze obnovit.",
    "Confirm and send": "Potvrdit a odeslat",
    "Confirm password": "Potvrdit heslo",
    "Copied.": "Zkopírováno.",
    "Copy asset ID": "Kopírovat ID aktiva",
    "Copy failed. Try again.": "Kopírování selhalo. Zkuste to znovu.",
    "Copy transaction ID": "Kopírovat ID transakce",
    Dark: "Tmavý",
    "Edit payment": "Upravit platbu",
    Execution: "Provedení",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Soubor uložen. Znovu jej otevřete a zadejte heslo pro ověření zálohy.",
    Finish: "Dokončit",
    Light: "Světlý",
    "Load more assets": "Načíst další aktiva",
    "Loading activity…": "Načítání historie…",
    "Loading transaction details…": "Načítání podrobností transakce…",
    "Maximum network fee": "Maximální síťový poplatek",
    "Maximum total debit": "Maximální celkový odpis",
    "Network activity": "Aktivita sítě",
    "Network connection": "Síťové připojení",
    "Network fee": "Síťový poplatek",
    "Network fee updated": "Síťový poplatek byl aktualizován",
    Next: "Další",
    "No activity yet. Your transfers will appear here.":
      "Zatím žádná aktivita. Vaše převody se zobrazí zde.",
    "No assets yet. Receive funds to get started.":
      "Zatím žádná aktiva. Začněte přijetím prostředků.",
    "No holding": "Bez držby",
    "Open encrypted backup": "Otevřít šifrovanou zálohu",
    "Page {page}": "Strana {page}",
    "Paste a wallet address or enter a registered alias.":
      "Vložte adresu peněženky nebo zadejte registrovaný alias.",
    "Payment confirmation unavailable": "Potvrzení platby není dostupné",
    "Payment rejected": "Platba zamítnuta",
    "Payment review unavailable": "Kontrola platby není dostupná",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Stav platby se stále potvrzuje. Opakovaná kontrola neodešle další platbu.",
    "Payment submitted": "Platba odeslána",
    "Please wait…": "Čekejte…",
    Previous: "Předchozí",
    "Protecting your wallet…": "Zabezpečování peněženky…",
    "QR save failed.": "QR kód se nepodařilo uložit.",
    "QR saved.": "QR kód uložen.",
    "Receive funds": "Přijmout prostředky",
    "Recent activity": "Nedávná aktivita",
    "Recovery phrase is unavailable.": "Obnovovací fráze není dostupná.",
    "Restore encrypted backup": "Obnovit šifrovanou zálohu",
    "Review again": "Zkontrolovat znovu",
    "Review payment": "Zkontrolovat platbu",
    "Review the updated maximum amounts before confirming again.":
      "Před dalším potvrzením zkontrolujte aktualizované maximální částky.",
    "Review this payment again before sending.":
      "Před odesláním tuto platbu znovu zkontrolujte.",
    "Review this wallet before saving it on this device.":
      "Před uložením do tohoto zařízení peněženku zkontrolujte.",
    "Review timed out. Review this payment again.":
      "Platnost kontroly vypršela. Zkontrolujte platbu znovu.",
    "Save QR": "Uložit QR kód",
    "Save encrypted backup": "Uložit šifrovanou zálohu",
    "Saving…": "Ukládání…",
    "Scan a wallet address QR.": "Naskenujte QR kód adresy peněženky.",
    "Server address": "Adresa serveru",
    "Share this address with the sender. Make sure they use the same network.":
      "Sdílejte adresu s odesílatelem. Ověřte, že používá stejnou síť.",
    System: "Podle systému",
    "The server must match your selected network before you can send funds.":
      "Server musí odpovídat vybrané síti, než můžete odesílat prostředky.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Toto jsou maximální částky, které schvalujete. Konečný poplatek může být nižší.",
    "This backup belongs to a different wallet.":
      "Tato záloha patří jiné peněžence.",
    "Transaction ID": "ID transakce",
    "Transaction details": "Podrobnosti transakce",
    "Transaction details unavailable.":
      "Podrobnosti transakce nejsou dostupné.",
    "Try again": "Zkusit znovu",
    "Unable to check the recipient and network fee.":
      "Nelze zkontrolovat příjemce a síťový poplatek.",
    "Unable to load activity.": "Nelze načíst historii.",
    "Unable to open backup.": "Nelze otevřít zálohu.",
    "Unable to verify backup.": "Nelze ověřit zálohu.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Použijte alespoň 12 znaků. Mezery a vkládání hesel jsou podporovány.",
    "Verify backup": "Ověřit zálohu",
    "View all activity": "Zobrazit celou historii",
    "View transaction details": "Zobrazit podrobnosti transakce",
    "Waiting for confirmation": "Čekání na potvrzení",
    "Wallet address QR code": "QR kód adresy peněženky",
    "Your network fee and maximum total will appear before you send.":
      "Síťový poplatek a maximální součet se zobrazí před odesláním.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Platba má identifikátor transakce. Konečný stav zatím není dostupný.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Zálohu nelze odemknout. Zkontrolujte heslo a neporušenost souboru.",
    "A backup operation is still finishing. Please wait and try again.":
      "Operace zálohování se ještě dokončuje. Počkejte a zkuste to znovu.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Použijte heslo s alespoň 12 znaky a nejvýše 1024 bajty v UTF-8.",
    "Passwords do not match.": "Hesla se neshodují.",
    "Wallet restoration is finishing. Please wait.":
      "Obnovení peněženky se dokončuje. Počkejte.",
    "Unlock the backup again before restoring this wallet.":
      "Před obnovením peněženky zálohu znovu odemkněte.",
    "The wallet network changed. Unlock the backup again.":
      "Síť peněženky se změnila. Znovu odemkněte zálohu.",
    "Backup preview timed out. Unlock the backup again.":
      "Platnost náhledu zálohy vypršela. Znovu odemkněte zálohu.",
    "The wallet or network changed. Review this payment again.":
      "Peněženka nebo síť se změnila. Zkontrolujte platbu znovu.",
    "Check pending transfers before preparing another payment.":
      "Před přípravou další platby zkontrolujte čekající převody.",
    "Invalid holdings page.": "Neplatná stránka držených aktiv.",
    "Holdings changed while loading. Refresh your balances.":
      "Držená aktiva se během načítání změnila. Obnovte zůstatky.",
    "This wallet exceeds the supported holdings limit.":
      "Tato peněženka překračuje podporovaný limit držených aktiv.",
    "Rejection reason": "Důvod zamítnutí",
    "Block hash": "Hash bloku",
    "Check written backup": "Zkontrolovat zapsanou zálohu",
    "Choose a backup method and verify it before continuing.":
      "Vyberte způsob zálohování a před pokračováním zálohu ověřte.",
    "Custom network": "Vlastní síť",
    "Enter the requested words from your written backup.":
      "Zadejte požadovaná slova ze zapsané zálohy.",
    "Show recovery words": "Zobrazit obnovovací slova",
    "These words do not match. Check your written backup and try again.":
      "Slova se neshodují. Zkontrolujte zapsanou zálohu a zkuste to znovu.",
    "Transfers and network activity": "Převody a aktivita sítě",
    "Word {number}": "Slovo {number}",
    "Reviewing request...": "Kontrola požadavku…",
    "The wallet is checking this request before it asks for your approval.":
      "Peněženka tento požadavek kontroluje, než vás požádá o schválení.",
  },
  "de-DE": {
    Activity: "Verlauf",
    Appearance: "Darstellung",
    "Back up": "Sichern",
    "Backup password": "Backup-Passwort",
    "Backup verified. Your wallet is ready to save on this device.":
      "Backup geprüft. Dein Wallet kann auf diesem Gerät gespeichert werden.",
    "Cancel setup": "Einrichtung abbrechen",
    "Check payment status": "Zahlungsstatus prüfen",
    "Checking recipient and fee…": "Empfänger und Gebühr werden geprüft…",
    "Choose the server used to connect your wallet to the network.":
      "Wähle den Server, der dein Wallet mit dem Netzwerk verbindet.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Wähle einen Speicherort. Ein verlorenes Backup-Passwort lässt sich nicht wiederherstellen.",
    "Confirm and send": "Bestätigen und senden",
    "Confirm password": "Passwort bestätigen",
    "Copied.": "Kopiert.",
    "Copy asset ID": "Asset-ID kopieren",
    "Copy failed. Try again.": "Kopieren fehlgeschlagen. Versuche es erneut.",
    "Copy transaction ID": "Transaktions-ID kopieren",
    Dark: "Dunkel",
    "Edit payment": "Zahlung bearbeiten",
    Execution: "Ausführung",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Datei gespeichert. Öffne sie erneut und gib das Passwort ein, um das Backup zu prüfen.",
    Finish: "Fertig",
    Light: "Hell",
    "Load more assets": "Weitere Assets laden",
    "Loading activity…": "Verlauf wird geladen…",
    "Loading transaction details…": "Transaktionsdetails werden geladen…",
    "Maximum network fee": "Maximale Netzwerkgebühr",
    "Maximum total debit": "Maximale Gesamtabbuchung",
    "Network activity": "Netzwerkaktivität",
    "Network connection": "Netzwerkverbindung",
    "Network fee": "Netzwerkgebühr",
    "Network fee updated": "Netzwerkgebühr aktualisiert",
    Next: "Weiter",
    "No activity yet. Your transfers will appear here.":
      "Noch keine Aktivitäten. Deine Überweisungen erscheinen hier.",
    "No assets yet. Receive funds to get started.":
      "Noch keine Assets. Empfange Guthaben, um loszulegen.",
    "No holding": "Kein Bestand",
    "Open encrypted backup": "Verschlüsseltes Backup öffnen",
    "Page {page}": "Seite {page}",
    "Paste a wallet address or enter a registered alias.":
      "Füge eine Wallet-Adresse ein oder gib einen registrierten Alias ein.",
    "Payment confirmation unavailable": "Zahlungsbestätigung nicht verfügbar",
    "Payment rejected": "Zahlung abgelehnt",
    "Payment review unavailable": "Zahlungsprüfung nicht verfügbar",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Der Zahlungsstatus wird noch bestätigt. Eine erneute Prüfung sendet keine weitere Zahlung.",
    "Payment submitted": "Zahlung eingereicht",
    "Please wait…": "Bitte warten…",
    Previous: "Zurück",
    "Protecting your wallet…": "Dein Wallet wird geschützt…",
    "QR save failed.": "QR-Code konnte nicht gespeichert werden.",
    "QR saved.": "QR-Code gespeichert.",
    "Receive funds": "Guthaben empfangen",
    "Recent activity": "Letzte Aktivitäten",
    "Recovery phrase is unavailable.":
      "Wiederherstellungsphrase nicht verfügbar.",
    "Restore encrypted backup": "Verschlüsseltes Backup wiederherstellen",
    "Review again": "Erneut prüfen",
    "Review payment": "Zahlung prüfen",
    "Review the updated maximum amounts before confirming again.":
      "Prüfe die aktualisierten Höchstbeträge, bevor du erneut bestätigst.",
    "Review this payment again before sending.":
      "Prüfe diese Zahlung vor dem Senden erneut.",
    "Review this wallet before saving it on this device.":
      "Prüfe dieses Wallet, bevor du es auf diesem Gerät speicherst.",
    "Review timed out. Review this payment again.":
      "Prüfung abgelaufen. Prüfe diese Zahlung erneut.",
    "Save QR": "QR-Code speichern",
    "Save encrypted backup": "Verschlüsseltes Backup speichern",
    "Saving…": "Wird gespeichert…",
    "Scan a wallet address QR.": "Scanne den QR-Code einer Wallet-Adresse.",
    "Server address": "Serveradresse",
    "Share this address with the sender. Make sure they use the same network.":
      "Teile diese Adresse mit dem Absender. Achtet darauf, dass ihr dasselbe Netzwerk verwendet.",
    System: "Systemeinstellung",
    "The server must match your selected network before you can send funds.":
      "Der Server muss zum ausgewählten Netzwerk passen, bevor du Geld senden kannst.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Dies sind die Höchstbeträge, die du genehmigst. Die endgültige Gebühr kann niedriger sein.",
    "This backup belongs to a different wallet.":
      "Dieses Backup gehört zu einem anderen Wallet.",
    "Transaction ID": "Transaktions-ID",
    "Transaction details": "Transaktionsdetails",
    "Transaction details unavailable.": "Transaktionsdetails nicht verfügbar.",
    "Try again": "Erneut versuchen",
    "Unable to check the recipient and network fee.":
      "Empfänger und Netzwerkgebühr konnten nicht geprüft werden.",
    "Unable to load activity.": "Verlauf konnte nicht geladen werden.",
    "Unable to open backup.": "Backup konnte nicht geöffnet werden.",
    "Unable to verify backup.": "Backup konnte nicht geprüft werden.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Verwende mindestens 12 Zeichen. Leerzeichen und eingefügte Passwörter werden unterstützt.",
    "Verify backup": "Backup prüfen",
    "View all activity": "Alle Aktivitäten anzeigen",
    "View transaction details": "Transaktionsdetails anzeigen",
    "Waiting for confirmation": "Warten auf Bestätigung",
    "Wallet address QR code": "QR-Code der Wallet-Adresse",
    "Your network fee and maximum total will appear before you send.":
      "Netzwerkgebühr und Höchstbetrag werden vor dem Senden angezeigt.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Deine Zahlung hat eine Transaktionsreferenz. Ihr endgültiger Status ist noch nicht verfügbar.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Dieses Backup konnte nicht entsperrt werden. Prüfe das Passwort und ob die Datei unbeschädigt ist.",
    "A backup operation is still finishing. Please wait and try again.":
      "Ein Backup-Vorgang wird noch abgeschlossen. Bitte warte und versuche es erneut.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Verwende ein Passwort mit mindestens 12 Zeichen und höchstens 1024 UTF-8-Bytes.",
    "Passwords do not match.": "Die Passwörter stimmen nicht überein.",
    "Wallet restoration is finishing. Please wait.":
      "Die Wallet-Wiederherstellung wird abgeschlossen. Bitte warten.",
    "Unlock the backup again before restoring this wallet.":
      "Entsperre das Backup erneut, bevor du dieses Wallet wiederherstellst.",
    "The wallet network changed. Unlock the backup again.":
      "Das Wallet-Netzwerk hat sich geändert. Entsperre das Backup erneut.",
    "Backup preview timed out. Unlock the backup again.":
      "Die Backup-Vorschau ist abgelaufen. Entsperre das Backup erneut.",
    "The wallet or network changed. Review this payment again.":
      "Wallet oder Netzwerk haben sich geändert. Prüfe diese Zahlung erneut.",
    "Check pending transfers before preparing another payment.":
      "Prüfe ausstehende Überweisungen, bevor du eine weitere Zahlung vorbereitest.",
    "Invalid holdings page.": "Ungültige Bestandsseite.",
    "Holdings changed while loading. Refresh your balances.":
      "Der Bestand hat sich beim Laden geändert. Aktualisiere deine Guthaben.",
    "This wallet exceeds the supported holdings limit.":
      "Dieses Wallet überschreitet die unterstützte Anzahl an Beständen.",
    "Rejection reason": "Ablehnungsgrund",
    "Block hash": "Block-Hash",
    "Check written backup": "Schriftliches Backup prüfen",
    "Choose a backup method and verify it before continuing.":
      "Wähle eine Backup-Methode und prüfe das Backup, bevor du fortfährst.",
    "Custom network": "Eigenes Netzwerk",
    "Enter the requested words from your written backup.":
      "Gib die angeforderten Wörter aus deinem schriftlichen Backup ein.",
    "Show recovery words": "Wiederherstellungswörter anzeigen",
    "These words do not match. Check your written backup and try again.":
      "Die Wörter stimmen nicht überein. Prüfe dein schriftliches Backup und versuche es erneut.",
    "Transfers and network activity": "Überweisungen und Netzwerkaktivität",
    "Word {number}": "Wort {number}",
    "Reviewing request...": "Anfrage wird geprüft…",
    "The wallet is checking this request before it asks for your approval.":
      "Das Wallet prüft diese Anfrage, bevor es dich um deine Zustimmung bittet.",
  },
  "es-ES": {
    Activity: "Actividad",
    Appearance: "Apariencia",
    "Back up": "Crear copia",
    "Backup password": "Contraseña de la copia",
    "Backup verified. Your wallet is ready to save on this device.":
      "Copia verificada. Puedes guardar la cartera en este dispositivo.",
    "Cancel setup": "Cancelar configuración",
    "Check payment status": "Comprobar estado del pago",
    "Checking recipient and fee…": "Comprobando destinatario y comisión…",
    "Choose the server used to connect your wallet to the network.":
      "Elige el servidor que conectará tu cartera a la red.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Elige dónde guardar el archivo. Si pierdes la contraseña de la copia, no podrás recuperarla.",
    "Confirm and send": "Confirmar y enviar",
    "Confirm password": "Confirmar contraseña",
    "Copied.": "Copiado.",
    "Copy asset ID": "Copiar ID del activo",
    "Copy failed. Try again.": "No se pudo copiar. Inténtalo de nuevo.",
    "Copy transaction ID": "Copiar ID de transacción",
    Dark: "Oscuro",
    "Edit payment": "Editar pago",
    Execution: "Ejecución",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Archivo guardado. Ábrelo de nuevo e introduce la contraseña para verificar la copia.",
    Finish: "Finalizar",
    Light: "Claro",
    "Load more assets": "Cargar más activos",
    "Loading activity…": "Cargando actividad…",
    "Loading transaction details…": "Cargando detalles de la transacción…",
    "Maximum network fee": "Comisión de red máxima",
    "Maximum total debit": "Cargo total máximo",
    "Network activity": "Actividad de la red",
    "Network connection": "Conexión de red",
    "Network fee": "Comisión de red",
    "Network fee updated": "Comisión de red actualizada",
    Next: "Siguiente",
    "No activity yet. Your transfers will appear here.":
      "Aún no hay actividad. Tus transferencias aparecerán aquí.",
    "No assets yet. Receive funds to get started.":
      "Aún no hay activos. Recibe fondos para empezar.",
    "No holding": "Sin tenencias",
    "Open encrypted backup": "Abrir copia cifrada",
    "Page {page}": "Página {page}",
    "Paste a wallet address or enter a registered alias.":
      "Pega una dirección de cartera o introduce un alias registrado.",
    "Payment confirmation unavailable": "Confirmación del pago no disponible",
    "Payment rejected": "Pago rechazado",
    "Payment review unavailable": "Revisión del pago no disponible",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "El estado del pago aún se está confirmando. Volver a comprobarlo no enviará otro pago.",
    "Payment submitted": "Pago enviado",
    "Please wait…": "Espera…",
    Previous: "Anterior",
    "Protecting your wallet…": "Protegiendo tu cartera…",
    "QR save failed.": "No se pudo guardar el QR.",
    "QR saved.": "QR guardado.",
    "Receive funds": "Recibir fondos",
    "Recent activity": "Actividad reciente",
    "Recovery phrase is unavailable.": "Frase de recuperación no disponible.",
    "Restore encrypted backup": "Restaurar copia cifrada",
    "Review again": "Revisar de nuevo",
    "Review payment": "Revisar pago",
    "Review the updated maximum amounts before confirming again.":
      "Revisa los importes máximos actualizados antes de volver a confirmar.",
    "Review this payment again before sending.":
      "Revisa este pago de nuevo antes de enviarlo.",
    "Review this wallet before saving it on this device.":
      "Revisa esta cartera antes de guardarla en este dispositivo.",
    "Review timed out. Review this payment again.":
      "La revisión ha caducado. Revisa este pago de nuevo.",
    "Save QR": "Guardar QR",
    "Save encrypted backup": "Guardar copia cifrada",
    "Saving…": "Guardando…",
    "Scan a wallet address QR.": "Escanea el QR de una dirección de cartera.",
    "Server address": "Dirección del servidor",
    "Share this address with the sender. Make sure they use the same network.":
      "Comparte esta dirección con el remitente. Asegúrate de que use la misma red.",
    System: "Sistema",
    "The server must match your selected network before you can send funds.":
      "El servidor debe coincidir con la red seleccionada para poder enviar fondos.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Estos son los importes máximos que autorizas. La comisión final puede ser inferior.",
    "This backup belongs to a different wallet.":
      "Esta copia pertenece a otra cartera.",
    "Transaction ID": "ID de transacción",
    "Transaction details": "Detalles de la transacción",
    "Transaction details unavailable.":
      "Detalles de la transacción no disponibles.",
    "Try again": "Reintentar",
    "Unable to check the recipient and network fee.":
      "No se pueden comprobar el destinatario y la comisión de red.",
    "Unable to load activity.": "No se puede cargar la actividad.",
    "Unable to open backup.": "No se puede abrir la copia.",
    "Unable to verify backup.": "No se puede verificar la copia.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Usa al menos 12 caracteres. Se admiten espacios y contraseñas pegadas.",
    "Verify backup": "Verificar copia",
    "View all activity": "Ver toda la actividad",
    "View transaction details": "Ver detalles de la transacción",
    "Waiting for confirmation": "Esperando confirmación",
    "Wallet address QR code": "Código QR de la dirección de cartera",
    "Your network fee and maximum total will appear before you send.":
      "La comisión de red y el total máximo se mostrarán antes del envío.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Tu pago tiene una referencia de transacción. Su estado final aún no está disponible.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "No se puede desbloquear esta copia. Comprueba la contraseña y que el archivo esté intacto.",
    "A backup operation is still finishing. Please wait and try again.":
      "Una operación de copia aún está terminando. Espera e inténtalo de nuevo.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Usa una contraseña de al menos 12 caracteres y como máximo 1024 bytes UTF-8.",
    "Passwords do not match.": "Las contraseñas no coinciden.",
    "Wallet restoration is finishing. Please wait.":
      "La restauración de la cartera está terminando. Espera.",
    "Unlock the backup again before restoring this wallet.":
      "Vuelve a desbloquear la copia antes de restaurar esta cartera.",
    "The wallet network changed. Unlock the backup again.":
      "La red de la cartera ha cambiado. Vuelve a desbloquear la copia.",
    "Backup preview timed out. Unlock the backup again.":
      "La vista previa de la copia ha caducado. Vuelve a desbloquearla.",
    "The wallet or network changed. Review this payment again.":
      "La cartera o la red han cambiado. Revisa este pago de nuevo.",
    "Check pending transfers before preparing another payment.":
      "Comprueba las transferencias pendientes antes de preparar otro pago.",
    "Invalid holdings page.": "Página de tenencias no válida.",
    "Holdings changed while loading. Refresh your balances.":
      "Las tenencias han cambiado durante la carga. Actualiza tus saldos.",
    "This wallet exceeds the supported holdings limit.":
      "Esta cartera supera el límite de tenencias admitido.",
    "Rejection reason": "Motivo del rechazo",
    "Block hash": "Hash del bloque",
    "Check written backup": "Comprobar copia escrita",
    "Choose a backup method and verify it before continuing.":
      "Elige un método de copia y verifícala antes de continuar.",
    "Custom network": "Red personalizada",
    "Enter the requested words from your written backup.":
      "Introduce las palabras solicitadas de tu copia escrita.",
    "Show recovery words": "Mostrar palabras de recuperación",
    "These words do not match. Check your written backup and try again.":
      "Las palabras no coinciden. Comprueba tu copia escrita e inténtalo de nuevo.",
    "Transfers and network activity": "Transferencias y actividad de red",
    "Word {number}": "Palabra {number}",
    "Reviewing request...": "Revisando la solicitud…",
    "The wallet is checking this request before it asks for your approval.":
      "La cartera está comprobando esta solicitud antes de pedirte tu aprobación.",
  },
  "fa-IR": {
    Activity: "تاریخچه",
    Appearance: "ظاهر",
    "Back up": "پشتیبان‌گیری",
    "Backup password": "گذرواژهٔ نسخهٔ پشتیبان",
    "Backup verified. Your wallet is ready to save on this device.":
      "نسخهٔ پشتیبان تأیید شد. می‌توانید کیف پول را روی این دستگاه ذخیره کنید.",
    "Cancel setup": "لغو راه‌اندازی",
    "Check payment status": "بررسی وضعیت پرداخت",
    "Checking recipient and fee…": "در حال بررسی گیرنده و کارمزد…",
    "Choose the server used to connect your wallet to the network.":
      "سروری را انتخاب کنید که کیف پول را به شبکه متصل می‌کند.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "محل ذخیرهٔ فایل را انتخاب کنید. گذرواژهٔ گم‌شدهٔ نسخهٔ پشتیبان قابل بازیابی نیست.",
    "Confirm and send": "تأیید و ارسال",
    "Confirm password": "تأیید گذرواژه",
    "Copied.": "کپی شد.",
    "Copy asset ID": "کپی شناسهٔ دارایی",
    "Copy failed. Try again.": "کپی نشد. دوباره تلاش کنید.",
    "Copy transaction ID": "کپی شناسهٔ تراکنش",
    Dark: "تیره",
    "Edit payment": "ویرایش پرداخت",
    Execution: "اجرا",
    "File saved. Reopen it and enter its password to verify your backup.":
      "فایل ذخیره شد. برای بررسی نسخهٔ پشتیبان، آن را دوباره باز کنید و گذرواژه را وارد کنید.",
    Finish: "پایان",
    Light: "روشن",
    "Load more assets": "بارگیری دارایی‌های بیشتر",
    "Loading activity…": "در حال بارگیری تاریخچه…",
    "Loading transaction details…": "در حال بارگیری جزئیات تراکنش…",
    "Maximum network fee": "حداکثر کارمزد شبکه",
    "Maximum total debit": "حداکثر کل برداشت",
    "Network activity": "فعالیت شبکه",
    "Network connection": "اتصال شبکه",
    "Network fee": "کارمزد شبکه",
    "Network fee updated": "کارمزد شبکه به‌روز شد",
    Next: "بعدی",
    "No activity yet. Your transfers will appear here.":
      "هنوز فعالیتی وجود ندارد. انتقال‌های شما اینجا نمایش داده می‌شوند.",
    "No assets yet. Receive funds to get started.":
      "هنوز دارایی ندارید. برای شروع، وجه دریافت کنید.",
    "No holding": "بدون موجودی",
    "Open encrypted backup": "باز کردن نسخهٔ پشتیبان رمزگذاری‌شده",
    "Page {page}": "صفحهٔ {page}",
    "Paste a wallet address or enter a registered alias.":
      "نشانی کیف پول را بچسبانید یا نام مستعار ثبت‌شده را وارد کنید.",
    "Payment confirmation unavailable": "تأیید پرداخت در دسترس نیست",
    "Payment rejected": "پرداخت رد شد",
    "Payment review unavailable": "بازبینی پرداخت در دسترس نیست",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "وضعیت پرداخت هنوز در حال تأیید است. بررسی دوباره، پرداخت دیگری ارسال نمی‌کند.",
    "Payment submitted": "پرداخت ارسال شد",
    "Please wait…": "لطفاً صبر کنید…",
    Previous: "قبلی",
    "Protecting your wallet…": "در حال محافظت از کیف پول…",
    "QR save failed.": "ذخیرهٔ کد QR ناموفق بود.",
    "QR saved.": "کد QR ذخیره شد.",
    "Receive funds": "دریافت وجه",
    "Recent activity": "فعالیت اخیر",
    "Recovery phrase is unavailable.": "عبارت بازیابی در دسترس نیست.",
    "Restore encrypted backup": "بازیابی نسخهٔ پشتیبان رمزگذاری‌شده",
    "Review again": "بازبینی دوباره",
    "Review payment": "بازبینی پرداخت",
    "Review the updated maximum amounts before confirming again.":
      "پیش از تأیید دوباره، حداکثر مبالغ به‌روزشده را بررسی کنید.",
    "Review this payment again before sending.":
      "پیش از ارسال، این پرداخت را دوباره بررسی کنید.",
    "Review this wallet before saving it on this device.":
      "پیش از ذخیره روی این دستگاه، کیف پول را بررسی کنید.",
    "Review timed out. Review this payment again.":
      "زمان بازبینی تمام شد. پرداخت را دوباره بررسی کنید.",
    "Save QR": "ذخیرهٔ QR",
    "Save encrypted backup": "ذخیرهٔ نسخهٔ پشتیبان رمزگذاری‌شده",
    "Saving…": "در حال ذخیره…",
    "Scan a wallet address QR.": "کد QR نشانی کیف پول را اسکن کنید.",
    "Server address": "نشانی سرور",
    "Share this address with the sender. Make sure they use the same network.":
      "این نشانی را با فرستنده به اشتراک بگذارید. مطمئن شوید از همان شبکه استفاده می‌کند.",
    System: "مطابق سیستم",
    "The server must match your selected network before you can send funds.":
      "برای ارسال وجه، سرور باید با شبکهٔ انتخابی شما مطابقت داشته باشد.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "این‌ها حداکثر مبالغی هستند که اجازه می‌دهید. کارمزد نهایی ممکن است کمتر باشد.",
    "This backup belongs to a different wallet.":
      "این نسخهٔ پشتیبان متعلق به کیف پول دیگری است.",
    "Transaction ID": "شناسهٔ تراکنش",
    "Transaction details": "جزئیات تراکنش",
    "Transaction details unavailable.": "جزئیات تراکنش در دسترس نیست.",
    "Try again": "تلاش دوباره",
    "Unable to check the recipient and network fee.":
      "نمی‌توان گیرنده و کارمزد شبکه را بررسی کرد.",
    "Unable to load activity.": "نمی‌توان تاریخچه را بارگیری کرد.",
    "Unable to open backup.": "نمی‌توان نسخهٔ پشتیبان را باز کرد.",
    "Unable to verify backup.": "نمی‌توان نسخهٔ پشتیبان را تأیید کرد.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "حداقل 12 نویسه استفاده کنید. فاصله و چسباندن گذرواژه پشتیبانی می‌شود.",
    "Verify backup": "تأیید نسخهٔ پشتیبان",
    "View all activity": "مشاهدهٔ همهٔ فعالیت‌ها",
    "View transaction details": "مشاهدهٔ جزئیات تراکنش",
    "Waiting for confirmation": "در انتظار تأیید",
    "Wallet address QR code": "کد QR نشانی کیف پول",
    "Your network fee and maximum total will appear before you send.":
      "کارمزد شبکه و حداکثر مبلغ کل پیش از ارسال نمایش داده می‌شوند.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "پرداخت شما یک شناسهٔ تراکنش دارد. وضعیت نهایی آن هنوز در دسترس نیست.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "نمی‌توان قفل این نسخهٔ پشتیبان را باز کرد. گذرواژه و سالم بودن فایل را بررسی کنید.",
    "A backup operation is still finishing. Please wait and try again.":
      "عملیات پشتیبان‌گیری هنوز در حال پایان است. صبر کنید و دوباره تلاش کنید.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "گذرواژه‌ای با حداقل 12 نویسه و حداکثر 1024 بایت UTF-8 استفاده کنید.",
    "Passwords do not match.": "گذرواژه‌ها مطابقت ندارند.",
    "Wallet restoration is finishing. Please wait.":
      "بازیابی کیف پول در حال پایان است. لطفاً صبر کنید.",
    "Unlock the backup again before restoring this wallet.":
      "پیش از بازیابی این کیف پول، قفل نسخهٔ پشتیبان را دوباره باز کنید.",
    "The wallet network changed. Unlock the backup again.":
      "شبکهٔ کیف پول تغییر کرد. قفل نسخهٔ پشتیبان را دوباره باز کنید.",
    "Backup preview timed out. Unlock the backup again.":
      "مهلت پیش‌نمایش نسخهٔ پشتیبان تمام شد. قفل آن را دوباره باز کنید.",
    "The wallet or network changed. Review this payment again.":
      "کیف پول یا شبکه تغییر کرد. این پرداخت را دوباره بررسی کنید.",
    "Check pending transfers before preparing another payment.":
      "پیش از آماده‌سازی پرداخت دیگر، انتقال‌های در انتظار را بررسی کنید.",
    "Invalid holdings page.": "صفحهٔ دارایی‌ها نامعتبر است.",
    "Holdings changed while loading. Refresh your balances.":
      "دارایی‌ها هنگام بارگیری تغییر کردند. موجودی‌ها را تازه‌سازی کنید.",
    "This wallet exceeds the supported holdings limit.":
      "این کیف پول از حد پشتیبانی‌شدهٔ دارایی‌ها فراتر رفته است.",
    "Rejection reason": "دلیل رد",
    "Block hash": "هش بلوک",
    "Check written backup": "بررسی نسخهٔ نوشته‌شده",
    "Choose a backup method and verify it before continuing.":
      "روش پشتیبان‌گیری را انتخاب و پیش از ادامه تأیید کنید.",
    "Custom network": "شبکهٔ سفارشی",
    "Enter the requested words from your written backup.":
      "واژه‌های خواسته‌شده را از نسخهٔ نوشته‌شده وارد کنید.",
    "Show recovery words": "نمایش واژه‌های بازیابی",
    "These words do not match. Check your written backup and try again.":
      "واژه‌ها مطابقت ندارند. نسخهٔ نوشته‌شده را بررسی و دوباره تلاش کنید.",
    "Transfers and network activity": "انتقال‌ها و فعالیت شبکه",
    "Word {number}": "واژهٔ {number}",
    "Reviewing request...": "در حال بررسی درخواست…",
    "The wallet is checking this request before it asks for your approval.":
      "کیف پول پیش از درخواست تأیید شما، این درخواست را بررسی می‌کند.",
  },
  "fi-FI": {
    Activity: "Historia",
    Appearance: "Ulkoasu",
    "Back up": "Varmuuskopioi",
    "Backup password": "Varmuuskopion salasana",
    "Backup verified. Your wallet is ready to save on this device.":
      "Varmuuskopio tarkistettu. Voit tallentaa lompakon tälle laitteelle.",
    "Cancel setup": "Peruuta käyttöönotto",
    "Check payment status": "Tarkista maksun tila",
    "Checking recipient and fee…": "Tarkistetaan vastaanottajaa ja maksua…",
    "Choose the server used to connect your wallet to the network.":
      "Valitse palvelin, joka yhdistää lompakkosi verkkoon.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Valitse tiedoston tallennuspaikka. Kadonnutta varmuuskopion salasanaa ei voi palauttaa.",
    "Confirm and send": "Vahvista ja lähetä",
    "Confirm password": "Vahvista salasana",
    "Copied.": "Kopioitu.",
    "Copy asset ID": "Kopioi omaisuuden tunniste",
    "Copy failed. Try again.": "Kopiointi epäonnistui. Yritä uudelleen.",
    "Copy transaction ID": "Kopioi tapahtumatunniste",
    Dark: "Tumma",
    "Edit payment": "Muokkaa maksua",
    Execution: "Suoritus",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Tiedosto tallennettu. Avaa se uudelleen ja anna salasana varmuuskopion tarkistamiseksi.",
    Finish: "Valmis",
    Light: "Vaalea",
    "Load more assets": "Lataa lisää omaisuutta",
    "Loading activity…": "Ladataan historiaa…",
    "Loading transaction details…": "Ladataan tapahtuman tietoja…",
    "Maximum network fee": "Verkkomaksun enimmäismäärä",
    "Maximum total debit": "Veloituksen enimmäissumma",
    "Network activity": "Verkon toiminta",
    "Network connection": "Verkkoyhteys",
    "Network fee": "Verkkomaksu",
    "Network fee updated": "Verkkomaksu päivitetty",
    Next: "Seuraava",
    "No activity yet. Your transfers will appear here.":
      "Ei vielä tapahtumia. Siirtosi näkyvät täällä.",
    "No assets yet. Receive funds to get started.":
      "Ei vielä omaisuutta. Aloita vastaanottamalla varoja.",
    "No holding": "Ei omistusta",
    "Open encrypted backup": "Avaa salattu varmuuskopio",
    "Page {page}": "Sivu {page}",
    "Paste a wallet address or enter a registered alias.":
      "Liitä lompakon osoite tai anna rekisteröity alias.",
    "Payment confirmation unavailable": "Maksun vahvistus ei ole saatavilla",
    "Payment rejected": "Maksu hylätty",
    "Payment review unavailable": "Maksun tarkistus ei ole saatavilla",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Maksun tilaa vahvistetaan vielä. Uusi tarkistus ei lähetä toista maksua.",
    "Payment submitted": "Maksu lähetetty",
    "Please wait…": "Odota…",
    Previous: "Edellinen",
    "Protecting your wallet…": "Suojataan lompakkoasi…",
    "QR save failed.": "QR-koodin tallennus epäonnistui.",
    "QR saved.": "QR-koodi tallennettu.",
    "Receive funds": "Vastaanota varoja",
    "Recent activity": "Viimeisimmät tapahtumat",
    "Recovery phrase is unavailable.": "Palautuslause ei ole saatavilla.",
    "Restore encrypted backup": "Palauta salattu varmuuskopio",
    "Review again": "Tarkista uudelleen",
    "Review payment": "Tarkista maksu",
    "Review the updated maximum amounts before confirming again.":
      "Tarkista päivitetyt enimmäissummat ennen uutta vahvistusta.",
    "Review this payment again before sending.":
      "Tarkista maksu uudelleen ennen lähettämistä.",
    "Review this wallet before saving it on this device.":
      "Tarkista lompakko ennen tallentamista tälle laitteelle.",
    "Review timed out. Review this payment again.":
      "Tarkistusaika päättyi. Tarkista maksu uudelleen.",
    "Save QR": "Tallenna QR-koodi",
    "Save encrypted backup": "Tallenna salattu varmuuskopio",
    "Saving…": "Tallennetaan…",
    "Scan a wallet address QR.": "Skannaa lompakon osoitteen QR-koodi.",
    "Server address": "Palvelimen osoite",
    "Share this address with the sender. Make sure they use the same network.":
      "Jaa tämä osoite lähettäjälle. Varmista, että hän käyttää samaa verkkoa.",
    System: "Järjestelmä",
    "The server must match your selected network before you can send funds.":
      "Palvelimen on vastattava valittua verkkoa ennen varojen lähettämistä.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Nämä ovat hyväksymäsi enimmäissummat. Lopullinen maksu voi olla pienempi.",
    "This backup belongs to a different wallet.":
      "Tämä varmuuskopio kuuluu toiselle lompakolle.",
    "Transaction ID": "Tapahtumatunniste",
    "Transaction details": "Tapahtuman tiedot",
    "Transaction details unavailable.":
      "Tapahtuman tiedot eivät ole saatavilla.",
    "Try again": "Yritä uudelleen",
    "Unable to check the recipient and network fee.":
      "Vastaanottajaa ja verkkomaksua ei voida tarkistaa.",
    "Unable to load activity.": "Historiaa ei voida ladata.",
    "Unable to open backup.": "Varmuuskopiota ei voida avata.",
    "Unable to verify backup.": "Varmuuskopiota ei voida tarkistaa.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Käytä vähintään 12 merkkiä. Välilyönnit ja salasanojen liittäminen ovat sallittuja.",
    "Verify backup": "Tarkista varmuuskopio",
    "View all activity": "Näytä kaikki tapahtumat",
    "View transaction details": "Näytä tapahtuman tiedot",
    "Waiting for confirmation": "Odotetaan vahvistusta",
    "Wallet address QR code": "Lompakon osoitteen QR-koodi",
    "Your network fee and maximum total will appear before you send.":
      "Verkkomaksu ja enimmäissumma näkyvät ennen lähettämistä.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Maksullasi on tapahtumatunniste. Lopullinen tila ei ole vielä saatavilla.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Varmuuskopiota ei voida avata. Tarkista salasana ja tiedoston eheys.",
    "A backup operation is still finishing. Please wait and try again.":
      "Varmuuskopiointia viimeistellään vielä. Odota ja yritä uudelleen.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Käytä salasanaa, jossa on vähintään 12 merkkiä ja enintään 1024 UTF-8-tavua.",
    "Passwords do not match.": "Salasanat eivät täsmää.",
    "Wallet restoration is finishing. Please wait.":
      "Lompakon palautusta viimeistellään. Odota.",
    "Unlock the backup again before restoring this wallet.":
      "Avaa varmuuskopion lukitus uudelleen ennen lompakon palauttamista.",
    "The wallet network changed. Unlock the backup again.":
      "Lompakon verkko on muuttunut. Avaa varmuuskopion lukitus uudelleen.",
    "Backup preview timed out. Unlock the backup again.":
      "Varmuuskopion esikatselu vanheni. Avaa lukitus uudelleen.",
    "The wallet or network changed. Review this payment again.":
      "Lompakko tai verkko on muuttunut. Tarkista maksu uudelleen.",
    "Check pending transfers before preparing another payment.":
      "Tarkista odottavat siirrot ennen uuden maksun valmistelua.",
    "Invalid holdings page.": "Virheellinen omistussivu.",
    "Holdings changed while loading. Refresh your balances.":
      "Omistukset muuttuivat latauksen aikana. Päivitä saldosi.",
    "This wallet exceeds the supported holdings limit.":
      "Tämän lompakon omistusten määrä ylittää tuetun rajan.",
    "Rejection reason": "Hylkäyksen syy",
    "Block hash": "Lohkon tiiviste",
    "Check written backup": "Tarkista kirjoitettu varmuuskopio",
    "Choose a backup method and verify it before continuing.":
      "Valitse varmuuskopiointitapa ja tarkista varmuuskopio ennen jatkamista.",
    "Custom network": "Mukautettu verkko",
    "Enter the requested words from your written backup.":
      "Anna pyydetyt sanat kirjoitetusta varmuuskopiosta.",
    "Show recovery words": "Näytä palautussanat",
    "These words do not match. Check your written backup and try again.":
      "Sanat eivät täsmää. Tarkista kirjoitettu varmuuskopio ja yritä uudelleen.",
    "Transfers and network activity": "Siirrot ja verkon toiminta",
    "Word {number}": "Sana {number}",
    "Reviewing request...": "Tarkistetaan pyyntöä…",
    "The wallet is checking this request before it asks for your approval.":
      "Lompakko tarkistaa tämän pyynnön ennen kuin se pyytää hyväksyntääsi.",
  },
  "fr-FR": {
    Activity: "Historique",
    Appearance: "Apparence",
    "Back up": "Sauvegarder",
    "Backup password": "Mot de passe de sauvegarde",
    "Backup verified. Your wallet is ready to save on this device.":
      "Sauvegarde vérifiée. Votre portefeuille peut être enregistré sur cet appareil.",
    "Cancel setup": "Annuler la configuration",
    "Check payment status": "Vérifier le statut du paiement",
    "Checking recipient and fee…": "Vérification du destinataire et des frais…",
    "Choose the server used to connect your wallet to the network.":
      "Choisissez le serveur qui connectera votre portefeuille au réseau.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Choisissez où enregistrer le fichier. Un mot de passe de sauvegarde perdu ne peut pas être récupéré.",
    "Confirm and send": "Confirmer et envoyer",
    "Confirm password": "Confirmer le mot de passe",
    "Copied.": "Copié.",
    "Copy asset ID": "Copier l’ID de l’actif",
    "Copy failed. Try again.": "Échec de la copie. Réessayez.",
    "Copy transaction ID": "Copier l’ID de transaction",
    Dark: "Sombre",
    "Edit payment": "Modifier le paiement",
    Execution: "Exécution",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Fichier enregistré. Rouvrez-le et saisissez son mot de passe pour vérifier la sauvegarde.",
    Finish: "Terminer",
    Light: "Clair",
    "Load more assets": "Charger plus d’actifs",
    "Loading activity…": "Chargement de l’historique…",
    "Loading transaction details…": "Chargement des détails de la transaction…",
    "Maximum network fee": "Frais réseau maximaux",
    "Maximum total debit": "Débit total maximal",
    "Network activity": "Activité du réseau",
    "Network connection": "Connexion au réseau",
    "Network fee": "Frais réseau",
    "Network fee updated": "Frais réseau mis à jour",
    Next: "Suivant",
    "No activity yet. Your transfers will appear here.":
      "Aucune activité pour le moment. Vos transferts apparaîtront ici.",
    "No assets yet. Receive funds to get started.":
      "Aucun actif pour le moment. Recevez des fonds pour commencer.",
    "No holding": "Aucun avoir",
    "Open encrypted backup": "Ouvrir une sauvegarde chiffrée",
    "Page {page}": "Page {page}",
    "Paste a wallet address or enter a registered alias.":
      "Collez une adresse de portefeuille ou saisissez un alias enregistré.",
    "Payment confirmation unavailable": "Confirmation du paiement indisponible",
    "Payment rejected": "Paiement refusé",
    "Payment review unavailable": "Vérification du paiement indisponible",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Le statut du paiement est en cours de confirmation. Une nouvelle vérification n’enverra pas un autre paiement.",
    "Payment submitted": "Paiement soumis",
    "Please wait…": "Veuillez patienter…",
    Previous: "Précédent",
    "Protecting your wallet…": "Protection de votre portefeuille…",
    "QR save failed.": "Échec de l’enregistrement du QR code.",
    "QR saved.": "QR code enregistré.",
    "Receive funds": "Recevoir des fonds",
    "Recent activity": "Activité récente",
    "Recovery phrase is unavailable.": "Phrase de récupération indisponible.",
    "Restore encrypted backup": "Restaurer une sauvegarde chiffrée",
    "Review again": "Vérifier à nouveau",
    "Review payment": "Vérifier le paiement",
    "Review the updated maximum amounts before confirming again.":
      "Vérifiez les nouveaux montants maximaux avant de confirmer à nouveau.",
    "Review this payment again before sending.":
      "Vérifiez à nouveau ce paiement avant de l’envoyer.",
    "Review this wallet before saving it on this device.":
      "Vérifiez ce portefeuille avant de l’enregistrer sur cet appareil.",
    "Review timed out. Review this payment again.":
      "Le délai de vérification a expiré. Vérifiez à nouveau ce paiement.",
    "Save QR": "Enregistrer le QR code",
    "Save encrypted backup": "Enregistrer une sauvegarde chiffrée",
    "Saving…": "Enregistrement…",
    "Scan a wallet address QR.":
      "Scannez le QR code d’une adresse de portefeuille.",
    "Server address": "Adresse du serveur",
    "Share this address with the sender. Make sure they use the same network.":
      "Partagez cette adresse avec l’expéditeur. Assurez-vous qu’il utilise le même réseau.",
    System: "Système",
    "The server must match your selected network before you can send funds.":
      "Le serveur doit correspondre au réseau sélectionné pour pouvoir envoyer des fonds.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Ce sont les montants maximaux que vous autorisez. Les frais définitifs peuvent être inférieurs.",
    "This backup belongs to a different wallet.":
      "Cette sauvegarde appartient à un autre portefeuille.",
    "Transaction ID": "ID de transaction",
    "Transaction details": "Détails de la transaction",
    "Transaction details unavailable.":
      "Détails de la transaction indisponibles.",
    "Try again": "Réessayer",
    "Unable to check the recipient and network fee.":
      "Impossible de vérifier le destinataire et les frais réseau.",
    "Unable to load activity.": "Impossible de charger l’historique.",
    "Unable to open backup.": "Impossible d’ouvrir la sauvegarde.",
    "Unable to verify backup.": "Impossible de vérifier la sauvegarde.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Utilisez au moins 12 caractères. Les espaces et le collage de mots de passe sont autorisés.",
    "Verify backup": "Vérifier la sauvegarde",
    "View all activity": "Voir toute l’activité",
    "View transaction details": "Voir les détails de la transaction",
    "Waiting for confirmation": "En attente de confirmation",
    "Wallet address QR code": "QR code de l’adresse du portefeuille",
    "Your network fee and maximum total will appear before you send.":
      "Les frais réseau et le total maximal s’afficheront avant l’envoi.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Votre paiement possède une référence de transaction. Son statut définitif n’est pas encore disponible.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Impossible de déverrouiller cette sauvegarde. Vérifiez le mot de passe et l’intégrité du fichier.",
    "A backup operation is still finishing. Please wait and try again.":
      "Une opération de sauvegarde est en cours de finalisation. Patientez puis réessayez.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Utilisez un mot de passe d’au moins 12 caractères et d’au plus 1024 octets UTF-8.",
    "Passwords do not match.": "Les mots de passe ne correspondent pas.",
    "Wallet restoration is finishing. Please wait.":
      "La restauration du portefeuille se termine. Veuillez patienter.",
    "Unlock the backup again before restoring this wallet.":
      "Déverrouillez à nouveau la sauvegarde avant de restaurer ce portefeuille.",
    "The wallet network changed. Unlock the backup again.":
      "Le réseau du portefeuille a changé. Déverrouillez à nouveau la sauvegarde.",
    "Backup preview timed out. Unlock the backup again.":
      "L’aperçu de la sauvegarde a expiré. Déverrouillez à nouveau la sauvegarde.",
    "The wallet or network changed. Review this payment again.":
      "Le portefeuille ou le réseau a changé. Vérifiez à nouveau ce paiement.",
    "Check pending transfers before preparing another payment.":
      "Vérifiez les transferts en attente avant de préparer un autre paiement.",
    "Invalid holdings page.": "Page des avoirs invalide.",
    "Holdings changed while loading. Refresh your balances.":
      "Les avoirs ont changé pendant le chargement. Actualisez vos soldes.",
    "This wallet exceeds the supported holdings limit.":
      "Ce portefeuille dépasse la limite d’avoirs prise en charge.",
    "Rejection reason": "Motif du refus",
    "Block hash": "Empreinte du bloc",
    "Check written backup": "Vérifier la sauvegarde écrite",
    "Choose a backup method and verify it before continuing.":
      "Choisissez une méthode de sauvegarde et vérifiez-la avant de continuer.",
    "Custom network": "Réseau personnalisé",
    "Enter the requested words from your written backup.":
      "Saisissez les mots demandés à partir de votre sauvegarde écrite.",
    "Show recovery words": "Afficher les mots de récupération",
    "These words do not match. Check your written backup and try again.":
      "Ces mots ne correspondent pas. Vérifiez votre sauvegarde écrite et réessayez.",
    "Transfers and network activity": "Transferts et activité du réseau",
    "Word {number}": "Mot {number}",
    "Reviewing request...": "Vérification de la demande…",
    "The wallet is checking this request before it asks for your approval.":
      "Le portefeuille vérifie cette demande avant de vous demander votre approbation.",
  },
  "he-IL": {
    Activity: "היסטוריה",
    Appearance: "מראה",
    "Back up": "יצירת גיבוי",
    "Backup password": "סיסמת הגיבוי",
    "Backup verified. Your wallet is ready to save on this device.":
      "הגיבוי אומת. אפשר לשמור את הארנק במכשיר הזה.",
    "Cancel setup": "ביטול ההגדרה",
    "Check payment status": "בדיקת מצב התשלום",
    "Checking recipient and fee…": "בדיקת הנמען והעמלה…",
    "Choose the server used to connect your wallet to the network.":
      "יש לבחור את השרת שישמש לחיבור הארנק לרשת.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "יש לבחור היכן לשמור את הקובץ. אי אפשר לשחזר סיסמת גיבוי שאבדה.",
    "Confirm and send": "אישור ושליחה",
    "Confirm password": "אימות הסיסמה",
    "Copied.": "הועתק.",
    "Copy asset ID": "העתקת מזהה הנכס",
    "Copy failed. Try again.": "ההעתקה נכשלה. יש לנסות שוב.",
    "Copy transaction ID": "העתקת מזהה העסקה",
    Dark: "כהה",
    "Edit payment": "עריכת התשלום",
    Execution: "ביצוע",
    "File saved. Reopen it and enter its password to verify your backup.":
      "הקובץ נשמר. יש לפתוח אותו שוב ולהזין את הסיסמה כדי לאמת את הגיבוי.",
    Finish: "סיום",
    Light: "בהיר",
    "Load more assets": "טעינת נכסים נוספים",
    "Loading activity…": "טעינת היסטוריה…",
    "Loading transaction details…": "טעינת פרטי העסקה…",
    "Maximum network fee": "עמלת רשת מרבית",
    "Maximum total debit": "חיוב כולל מרבי",
    "Network activity": "פעילות הרשת",
    "Network connection": "חיבור לרשת",
    "Network fee": "עמלת רשת",
    "Network fee updated": "עמלת הרשת עודכנה",
    Next: "הבא",
    "No activity yet. Your transfers will appear here.":
      "אין עדיין פעילות. ההעברות יוצגו כאן.",
    "No assets yet. Receive funds to get started.":
      "אין עדיין נכסים. אפשר לקבל כספים כדי להתחיל.",
    "No holding": "אין החזקה",
    "Open encrypted backup": "פתיחת גיבוי מוצפן",
    "Page {page}": "עמוד {page}",
    "Paste a wallet address or enter a registered alias.":
      "יש להדביק כתובת ארנק או להזין כינוי רשום.",
    "Payment confirmation unavailable": "אישור התשלום אינו זמין",
    "Payment rejected": "התשלום נדחה",
    "Payment review unavailable": "סקירת התשלום אינה זמינה",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "מצב התשלום עדיין נבדק. בדיקה חוזרת לא תשלח תשלום נוסף.",
    "Payment submitted": "התשלום נשלח",
    "Please wait…": "נא להמתין…",
    Previous: "הקודם",
    "Protecting your wallet…": "הגנה על הארנק…",
    "QR save failed.": "שמירת קוד QR נכשלה.",
    "QR saved.": "קוד QR נשמר.",
    "Receive funds": "קבלת כספים",
    "Recent activity": "פעילות אחרונה",
    "Recovery phrase is unavailable.": "ביטוי השחזור אינו זמין.",
    "Restore encrypted backup": "שחזור גיבוי מוצפן",
    "Review again": "בדיקה חוזרת",
    "Review payment": "סקירת התשלום",
    "Review the updated maximum amounts before confirming again.":
      "יש לבדוק את הסכומים המרביים המעודכנים לפני אישור חוזר.",
    "Review this payment again before sending.":
      "יש לבדוק שוב את התשלום לפני שליחתו.",
    "Review this wallet before saving it on this device.":
      "יש לבדוק את הארנק לפני שמירתו במכשיר הזה.",
    "Review timed out. Review this payment again.":
      "זמן הבדיקה חלף. יש לבדוק את התשלום שוב.",
    "Save QR": "שמירת QR",
    "Save encrypted backup": "שמירת גיבוי מוצפן",
    "Saving…": "שמירה…",
    "Scan a wallet address QR.": "יש לסרוק קוד QR של כתובת ארנק.",
    "Server address": "כתובת השרת",
    "Share this address with the sender. Make sure they use the same network.":
      "יש לשתף את הכתובת עם השולח ולוודא שנעשה שימוש באותה רשת.",
    System: "לפי המערכת",
    "The server must match your selected network before you can send funds.":
      "השרת חייב להתאים לרשת שנבחרה לפני שניתן לשלוח כספים.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "אלה הסכומים המרביים שאישרת. העמלה הסופית עשויה להיות נמוכה יותר.",
    "This backup belongs to a different wallet.": "הגיבוי הזה שייך לארנק אחר.",
    "Transaction ID": "מזהה העסקה",
    "Transaction details": "פרטי העסקה",
    "Transaction details unavailable.": "פרטי העסקה אינם זמינים.",
    "Try again": "ניסיון חוזר",
    "Unable to check the recipient and network fee.":
      "לא ניתן לבדוק את הנמען ואת עמלת הרשת.",
    "Unable to load activity.": "לא ניתן לטעון את ההיסטוריה.",
    "Unable to open backup.": "לא ניתן לפתוח את הגיבוי.",
    "Unable to verify backup.": "לא ניתן לאמת את הגיבוי.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "יש להשתמש ב־12 תווים לפחות. אפשר להשתמש ברווחים ולהדביק סיסמאות.",
    "Verify backup": "אימות הגיבוי",
    "View all activity": "הצגת כל הפעילות",
    "View transaction details": "הצגת פרטי העסקה",
    "Waiting for confirmation": "בהמתנה לאישור",
    "Wallet address QR code": "קוד QR של כתובת הארנק",
    "Your network fee and maximum total will appear before you send.":
      "עמלת הרשת והסכום הכולל המרבי יוצגו לפני השליחה.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "לתשלום יש מזהה עסקה. המצב הסופי עדיין אינו זמין.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "לא ניתן לפתוח את הגיבוי. יש לבדוק את הסיסמה ואת תקינות הקובץ.",
    "A backup operation is still finishing. Please wait and try again.":
      "פעולת גיבוי עדיין מסתיימת. יש להמתין ולנסות שוב.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "יש להשתמש בסיסמה עם 12 תווים לפחות ועד 1024 בתים ב־UTF-8.",
    "Passwords do not match.": "הסיסמאות אינן תואמות.",
    "Wallet restoration is finishing. Please wait.":
      "שחזור הארנק מסתיים. נא להמתין.",
    "Unlock the backup again before restoring this wallet.":
      "יש לפתוח את הגיבוי שוב לפני שחזור הארנק.",
    "The wallet network changed. Unlock the backup again.":
      "רשת הארנק השתנתה. יש לפתוח את הגיבוי שוב.",
    "Backup preview timed out. Unlock the backup again.":
      "זמן התצוגה המקדימה חלף. יש לפתוח את הגיבוי שוב.",
    "The wallet or network changed. Review this payment again.":
      "הארנק או הרשת השתנו. יש לבדוק את התשלום שוב.",
    "Check pending transfers before preparing another payment.":
      "יש לבדוק העברות ממתינות לפני הכנת תשלום נוסף.",
    "Invalid holdings page.": "דף ההחזקות אינו תקין.",
    "Holdings changed while loading. Refresh your balances.":
      "ההחזקות השתנו בזמן הטעינה. יש לרענן את היתרות.",
    "This wallet exceeds the supported holdings limit.":
      "הארנק חורג ממגבלת ההחזקות הנתמכת.",
    "Rejection reason": "סיבת הדחייה",
    "Block hash": "גיבוב הבלוק",
    "Check written backup": "בדיקת הגיבוי הכתוב",
    "Choose a backup method and verify it before continuing.":
      "יש לבחור שיטת גיבוי ולאמת את הגיבוי לפני שממשיכים.",
    "Custom network": "רשת מותאמת אישית",
    "Enter the requested words from your written backup.":
      "יש להזין את המילים המבוקשות מהגיבוי הכתוב.",
    "Show recovery words": "הצגת מילות השחזור",
    "These words do not match. Check your written backup and try again.":
      "המילים אינן תואמות. יש לבדוק את הגיבוי הכתוב ולנסות שוב.",
    "Transfers and network activity": "העברות ופעילות רשת",
    "Word {number}": "מילה {number}",
    "Reviewing request...": "הבקשה נבדקת…",
    "The wallet is checking this request before it asks for your approval.":
      "הארנק בודק את הבקשה הזו לפני שיבקש את אישורך.",
  },
  "hi-IN": {
    Activity: "इतिहास",
    Appearance: "दिखावट",
    "Back up": "बैकअप बनाएँ",
    "Backup password": "बैकअप पासवर्ड",
    "Backup verified. Your wallet is ready to save on this device.":
      "बैकअप सत्यापित हो गया। वॉलेट इस डिवाइस पर सहेजने के लिए तैयार है।",
    "Cancel setup": "सेटअप रद्द करें",
    "Check payment status": "भुगतान की स्थिति जाँचें",
    "Checking recipient and fee…": "प्राप्तकर्ता और शुल्क की जाँच हो रही है…",
    "Choose the server used to connect your wallet to the network.":
      "अपने वॉलेट को नेटवर्क से जोड़ने वाला सर्वर चुनें।",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "फ़ाइल सहेजने का स्थान चुनें। खोया हुआ बैकअप पासवर्ड वापस नहीं पाया जा सकता।",
    "Confirm and send": "पुष्टि करें और भेजें",
    "Confirm password": "पासवर्ड की पुष्टि करें",
    "Copied.": "कॉपी किया गया।",
    "Copy asset ID": "संपत्ति ID कॉपी करें",
    "Copy failed. Try again.": "कॉपी नहीं हुआ। फिर कोशिश करें।",
    "Copy transaction ID": "लेनदेन ID कॉपी करें",
    Dark: "गहरा",
    "Edit payment": "भुगतान बदलें",
    Execution: "निष्पादन",
    "File saved. Reopen it and enter its password to verify your backup.":
      "फ़ाइल सहेजी गई। बैकअप सत्यापित करने के लिए इसे फिर खोलें और पासवर्ड डालें।",
    Finish: "पूरा करें",
    Light: "हल्का",
    "Load more assets": "और संपत्तियाँ लोड करें",
    "Loading activity…": "इतिहास लोड हो रहा है…",
    "Loading transaction details…": "लेनदेन का विवरण लोड हो रहा है…",
    "Maximum network fee": "अधिकतम नेटवर्क शुल्क",
    "Maximum total debit": "अधिकतम कुल कटौती",
    "Network activity": "नेटवर्क गतिविधि",
    "Network connection": "नेटवर्क कनेक्शन",
    "Network fee": "नेटवर्क शुल्क",
    "Network fee updated": "नेटवर्क शुल्क अपडेट हो गया",
    Next: "अगला",
    "No activity yet. Your transfers will appear here.":
      "अभी कोई गतिविधि नहीं है। आपके हस्तांतरण यहाँ दिखेंगे।",
    "No assets yet. Receive funds to get started.":
      "अभी कोई संपत्ति नहीं है। शुरू करने के लिए धन प्राप्त करें।",
    "No holding": "कोई होल्डिंग नहीं",
    "Open encrypted backup": "एन्क्रिप्टेड बैकअप खोलें",
    "Page {page}": "पृष्ठ {page}",
    "Paste a wallet address or enter a registered alias.":
      "वॉलेट पता पेस्ट करें या पंजीकृत उपनाम डालें।",
    "Payment confirmation unavailable": "भुगतान की पुष्टि उपलब्ध नहीं है",
    "Payment rejected": "भुगतान अस्वीकार किया गया",
    "Payment review unavailable": "भुगतान की समीक्षा उपलब्ध नहीं है",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "भुगतान की स्थिति की पुष्टि अभी हो रही है। दोबारा जाँचने से दूसरा भुगतान नहीं भेजा जाएगा।",
    "Payment submitted": "भुगतान भेज दिया गया",
    "Please wait…": "कृपया प्रतीक्षा करें…",
    Previous: "पिछला",
    "Protecting your wallet…": "आपका वॉलेट सुरक्षित किया जा रहा है…",
    "QR save failed.": "QR सहेजा नहीं जा सका।",
    "QR saved.": "QR सहेजा गया।",
    "Receive funds": "धन प्राप्त करें",
    "Recent activity": "हाल की गतिविधि",
    "Recovery phrase is unavailable.": "पुनर्प्राप्ति वाक्यांश उपलब्ध नहीं है।",
    "Restore encrypted backup": "एन्क्रिप्टेड बैकअप पुनर्स्थापित करें",
    "Review again": "फिर समीक्षा करें",
    "Review payment": "भुगतान की समीक्षा करें",
    "Review the updated maximum amounts before confirming again.":
      "दोबारा पुष्टि करने से पहले अपडेट की गई अधिकतम राशियाँ जाँचें।",
    "Review this payment again before sending.":
      "भेजने से पहले इस भुगतान की फिर समीक्षा करें।",
    "Review this wallet before saving it on this device.":
      "इस डिवाइस पर सहेजने से पहले वॉलेट की समीक्षा करें।",
    "Review timed out. Review this payment again.":
      "समीक्षा का समय समाप्त हो गया। इस भुगतान की फिर समीक्षा करें।",
    "Save QR": "QR सहेजें",
    "Save encrypted backup": "एन्क्रिप्टेड बैकअप सहेजें",
    "Saving…": "सहेजा जा रहा है…",
    "Scan a wallet address QR.": "वॉलेट पते का QR स्कैन करें।",
    "Server address": "सर्वर पता",
    "Share this address with the sender. Make sure they use the same network.":
      "यह पता भेजने वाले को दें। सुनिश्चित करें कि वह उसी नेटवर्क का उपयोग कर रहा है।",
    System: "सिस्टम के अनुसार",
    "The server must match your selected network before you can send funds.":
      "धन भेजने से पहले सर्वर का चुने गए नेटवर्क से मेल खाना आवश्यक है।",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "ये वे अधिकतम राशियाँ हैं जिनकी आप अनुमति देते हैं। अंतिम शुल्क कम हो सकता है।",
    "This backup belongs to a different wallet.":
      "यह बैकअप किसी दूसरे वॉलेट का है।",
    "Transaction ID": "लेनदेन ID",
    "Transaction details": "लेनदेन का विवरण",
    "Transaction details unavailable.": "लेनदेन का विवरण उपलब्ध नहीं है।",
    "Try again": "फिर कोशिश करें",
    "Unable to check the recipient and network fee.":
      "प्राप्तकर्ता और नेटवर्क शुल्क की जाँच नहीं हो सकती।",
    "Unable to load activity.": "इतिहास लोड नहीं हो सकता।",
    "Unable to open backup.": "बैकअप नहीं खुल सकता।",
    "Unable to verify backup.": "बैकअप सत्यापित नहीं हो सकता।",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "कम से कम 12 वर्ण उपयोग करें। स्पेस और पेस्ट किए गए पासवर्ड समर्थित हैं।",
    "Verify backup": "बैकअप सत्यापित करें",
    "View all activity": "सारी गतिविधि देखें",
    "View transaction details": "लेनदेन का विवरण देखें",
    "Waiting for confirmation": "पुष्टि की प्रतीक्षा में",
    "Wallet address QR code": "वॉलेट पते का QR कोड",
    "Your network fee and maximum total will appear before you send.":
      "भेजने से पहले नेटवर्क शुल्क और अधिकतम कुल राशि दिखाई जाएगी।",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "आपके भुगतान को लेनदेन संदर्भ मिल गया है। अंतिम स्थिति अभी उपलब्ध नहीं है।",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "यह बैकअप अनलॉक नहीं हो सकता। पासवर्ड और फ़ाइल सही होने की जाँच करें।",
    "A backup operation is still finishing. Please wait and try again.":
      "बैकअप प्रक्रिया अभी पूरी हो रही है। कृपया प्रतीक्षा करें और फिर कोशिश करें।",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "कम से कम 12 वर्ण और अधिकतम 1024 UTF-8 बाइट वाला पासवर्ड उपयोग करें।",
    "Passwords do not match.": "पासवर्ड मेल नहीं खाते।",
    "Wallet restoration is finishing. Please wait.":
      "वॉलेट पुनर्स्थापन पूरा हो रहा है। कृपया प्रतीक्षा करें।",
    "Unlock the backup again before restoring this wallet.":
      "इस वॉलेट को पुनर्स्थापित करने से पहले बैकअप फिर अनलॉक करें।",
    "The wallet network changed. Unlock the backup again.":
      "वॉलेट का नेटवर्क बदल गया। बैकअप फिर अनलॉक करें।",
    "Backup preview timed out. Unlock the backup again.":
      "बैकअप पूर्वावलोकन का समय समाप्त हो गया। बैकअप फिर अनलॉक करें।",
    "The wallet or network changed. Review this payment again.":
      "वॉलेट या नेटवर्क बदल गया। इस भुगतान की फिर समीक्षा करें।",
    "Check pending transfers before preparing another payment.":
      "दूसरा भुगतान तैयार करने से पहले लंबित हस्तांतरण जाँचें।",
    "Invalid holdings page.": "होल्डिंग का पृष्ठ अमान्य है।",
    "Holdings changed while loading. Refresh your balances.":
      "लोड होने के दौरान होल्डिंग बदल गई। शेष राशि रीफ़्रेश करें।",
    "This wallet exceeds the supported holdings limit.":
      "इस वॉलेट की होल्डिंग समर्थित सीमा से अधिक है।",
    "Rejection reason": "अस्वीकृति का कारण",
    "Block hash": "ब्लॉक हैश",
    "Check written backup": "लिखित बैकअप जाँचें",
    "Choose a backup method and verify it before continuing.":
      "बैकअप का तरीका चुनें और आगे बढ़ने से पहले सत्यापित करें।",
    "Custom network": "कस्टम नेटवर्क",
    "Enter the requested words from your written backup.":
      "लिखित बैकअप से माँगे गए शब्द डालें।",
    "Show recovery words": "पुनर्प्राप्ति शब्द दिखाएँ",
    "These words do not match. Check your written backup and try again.":
      "शब्द मेल नहीं खाते। लिखित बैकअप जाँचें और फिर कोशिश करें।",
    "Transfers and network activity": "हस्तांतरण और नेटवर्क गतिविधि",
    "Word {number}": "शब्द {number}",
    "Reviewing request...": "अनुरोध की समीक्षा हो रही है…",
    "The wallet is checking this request before it asks for your approval.":
      "आपकी स्वीकृति माँगने से पहले वॉलेट इस अनुरोध की जाँच कर रहा है।",
  },
  "hu-HU": {
    Activity: "Előzmények",
    Appearance: "Megjelenés",
    "Back up": "Biztonsági mentés",
    "Backup password": "A mentés jelszava",
    "Backup verified. Your wallet is ready to save on this device.":
      "A mentés ellenőrizve. A tárca elmenthető erre az eszközre.",
    "Cancel setup": "Beállítás megszakítása",
    "Check payment status": "Fizetési állapot ellenőrzése",
    "Checking recipient and fee…": "Címzett és díj ellenőrzése…",
    "Choose the server used to connect your wallet to the network.":
      "Válaszd ki a tárcát a hálózathoz csatlakoztató kiszolgálót.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Válaszd ki a fájl helyét. A mentés elveszett jelszava nem állítható helyre.",
    "Confirm and send": "Megerősítés és küldés",
    "Confirm password": "Jelszó megerősítése",
    "Copied.": "Másolva.",
    "Copy asset ID": "Eszközazonosító másolása",
    "Copy failed. Try again.": "A másolás sikertelen. Próbáld újra.",
    "Copy transaction ID": "Tranzakcióazonosító másolása",
    Dark: "Sötét",
    "Edit payment": "Fizetés szerkesztése",
    Execution: "Végrehajtás",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Fájl mentve. Nyisd meg újra, és add meg a jelszót a mentés ellenőrzéséhez.",
    Finish: "Befejezés",
    Light: "Világos",
    "Load more assets": "További eszközök betöltése",
    "Loading activity…": "Előzmények betöltése…",
    "Loading transaction details…": "Tranzakció részleteinek betöltése…",
    "Maximum network fee": "Legmagasabb hálózati díj",
    "Maximum total debit": "Legmagasabb teljes terhelés",
    "Network activity": "Hálózati tevékenység",
    "Network connection": "Hálózati kapcsolat",
    "Network fee": "Hálózati díj",
    "Network fee updated": "A hálózati díj frissült",
    Next: "Tovább",
    "No activity yet. Your transfers will appear here.":
      "Még nincs tevékenység. Az átutalásaid itt jelennek meg.",
    "No assets yet. Receive funds to get started.":
      "Még nincsenek eszközök. A kezdéshez fogadj pénzt.",
    "No holding": "Nincs állomány",
    "Open encrypted backup": "Titkosított mentés megnyitása",
    "Page {page}": "{page}. oldal",
    "Paste a wallet address or enter a registered alias.":
      "Illessz be egy tárcacímet, vagy adj meg egy regisztrált álnevet.",
    "Payment confirmation unavailable": "A fizetés megerősítése nem érhető el",
    "Payment rejected": "Fizetés elutasítva",
    "Payment review unavailable": "A fizetés áttekintése nem érhető el",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "A fizetés állapota még megerősítésre vár. Az újabb ellenőrzés nem küld új fizetést.",
    "Payment submitted": "Fizetés elküldve",
    "Please wait…": "Kérjük, várj…",
    Previous: "Előző",
    "Protecting your wallet…": "A tárca védelme…",
    "QR save failed.": "A QR-kód mentése sikertelen.",
    "QR saved.": "QR-kód mentve.",
    "Receive funds": "Pénz fogadása",
    "Recent activity": "Legutóbbi tevékenység",
    "Recovery phrase is unavailable.":
      "A helyreállító kifejezés nem érhető el.",
    "Restore encrypted backup": "Titkosított mentés visszaállítása",
    "Review again": "Újabb áttekintés",
    "Review payment": "Fizetés áttekintése",
    "Review the updated maximum amounts before confirming again.":
      "Az újabb megerősítés előtt tekintsd át a frissített maximális összegeket.",
    "Review this payment again before sending.":
      "Küldés előtt tekintsd át újra ezt a fizetést.",
    "Review this wallet before saving it on this device.":
      "Mielőtt erre az eszközre mented, ellenőrizd a tárcát.",
    "Review timed out. Review this payment again.":
      "Az áttekintés ideje lejárt. Tekintsd át újra a fizetést.",
    "Save QR": "QR-kód mentése",
    "Save encrypted backup": "Titkosított mentés mentése",
    "Saving…": "Mentés…",
    "Scan a wallet address QR.": "Olvasd be egy tárcacím QR-kódját.",
    "Server address": "Kiszolgáló címe",
    "Share this address with the sender. Make sure they use the same network.":
      "Oszd meg ezt a címet a küldővel. Ellenőrizd, hogy ugyanazt a hálózatot használja.",
    System: "Rendszer szerint",
    "The server must match your selected network before you can send funds.":
      "Pénzküldés előtt a kiszolgálónak egyeznie kell a kiválasztott hálózattal.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Ezek az általad engedélyezett legmagasabb összegek. A végleges díj alacsonyabb lehet.",
    "This backup belongs to a different wallet.":
      "Ez a mentés egy másik tárcához tartozik.",
    "Transaction ID": "Tranzakcióazonosító",
    "Transaction details": "Tranzakció részletei",
    "Transaction details unavailable.":
      "A tranzakció részletei nem érhetők el.",
    "Try again": "Újrapróbálkozás",
    "Unable to check the recipient and network fee.":
      "A címzett és a hálózati díj nem ellenőrizhető.",
    "Unable to load activity.": "Az előzmények nem tölthetők be.",
    "Unable to open backup.": "A mentés nem nyitható meg.",
    "Unable to verify backup.": "A mentés nem ellenőrizhető.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Használj legalább 12 karaktert. Szóközök és beillesztett jelszavak is használhatók.",
    "Verify backup": "Mentés ellenőrzése",
    "View all activity": "Összes tevékenység megtekintése",
    "View transaction details": "Tranzakció részleteinek megtekintése",
    "Waiting for confirmation": "Megerősítésre vár",
    "Wallet address QR code": "A tárcacím QR-kódja",
    "Your network fee and maximum total will appear before you send.":
      "A hálózati díj és a legmagasabb végösszeg küldés előtt megjelenik.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "A fizetésnek már van tranzakcióazonosítója. A végleges állapot még nem érhető el.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "A mentés nem oldható fel. Ellenőrizd a jelszót és a fájl sértetlenségét.",
    "A backup operation is still finishing. Please wait and try again.":
      "Egy mentési művelet még befejezés alatt áll. Várj, majd próbáld újra.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Legalább 12 karakteres, legfeljebb 1024 UTF-8-bájtos jelszót használj.",
    "Passwords do not match.": "A jelszavak nem egyeznek.",
    "Wallet restoration is finishing. Please wait.":
      "A tárca helyreállítása befejezés alatt áll. Kérjük, várj.",
    "Unlock the backup again before restoring this wallet.":
      "A tárca visszaállítása előtt oldd fel újra a mentést.",
    "The wallet network changed. Unlock the backup again.":
      "A tárca hálózata megváltozott. Oldd fel újra a mentést.",
    "Backup preview timed out. Unlock the backup again.":
      "A mentés előnézete lejárt. Oldd fel újra a mentést.",
    "The wallet or network changed. Review this payment again.":
      "A tárca vagy a hálózat megváltozott. Tekintsd át újra a fizetést.",
    "Check pending transfers before preparing another payment.":
      "Új fizetés előkészítése előtt ellenőrizd a függőben lévő átutalásokat.",
    "Invalid holdings page.": "Érvénytelen állományoldal.",
    "Holdings changed while loading. Refresh your balances.":
      "Az állomány betöltés közben megváltozott. Frissítsd az egyenlegeket.",
    "This wallet exceeds the supported holdings limit.":
      "A tárca állománya meghaladja a támogatott korlátot.",
    "Rejection reason": "Elutasítás oka",
    "Block hash": "Blokk lenyomata",
    "Check written backup": "Leírt mentés ellenőrzése",
    "Choose a backup method and verify it before continuing.":
      "Válassz mentési módot, és ellenőrizd a mentést a folytatás előtt.",
    "Custom network": "Egyéni hálózat",
    "Enter the requested words from your written backup.":
      "Add meg a kért szavakat a leírt mentésből.",
    "Show recovery words": "Helyreállító szavak megjelenítése",
    "These words do not match. Check your written backup and try again.":
      "A szavak nem egyeznek. Ellenőrizd a leírt mentést, és próbáld újra.",
    "Transfers and network activity": "Átutalások és hálózati tevékenység",
    "Word {number}": "{number}. szó",
    "Reviewing request...": "Kérés ellenőrzése…",
    "The wallet is checking this request before it asks for your approval.":
      "A tárca ellenőrzi ezt a kérést, mielőtt a jóváhagyásodat kéri.",
  },
  "id-ID": {
    Activity: "Riwayat",
    Appearance: "Tampilan",
    "Back up": "Cadangkan",
    "Backup password": "Kata sandi cadangan",
    "Backup verified. Your wallet is ready to save on this device.":
      "Cadangan terverifikasi. Dompet siap disimpan di perangkat ini.",
    "Cancel setup": "Batalkan penyiapan",
    "Check payment status": "Periksa status pembayaran",
    "Checking recipient and fee…": "Memeriksa penerima dan biaya…",
    "Choose the server used to connect your wallet to the network.":
      "Pilih server untuk menghubungkan dompet ke jaringan.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Pilih tempat menyimpan berkas. Kata sandi cadangan yang hilang tidak dapat dipulihkan.",
    "Confirm and send": "Konfirmasi dan kirim",
    "Confirm password": "Konfirmasi kata sandi",
    "Copied.": "Disalin.",
    "Copy asset ID": "Salin ID aset",
    "Copy failed. Try again.": "Gagal menyalin. Coba lagi.",
    "Copy transaction ID": "Salin ID transaksi",
    Dark: "Gelap",
    "Edit payment": "Ubah pembayaran",
    Execution: "Eksekusi",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Berkas disimpan. Buka kembali dan masukkan kata sandinya untuk memverifikasi cadangan.",
    Finish: "Selesai",
    Light: "Terang",
    "Load more assets": "Muat lebih banyak aset",
    "Loading activity…": "Memuat riwayat…",
    "Loading transaction details…": "Memuat detail transaksi…",
    "Maximum network fee": "Biaya jaringan maksimum",
    "Maximum total debit": "Total debit maksimum",
    "Network activity": "Aktivitas jaringan",
    "Network connection": "Koneksi jaringan",
    "Network fee": "Biaya jaringan",
    "Network fee updated": "Biaya jaringan diperbarui",
    Next: "Berikutnya",
    "No activity yet. Your transfers will appear here.":
      "Belum ada aktivitas. Transfer Anda akan muncul di sini.",
    "No assets yet. Receive funds to get started.":
      "Belum ada aset. Terima dana untuk memulai.",
    "No holding": "Tidak ada kepemilikan",
    "Open encrypted backup": "Buka cadangan terenkripsi",
    "Page {page}": "Halaman {page}",
    "Paste a wallet address or enter a registered alias.":
      "Tempel alamat dompet atau masukkan alias terdaftar.",
    "Payment confirmation unavailable": "Konfirmasi pembayaran tidak tersedia",
    "Payment rejected": "Pembayaran ditolak",
    "Payment review unavailable": "Tinjauan pembayaran tidak tersedia",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Status pembayaran masih dikonfirmasi. Memeriksa lagi tidak akan mengirim pembayaran lain.",
    "Payment submitted": "Pembayaran dikirim",
    "Please wait…": "Mohon tunggu…",
    Previous: "Sebelumnya",
    "Protecting your wallet…": "Melindungi dompet Anda…",
    "QR save failed.": "Gagal menyimpan QR.",
    "QR saved.": "QR disimpan.",
    "Receive funds": "Terima dana",
    "Recent activity": "Aktivitas terbaru",
    "Recovery phrase is unavailable.": "Frasa pemulihan tidak tersedia.",
    "Restore encrypted backup": "Pulihkan cadangan terenkripsi",
    "Review again": "Tinjau lagi",
    "Review payment": "Tinjau pembayaran",
    "Review the updated maximum amounts before confirming again.":
      "Tinjau jumlah maksimum yang diperbarui sebelum mengonfirmasi lagi.",
    "Review this payment again before sending.":
      "Tinjau pembayaran ini lagi sebelum mengirim.",
    "Review this wallet before saving it on this device.":
      "Tinjau dompet ini sebelum menyimpannya di perangkat ini.",
    "Review timed out. Review this payment again.":
      "Waktu peninjauan habis. Tinjau pembayaran ini lagi.",
    "Save QR": "Simpan QR",
    "Save encrypted backup": "Simpan cadangan terenkripsi",
    "Saving…": "Menyimpan…",
    "Scan a wallet address QR.": "Pindai QR alamat dompet.",
    "Server address": "Alamat server",
    "Share this address with the sender. Make sure they use the same network.":
      "Bagikan alamat ini kepada pengirim. Pastikan mereka menggunakan jaringan yang sama.",
    System: "Ikuti sistem",
    "The server must match your selected network before you can send funds.":
      "Server harus sesuai dengan jaringan yang dipilih sebelum Anda dapat mengirim dana.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Ini adalah jumlah maksimum yang Anda izinkan. Biaya akhir mungkin lebih rendah.",
    "This backup belongs to a different wallet.":
      "Cadangan ini milik dompet lain.",
    "Transaction ID": "ID transaksi",
    "Transaction details": "Detail transaksi",
    "Transaction details unavailable.": "Detail transaksi tidak tersedia.",
    "Try again": "Coba lagi",
    "Unable to check the recipient and network fee.":
      "Tidak dapat memeriksa penerima dan biaya jaringan.",
    "Unable to load activity.": "Tidak dapat memuat riwayat.",
    "Unable to open backup.": "Tidak dapat membuka cadangan.",
    "Unable to verify backup.": "Tidak dapat memverifikasi cadangan.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Gunakan setidaknya 12 karakter. Spasi dan penempelan kata sandi didukung.",
    "Verify backup": "Verifikasi cadangan",
    "View all activity": "Lihat semua aktivitas",
    "View transaction details": "Lihat detail transaksi",
    "Waiting for confirmation": "Menunggu konfirmasi",
    "Wallet address QR code": "Kode QR alamat dompet",
    "Your network fee and maximum total will appear before you send.":
      "Biaya jaringan dan total maksimum akan muncul sebelum Anda mengirim.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Pembayaran Anda memiliki referensi transaksi. Status akhirnya belum tersedia.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Tidak dapat membuka kunci cadangan. Periksa kata sandi dan pastikan berkas utuh.",
    "A backup operation is still finishing. Please wait and try again.":
      "Operasi pencadangan masih diselesaikan. Tunggu dan coba lagi.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Gunakan kata sandi minimal 12 karakter dan maksimal 1024 byte UTF-8.",
    "Passwords do not match.": "Kata sandi tidak cocok.",
    "Wallet restoration is finishing. Please wait.":
      "Pemulihan dompet sedang diselesaikan. Mohon tunggu.",
    "Unlock the backup again before restoring this wallet.":
      "Buka kunci cadangan lagi sebelum memulihkan dompet ini.",
    "The wallet network changed. Unlock the backup again.":
      "Jaringan dompet berubah. Buka kunci cadangan lagi.",
    "Backup preview timed out. Unlock the backup again.":
      "Pratinjau cadangan kedaluwarsa. Buka kunci cadangan lagi.",
    "The wallet or network changed. Review this payment again.":
      "Dompet atau jaringan berubah. Tinjau pembayaran ini lagi.",
    "Check pending transfers before preparing another payment.":
      "Periksa transfer tertunda sebelum menyiapkan pembayaran lain.",
    "Invalid holdings page.": "Halaman kepemilikan tidak valid.",
    "Holdings changed while loading. Refresh your balances.":
      "Kepemilikan berubah saat dimuat. Segarkan saldo Anda.",
    "This wallet exceeds the supported holdings limit.":
      "Dompet ini melebihi batas kepemilikan yang didukung.",
    "Rejection reason": "Alasan penolakan",
    "Block hash": "Hash blok",
    "Check written backup": "Periksa cadangan tertulis",
    "Choose a backup method and verify it before continuing.":
      "Pilih metode pencadangan dan verifikasi sebelum melanjutkan.",
    "Custom network": "Jaringan khusus",
    "Enter the requested words from your written backup.":
      "Masukkan kata yang diminta dari cadangan tertulis Anda.",
    "Show recovery words": "Tampilkan kata pemulihan",
    "These words do not match. Check your written backup and try again.":
      "Kata-kata tidak cocok. Periksa cadangan tertulis dan coba lagi.",
    "Transfers and network activity": "Transfer dan aktivitas jaringan",
    "Word {number}": "Kata ke-{number}",
    "Reviewing request...": "Meninjau permintaan…",
    "The wallet is checking this request before it asks for your approval.":
      "Dompet sedang memeriksa permintaan ini sebelum meminta persetujuan Anda.",
  },
  "it-IT": {
    Activity: "Attività",
    Appearance: "Aspetto",
    "Back up": "Crea backup",
    "Backup password": "Password del backup",
    "Backup verified. Your wallet is ready to save on this device.":
      "Backup verificato. Puoi salvare il portafoglio su questo dispositivo.",
    "Cancel setup": "Annulla configurazione",
    "Check payment status": "Controlla stato del pagamento",
    "Checking recipient and fee…":
      "Verifica del destinatario e della commissione…",
    "Choose the server used to connect your wallet to the network.":
      "Scegli il server usato per connettere il portafoglio alla rete.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Scegli dove salvare il file. La password del backup non può essere recuperata se viene persa.",
    "Confirm and send": "Conferma e invia",
    "Confirm password": "Conferma password",
    "Copied.": "Copiato.",
    "Copy asset ID": "Copia ID dell’asset",
    "Copy failed. Try again.": "Copia non riuscita. Riprova.",
    "Copy transaction ID": "Copia ID della transazione",
    Dark: "Scuro",
    "Edit payment": "Modifica pagamento",
    Execution: "Esecuzione",
    "File saved. Reopen it and enter its password to verify your backup.":
      "File salvato. Riaprilo e inserisci la password per verificare il backup.",
    Finish: "Fine",
    Light: "Chiaro",
    "Load more assets": "Carica altri asset",
    "Loading activity…": "Caricamento attività…",
    "Loading transaction details…": "Caricamento dettagli della transazione…",
    "Maximum network fee": "Commissione di rete massima",
    "Maximum total debit": "Addebito totale massimo",
    "Network activity": "Attività della rete",
    "Network connection": "Connessione di rete",
    "Network fee": "Commissione di rete",
    "Network fee updated": "Commissione di rete aggiornata",
    Next: "Avanti",
    "No activity yet. Your transfers will appear here.":
      "Nessuna attività. I tuoi trasferimenti appariranno qui.",
    "No assets yet. Receive funds to get started.":
      "Nessun asset. Ricevi fondi per iniziare.",
    "No holding": "Nessuna disponibilità",
    "Open encrypted backup": "Apri backup crittografato",
    "Page {page}": "Pagina {page}",
    "Paste a wallet address or enter a registered alias.":
      "Incolla un indirizzo di portafoglio o inserisci un alias registrato.",
    "Payment confirmation unavailable":
      "Conferma del pagamento non disponibile",
    "Payment rejected": "Pagamento rifiutato",
    "Payment review unavailable": "Verifica del pagamento non disponibile",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Lo stato del pagamento è ancora in fase di conferma. Un nuovo controllo non invierà un altro pagamento.",
    "Payment submitted": "Pagamento inoltrato",
    "Please wait…": "Attendi…",
    Previous: "Indietro",
    "Protecting your wallet…": "Protezione del portafoglio…",
    "QR save failed.": "Salvataggio QR non riuscito.",
    "QR saved.": "QR salvato.",
    "Receive funds": "Ricevi fondi",
    "Recent activity": "Attività recente",
    "Recovery phrase is unavailable.": "Frase di recupero non disponibile.",
    "Restore encrypted backup": "Ripristina backup crittografato",
    "Review again": "Verifica di nuovo",
    "Review payment": "Verifica pagamento",
    "Review the updated maximum amounts before confirming again.":
      "Controlla gli importi massimi aggiornati prima di confermare di nuovo.",
    "Review this payment again before sending.":
      "Verifica di nuovo questo pagamento prima di inviarlo.",
    "Review this wallet before saving it on this device.":
      "Controlla questo portafoglio prima di salvarlo sul dispositivo.",
    "Review timed out. Review this payment again.":
      "Tempo di verifica scaduto. Verifica di nuovo questo pagamento.",
    "Save QR": "Salva QR",
    "Save encrypted backup": "Salva backup crittografato",
    "Saving…": "Salvataggio…",
    "Scan a wallet address QR.":
      "Scansiona il QR di un indirizzo di portafoglio.",
    "Server address": "Indirizzo del server",
    "Share this address with the sender. Make sure they use the same network.":
      "Condividi questo indirizzo con il mittente. Assicurati che usi la stessa rete.",
    System: "Sistema",
    "The server must match your selected network before you can send funds.":
      "Il server deve corrispondere alla rete selezionata prima di poter inviare fondi.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Questi sono gli importi massimi che autorizzi. La commissione finale potrebbe essere inferiore.",
    "This backup belongs to a different wallet.":
      "Questo backup appartiene a un altro portafoglio.",
    "Transaction ID": "ID della transazione",
    "Transaction details": "Dettagli della transazione",
    "Transaction details unavailable.":
      "Dettagli della transazione non disponibili.",
    "Try again": "Riprova",
    "Unable to check the recipient and network fee.":
      "Impossibile verificare il destinatario e la commissione di rete.",
    "Unable to load activity.": "Impossibile caricare l’attività.",
    "Unable to open backup.": "Impossibile aprire il backup.",
    "Unable to verify backup.": "Impossibile verificare il backup.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Usa almeno 12 caratteri. Sono consentiti spazi e password incollate.",
    "Verify backup": "Verifica backup",
    "View all activity": "Vedi tutte le attività",
    "View transaction details": "Vedi dettagli della transazione",
    "Waiting for confirmation": "In attesa di conferma",
    "Wallet address QR code": "Codice QR dell’indirizzo del portafoglio",
    "Your network fee and maximum total will appear before you send.":
      "La commissione di rete e il totale massimo appariranno prima dell’invio.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Il pagamento ha un riferimento di transazione. Lo stato finale non è ancora disponibile.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Impossibile sbloccare questo backup. Controlla la password e l’integrità del file.",
    "A backup operation is still finishing. Please wait and try again.":
      "Un’operazione di backup è ancora in fase di completamento. Attendi e riprova.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Usa una password di almeno 12 caratteri e al massimo 1024 byte UTF-8.",
    "Passwords do not match.": "Le password non corrispondono.",
    "Wallet restoration is finishing. Please wait.":
      "Il ripristino del portafoglio sta terminando. Attendi.",
    "Unlock the backup again before restoring this wallet.":
      "Sblocca di nuovo il backup prima di ripristinare questo portafoglio.",
    "The wallet network changed. Unlock the backup again.":
      "La rete del portafoglio è cambiata. Sblocca di nuovo il backup.",
    "Backup preview timed out. Unlock the backup again.":
      "L’anteprima del backup è scaduta. Sblocca di nuovo il backup.",
    "The wallet or network changed. Review this payment again.":
      "Il portafoglio o la rete sono cambiati. Verifica di nuovo questo pagamento.",
    "Check pending transfers before preparing another payment.":
      "Controlla i trasferimenti in attesa prima di preparare un altro pagamento.",
    "Invalid holdings page.": "Pagina delle disponibilità non valida.",
    "Holdings changed while loading. Refresh your balances.":
      "Le disponibilità sono cambiate durante il caricamento. Aggiorna i saldi.",
    "This wallet exceeds the supported holdings limit.":
      "Questo portafoglio supera il limite di disponibilità supportato.",
    "Rejection reason": "Motivo del rifiuto",
    "Block hash": "Hash del blocco",
    "Check written backup": "Controlla il backup scritto",
    "Choose a backup method and verify it before continuing.":
      "Scegli un metodo di backup e verificalo prima di continuare.",
    "Custom network": "Rete personalizzata",
    "Enter the requested words from your written backup.":
      "Inserisci le parole richieste dal backup scritto.",
    "Show recovery words": "Mostra parole di recupero",
    "These words do not match. Check your written backup and try again.":
      "Le parole non corrispondono. Controlla il backup scritto e riprova.",
    "Transfers and network activity": "Trasferimenti e attività di rete",
    "Word {number}": "Parola {number}",
    "Reviewing request...": "Verifica della richiesta…",
    "The wallet is checking this request before it asks for your approval.":
      "Il portafoglio sta controllando questa richiesta prima di chiederti l’approvazione.",
  },
  "ja-JP": {
    Activity: "履歴",
    Appearance: "外観",
    "Back up": "バックアップ",
    "Backup password": "バックアップのパスワード",
    "Backup verified. Your wallet is ready to save on this device.":
      "バックアップを確認しました。このデバイスにウォレットを保存できます。",
    "Cancel setup": "設定を中止",
    "Check payment status": "送金状況を確認",
    "Checking recipient and fee…": "送金先と手数料を確認中…",
    "Choose the server used to connect your wallet to the network.":
      "ウォレットをネットワークに接続するサーバーを選択します。",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "ファイルの保存先を選択してください。バックアップのパスワードを忘れると復元できません。",
    "Confirm and send": "確認して送金",
    "Confirm password": "パスワードを再入力",
    "Copied.": "コピーしました。",
    "Copy asset ID": "資産IDをコピー",
    "Copy failed. Try again.":
      "コピーできませんでした。もう一度お試しください。",
    "Copy transaction ID": "取引IDをコピー",
    Dark: "ダーク",
    "Edit payment": "送金内容を編集",
    Execution: "実行",
    "File saved. Reopen it and enter its password to verify your backup.":
      "ファイルを保存しました。もう一度開き、パスワードを入力してバックアップを確認してください。",
    Finish: "完了",
    Light: "ライト",
    "Load more assets": "資産をさらに読み込む",
    "Loading activity…": "履歴を読み込み中…",
    "Loading transaction details…": "取引の詳細を読み込み中…",
    "Maximum network fee": "ネットワーク手数料の上限",
    "Maximum total debit": "合計引き落とし額の上限",
    "Network activity": "ネットワーク履歴",
    "Network connection": "ネットワーク接続",
    "Network fee": "ネットワーク手数料",
    "Network fee updated": "ネットワーク手数料が更新されました",
    Next: "次へ",
    "No activity yet. Your transfers will appear here.":
      "履歴はまだありません。送金するとここに表示されます。",
    "No assets yet. Receive funds to get started.":
      "資産はまだありません。入金すると利用を開始できます。",
    "No holding": "保有なし",
    "Open encrypted backup": "暗号化バックアップを開く",
    "Page {page}": "{page}ページ",
    "Paste a wallet address or enter a registered alias.":
      "ウォレットアドレスを貼り付けるか、登録済みのエイリアスを入力してください。",
    "Payment confirmation unavailable": "送金の確定状況を確認できません",
    "Payment rejected": "送金が拒否されました",
    "Payment review unavailable": "送金内容を確認できません",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "送金状況を確認中です。もう一度確認しても重複して送金されません。",
    "Payment submitted": "送金を送信しました",
    "Please wait…": "お待ちください…",
    Previous: "前へ",
    "Protecting your wallet…": "ウォレットを保護中…",
    "QR save failed.": "QRコードを保存できませんでした。",
    "QR saved.": "QRコードを保存しました。",
    "Receive funds": "入金",
    "Recent activity": "最近の履歴",
    "Recovery phrase is unavailable.": "リカバリーフレーズを利用できません。",
    "Restore encrypted backup": "暗号化バックアップから復元",
    "Review again": "もう一度確認",
    "Review payment": "送金内容を確認",
    "Review the updated maximum amounts before confirming again.":
      "更新された上限額を確認してから、もう一度承認してください。",
    "Review this payment again before sending.":
      "送金する前に、もう一度内容を確認してください。",
    "Review this wallet before saving it on this device.":
      "このデバイスに保存する前に、ウォレットを確認してください。",
    "Review timed out. Review this payment again.":
      "確認の有効期限が切れました。送金内容をもう一度確認してください。",
    "Save QR": "QRコードを保存",
    "Save encrypted backup": "暗号化バックアップを保存",
    "Saving…": "保存中…",
    "Scan a wallet address QR.":
      "ウォレットアドレスのQRコードを読み取ってください。",
    "Server address": "サーバーアドレス",
    "Share this address with the sender. Make sure they use the same network.":
      "このアドレスを送金者に共有してください。同じネットワークを使用していることを確認してください。",
    System: "システム設定",
    "The server must match your selected network before you can send funds.":
      "送金するには、サーバーが選択したネットワークと一致している必要があります。",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "承認する金額の上限です。実際の手数料はこれより低くなる場合があります。",
    "This backup belongs to a different wallet.":
      "このバックアップは別のウォレットのものです。",
    "Transaction ID": "取引ID",
    "Transaction details": "取引の詳細",
    "Transaction details unavailable.": "取引の詳細を取得できません。",
    "Try again": "再試行",
    "Unable to check the recipient and network fee.":
      "送金先とネットワーク手数料を確認できません。",
    "Unable to load activity.": "履歴を読み込めません。",
    "Unable to open backup.": "バックアップを開けません。",
    "Unable to verify backup.": "バックアップを確認できません。",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "12文字以上で入力してください。スペースやパスワードの貼り付けも使用できます。",
    "Verify backup": "バックアップを確認",
    "View all activity": "すべての履歴を表示",
    "View transaction details": "取引の詳細を表示",
    "Waiting for confirmation": "確定待ち",
    "Wallet address QR code": "ウォレットアドレスのQRコード",
    "Your network fee and maximum total will appear before you send.":
      "送金する前に、ネットワーク手数料と合計額の上限を確認できます。",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "送金の取引IDを取得しました。最終的な状況はまだ確認できません。",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "バックアップのロックを解除できません。パスワードが正しく、ファイルが破損していないか確認してください。",
    "A backup operation is still finishing. Please wait and try again.":
      "バックアップ処理の終了を待っています。しばらくしてから再試行してください。",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "パスワードは12文字以上、UTF-8で1024バイト以下にしてください。",
    "Passwords do not match.": "パスワードが一致しません。",
    "Wallet restoration is finishing. Please wait.":
      "ウォレットの復元を完了しています。お待ちください。",
    "Unlock the backup again before restoring this wallet.":
      "このウォレットを復元するには、もう一度バックアップのロックを解除してください。",
    "The wallet network changed. Unlock the backup again.":
      "ウォレットのネットワークが変更されました。もう一度バックアップのロックを解除してください。",
    "Backup preview timed out. Unlock the backup again.":
      "バックアップの確認期限が切れました。もう一度ロックを解除してください。",
    "The wallet or network changed. Review this payment again.":
      "ウォレットまたはネットワークが変更されました。送金内容をもう一度確認してください。",
    "Check pending transfers before preparing another payment.":
      "新しい送金を準備する前に、保留中の送金状況を確認してください。",
    "Invalid holdings page.": "資産一覧のページが無効です。",
    "Holdings changed while loading. Refresh your balances.":
      "読み込み中に保有資産が変更されました。残高を更新してください。",
    "This wallet exceeds the supported holdings limit.":
      "このウォレットの保有資産数が対応上限を超えています。",
    "Rejection reason": "拒否された理由",
    "Block hash": "ブロックハッシュ",
    "Check written backup": "書き留めたバックアップを確認",
    "Choose a backup method and verify it before continuing.":
      "バックアップ方法を選び、確認してから次に進んでください。",
    "Custom network": "カスタムネットワーク",
    "Enter the requested words from your written backup.":
      "書き留めたバックアップから、指定された単語を入力してください。",
    "Show recovery words": "リカバリーフレーズを表示",
    "These words do not match. Check your written backup and try again.":
      "単語が一致しません。書き留めたバックアップを確認して、もう一度お試しください。",
    "Transfers and network activity": "送金とネットワークの履歴",
    "Word {number}": "{number}番目の単語",
    "Reviewing request...": "リクエストを確認しています…",
    "The wallet is checking this request before it asks for your approval.":
      "承認を求める前に、ウォレットがこのリクエストを確認しています。",
  },
  "ko-KR": {
    Activity: "거래 내역",
    Appearance: "화면 설정",
    "Back up": "백업",
    "Backup password": "백업 비밀번호",
    "Backup verified. Your wallet is ready to save on this device.":
      "백업을 확인했습니다. 이 기기에 지갑을 저장할 수 있습니다.",
    "Cancel setup": "설정 취소",
    "Check payment status": "송금 상태 확인",
    "Checking recipient and fee…": "수신자와 수수료 확인 중…",
    "Choose the server used to connect your wallet to the network.":
      "지갑을 네트워크에 연결할 서버를 선택하세요.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "파일을 저장할 위치를 선택하세요. 백업 비밀번호를 잊으면 복구할 수 없습니다.",
    "Confirm and send": "확인 후 송금",
    "Confirm password": "비밀번호 확인",
    "Copied.": "복사했습니다.",
    "Copy asset ID": "자산 ID 복사",
    "Copy failed. Try again.": "복사하지 못했습니다. 다시 시도하세요.",
    "Copy transaction ID": "거래 ID 복사",
    Dark: "다크 모드",
    "Edit payment": "송금 내용 수정",
    Execution: "실행",
    "File saved. Reopen it and enter its password to verify your backup.":
      "파일을 저장했습니다. 다시 열고 비밀번호를 입력해 백업을 확인하세요.",
    Finish: "완료",
    Light: "라이트 모드",
    "Load more assets": "자산 더 불러오기",
    "Loading activity…": "거래 내역 불러오는 중…",
    "Loading transaction details…": "거래 상세 정보 불러오는 중…",
    "Maximum network fee": "최대 네트워크 수수료",
    "Maximum total debit": "최대 총 출금액",
    "Network activity": "네트워크 활동",
    "Network connection": "네트워크 연결",
    "Network fee": "네트워크 수수료",
    "Network fee updated": "네트워크 수수료가 변경되었습니다",
    Next: "다음",
    "No activity yet. Your transfers will appear here.":
      "아직 거래 내역이 없습니다. 송금 내역이 여기에 표시됩니다.",
    "No assets yet. Receive funds to get started.":
      "아직 자산이 없습니다. 입금하면 시작할 수 있습니다.",
    "No holding": "보유 자산 없음",
    "Open encrypted backup": "암호화된 백업 열기",
    "Page {page}": "{page}페이지",
    "Paste a wallet address or enter a registered alias.":
      "지갑 주소를 붙여넣거나 등록된 별칭을 입력하세요.",
    "Payment confirmation unavailable": "송금 확정 여부를 확인할 수 없습니다",
    "Payment rejected": "송금이 거부되었습니다",
    "Payment review unavailable": "송금 내용을 검토할 수 없습니다",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "송금 상태를 확인 중입니다. 다시 확인해도 중복 송금되지 않습니다.",
    "Payment submitted": "송금이 제출되었습니다",
    "Please wait…": "잠시 기다려 주세요…",
    Previous: "이전",
    "Protecting your wallet…": "지갑 보호 중…",
    "QR save failed.": "QR 코드를 저장하지 못했습니다.",
    "QR saved.": "QR 코드를 저장했습니다.",
    "Receive funds": "입금",
    "Recent activity": "최근 거래 내역",
    "Recovery phrase is unavailable.": "복구 문구를 사용할 수 없습니다.",
    "Restore encrypted backup": "암호화된 백업 복원",
    "Review again": "다시 검토",
    "Review payment": "송금 내용 검토",
    "Review the updated maximum amounts before confirming again.":
      "변경된 최대 금액을 검토한 후 다시 확인하세요.",
    "Review this payment again before sending.":
      "송금하기 전에 내용을 다시 검토하세요.",
    "Review this wallet before saving it on this device.":
      "이 기기에 저장하기 전에 지갑을 검토하세요.",
    "Review timed out. Review this payment again.":
      "검토 시간이 만료되었습니다. 송금 내용을 다시 검토하세요.",
    "Save QR": "QR 코드 저장",
    "Save encrypted backup": "암호화된 백업 저장",
    "Saving…": "저장 중…",
    "Scan a wallet address QR.": "지갑 주소 QR 코드를 스캔하세요.",
    "Server address": "서버 주소",
    "Share this address with the sender. Make sure they use the same network.":
      "보내는 사람에게 이 주소를 공유하고 같은 네트워크를 사용하는지 확인하세요.",
    System: "시스템 설정",
    "The server must match your selected network before you can send funds.":
      "송금하려면 서버가 선택한 네트워크와 일치해야 합니다.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "승인하는 최대 금액입니다. 실제 수수료는 더 낮을 수 있습니다.",
    "This backup belongs to a different wallet.": "다른 지갑의 백업입니다.",
    "Transaction ID": "거래 ID",
    "Transaction details": "거래 상세 정보",
    "Transaction details unavailable.": "거래 상세 정보를 사용할 수 없습니다.",
    "Try again": "다시 시도",
    "Unable to check the recipient and network fee.":
      "수신자와 네트워크 수수료를 확인할 수 없습니다.",
    "Unable to load activity.": "거래 내역을 불러올 수 없습니다.",
    "Unable to open backup.": "백업을 열 수 없습니다.",
    "Unable to verify backup.": "백업을 확인할 수 없습니다.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "12자 이상 사용하세요. 공백과 비밀번호 붙여넣기를 지원합니다.",
    "Verify backup": "백업 확인",
    "View all activity": "전체 거래 내역 보기",
    "View transaction details": "거래 상세 정보 보기",
    "Waiting for confirmation": "확정 대기 중",
    "Wallet address QR code": "지갑 주소 QR 코드",
    "Your network fee and maximum total will appear before you send.":
      "송금 전에 네트워크 수수료와 최대 총액이 표시됩니다.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "송금 거래 번호가 생성되었습니다. 최종 상태는 아직 확인되지 않았습니다.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "백업 잠금을 해제할 수 없습니다. 비밀번호가 맞는지, 파일이 손상되지 않았는지 확인하세요.",
    "A backup operation is still finishing. Please wait and try again.":
      "백업 작업이 아직 마무리 중입니다. 잠시 기다린 후 다시 시도하세요.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "비밀번호는 12자 이상, UTF-8 기준 1024바이트 이하로 입력하세요.",
    "Passwords do not match.": "비밀번호가 일치하지 않습니다.",
    "Wallet restoration is finishing. Please wait.":
      "지갑 복원을 마무리 중입니다. 잠시 기다려 주세요.",
    "Unlock the backup again before restoring this wallet.":
      "지갑을 복원하려면 백업 잠금을 다시 해제하세요.",
    "The wallet network changed. Unlock the backup again.":
      "지갑 네트워크가 변경되었습니다. 백업 잠금을 다시 해제하세요.",
    "Backup preview timed out. Unlock the backup again.":
      "백업 미리보기 시간이 만료되었습니다. 백업 잠금을 다시 해제하세요.",
    "The wallet or network changed. Review this payment again.":
      "지갑 또는 네트워크가 변경되었습니다. 송금 내용을 다시 검토하세요.",
    "Check pending transfers before preparing another payment.":
      "새 송금을 준비하기 전에 대기 중인 송금을 확인하세요.",
    "Invalid holdings page.": "보유 자산 목록 페이지가 유효하지 않습니다.",
    "Holdings changed while loading. Refresh your balances.":
      "불러오는 동안 보유 자산이 변경되었습니다. 잔액을 새로고침하세요.",
    "This wallet exceeds the supported holdings limit.":
      "이 지갑의 보유 자산 수가 지원 한도를 초과합니다.",
    "Rejection reason": "거부 사유",
    "Block hash": "블록 해시",
    "Check written backup": "기록한 백업 확인",
    "Choose a backup method and verify it before continuing.":
      "백업 방법을 선택하고 확인한 후 계속하세요.",
    "Custom network": "사용자 지정 네트워크",
    "Enter the requested words from your written backup.":
      "기록한 백업에서 요청된 단어를 입력하세요.",
    "Show recovery words": "복구 단어 표시",
    "These words do not match. Check your written backup and try again.":
      "단어가 일치하지 않습니다. 기록한 백업을 확인하고 다시 시도하세요.",
    "Transfers and network activity": "송금 및 네트워크 활동",
    "Word {number}": "{number}번째 단어",
    "Reviewing request...": "요청 검토 중…",
    "The wallet is checking this request before it asks for your approval.":
      "승인을 요청하기 전에 지갑이 이 요청을 확인하고 있습니다.",
  },
  "ms-MY": {
    Activity: "Sejarah",
    Appearance: "Paparan",
    "Back up": "Sandarkan",
    "Backup password": "Kata laluan sandaran",
    "Backup verified. Your wallet is ready to save on this device.":
      "Sandaran disahkan. Dompet boleh disimpan pada peranti ini.",
    "Cancel setup": "Batalkan persediaan",
    "Check payment status": "Semak status pembayaran",
    "Checking recipient and fee…": "Menyemak penerima dan fi…",
    "Choose the server used to connect your wallet to the network.":
      "Pilih pelayan untuk menyambungkan dompet ke rangkaian.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Pilih tempat menyimpan fail. Kata laluan sandaran yang hilang tidak boleh dipulihkan.",
    "Confirm and send": "Sahkan dan hantar",
    "Confirm password": "Sahkan kata laluan",
    "Copied.": "Disalin.",
    "Copy asset ID": "Salin ID aset",
    "Copy failed. Try again.": "Gagal menyalin. Cuba lagi.",
    "Copy transaction ID": "Salin ID transaksi",
    Dark: "Gelap",
    "Edit payment": "Sunting pembayaran",
    Execution: "Pelaksanaan",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Fail disimpan. Buka semula dan masukkan kata laluannya untuk mengesahkan sandaran.",
    Finish: "Selesai",
    Light: "Cerah",
    "Load more assets": "Muatkan lebih banyak aset",
    "Loading activity…": "Memuatkan sejarah…",
    "Loading transaction details…": "Memuatkan butiran transaksi…",
    "Maximum network fee": "Fi rangkaian maksimum",
    "Maximum total debit": "Jumlah debit maksimum",
    "Network activity": "Aktiviti rangkaian",
    "Network connection": "Sambungan rangkaian",
    "Network fee": "Fi rangkaian",
    "Network fee updated": "Fi rangkaian dikemas kini",
    Next: "Seterusnya",
    "No activity yet. Your transfers will appear here.":
      "Belum ada aktiviti. Pindahan anda akan dipaparkan di sini.",
    "No assets yet. Receive funds to get started.":
      "Belum ada aset. Terima dana untuk bermula.",
    "No holding": "Tiada pegangan",
    "Open encrypted backup": "Buka sandaran disulitkan",
    "Page {page}": "Halaman {page}",
    "Paste a wallet address or enter a registered alias.":
      "Tampal alamat dompet atau masukkan alias berdaftar.",
    "Payment confirmation unavailable": "Pengesahan pembayaran tidak tersedia",
    "Payment rejected": "Pembayaran ditolak",
    "Payment review unavailable": "Semakan pembayaran tidak tersedia",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Status pembayaran masih disahkan. Semakan semula tidak akan menghantar pembayaran lain.",
    "Payment submitted": "Pembayaran dihantar",
    "Please wait…": "Sila tunggu…",
    Previous: "Sebelumnya",
    "Protecting your wallet…": "Melindungi dompet anda…",
    "QR save failed.": "Gagal menyimpan QR.",
    "QR saved.": "QR disimpan.",
    "Receive funds": "Terima dana",
    "Recent activity": "Aktiviti terkini",
    "Recovery phrase is unavailable.": "Frasa pemulihan tidak tersedia.",
    "Restore encrypted backup": "Pulihkan sandaran disulitkan",
    "Review again": "Semak semula",
    "Review payment": "Semak pembayaran",
    "Review the updated maximum amounts before confirming again.":
      "Semak jumlah maksimum yang dikemas kini sebelum mengesahkan semula.",
    "Review this payment again before sending.":
      "Semak pembayaran ini semula sebelum menghantar.",
    "Review this wallet before saving it on this device.":
      "Semak dompet ini sebelum menyimpannya pada peranti ini.",
    "Review timed out. Review this payment again.":
      "Masa semakan tamat. Semak pembayaran ini semula.",
    "Save QR": "Simpan QR",
    "Save encrypted backup": "Simpan sandaran disulitkan",
    "Saving…": "Menyimpan…",
    "Scan a wallet address QR.": "Imbas QR alamat dompet.",
    "Server address": "Alamat pelayan",
    "Share this address with the sender. Make sure they use the same network.":
      "Kongsi alamat ini dengan pengirim. Pastikan mereka menggunakan rangkaian yang sama.",
    System: "Ikut sistem",
    "The server must match your selected network before you can send funds.":
      "Pelayan mesti sepadan dengan rangkaian pilihan sebelum anda boleh menghantar dana.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Ini ialah jumlah maksimum yang anda benarkan. Fi akhir mungkin lebih rendah.",
    "This backup belongs to a different wallet.":
      "Sandaran ini milik dompet lain.",
    "Transaction ID": "ID transaksi",
    "Transaction details": "Butiran transaksi",
    "Transaction details unavailable.": "Butiran transaksi tidak tersedia.",
    "Try again": "Cuba lagi",
    "Unable to check the recipient and network fee.":
      "Tidak dapat menyemak penerima dan fi rangkaian.",
    "Unable to load activity.": "Tidak dapat memuatkan sejarah.",
    "Unable to open backup.": "Tidak dapat membuka sandaran.",
    "Unable to verify backup.": "Tidak dapat mengesahkan sandaran.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Gunakan sekurang-kurangnya 12 aksara. Ruang dan tampalan kata laluan disokong.",
    "Verify backup": "Sahkan sandaran",
    "View all activity": "Lihat semua aktiviti",
    "View transaction details": "Lihat butiran transaksi",
    "Waiting for confirmation": "Menunggu pengesahan",
    "Wallet address QR code": "Kod QR alamat dompet",
    "Your network fee and maximum total will appear before you send.":
      "Fi rangkaian dan jumlah maksimum akan dipaparkan sebelum anda menghantar.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Pembayaran anda mempunyai rujukan transaksi. Status akhirnya belum tersedia.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Tidak dapat membuka kunci sandaran. Semak kata laluan dan pastikan fail tidak rosak.",
    "A backup operation is still finishing. Please wait and try again.":
      "Operasi sandaran masih diselesaikan. Sila tunggu dan cuba lagi.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Gunakan kata laluan sekurang-kurangnya 12 aksara dan paling banyak 1024 bait UTF-8.",
    "Passwords do not match.": "Kata laluan tidak sepadan.",
    "Wallet restoration is finishing. Please wait.":
      "Pemulihan dompet sedang diselesaikan. Sila tunggu.",
    "Unlock the backup again before restoring this wallet.":
      "Buka kunci sandaran semula sebelum memulihkan dompet ini.",
    "The wallet network changed. Unlock the backup again.":
      "Rangkaian dompet berubah. Buka kunci sandaran semula.",
    "Backup preview timed out. Unlock the backup again.":
      "Pratonton sandaran tamat tempoh. Buka kunci sandaran semula.",
    "The wallet or network changed. Review this payment again.":
      "Dompet atau rangkaian berubah. Semak pembayaran ini semula.",
    "Check pending transfers before preparing another payment.":
      "Semak pindahan tertunda sebelum menyediakan pembayaran lain.",
    "Invalid holdings page.": "Halaman pegangan tidak sah.",
    "Holdings changed while loading. Refresh your balances.":
      "Pegangan berubah semasa dimuatkan. Muat semula baki anda.",
    "This wallet exceeds the supported holdings limit.":
      "Dompet ini melebihi had pegangan yang disokong.",
    "Rejection reason": "Sebab penolakan",
    "Block hash": "Cincangan blok",
    "Check written backup": "Semak sandaran bertulis",
    "Choose a backup method and verify it before continuing.":
      "Pilih kaedah sandaran dan sahkan sebelum meneruskan.",
    "Custom network": "Rangkaian tersuai",
    "Enter the requested words from your written backup.":
      "Masukkan perkataan yang diminta daripada sandaran bertulis anda.",
    "Show recovery words": "Tunjukkan perkataan pemulihan",
    "These words do not match. Check your written backup and try again.":
      "Perkataan tidak sepadan. Semak sandaran bertulis dan cuba lagi.",
    "Transfers and network activity": "Pindahan dan aktiviti rangkaian",
    "Word {number}": "Perkataan ke-{number}",
    "Reviewing request...": "Menyemak permintaan…",
    "The wallet is checking this request before it asks for your approval.":
      "Dompet sedang menyemak permintaan ini sebelum meminta kelulusan anda.",
  },
  "nb-NO": {
    Activity: "Historikk",
    Appearance: "Utseende",
    "Back up": "Sikkerhetskopier",
    "Backup password": "Passord for sikkerhetskopi",
    "Backup verified. Your wallet is ready to save on this device.":
      "Sikkerhetskopien er kontrollert. Lommeboken kan lagres på denne enheten.",
    "Cancel setup": "Avbryt oppsett",
    "Check payment status": "Sjekk betalingsstatus",
    "Checking recipient and fee…": "Kontrollerer mottaker og gebyr…",
    "Choose the server used to connect your wallet to the network.":
      "Velg serveren som skal koble lommeboken til nettverket.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Velg hvor filen skal lagres. Et mistet passord for sikkerhetskopien kan ikke gjenopprettes.",
    "Confirm and send": "Bekreft og send",
    "Confirm password": "Bekreft passord",
    "Copied.": "Kopiert.",
    "Copy asset ID": "Kopier eiendel-ID",
    "Copy failed. Try again.": "Kopiering mislyktes. Prøv igjen.",
    "Copy transaction ID": "Kopier transaksjons-ID",
    Dark: "Mørk",
    "Edit payment": "Rediger betaling",
    Execution: "Utførelse",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Filen er lagret. Åpne den igjen og skriv inn passordet for å kontrollere sikkerhetskopien.",
    Finish: "Fullfør",
    Light: "Lys",
    "Load more assets": "Last inn flere eiendeler",
    "Loading activity…": "Laster historikk…",
    "Loading transaction details…": "Laster transaksjonsdetaljer…",
    "Maximum network fee": "Maksimalt nettverksgebyr",
    "Maximum total debit": "Maksimalt samlet trekk",
    "Network activity": "Nettverksaktivitet",
    "Network connection": "Nettverkstilkobling",
    "Network fee": "Nettverksgebyr",
    "Network fee updated": "Nettverksgebyret er oppdatert",
    Next: "Neste",
    "No activity yet. Your transfers will appear here.":
      "Ingen aktivitet ennå. Overføringene dine vises her.",
    "No assets yet. Receive funds to get started.":
      "Ingen eiendeler ennå. Motta midler for å komme i gang.",
    "No holding": "Ingen beholdning",
    "Open encrypted backup": "Åpne kryptert sikkerhetskopi",
    "Page {page}": "Side {page}",
    "Paste a wallet address or enter a registered alias.":
      "Lim inn en lommebokadresse eller skriv inn et registrert alias.",
    "Payment confirmation unavailable": "Betalingsbekreftelse er utilgjengelig",
    "Payment rejected": "Betaling avvist",
    "Payment review unavailable": "Betalingsgjennomgang er utilgjengelig",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Betalingsstatusen bekreftes fortsatt. En ny sjekk sender ikke en ny betaling.",
    "Payment submitted": "Betaling sendt",
    "Please wait…": "Vennligst vent…",
    Previous: "Forrige",
    "Protecting your wallet…": "Beskytter lommeboken…",
    "QR save failed.": "Kunne ikke lagre QR-koden.",
    "QR saved.": "QR-koden er lagret.",
    "Receive funds": "Motta midler",
    "Recent activity": "Nylig aktivitet",
    "Recovery phrase is unavailable.":
      "Gjenopprettingsfrasen er utilgjengelig.",
    "Restore encrypted backup": "Gjenopprett kryptert sikkerhetskopi",
    "Review again": "Se gjennom på nytt",
    "Review payment": "Se gjennom betaling",
    "Review the updated maximum amounts before confirming again.":
      "Se gjennom de oppdaterte maksimumsbeløpene før du bekrefter på nytt.",
    "Review this payment again before sending.":
      "Se gjennom denne betalingen igjen før du sender.",
    "Review this wallet before saving it on this device.":
      "Kontroller lommeboken før du lagrer den på denne enheten.",
    "Review timed out. Review this payment again.":
      "Gjennomgangen er utløpt. Se gjennom betalingen igjen.",
    "Save QR": "Lagre QR-kode",
    "Save encrypted backup": "Lagre kryptert sikkerhetskopi",
    "Saving…": "Lagrer…",
    "Scan a wallet address QR.": "Skann QR-koden til en lommebokadresse.",
    "Server address": "Serveradresse",
    "Share this address with the sender. Make sure they use the same network.":
      "Del adressen med avsenderen. Sørg for at de bruker samme nettverk.",
    System: "Systeminnstilling",
    "The server must match your selected network before you can send funds.":
      "Serveren må samsvare med valgt nettverk før du kan sende midler.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Dette er maksimumsbeløpene du godkjenner. Det endelige gebyret kan bli lavere.",
    "This backup belongs to a different wallet.":
      "Denne sikkerhetskopien tilhører en annen lommebok.",
    "Transaction ID": "Transaksjons-ID",
    "Transaction details": "Transaksjonsdetaljer",
    "Transaction details unavailable.":
      "Transaksjonsdetaljer er utilgjengelige.",
    "Try again": "Prøv igjen",
    "Unable to check the recipient and network fee.":
      "Kan ikke kontrollere mottaker og nettverksgebyr.",
    "Unable to load activity.": "Kan ikke laste historikk.",
    "Unable to open backup.": "Kan ikke åpne sikkerhetskopien.",
    "Unable to verify backup.": "Kan ikke kontrollere sikkerhetskopien.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Bruk minst 12 tegn. Mellomrom og innlimte passord støttes.",
    "Verify backup": "Kontroller sikkerhetskopi",
    "View all activity": "Se all aktivitet",
    "View transaction details": "Se transaksjonsdetaljer",
    "Waiting for confirmation": "Venter på bekreftelse",
    "Wallet address QR code": "QR-kode for lommebokadresse",
    "Your network fee and maximum total will appear before you send.":
      "Nettverksgebyret og maksimal totalsum vises før du sender.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Betalingen har en transaksjonsreferanse. Endelig status er ikke tilgjengelig ennå.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Kan ikke låse opp sikkerhetskopien. Kontroller passordet og at filen er intakt.",
    "A backup operation is still finishing. Please wait and try again.":
      "En sikkerhetskopioperasjon fullføres fortsatt. Vent og prøv igjen.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Bruk et passord med minst 12 tegn og høyst 1024 UTF-8-byte.",
    "Passwords do not match.": "Passordene er ikke like.",
    "Wallet restoration is finishing. Please wait.":
      "Gjenopprettingen av lommeboken fullføres. Vennligst vent.",
    "Unlock the backup again before restoring this wallet.":
      "Lås opp sikkerhetskopien igjen før du gjenoppretter lommeboken.",
    "The wallet network changed. Unlock the backup again.":
      "Lommebokens nettverk er endret. Lås opp sikkerhetskopien igjen.",
    "Backup preview timed out. Unlock the backup again.":
      "Forhåndsvisningen av sikkerhetskopien er utløpt. Lås den opp igjen.",
    "The wallet or network changed. Review this payment again.":
      "Lommeboken eller nettverket er endret. Se gjennom betalingen igjen.",
    "Check pending transfers before preparing another payment.":
      "Sjekk ventende overføringer før du forbereder en ny betaling.",
    "Invalid holdings page.": "Ugyldig beholdningsside.",
    "Holdings changed while loading. Refresh your balances.":
      "Beholdningen ble endret under lasting. Oppdater saldoene.",
    "This wallet exceeds the supported holdings limit.":
      "Denne lommeboken overstiger den støttede beholdningsgrensen.",
    "Rejection reason": "Årsak til avvisning",
    "Block hash": "Blokkhash",
    "Check written backup": "Kontroller nedskrevet sikkerhetskopi",
    "Choose a backup method and verify it before continuing.":
      "Velg en sikkerhetskopimetode og kontroller kopien før du fortsetter.",
    "Custom network": "Egendefinert nettverk",
    "Enter the requested words from your written backup.":
      "Skriv inn de etterspurte ordene fra den nedskrevne sikkerhetskopien.",
    "Show recovery words": "Vis gjenopprettingsord",
    "These words do not match. Check your written backup and try again.":
      "Ordene stemmer ikke. Kontroller den nedskrevne sikkerhetskopien og prøv igjen.",
    "Transfers and network activity": "Overføringer og nettverksaktivitet",
    "Word {number}": "Ord {number}",
    "Reviewing request...": "Kontrollerer forespørselen…",
    "The wallet is checking this request before it asks for your approval.":
      "Lommeboken kontrollerer denne forespørselen før den ber om godkjenningen din.",
  },
  "nl-NL": {
    Activity: "Geschiedenis",
    Appearance: "Weergave",
    "Back up": "Back-up maken",
    "Backup password": "Back-upwachtwoord",
    "Backup verified. Your wallet is ready to save on this device.":
      "Back-up gecontroleerd. Je kunt de wallet op dit apparaat opslaan.",
    "Cancel setup": "Instellen annuleren",
    "Check payment status": "Betaalstatus controleren",
    "Checking recipient and fee…": "Ontvanger en kosten controleren…",
    "Choose the server used to connect your wallet to the network.":
      "Kies de server waarmee je wallet verbinding maakt met het netwerk.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Kies waar je het bestand wilt opslaan. Een verloren back-upwachtwoord kan niet worden hersteld.",
    "Confirm and send": "Bevestigen en verzenden",
    "Confirm password": "Wachtwoord bevestigen",
    "Copied.": "Gekopieerd.",
    "Copy asset ID": "Asset-ID kopiëren",
    "Copy failed. Try again.": "Kopiëren mislukt. Probeer het opnieuw.",
    "Copy transaction ID": "Transactie-ID kopiëren",
    Dark: "Donker",
    "Edit payment": "Betaling aanpassen",
    Execution: "Uitvoering",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Bestand opgeslagen. Open het opnieuw en voer het wachtwoord in om de back-up te controleren.",
    Finish: "Voltooien",
    Light: "Licht",
    "Load more assets": "Meer assets laden",
    "Loading activity…": "Geschiedenis laden…",
    "Loading transaction details…": "Transactiegegevens laden…",
    "Maximum network fee": "Maximale netwerkkosten",
    "Maximum total debit": "Maximale totale afschrijving",
    "Network activity": "Netwerkactiviteit",
    "Network connection": "Netwerkverbinding",
    "Network fee": "Netwerkkosten",
    "Network fee updated": "Netwerkkosten bijgewerkt",
    Next: "Volgende",
    "No activity yet. Your transfers will appear here.":
      "Nog geen activiteit. Je overboekingen verschijnen hier.",
    "No assets yet. Receive funds to get started.":
      "Nog geen assets. Ontvang geld om te beginnen.",
    "No holding": "Geen bezit",
    "Open encrypted backup": "Versleutelde back-up openen",
    "Page {page}": "Pagina {page}",
    "Paste a wallet address or enter a registered alias.":
      "Plak een walletadres of voer een geregistreerde alias in.",
    "Payment confirmation unavailable": "Betalingsbevestiging niet beschikbaar",
    "Payment rejected": "Betaling geweigerd",
    "Payment review unavailable": "Betalingscontrole niet beschikbaar",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "De betaalstatus wordt nog bevestigd. Opnieuw controleren verstuurt geen extra betaling.",
    "Payment submitted": "Betaling ingediend",
    "Please wait…": "Even geduld…",
    Previous: "Vorige",
    "Protecting your wallet…": "Je wallet beveiligen…",
    "QR save failed.": "QR-code opslaan mislukt.",
    "QR saved.": "QR-code opgeslagen.",
    "Receive funds": "Geld ontvangen",
    "Recent activity": "Recente activiteit",
    "Recovery phrase is unavailable.": "Herstelzin niet beschikbaar.",
    "Restore encrypted backup": "Versleutelde back-up herstellen",
    "Review again": "Opnieuw controleren",
    "Review payment": "Betaling controleren",
    "Review the updated maximum amounts before confirming again.":
      "Controleer de bijgewerkte maximumbedragen voordat je opnieuw bevestigt.",
    "Review this payment again before sending.":
      "Controleer deze betaling opnieuw voordat je verzendt.",
    "Review this wallet before saving it on this device.":
      "Controleer deze wallet voordat je hem op dit apparaat opslaat.",
    "Review timed out. Review this payment again.":
      "Controle verlopen. Controleer deze betaling opnieuw.",
    "Save QR": "QR-code opslaan",
    "Save encrypted backup": "Versleutelde back-up opslaan",
    "Saving…": "Opslaan…",
    "Scan a wallet address QR.": "Scan de QR-code van een walletadres.",
    "Server address": "Serveradres",
    "Share this address with the sender. Make sure they use the same network.":
      "Deel dit adres met de afzender. Zorg dat die hetzelfde netwerk gebruikt.",
    System: "Systeeminstelling",
    "The server must match your selected network before you can send funds.":
      "De server moet overeenkomen met je gekozen netwerk voordat je geld kunt verzenden.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Dit zijn de maximumbedragen waarvoor je toestemming geeft. De uiteindelijke kosten kunnen lager zijn.",
    "This backup belongs to a different wallet.":
      "Deze back-up hoort bij een andere wallet.",
    "Transaction ID": "Transactie-ID",
    "Transaction details": "Transactiegegevens",
    "Transaction details unavailable.": "Transactiegegevens niet beschikbaar.",
    "Try again": "Opnieuw proberen",
    "Unable to check the recipient and network fee.":
      "Ontvanger en netwerkkosten kunnen niet worden gecontroleerd.",
    "Unable to load activity.": "Geschiedenis kan niet worden geladen.",
    "Unable to open backup.": "Back-up kan niet worden geopend.",
    "Unable to verify backup.": "Back-up kan niet worden gecontroleerd.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Gebruik minimaal 12 tekens. Spaties en geplakte wachtwoorden worden ondersteund.",
    "Verify backup": "Back-up controleren",
    "View all activity": "Alle activiteit bekijken",
    "View transaction details": "Transactiegegevens bekijken",
    "Waiting for confirmation": "Wachten op bevestiging",
    "Wallet address QR code": "QR-code van het walletadres",
    "Your network fee and maximum total will appear before you send.":
      "Je netwerkkosten en maximale totaal worden vóór het verzenden getoond.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Je betaling heeft een transactiereferentie. De definitieve status is nog niet beschikbaar.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Deze back-up kan niet worden ontgrendeld. Controleer het wachtwoord en of het bestand intact is.",
    "A backup operation is still finishing. Please wait and try again.":
      "Een back-upbewerking wordt nog afgerond. Wacht even en probeer het opnieuw.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Gebruik een wachtwoord met minimaal 12 tekens en maximaal 1024 UTF-8-bytes.",
    "Passwords do not match.": "De wachtwoorden komen niet overeen.",
    "Wallet restoration is finishing. Please wait.":
      "Het herstellen van de wallet wordt afgerond. Even geduld.",
    "Unlock the backup again before restoring this wallet.":
      "Ontgrendel de back-up opnieuw voordat je deze wallet herstelt.",
    "The wallet network changed. Unlock the backup again.":
      "Het walletnetwerk is gewijzigd. Ontgrendel de back-up opnieuw.",
    "Backup preview timed out. Unlock the backup again.":
      "Het back-upvoorbeeld is verlopen. Ontgrendel de back-up opnieuw.",
    "The wallet or network changed. Review this payment again.":
      "De wallet of het netwerk is gewijzigd. Controleer deze betaling opnieuw.",
    "Check pending transfers before preparing another payment.":
      "Controleer openstaande overboekingen voordat je een nieuwe betaling voorbereidt.",
    "Invalid holdings page.": "Ongeldige bezitspagina.",
    "Holdings changed while loading. Refresh your balances.":
      "Je bezittingen zijn tijdens het laden gewijzigd. Vernieuw je saldi.",
    "This wallet exceeds the supported holdings limit.":
      "Deze wallet overschrijdt het ondersteunde aantal bezittingen.",
    "Rejection reason": "Reden van weigering",
    "Block hash": "Blokhash",
    "Check written backup": "Opgeschreven back-up controleren",
    "Choose a backup method and verify it before continuing.":
      "Kies een back-upmethode en controleer de back-up voordat je verdergaat.",
    "Custom network": "Aangepast netwerk",
    "Enter the requested words from your written backup.":
      "Voer de gevraagde woorden uit je opgeschreven back-up in.",
    "Show recovery words": "Herstelwoorden tonen",
    "These words do not match. Check your written backup and try again.":
      "Deze woorden komen niet overeen. Controleer je opgeschreven back-up en probeer het opnieuw.",
    "Transfers and network activity": "Overboekingen en netwerkactiviteit",
    "Word {number}": "Woord {number}",
    "Reviewing request...": "Verzoek wordt gecontroleerd…",
    "The wallet is checking this request before it asks for your approval.":
      "De wallet controleert dit verzoek voordat je om goedkeuring wordt gevraagd.",
  },
  "pl-PL": {
    Activity: "Historia",
    Appearance: "Wygląd",
    "Back up": "Utwórz kopię",
    "Backup password": "Hasło kopii zapasowej",
    "Backup verified. Your wallet is ready to save on this device.":
      "Kopia sprawdzona. Możesz zapisać portfel na tym urządzeniu.",
    "Cancel setup": "Anuluj konfigurację",
    "Check payment status": "Sprawdź status płatności",
    "Checking recipient and fee…": "Sprawdzanie odbiorcy i opłaty…",
    "Choose the server used to connect your wallet to the network.":
      "Wybierz serwer łączący portfel z siecią.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Wybierz miejsce zapisu pliku. Utraconego hasła kopii zapasowej nie można odzyskać.",
    "Confirm and send": "Potwierdź i wyślij",
    "Confirm password": "Potwierdź hasło",
    "Copied.": "Skopiowano.",
    "Copy asset ID": "Kopiuj ID aktywa",
    "Copy failed. Try again.": "Kopiowanie nie powiodło się. Spróbuj ponownie.",
    "Copy transaction ID": "Kopiuj ID transakcji",
    Dark: "Ciemny",
    "Edit payment": "Edytuj płatność",
    Execution: "Wykonanie",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Plik zapisano. Otwórz go ponownie i podaj hasło, aby sprawdzić kopię.",
    Finish: "Zakończ",
    Light: "Jasny",
    "Load more assets": "Wczytaj więcej aktywów",
    "Loading activity…": "Wczytywanie historii…",
    "Loading transaction details…": "Wczytywanie szczegółów transakcji…",
    "Maximum network fee": "Maksymalna opłata sieciowa",
    "Maximum total debit": "Maksymalne łączne obciążenie",
    "Network activity": "Aktywność sieci",
    "Network connection": "Połączenie sieciowe",
    "Network fee": "Opłata sieciowa",
    "Network fee updated": "Opłata sieciowa została zaktualizowana",
    Next: "Dalej",
    "No activity yet. Your transfers will appear here.":
      "Brak aktywności. Twoje przelewy pojawią się tutaj.",
    "No assets yet. Receive funds to get started.":
      "Brak aktywów. Odbierz środki, aby rozpocząć.",
    "No holding": "Brak w portfelu",
    "Open encrypted backup": "Otwórz zaszyfrowaną kopię",
    "Page {page}": "Strona {page}",
    "Paste a wallet address or enter a registered alias.":
      "Wklej adres portfela lub wpisz zarejestrowany alias.",
    "Payment confirmation unavailable": "Potwierdzenie płatności niedostępne",
    "Payment rejected": "Płatność odrzucona",
    "Payment review unavailable": "Podgląd płatności niedostępny",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Status płatności jest nadal potwierdzany. Ponowne sprawdzenie nie wyśle kolejnej płatności.",
    "Payment submitted": "Płatność wysłana",
    "Please wait…": "Poczekaj…",
    Previous: "Wstecz",
    "Protecting your wallet…": "Zabezpieczanie portfela…",
    "QR save failed.": "Nie udało się zapisać kodu QR.",
    "QR saved.": "Kod QR zapisano.",
    "Receive funds": "Odbierz środki",
    "Recent activity": "Ostatnia aktywność",
    "Recovery phrase is unavailable.": "Fraza odzyskiwania jest niedostępna.",
    "Restore encrypted backup": "Przywróć zaszyfrowaną kopię",
    "Review again": "Sprawdź ponownie",
    "Review payment": "Sprawdź płatność",
    "Review the updated maximum amounts before confirming again.":
      "Sprawdź zaktualizowane maksymalne kwoty przed ponownym potwierdzeniem.",
    "Review this payment again before sending.":
      "Sprawdź tę płatność ponownie przed wysłaniem.",
    "Review this wallet before saving it on this device.":
      "Sprawdź portfel przed zapisaniem go na tym urządzeniu.",
    "Review timed out. Review this payment again.":
      "Czas na sprawdzenie minął. Sprawdź tę płatność ponownie.",
    "Save QR": "Zapisz kod QR",
    "Save encrypted backup": "Zapisz zaszyfrowaną kopię",
    "Saving…": "Zapisywanie…",
    "Scan a wallet address QR.": "Zeskanuj kod QR adresu portfela.",
    "Server address": "Adres serwera",
    "Share this address with the sender. Make sure they use the same network.":
      "Udostępnij adres nadawcy. Upewnij się, że używa tej samej sieci.",
    System: "Systemowy",
    "The server must match your selected network before you can send funds.":
      "Serwer musi odpowiadać wybranej sieci, zanim będzie można wysłać środki.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "To maksymalne kwoty, na które wyrażasz zgodę. Ostateczna opłata może być niższa.",
    "This backup belongs to a different wallet.":
      "Ta kopia należy do innego portfela.",
    "Transaction ID": "ID transakcji",
    "Transaction details": "Szczegóły transakcji",
    "Transaction details unavailable.": "Szczegóły transakcji są niedostępne.",
    "Try again": "Spróbuj ponownie",
    "Unable to check the recipient and network fee.":
      "Nie można sprawdzić odbiorcy i opłaty sieciowej.",
    "Unable to load activity.": "Nie można wczytać historii.",
    "Unable to open backup.": "Nie można otworzyć kopii zapasowej.",
    "Unable to verify backup.": "Nie można sprawdzić kopii zapasowej.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Użyj co najmniej 12 znaków. Obsługiwane są spacje i wklejanie haseł.",
    "Verify backup": "Sprawdź kopię",
    "View all activity": "Zobacz całą historię",
    "View transaction details": "Zobacz szczegóły transakcji",
    "Waiting for confirmation": "Oczekiwanie na potwierdzenie",
    "Wallet address QR code": "Kod QR adresu portfela",
    "Your network fee and maximum total will appear before you send.":
      "Opłata sieciowa i maksymalna suma pojawią się przed wysłaniem.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Płatność ma identyfikator transakcji. Jej ostateczny status nie jest jeszcze dostępny.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Nie można odblokować kopii. Sprawdź hasło i czy plik nie jest uszkodzony.",
    "A backup operation is still finishing. Please wait and try again.":
      "Operacja tworzenia kopii jeszcze się kończy. Poczekaj i spróbuj ponownie.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Użyj hasła o długości co najmniej 12 znaków i najwyżej 1024 bajtów UTF-8.",
    "Passwords do not match.": "Hasła nie są zgodne.",
    "Wallet restoration is finishing. Please wait.":
      "Przywracanie portfela dobiega końca. Poczekaj.",
    "Unlock the backup again before restoring this wallet.":
      "Odblokuj kopię ponownie przed przywróceniem portfela.",
    "The wallet network changed. Unlock the backup again.":
      "Sieć portfela się zmieniła. Odblokuj kopię ponownie.",
    "Backup preview timed out. Unlock the backup again.":
      "Podgląd kopii wygasł. Odblokuj kopię ponownie.",
    "The wallet or network changed. Review this payment again.":
      "Portfel lub sieć się zmieniły. Sprawdź tę płatność ponownie.",
    "Check pending transfers before preparing another payment.":
      "Sprawdź oczekujące przelewy przed przygotowaniem kolejnej płatności.",
    "Invalid holdings page.": "Nieprawidłowa strona posiadanych aktywów.",
    "Holdings changed while loading. Refresh your balances.":
      "Posiadane aktywa zmieniły się podczas wczytywania. Odśwież salda.",
    "This wallet exceeds the supported holdings limit.":
      "Ten portfel przekracza obsługiwany limit posiadanych aktywów.",
    "Rejection reason": "Powód odrzucenia",
    "Block hash": "Skrót bloku",
    "Check written backup": "Sprawdź zapisaną kopię",
    "Choose a backup method and verify it before continuing.":
      "Wybierz metodę kopii zapasowej i sprawdź ją przed kontynuowaniem.",
    "Custom network": "Sieć niestandardowa",
    "Enter the requested words from your written backup.":
      "Wpisz wskazane słowa z zapisanej kopii zapasowej.",
    "Show recovery words": "Pokaż słowa odzyskiwania",
    "These words do not match. Check your written backup and try again.":
      "Słowa nie pasują. Sprawdź zapisaną kopię i spróbuj ponownie.",
    "Transfers and network activity": "Przelewy i aktywność sieci",
    "Word {number}": "Słowo {number}",
    "Reviewing request...": "Sprawdzanie żądania…",
    "The wallet is checking this request before it asks for your approval.":
      "Portfel sprawdza to żądanie, zanim poprosi o Twoją zgodę.",
  },
  "pt-PT": {
    Activity: "Atividade",
    Appearance: "Aspeto",
    "Back up": "Criar cópia",
    "Backup password": "Palavra-passe da cópia",
    "Backup verified. Your wallet is ready to save on this device.":
      "Cópia verificada. Pode guardar a carteira neste dispositivo.",
    "Cancel setup": "Cancelar configuração",
    "Check payment status": "Verificar estado do pagamento",
    "Checking recipient and fee…": "A verificar destinatário e taxa…",
    "Choose the server used to connect your wallet to the network.":
      "Escolha o servidor usado para ligar a carteira à rede.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Escolha onde guardar o ficheiro. Uma palavra-passe de cópia perdida não pode ser recuperada.",
    "Confirm and send": "Confirmar e enviar",
    "Confirm password": "Confirmar palavra-passe",
    "Copied.": "Copiado.",
    "Copy asset ID": "Copiar ID do ativo",
    "Copy failed. Try again.": "Não foi possível copiar. Tente novamente.",
    "Copy transaction ID": "Copiar ID da transação",
    Dark: "Escuro",
    "Edit payment": "Editar pagamento",
    Execution: "Execução",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Ficheiro guardado. Volte a abri-lo e introduza a palavra-passe para verificar a cópia.",
    Finish: "Concluir",
    Light: "Claro",
    "Load more assets": "Carregar mais ativos",
    "Loading activity…": "A carregar atividade…",
    "Loading transaction details…": "A carregar detalhes da transação…",
    "Maximum network fee": "Taxa de rede máxima",
    "Maximum total debit": "Débito total máximo",
    "Network activity": "Atividade da rede",
    "Network connection": "Ligação à rede",
    "Network fee": "Taxa de rede",
    "Network fee updated": "Taxa de rede atualizada",
    Next: "Seguinte",
    "No activity yet. Your transfers will appear here.":
      "Ainda não há atividade. As suas transferências aparecerão aqui.",
    "No assets yet. Receive funds to get started.":
      "Ainda não há ativos. Receba fundos para começar.",
    "No holding": "Sem saldo detido",
    "Open encrypted backup": "Abrir cópia encriptada",
    "Page {page}": "Página {page}",
    "Paste a wallet address or enter a registered alias.":
      "Cole um endereço de carteira ou introduza um nome alternativo registado.",
    "Payment confirmation unavailable": "Confirmação do pagamento indisponível",
    "Payment rejected": "Pagamento rejeitado",
    "Payment review unavailable": "Revisão do pagamento indisponível",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "O estado do pagamento ainda está a ser confirmado. Verificar novamente não enviará outro pagamento.",
    "Payment submitted": "Pagamento submetido",
    "Please wait…": "Aguarde…",
    Previous: "Anterior",
    "Protecting your wallet…": "A proteger a carteira…",
    "QR save failed.": "Não foi possível guardar o QR.",
    "QR saved.": "QR guardado.",
    "Receive funds": "Receber fundos",
    "Recent activity": "Atividade recente",
    "Recovery phrase is unavailable.": "Frase de recuperação indisponível.",
    "Restore encrypted backup": "Restaurar cópia encriptada",
    "Review again": "Rever novamente",
    "Review payment": "Rever pagamento",
    "Review the updated maximum amounts before confirming again.":
      "Reveja os montantes máximos atualizados antes de voltar a confirmar.",
    "Review this payment again before sending.":
      "Reveja este pagamento antes de o enviar.",
    "Review this wallet before saving it on this device.":
      "Reveja esta carteira antes de a guardar neste dispositivo.",
    "Review timed out. Review this payment again.":
      "O prazo de revisão expirou. Reveja este pagamento novamente.",
    "Save QR": "Guardar QR",
    "Save encrypted backup": "Guardar cópia encriptada",
    "Saving…": "A guardar…",
    "Scan a wallet address QR.": "Leia o QR de um endereço de carteira.",
    "Server address": "Endereço do servidor",
    "Share this address with the sender. Make sure they use the same network.":
      "Partilhe este endereço com o remetente. Confirme que utiliza a mesma rede.",
    System: "Sistema",
    "The server must match your selected network before you can send funds.":
      "O servidor deve corresponder à rede selecionada antes de poder enviar fundos.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Estes são os montantes máximos que autoriza. A taxa final poderá ser inferior.",
    "This backup belongs to a different wallet.":
      "Esta cópia pertence a outra carteira.",
    "Transaction ID": "ID da transação",
    "Transaction details": "Detalhes da transação",
    "Transaction details unavailable.": "Detalhes da transação indisponíveis.",
    "Try again": "Tentar novamente",
    "Unable to check the recipient and network fee.":
      "Não é possível verificar o destinatário e a taxa de rede.",
    "Unable to load activity.": "Não é possível carregar a atividade.",
    "Unable to open backup.": "Não é possível abrir a cópia.",
    "Unable to verify backup.": "Não é possível verificar a cópia.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Utilize pelo menos 12 caracteres. São permitidos espaços e palavras-passe coladas.",
    "Verify backup": "Verificar cópia",
    "View all activity": "Ver toda a atividade",
    "View transaction details": "Ver detalhes da transação",
    "Waiting for confirmation": "A aguardar confirmação",
    "Wallet address QR code": "Código QR do endereço da carteira",
    "Your network fee and maximum total will appear before you send.":
      "A taxa de rede e o total máximo serão apresentados antes do envio.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "O pagamento tem uma referência de transação. O estado final ainda não está disponível.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Não é possível desbloquear esta cópia. Verifique a palavra-passe e se o ficheiro está intacto.",
    "A backup operation is still finishing. Please wait and try again.":
      "Uma operação de cópia ainda está a terminar. Aguarde e tente novamente.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Utilize uma palavra-passe com pelo menos 12 caracteres e no máximo 1024 bytes UTF-8.",
    "Passwords do not match.": "As palavras-passe não coincidem.",
    "Wallet restoration is finishing. Please wait.":
      "O restauro da carteira está a terminar. Aguarde.",
    "Unlock the backup again before restoring this wallet.":
      "Volte a desbloquear a cópia antes de restaurar esta carteira.",
    "The wallet network changed. Unlock the backup again.":
      "A rede da carteira mudou. Volte a desbloquear a cópia.",
    "Backup preview timed out. Unlock the backup again.":
      "A pré-visualização da cópia expirou. Volte a desbloqueá-la.",
    "The wallet or network changed. Review this payment again.":
      "A carteira ou a rede mudaram. Reveja este pagamento novamente.",
    "Check pending transfers before preparing another payment.":
      "Verifique as transferências pendentes antes de preparar outro pagamento.",
    "Invalid holdings page.": "Página de ativos detidos inválida.",
    "Holdings changed while loading. Refresh your balances.":
      "Os ativos detidos mudaram durante o carregamento. Atualize os saldos.",
    "This wallet exceeds the supported holdings limit.":
      "Esta carteira excede o limite de ativos detidos suportado.",
    "Rejection reason": "Motivo da rejeição",
    "Block hash": "Hash do bloco",
    "Check written backup": "Verificar cópia escrita",
    "Choose a backup method and verify it before continuing.":
      "Escolha um método de cópia e verifique-a antes de continuar.",
    "Custom network": "Rede personalizada",
    "Enter the requested words from your written backup.":
      "Introduza as palavras pedidas a partir da sua cópia escrita.",
    "Show recovery words": "Mostrar palavras de recuperação",
    "These words do not match. Check your written backup and try again.":
      "As palavras não coincidem. Verifique a cópia escrita e tente novamente.",
    "Transfers and network activity": "Transferências e atividade da rede",
    "Word {number}": "Palavra {number}",
    "Reviewing request...": "A rever o pedido…",
    "The wallet is checking this request before it asks for your approval.":
      "A carteira está a verificar este pedido antes de pedir a sua aprovação.",
  },
  "ru-RU": {
    Activity: "История",
    Appearance: "Оформление",
    "Back up": "Создать копию",
    "Backup password": "Пароль резервной копии",
    "Backup verified. Your wallet is ready to save on this device.":
      "Копия проверена. Кошелёк можно сохранить на этом устройстве.",
    "Cancel setup": "Отменить настройку",
    "Check payment status": "Проверить статус платежа",
    "Checking recipient and fee…": "Проверка получателя и комиссии…",
    "Choose the server used to connect your wallet to the network.":
      "Выберите сервер для подключения кошелька к сети.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Выберите место сохранения файла. Утерянный пароль резервной копии восстановить невозможно.",
    "Confirm and send": "Подтвердить и отправить",
    "Confirm password": "Подтвердите пароль",
    "Copied.": "Скопировано.",
    "Copy asset ID": "Скопировать ID актива",
    "Copy failed. Try again.": "Не удалось скопировать. Попробуйте снова.",
    "Copy transaction ID": "Скопировать ID транзакции",
    Dark: "Тёмная",
    "Edit payment": "Изменить платёж",
    Execution: "Исполнение",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Файл сохранён. Откройте его снова и введите пароль для проверки резервной копии.",
    Finish: "Готово",
    Light: "Светлая",
    "Load more assets": "Загрузить ещё активы",
    "Loading activity…": "Загрузка истории…",
    "Loading transaction details…": "Загрузка сведений о транзакции…",
    "Maximum network fee": "Максимальная комиссия сети",
    "Maximum total debit": "Максимальная сумма списания",
    "Network activity": "Активность сети",
    "Network connection": "Подключение к сети",
    "Network fee": "Комиссия сети",
    "Network fee updated": "Комиссия сети обновлена",
    Next: "Далее",
    "No activity yet. Your transfers will appear here.":
      "История пока пуста. Здесь появятся ваши переводы.",
    "No assets yet. Receive funds to get started.":
      "Активов пока нет. Получите средства, чтобы начать.",
    "No holding": "Нет в наличии",
    "Open encrypted backup": "Открыть зашифрованную копию",
    "Page {page}": "Страница {page}",
    "Paste a wallet address or enter a registered alias.":
      "Вставьте адрес кошелька или введите зарегистрированный псевдоним.",
    "Payment confirmation unavailable": "Подтверждение платежа недоступно",
    "Payment rejected": "Платёж отклонён",
    "Payment review unavailable": "Проверка платежа недоступна",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Статус платежа ещё подтверждается. Повторная проверка не отправит платёж ещё раз.",
    "Payment submitted": "Платёж отправлен",
    "Please wait…": "Подождите…",
    Previous: "Назад",
    "Protecting your wallet…": "Защита кошелька…",
    "QR save failed.": "Не удалось сохранить QR-код.",
    "QR saved.": "QR-код сохранён.",
    "Receive funds": "Получить средства",
    "Recent activity": "Последние операции",
    "Recovery phrase is unavailable.": "Фраза восстановления недоступна.",
    "Restore encrypted backup": "Восстановить из зашифрованной копии",
    "Review again": "Проверить снова",
    "Review payment": "Проверить платёж",
    "Review the updated maximum amounts before confirming again.":
      "Проверьте обновлённые максимальные суммы перед повторным подтверждением.",
    "Review this payment again before sending.":
      "Проверьте этот платёж ещё раз перед отправкой.",
    "Review this wallet before saving it on this device.":
      "Проверьте кошелёк перед сохранением на этом устройстве.",
    "Review timed out. Review this payment again.":
      "Срок проверки истёк. Проверьте платёж снова.",
    "Save QR": "Сохранить QR-код",
    "Save encrypted backup": "Сохранить зашифрованную копию",
    "Saving…": "Сохранение…",
    "Scan a wallet address QR.": "Отсканируйте QR-код адреса кошелька.",
    "Server address": "Адрес сервера",
    "Share this address with the sender. Make sure they use the same network.":
      "Передайте адрес отправителю. Убедитесь, что он использует ту же сеть.",
    System: "Как в системе",
    "The server must match your selected network before you can send funds.":
      "Для отправки средств сервер должен соответствовать выбранной сети.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Это максимальные суммы, которые вы разрешаете списать. Итоговая комиссия может быть ниже.",
    "This backup belongs to a different wallet.":
      "Эта копия принадлежит другому кошельку.",
    "Transaction ID": "ID транзакции",
    "Transaction details": "Сведения о транзакции",
    "Transaction details unavailable.": "Сведения о транзакции недоступны.",
    "Try again": "Повторить",
    "Unable to check the recipient and network fee.":
      "Не удалось проверить получателя и комиссию сети.",
    "Unable to load activity.": "Не удалось загрузить историю.",
    "Unable to open backup.": "Не удалось открыть резервную копию.",
    "Unable to verify backup.": "Не удалось проверить резервную копию.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Используйте не менее 12 символов. Пробелы и вставка паролей поддерживаются.",
    "Verify backup": "Проверить копию",
    "View all activity": "Вся история",
    "View transaction details": "Посмотреть сведения о транзакции",
    "Waiting for confirmation": "Ожидание подтверждения",
    "Wallet address QR code": "QR-код адреса кошелька",
    "Your network fee and maximum total will appear before you send.":
      "Комиссия сети и максимальная итоговая сумма появятся до отправки.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Платежу присвоен идентификатор транзакции. Окончательный статус пока недоступен.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Не удалось разблокировать копию. Проверьте пароль и целостность файла.",
    "A backup operation is still finishing. Please wait and try again.":
      "Операция резервного копирования ещё завершается. Подождите и попробуйте снова.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Используйте пароль длиной не менее 12 символов и не более 1024 байт в UTF-8.",
    "Passwords do not match.": "Пароли не совпадают.",
    "Wallet restoration is finishing. Please wait.":
      "Восстановление кошелька завершается. Подождите.",
    "Unlock the backup again before restoring this wallet.":
      "Разблокируйте копию ещё раз перед восстановлением кошелька.",
    "The wallet network changed. Unlock the backup again.":
      "Сеть кошелька изменилась. Разблокируйте копию ещё раз.",
    "Backup preview timed out. Unlock the backup again.":
      "Срок предварительного просмотра истёк. Разблокируйте копию ещё раз.",
    "The wallet or network changed. Review this payment again.":
      "Кошелёк или сеть изменились. Проверьте этот платёж снова.",
    "Check pending transfers before preparing another payment.":
      "Проверьте ожидающие переводы перед подготовкой нового платежа.",
    "Invalid holdings page.": "Недопустимая страница активов.",
    "Holdings changed while loading. Refresh your balances.":
      "Состав активов изменился при загрузке. Обновите балансы.",
    "This wallet exceeds the supported holdings limit.":
      "Количество активов в этом кошельке превышает поддерживаемый предел.",
    "Rejection reason": "Причина отклонения",
    "Block hash": "Хеш блока",
    "Check written backup": "Проверить записанную копию",
    "Choose a backup method and verify it before continuing.":
      "Выберите способ резервного копирования и проверьте копию перед продолжением.",
    "Custom network": "Своя сеть",
    "Enter the requested words from your written backup.":
      "Введите запрошенные слова из записанной резервной копии.",
    "Show recovery words": "Показать слова восстановления",
    "These words do not match. Check your written backup and try again.":
      "Слова не совпадают. Проверьте записанную копию и попробуйте снова.",
    "Transfers and network activity": "Переводы и активность сети",
    "Word {number}": "Слово {number}",
    "Reviewing request...": "Проверка запроса…",
    "The wallet is checking this request before it asks for your approval.":
      "Кошелёк проверяет этот запрос, прежде чем запросить ваше подтверждение.",
  },
  "sl-SI": {
    Activity: "Zgodovina",
    Appearance: "Videz",
    "Back up": "Varnostno kopiraj",
    "Backup password": "Geslo varnostne kopije",
    "Backup verified. Your wallet is ready to save on this device.":
      "Varnostna kopija je preverjena. Denarnico lahko shranite v to napravo.",
    "Cancel setup": "Prekliči nastavitev",
    "Check payment status": "Preveri stanje plačila",
    "Checking recipient and fee…": "Preverjanje prejemnika in provizije…",
    "Choose the server used to connect your wallet to the network.":
      "Izberite strežnik za povezavo denarnice z omrežjem.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Izberite mesto za shranjevanje datoteke. Izgubljenega gesla varnostne kopije ni mogoče obnoviti.",
    "Confirm and send": "Potrdi in pošlji",
    "Confirm password": "Potrdi geslo",
    "Copied.": "Kopirano.",
    "Copy asset ID": "Kopiraj ID sredstva",
    "Copy failed. Try again.": "Kopiranje ni uspelo. Poskusite znova.",
    "Copy transaction ID": "Kopiraj ID transakcije",
    Dark: "Temno",
    "Edit payment": "Uredi plačilo",
    Execution: "Izvedba",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Datoteka je shranjena. Znova jo odprite in vnesite geslo, da preverite varnostno kopijo.",
    Finish: "Končaj",
    Light: "Svetlo",
    "Load more assets": "Naloži več sredstev",
    "Loading activity…": "Nalaganje zgodovine…",
    "Loading transaction details…": "Nalaganje podrobnosti transakcije…",
    "Maximum network fee": "Najvišja omrežna provizija",
    "Maximum total debit": "Najvišja skupna bremenitev",
    "Network activity": "Dejavnost omrežja",
    "Network connection": "Omrežna povezava",
    "Network fee": "Omrežna provizija",
    "Network fee updated": "Omrežna provizija je posodobljena",
    Next: "Naprej",
    "No activity yet. Your transfers will appear here.":
      "Dejavnosti še ni. Vaši prenosi bodo prikazani tukaj.",
    "No assets yet. Receive funds to get started.":
      "Sredstev še ni. Za začetek prejmite sredstva.",
    "No holding": "Brez imetja",
    "Open encrypted backup": "Odpri šifrirano varnostno kopijo",
    "Page {page}": "Stran {page}",
    "Paste a wallet address or enter a registered alias.":
      "Prilepite naslov denarnice ali vnesite registrirani vzdevek.",
    "Payment confirmation unavailable": "Potrditev plačila ni na voljo",
    "Payment rejected": "Plačilo zavrnjeno",
    "Payment review unavailable": "Pregled plačila ni na voljo",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Stanje plačila se še potrjuje. Ponovno preverjanje ne bo poslalo še enega plačila.",
    "Payment submitted": "Plačilo poslano",
    "Please wait…": "Počakajte…",
    Previous: "Nazaj",
    "Protecting your wallet…": "Zaščita denarnice…",
    "QR save failed.": "Shranjevanje kode QR ni uspelo.",
    "QR saved.": "Koda QR je shranjena.",
    "Receive funds": "Prejmi sredstva",
    "Recent activity": "Nedavna dejavnost",
    "Recovery phrase is unavailable.": "Obnovitvena fraza ni na voljo.",
    "Restore encrypted backup": "Obnovi šifrirano varnostno kopijo",
    "Review again": "Znova preglej",
    "Review payment": "Preglej plačilo",
    "Review the updated maximum amounts before confirming again.":
      "Pred ponovno potrditvijo preglejte posodobljene najvišje zneske.",
    "Review this payment again before sending.":
      "Pred pošiljanjem znova preglejte to plačilo.",
    "Review this wallet before saving it on this device.":
      "Preglejte denarnico, preden jo shranite v to napravo.",
    "Review timed out. Review this payment again.":
      "Čas za pregled je potekel. Znova preglejte plačilo.",
    "Save QR": "Shrani kodo QR",
    "Save encrypted backup": "Shrani šifrirano varnostno kopijo",
    "Saving…": "Shranjevanje…",
    "Scan a wallet address QR.": "Skenirajte kodo QR naslova denarnice.",
    "Server address": "Naslov strežnika",
    "Share this address with the sender. Make sure they use the same network.":
      "Delite naslov s pošiljateljem. Preverite, da uporablja isto omrežje.",
    System: "Sistemsko",
    "The server must match your selected network before you can send funds.":
      "Strežnik se mora ujemati z izbranim omrežjem, preden lahko pošljete sredstva.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "To so najvišji zneski, ki jih odobrite. Končna provizija je lahko nižja.",
    "This backup belongs to a different wallet.":
      "Ta varnostna kopija pripada drugi denarnici.",
    "Transaction ID": "ID transakcije",
    "Transaction details": "Podrobnosti transakcije",
    "Transaction details unavailable.":
      "Podrobnosti transakcije niso na voljo.",
    "Try again": "Poskusi znova",
    "Unable to check the recipient and network fee.":
      "Prejemnika in omrežne provizije ni mogoče preveriti.",
    "Unable to load activity.": "Zgodovine ni mogoče naložiti.",
    "Unable to open backup.": "Varnostne kopije ni mogoče odpreti.",
    "Unable to verify backup.": "Varnostne kopije ni mogoče preveriti.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Uporabite vsaj 12 znakov. Presledki in lepljenje gesel so podprti.",
    "Verify backup": "Preveri varnostno kopijo",
    "View all activity": "Prikaži vso dejavnost",
    "View transaction details": "Prikaži podrobnosti transakcije",
    "Waiting for confirmation": "Čakanje na potrditev",
    "Wallet address QR code": "Koda QR naslova denarnice",
    "Your network fee and maximum total will appear before you send.":
      "Omrežna provizija in najvišji skupni znesek bosta prikazana pred pošiljanjem.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Plačilo ima referenco transakcije. Končno stanje še ni na voljo.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Varnostne kopije ni mogoče odkleniti. Preverite geslo in celovitost datoteke.",
    "A backup operation is still finishing. Please wait and try again.":
      "Postopek varnostnega kopiranja se še zaključuje. Počakajte in poskusite znova.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Uporabite geslo z vsaj 12 znaki in največ 1024 bajti UTF-8.",
    "Passwords do not match.": "Gesli se ne ujemata.",
    "Wallet restoration is finishing. Please wait.":
      "Obnavljanje denarnice se zaključuje. Počakajte.",
    "Unlock the backup again before restoring this wallet.":
      "Pred obnovitvijo denarnice znova odklenite varnostno kopijo.",
    "The wallet network changed. Unlock the backup again.":
      "Omrežje denarnice se je spremenilo. Znova odklenite varnostno kopijo.",
    "Backup preview timed out. Unlock the backup again.":
      "Predogled varnostne kopije je potekel. Znova jo odklenite.",
    "The wallet or network changed. Review this payment again.":
      "Denarnica ali omrežje se je spremenilo. Znova preglejte plačilo.",
    "Check pending transfers before preparing another payment.":
      "Pred pripravo novega plačila preverite čakajoče prenose.",
    "Invalid holdings page.": "Neveljavna stran imetja.",
    "Holdings changed while loading. Refresh your balances.":
      "Imetje se je med nalaganjem spremenilo. Osvežite stanja.",
    "This wallet exceeds the supported holdings limit.":
      "Ta denarnica presega podprto omejitev imetja.",
    "Rejection reason": "Razlog zavrnitve",
    "Block hash": "Zgoščena vrednost bloka",
    "Check written backup": "Preveri zapisano kopijo",
    "Choose a backup method and verify it before continuing.":
      "Izberite način varnostnega kopiranja in preverite kopijo pred nadaljevanjem.",
    "Custom network": "Omrežje po meri",
    "Enter the requested words from your written backup.":
      "Vnesite zahtevane besede iz zapisane varnostne kopije.",
    "Show recovery words": "Prikaži obnovitvene besede",
    "These words do not match. Check your written backup and try again.":
      "Besede se ne ujemajo. Preverite zapisano kopijo in poskusite znova.",
    "Transfers and network activity": "Prenosi in dejavnost omrežja",
    "Word {number}": "Beseda {number}",
    "Reviewing request...": "Preverjanje zahteve…",
    "The wallet is checking this request before it asks for your approval.":
      "Denarnica preverja to zahtevo, preden vas prosi za odobritev.",
  },
  "sr-RS": {
    Activity: "Историја",
    Appearance: "Изглед",
    "Back up": "Направи резервну копију",
    "Backup password": "Лозинка резервне копије",
    "Backup verified. Your wallet is ready to save on this device.":
      "Копија је проверена. Новчаник можете сачувати на овом уређају.",
    "Cancel setup": "Откажи подешавање",
    "Check payment status": "Провери статус плаћања",
    "Checking recipient and fee…": "Провера примаоца и накнаде…",
    "Choose the server used to connect your wallet to the network.":
      "Изаберите сервер за повезивање новчаника са мрежом.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Изаберите где ћете сачувати датотеку. Изгубљена лозинка резервне копије се не може повратити.",
    "Confirm and send": "Потврди и пошаљи",
    "Confirm password": "Потврди лозинку",
    "Copied.": "Копирано.",
    "Copy asset ID": "Копирај ID средства",
    "Copy failed. Try again.": "Копирање није успело. Покушајте поново.",
    "Copy transaction ID": "Копирај ID трансакције",
    Dark: "Тамно",
    "Edit payment": "Измени плаћање",
    Execution: "Извршавање",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Датотека је сачувана. Поново је отворите и унесите лозинку да проверите копију.",
    Finish: "Заврши",
    Light: "Светло",
    "Load more assets": "Учитај још средстава",
    "Loading activity…": "Учитавање историје…",
    "Loading transaction details…": "Учитавање детаља трансакције…",
    "Maximum network fee": "Максимална мрежна накнада",
    "Maximum total debit": "Максимално укупно задужење",
    "Network activity": "Активност мреже",
    "Network connection": "Мрежна веза",
    "Network fee": "Мрежна накнада",
    "Network fee updated": "Мрежна накнада је ажурирана",
    Next: "Следеће",
    "No activity yet. Your transfers will appear here.":
      "Још нема активности. Ваши преноси ће се појавити овде.",
    "No assets yet. Receive funds to get started.":
      "Још нема средстава. Примите средства да бисте почели.",
    "No holding": "Нема у поседу",
    "Open encrypted backup": "Отвори шифровану копију",
    "Page {page}": "Страна {page}",
    "Paste a wallet address or enter a registered alias.":
      "Налепите адресу новчаника или унесите регистровани псеудоним.",
    "Payment confirmation unavailable": "Потврда плаћања није доступна",
    "Payment rejected": "Плаћање је одбијено",
    "Payment review unavailable": "Преглед плаћања није доступан",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Статус плаћања се још потврђује. Поновна провера неће послати још једно плаћање.",
    "Payment submitted": "Плаћање је послато",
    "Please wait…": "Сачекајте…",
    Previous: "Претходно",
    "Protecting your wallet…": "Заштита новчаника…",
    "QR save failed.": "Чување QR кода није успело.",
    "QR saved.": "QR код је сачуван.",
    "Receive funds": "Прими средства",
    "Recent activity": "Недавна активност",
    "Recovery phrase is unavailable.": "Фраза за опоравак није доступна.",
    "Restore encrypted backup": "Врати шифровану копију",
    "Review again": "Прегледај поново",
    "Review payment": "Прегледај плаћање",
    "Review the updated maximum amounts before confirming again.":
      "Прегледајте ажуриране максималне износе пре поновне потврде.",
    "Review this payment again before sending.":
      "Поново прегледајте ово плаћање пре слања.",
    "Review this wallet before saving it on this device.":
      "Прегледајте новчаник пре чувања на овом уређају.",
    "Review timed out. Review this payment again.":
      "Време за преглед је истекло. Поново прегледајте плаћање.",
    "Save QR": "Сачувај QR код",
    "Save encrypted backup": "Сачувај шифровану копију",
    "Saving…": "Чување…",
    "Scan a wallet address QR.": "Скенирајте QR код адресе новчаника.",
    "Server address": "Адреса сервера",
    "Share this address with the sender. Make sure they use the same network.":
      "Поделите ову адресу са пошиљаоцем. Проверите да користи исту мрежу.",
    System: "Системски",
    "The server must match your selected network before you can send funds.":
      "Сервер мора одговарати изабраној мрежи да бисте могли да шаљете средства.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Ово су максимални износи које одобравате. Коначна накнада може бити нижа.",
    "This backup belongs to a different wallet.":
      "Ова копија припада другом новчанику.",
    "Transaction ID": "ID трансакције",
    "Transaction details": "Детаљи трансакције",
    "Transaction details unavailable.": "Детаљи трансакције нису доступни.",
    "Try again": "Покушај поново",
    "Unable to check the recipient and network fee.":
      "Није могуће проверити примаоца и мрежну накнаду.",
    "Unable to load activity.": "Није могуће учитати историју.",
    "Unable to open backup.": "Није могуће отворити копију.",
    "Unable to verify backup.": "Није могуће проверити копију.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Користите најмање 12 знакова. Размаци и налепљене лозинке су подржани.",
    "Verify backup": "Провери копију",
    "View all activity": "Прикажи целу историју",
    "View transaction details": "Прикажи детаље трансакције",
    "Waiting for confirmation": "Чекање потврде",
    "Wallet address QR code": "QR код адресе новчаника",
    "Your network fee and maximum total will appear before you send.":
      "Мрежна накнада и максималан укупан износ биће приказани пре слања.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Плаћање има референцу трансакције. Коначан статус још није доступан.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Није могуће откључати копију. Проверите лозинку и да ли је датотека неоштећена.",
    "A backup operation is still finishing. Please wait and try again.":
      "Операција резервне копије се још завршава. Сачекајте и покушајте поново.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Користите лозинку од најмање 12 знакова и највише 1024 UTF-8 бајта.",
    "Passwords do not match.": "Лозинке се не подударају.",
    "Wallet restoration is finishing. Please wait.":
      "Враћање новчаника се завршава. Сачекајте.",
    "Unlock the backup again before restoring this wallet.":
      "Поново откључајте копију пре враћања овог новчаника.",
    "The wallet network changed. Unlock the backup again.":
      "Мрежа новчаника је промењена. Поново откључајте копију.",
    "Backup preview timed out. Unlock the backup again.":
      "Преглед копије је истекао. Поново откључајте копију.",
    "The wallet or network changed. Review this payment again.":
      "Новчаник или мрежа су промењени. Поново прегледајте плаћање.",
    "Check pending transfers before preparing another payment.":
      "Проверите преносе на чекању пре припреме другог плаћања.",
    "Invalid holdings page.": "Неважећа страница поседованих средстава.",
    "Holdings changed while loading. Refresh your balances.":
      "Поседована средства су промењена током учитавања. Освежите стања.",
    "This wallet exceeds the supported holdings limit.":
      "Овај новчаник премашује подржано ограничење поседованих средстава.",
    "Rejection reason": "Разлог одбијања",
    "Block hash": "Хеш блока",
    "Check written backup": "Провери записану копију",
    "Choose a backup method and verify it before continuing.":
      "Изаберите начин резервног копирања и проверите копију пре наставка.",
    "Custom network": "Прилагођена мрежа",
    "Enter the requested words from your written backup.":
      "Унесите тражене речи из записане резервне копије.",
    "Show recovery words": "Прикажи речи за опоравак",
    "These words do not match. Check your written backup and try again.":
      "Речи се не подударају. Проверите записану копију и покушајте поново.",
    "Transfers and network activity": "Преноси и активност мреже",
    "Word {number}": "Реч {number}",
    "Reviewing request...": "Провера захтева…",
    "The wallet is checking this request before it asks for your approval.":
      "Новчаник проверава овај захтев пре него што затражи ваше одобрење.",
  },
  "tr-TR": {
    Activity: "Geçmiş",
    Appearance: "Görünüm",
    "Back up": "Yedekle",
    "Backup password": "Yedek parolası",
    "Backup verified. Your wallet is ready to save on this device.":
      "Yedek doğrulandı. Cüzdanınızı bu cihaza kaydedebilirsiniz.",
    "Cancel setup": "Kurulumu iptal et",
    "Check payment status": "Ödeme durumunu kontrol et",
    "Checking recipient and fee…": "Alıcı ve ücret kontrol ediliyor…",
    "Choose the server used to connect your wallet to the network.":
      "Cüzdanınızı ağa bağlayacak sunucuyu seçin.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Dosyanın kaydedileceği yeri seçin. Kaybolan yedek parolası kurtarılamaz.",
    "Confirm and send": "Onayla ve gönder",
    "Confirm password": "Parolayı onayla",
    "Copied.": "Kopyalandı.",
    "Copy asset ID": "Varlık kimliğini kopyala",
    "Copy failed. Try again.": "Kopyalanamadı. Tekrar deneyin.",
    "Copy transaction ID": "İşlem kimliğini kopyala",
    Dark: "Koyu",
    "Edit payment": "Ödemeyi düzenle",
    Execution: "Yürütme",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Dosya kaydedildi. Yedeği doğrulamak için dosyayı yeniden açıp parolasını girin.",
    Finish: "Bitir",
    Light: "Açık",
    "Load more assets": "Daha fazla varlık yükle",
    "Loading activity…": "Geçmiş yükleniyor…",
    "Loading transaction details…": "İşlem ayrıntıları yükleniyor…",
    "Maximum network fee": "En yüksek ağ ücreti",
    "Maximum total debit": "En yüksek toplam kesinti",
    "Network activity": "Ağ etkinliği",
    "Network connection": "Ağ bağlantısı",
    "Network fee": "Ağ ücreti",
    "Network fee updated": "Ağ ücreti güncellendi",
    Next: "İleri",
    "No activity yet. Your transfers will appear here.":
      "Henüz etkinlik yok. Transferleriniz burada görünecek.",
    "No assets yet. Receive funds to get started.":
      "Henüz varlık yok. Başlamak için para alın.",
    "No holding": "Bakiye yok",
    "Open encrypted backup": "Şifrelenmiş yedeği aç",
    "Page {page}": "Sayfa {page}",
    "Paste a wallet address or enter a registered alias.":
      "Bir cüzdan adresi yapıştırın veya kayıtlı bir takma ad girin.",
    "Payment confirmation unavailable": "Ödeme onayı alınamıyor",
    "Payment rejected": "Ödeme reddedildi",
    "Payment review unavailable": "Ödeme incelenemiyor",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Ödeme durumu hâlâ doğrulanıyor. Tekrar kontrol etmek yeni bir ödeme göndermez.",
    "Payment submitted": "Ödeme gönderildi",
    "Please wait…": "Lütfen bekleyin…",
    Previous: "Geri",
    "Protecting your wallet…": "Cüzdanınız korunuyor…",
    "QR save failed.": "QR kodu kaydedilemedi.",
    "QR saved.": "QR kodu kaydedildi.",
    "Receive funds": "Para al",
    "Recent activity": "Son etkinlik",
    "Recovery phrase is unavailable.": "Kurtarma ifadesi kullanılamıyor.",
    "Restore encrypted backup": "Şifrelenmiş yedeği geri yükle",
    "Review again": "Tekrar incele",
    "Review payment": "Ödemeyi incele",
    "Review the updated maximum amounts before confirming again.":
      "Yeniden onaylamadan önce güncellenen en yüksek tutarları inceleyin.",
    "Review this payment again before sending.":
      "Göndermeden önce bu ödemeyi tekrar inceleyin.",
    "Review this wallet before saving it on this device.":
      "Bu cihaza kaydetmeden önce cüzdanı inceleyin.",
    "Review timed out. Review this payment again.":
      "İnceleme süresi doldu. Ödemeyi tekrar inceleyin.",
    "Save QR": "QR kodunu kaydet",
    "Save encrypted backup": "Şifrelenmiş yedeği kaydet",
    "Saving…": "Kaydediliyor…",
    "Scan a wallet address QR.": "Bir cüzdan adresinin QR kodunu tarayın.",
    "Server address": "Sunucu adresi",
    "Share this address with the sender. Make sure they use the same network.":
      "Bu adresi göndericiyle paylaşın. Aynı ağı kullandığından emin olun.",
    System: "Sistem",
    "The server must match your selected network before you can send funds.":
      "Para gönderebilmeniz için sunucu seçtiğiniz ağla eşleşmelidir.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Bunlar izin verdiğiniz en yüksek tutarlardır. Son ücret daha düşük olabilir.",
    "This backup belongs to a different wallet.":
      "Bu yedek başka bir cüzdana ait.",
    "Transaction ID": "İşlem kimliği",
    "Transaction details": "İşlem ayrıntıları",
    "Transaction details unavailable.": "İşlem ayrıntıları kullanılamıyor.",
    "Try again": "Tekrar dene",
    "Unable to check the recipient and network fee.":
      "Alıcı ve ağ ücreti kontrol edilemiyor.",
    "Unable to load activity.": "Geçmiş yüklenemiyor.",
    "Unable to open backup.": "Yedek açılamıyor.",
    "Unable to verify backup.": "Yedek doğrulanamıyor.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "En az 12 karakter kullanın. Boşluklar ve yapıştırılan parolalar desteklenir.",
    "Verify backup": "Yedeği doğrula",
    "View all activity": "Tüm etkinliği göster",
    "View transaction details": "İşlem ayrıntılarını göster",
    "Waiting for confirmation": "Onay bekleniyor",
    "Wallet address QR code": "Cüzdan adresi QR kodu",
    "Your network fee and maximum total will appear before you send.":
      "Ağ ücreti ve en yüksek toplam tutar göndermeden önce gösterilir.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Ödemenizin bir işlem referansı var. Son durumu henüz kullanılamıyor.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Bu yedeğin kilidi açılamıyor. Parolayı ve dosyanın sağlam olduğunu kontrol edin.",
    "A backup operation is still finishing. Please wait and try again.":
      "Bir yedekleme işlemi hâlâ tamamlanıyor. Lütfen bekleyip tekrar deneyin.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "En az 12 karakter ve en fazla 1024 UTF-8 baytı içeren bir parola kullanın.",
    "Passwords do not match.": "Parolalar eşleşmiyor.",
    "Wallet restoration is finishing. Please wait.":
      "Cüzdan geri yüklemesi tamamlanıyor. Lütfen bekleyin.",
    "Unlock the backup again before restoring this wallet.":
      "Cüzdanı geri yüklemeden önce yedeğin kilidini tekrar açın.",
    "The wallet network changed. Unlock the backup again.":
      "Cüzdan ağı değişti. Yedeğin kilidini tekrar açın.",
    "Backup preview timed out. Unlock the backup again.":
      "Yedek önizlemesinin süresi doldu. Yedeğin kilidini tekrar açın.",
    "The wallet or network changed. Review this payment again.":
      "Cüzdan veya ağ değişti. Bu ödemeyi tekrar inceleyin.",
    "Check pending transfers before preparing another payment.":
      "Başka bir ödeme hazırlamadan önce bekleyen transferleri kontrol edin.",
    "Invalid holdings page.": "Geçersiz varlık sayfası.",
    "Holdings changed while loading. Refresh your balances.":
      "Varlıklar yükleme sırasında değişti. Bakiyelerinizi yenileyin.",
    "This wallet exceeds the supported holdings limit.":
      "Bu cüzdan desteklenen varlık sayısı sınırını aşıyor.",
    "Rejection reason": "Ret nedeni",
    "Block hash": "Blok özeti",
    "Check written backup": "Yazılı yedeği kontrol et",
    "Choose a backup method and verify it before continuing.":
      "Bir yedekleme yöntemi seçin ve devam etmeden önce doğrulayın.",
    "Custom network": "Özel ağ",
    "Enter the requested words from your written backup.":
      "Yazılı yedeğinizden istenen kelimeleri girin.",
    "Show recovery words": "Kurtarma kelimelerini göster",
    "These words do not match. Check your written backup and try again.":
      "Kelimeler eşleşmiyor. Yazılı yedeğinizi kontrol edip tekrar deneyin.",
    "Transfers and network activity": "Transferler ve ağ etkinliği",
    "Word {number}": "{number}. kelime",
    "Reviewing request...": "İstek inceleniyor…",
    "The wallet is checking this request before it asks for your approval.":
      "Cüzdan, onayınızı istemeden önce bu isteği kontrol ediyor.",
  },
  "uk-UA": {
    Activity: "Історія",
    Appearance: "Оформлення",
    "Back up": "Створити копію",
    "Backup password": "Пароль резервної копії",
    "Backup verified. Your wallet is ready to save on this device.":
      "Копію перевірено. Гаманець можна зберегти на цьому пристрої.",
    "Cancel setup": "Скасувати налаштування",
    "Check payment status": "Перевірити стан платежу",
    "Checking recipient and fee…": "Перевірка одержувача та комісії…",
    "Choose the server used to connect your wallet to the network.":
      "Виберіть сервер для підключення гаманця до мережі.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Виберіть місце збереження файлу. Втрачений пароль резервної копії неможливо відновити.",
    "Confirm and send": "Підтвердити й надіслати",
    "Confirm password": "Підтвердьте пароль",
    "Copied.": "Скопійовано.",
    "Copy asset ID": "Скопіювати ID активу",
    "Copy failed. Try again.": "Не вдалося скопіювати. Спробуйте ще раз.",
    "Copy transaction ID": "Скопіювати ID транзакції",
    Dark: "Темне",
    "Edit payment": "Редагувати платіж",
    Execution: "Виконання",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Файл збережено. Відкрийте його знову та введіть пароль для перевірки резервної копії.",
    Finish: "Готово",
    Light: "Світле",
    "Load more assets": "Завантажити більше активів",
    "Loading activity…": "Завантаження історії…",
    "Loading transaction details…": "Завантаження відомостей про транзакцію…",
    "Maximum network fee": "Максимальна комісія мережі",
    "Maximum total debit": "Максимальна сума списання",
    "Network activity": "Активність мережі",
    "Network connection": "Підключення до мережі",
    "Network fee": "Комісія мережі",
    "Network fee updated": "Комісію мережі оновлено",
    Next: "Далі",
    "No activity yet. Your transfers will appear here.":
      "Історія поки порожня. Тут з’являться ваші перекази.",
    "No assets yet. Receive funds to get started.":
      "Активів поки немає. Отримайте кошти, щоб почати.",
    "No holding": "Немає у власності",
    "Open encrypted backup": "Відкрити зашифровану копію",
    "Page {page}": "Сторінка {page}",
    "Paste a wallet address or enter a registered alias.":
      "Вставте адресу гаманця або введіть зареєстрований псевдонім.",
    "Payment confirmation unavailable": "Підтвердження платежу недоступне",
    "Payment rejected": "Платіж відхилено",
    "Payment review unavailable": "Перевірка платежу недоступна",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Стан платежу ще підтверджується. Повторна перевірка не надішле ще один платіж.",
    "Payment submitted": "Платіж надіслано",
    "Please wait…": "Зачекайте…",
    Previous: "Назад",
    "Protecting your wallet…": "Захист гаманця…",
    "QR save failed.": "Не вдалося зберегти QR-код.",
    "QR saved.": "QR-код збережено.",
    "Receive funds": "Отримати кошти",
    "Recent activity": "Останні операції",
    "Recovery phrase is unavailable.": "Фраза відновлення недоступна.",
    "Restore encrypted backup": "Відновити із зашифрованої копії",
    "Review again": "Перевірити ще раз",
    "Review payment": "Перевірити платіж",
    "Review the updated maximum amounts before confirming again.":
      "Перевірте оновлені максимальні суми, перш ніж підтвердити знову.",
    "Review this payment again before sending.":
      "Перевірте цей платіж ще раз перед надсиланням.",
    "Review this wallet before saving it on this device.":
      "Перевірте гаманець перед збереженням на цьому пристрої.",
    "Review timed out. Review this payment again.":
      "Термін перевірки минув. Перевірте платіж ще раз.",
    "Save QR": "Зберегти QR-код",
    "Save encrypted backup": "Зберегти зашифровану копію",
    "Saving…": "Збереження…",
    "Scan a wallet address QR.": "Відскануйте QR-код адреси гаманця.",
    "Server address": "Адреса сервера",
    "Share this address with the sender. Make sure they use the same network.":
      "Поділіться адресою з відправником. Переконайтеся, що він використовує ту саму мережу.",
    System: "Як у системі",
    "The server must match your selected network before you can send funds.":
      "Для надсилання коштів сервер має відповідати вибраній мережі.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Це максимальні суми, які ви дозволяєте списати. Остаточна комісія може бути нижчою.",
    "This backup belongs to a different wallet.":
      "Ця копія належить іншому гаманцю.",
    "Transaction ID": "ID транзакції",
    "Transaction details": "Відомості про транзакцію",
    "Transaction details unavailable.": "Відомості про транзакцію недоступні.",
    "Try again": "Повторити",
    "Unable to check the recipient and network fee.":
      "Не вдалося перевірити одержувача та комісію мережі.",
    "Unable to load activity.": "Не вдалося завантажити історію.",
    "Unable to open backup.": "Не вдалося відкрити резервну копію.",
    "Unable to verify backup.": "Не вдалося перевірити резервну копію.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Використовуйте щонайменше 12 символів. Пробіли та вставлення паролів підтримуються.",
    "Verify backup": "Перевірити копію",
    "View all activity": "Уся історія",
    "View transaction details": "Переглянути відомості про транзакцію",
    "Waiting for confirmation": "Очікування підтвердження",
    "Wallet address QR code": "QR-код адреси гаманця",
    "Your network fee and maximum total will appear before you send.":
      "Комісію мережі та максимальну загальну суму буде показано перед надсиланням.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Платіж має ідентифікатор транзакції. Остаточний стан ще недоступний.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Не вдалося розблокувати копію. Перевірте пароль і цілісність файлу.",
    "A backup operation is still finishing. Please wait and try again.":
      "Операція резервного копіювання ще завершується. Зачекайте та спробуйте знову.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Використовуйте пароль довжиною щонайменше 12 символів і щонайбільше 1024 байти в UTF-8.",
    "Passwords do not match.": "Паролі не збігаються.",
    "Wallet restoration is finishing. Please wait.":
      "Відновлення гаманця завершується. Зачекайте.",
    "Unlock the backup again before restoring this wallet.":
      "Розблокуйте копію ще раз перед відновленням гаманця.",
    "The wallet network changed. Unlock the backup again.":
      "Мережа гаманця змінилася. Розблокуйте копію ще раз.",
    "Backup preview timed out. Unlock the backup again.":
      "Термін попереднього перегляду минув. Розблокуйте копію ще раз.",
    "The wallet or network changed. Review this payment again.":
      "Гаманець або мережа змінилися. Перевірте цей платіж ще раз.",
    "Check pending transfers before preparing another payment.":
      "Перевірте перекази в очікуванні перед підготовкою нового платежу.",
    "Invalid holdings page.": "Недійсна сторінка активів.",
    "Holdings changed while loading. Refresh your balances.":
      "Склад активів змінився під час завантаження. Оновіть баланси.",
    "This wallet exceeds the supported holdings limit.":
      "Кількість активів у цьому гаманці перевищує підтримувану межу.",
    "Rejection reason": "Причина відхилення",
    "Block hash": "Хеш блоку",
    "Check written backup": "Перевірити записану копію",
    "Choose a backup method and verify it before continuing.":
      "Виберіть спосіб резервного копіювання та перевірте копію перед продовженням.",
    "Custom network": "Власна мережа",
    "Enter the requested words from your written backup.":
      "Введіть запитані слова із записаної резервної копії.",
    "Show recovery words": "Показати слова відновлення",
    "These words do not match. Check your written backup and try again.":
      "Слова не збігаються. Перевірте записану копію та спробуйте ще раз.",
    "Transfers and network activity": "Перекази та активність мережі",
    "Word {number}": "Слово {number}",
    "Reviewing request...": "Перевірка запиту…",
    "The wallet is checking this request before it asks for your approval.":
      "Гаманець перевіряє цей запит, перш ніж попросити ваше підтвердження.",
  },
  "ur-PK": {
    Activity: "تاریخچہ",
    Appearance: "ظاہری شکل",
    "Back up": "بیک اپ بنائیں",
    "Backup password": "بیک اپ پاس ورڈ",
    "Backup verified. Your wallet is ready to save on this device.":
      "بیک اپ کی تصدیق ہو گئی۔ والیٹ اس آلے پر محفوظ کرنے کے لیے تیار ہے۔",
    "Cancel setup": "سیٹ اپ منسوخ کریں",
    "Check payment status": "ادائیگی کی حیثیت جانچیں",
    "Checking recipient and fee…": "وصول کنندہ اور فیس کی جانچ ہو رہی ہے…",
    "Choose the server used to connect your wallet to the network.":
      "والیٹ کو نیٹ ورک سے جوڑنے والا سرور منتخب کریں۔",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "فائل محفوظ کرنے کی جگہ منتخب کریں۔ کھویا ہوا بیک اپ پاس ورڈ بازیاب نہیں کیا جا سکتا۔",
    "Confirm and send": "تصدیق کریں اور بھیجیں",
    "Confirm password": "پاس ورڈ کی تصدیق کریں",
    "Copied.": "کاپی ہو گیا۔",
    "Copy asset ID": "اثاثے کی ID کاپی کریں",
    "Copy failed. Try again.": "کاپی نہیں ہو سکا۔ دوبارہ کوشش کریں۔",
    "Copy transaction ID": "لین دین کی ID کاپی کریں",
    Dark: "گہرا",
    "Edit payment": "ادائیگی میں ترمیم کریں",
    Execution: "عمل درآمد",
    "File saved. Reopen it and enter its password to verify your backup.":
      "فائل محفوظ ہو گئی۔ بیک اپ کی تصدیق کے لیے اسے دوبارہ کھولیں اور پاس ورڈ درج کریں۔",
    Finish: "مکمل کریں",
    Light: "ہلکا",
    "Load more assets": "مزید اثاثے لوڈ کریں",
    "Loading activity…": "تاریخچہ لوڈ ہو رہا ہے…",
    "Loading transaction details…": "لین دین کی تفصیلات لوڈ ہو رہی ہیں…",
    "Maximum network fee": "زیادہ سے زیادہ نیٹ ورک فیس",
    "Maximum total debit": "زیادہ سے زیادہ کل کٹوتی",
    "Network activity": "نیٹ ورک کی سرگرمی",
    "Network connection": "نیٹ ورک کنکشن",
    "Network fee": "نیٹ ورک فیس",
    "Network fee updated": "نیٹ ورک فیس اپ ڈیٹ ہو گئی",
    Next: "اگلا",
    "No activity yet. Your transfers will appear here.":
      "ابھی کوئی سرگرمی نہیں۔ آپ کی منتقلیاں یہاں نظر آئیں گی۔",
    "No assets yet. Receive funds to get started.":
      "ابھی کوئی اثاثہ نہیں۔ شروع کرنے کے لیے رقم وصول کریں۔",
    "No holding": "کوئی ملکیت نہیں",
    "Open encrypted backup": "خفیہ کردہ بیک اپ کھولیں",
    "Page {page}": "صفحہ {page}",
    "Paste a wallet address or enter a registered alias.":
      "والیٹ کا پتہ پیسٹ کریں یا رجسٹر شدہ عرف درج کریں۔",
    "Payment confirmation unavailable": "ادائیگی کی تصدیق دستیاب نہیں",
    "Payment rejected": "ادائیگی مسترد ہو گئی",
    "Payment review unavailable": "ادائیگی کا جائزہ دستیاب نہیں",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "ادائیگی کی حیثیت کی تصدیق جاری ہے۔ دوبارہ جانچنے سے دوسری ادائیگی نہیں بھیجی جائے گی۔",
    "Payment submitted": "ادائیگی بھیج دی گئی",
    "Please wait…": "براہ کرم انتظار کریں…",
    Previous: "پچھلا",
    "Protecting your wallet…": "والیٹ کو محفوظ کیا جا رہا ہے…",
    "QR save failed.": "QR محفوظ نہیں ہو سکا۔",
    "QR saved.": "QR محفوظ ہو گیا۔",
    "Receive funds": "رقم وصول کریں",
    "Recent activity": "حالیہ سرگرمی",
    "Recovery phrase is unavailable.": "بازیابی کا فقرہ دستیاب نہیں۔",
    "Restore encrypted backup": "خفیہ کردہ بیک اپ بحال کریں",
    "Review again": "دوبارہ جائزہ لیں",
    "Review payment": "ادائیگی کا جائزہ لیں",
    "Review the updated maximum amounts before confirming again.":
      "دوبارہ تصدیق کرنے سے پہلے اپ ڈیٹ شدہ زیادہ سے زیادہ رقوم کا جائزہ لیں۔",
    "Review this payment again before sending.":
      "بھیجنے سے پہلے اس ادائیگی کا دوبارہ جائزہ لیں۔",
    "Review this wallet before saving it on this device.":
      "اس آلے پر محفوظ کرنے سے پہلے والیٹ کا جائزہ لیں۔",
    "Review timed out. Review this payment again.":
      "جائزے کا وقت ختم ہو گیا۔ ادائیگی کا دوبارہ جائزہ لیں۔",
    "Save QR": "QR محفوظ کریں",
    "Save encrypted backup": "خفیہ کردہ بیک اپ محفوظ کریں",
    "Saving…": "محفوظ کیا جا رہا ہے…",
    "Scan a wallet address QR.": "والیٹ کے پتے کا QR اسکین کریں۔",
    "Server address": "سرور کا پتہ",
    "Share this address with the sender. Make sure they use the same network.":
      "یہ پتہ بھیجنے والے کو دیں۔ یقینی بنائیں کہ وہ وہی نیٹ ورک استعمال کرے۔",
    System: "سسٹم کے مطابق",
    "The server must match your selected network before you can send funds.":
      "رقم بھیجنے سے پہلے سرور کا منتخب نیٹ ورک سے ملنا ضروری ہے۔",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "یہ وہ زیادہ سے زیادہ رقوم ہیں جن کی آپ اجازت دیتے ہیں۔ حتمی فیس کم ہو سکتی ہے۔",
    "This backup belongs to a different wallet.":
      "یہ بیک اپ کسی دوسرے والیٹ کا ہے۔",
    "Transaction ID": "لین دین کی ID",
    "Transaction details": "لین دین کی تفصیلات",
    "Transaction details unavailable.": "لین دین کی تفصیلات دستیاب نہیں۔",
    "Try again": "دوبارہ کوشش کریں",
    "Unable to check the recipient and network fee.":
      "وصول کنندہ اور نیٹ ورک فیس کی جانچ نہیں ہو سکتی۔",
    "Unable to load activity.": "تاریخچہ لوڈ نہیں ہو سکتا۔",
    "Unable to open backup.": "بیک اپ نہیں کھل سکتا۔",
    "Unable to verify backup.": "بیک اپ کی تصدیق نہیں ہو سکتی۔",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "کم از کم 12 حروف استعمال کریں۔ خالی جگہیں اور پیسٹ کیے گئے پاس ورڈ قابل قبول ہیں۔",
    "Verify backup": "بیک اپ کی تصدیق کریں",
    "View all activity": "تمام سرگرمی دیکھیں",
    "View transaction details": "لین دین کی تفصیلات دیکھیں",
    "Waiting for confirmation": "تصدیق کا انتظار",
    "Wallet address QR code": "والیٹ کے پتے کا QR کوڈ",
    "Your network fee and maximum total will appear before you send.":
      "بھیجنے سے پہلے نیٹ ورک فیس اور زیادہ سے زیادہ کل رقم دکھائی جائے گی۔",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "آپ کی ادائیگی کا لین دین حوالہ موجود ہے۔ حتمی حیثیت ابھی دستیاب نہیں۔",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "یہ بیک اپ ان لاک نہیں ہو سکتا۔ پاس ورڈ اور فائل کی سالمیت جانچیں۔",
    "A backup operation is still finishing. Please wait and try again.":
      "بیک اپ کا عمل ابھی مکمل ہو رہا ہے۔ انتظار کریں اور دوبارہ کوشش کریں۔",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "کم از کم 12 حروف اور زیادہ سے زیادہ 1024 UTF-8 بائٹس کا پاس ورڈ استعمال کریں۔",
    "Passwords do not match.": "پاس ورڈ یکساں نہیں ہیں۔",
    "Wallet restoration is finishing. Please wait.":
      "والیٹ کی بحالی مکمل ہو رہی ہے۔ براہ کرم انتظار کریں۔",
    "Unlock the backup again before restoring this wallet.":
      "اس والیٹ کو بحال کرنے سے پہلے بیک اپ دوبارہ ان لاک کریں۔",
    "The wallet network changed. Unlock the backup again.":
      "والیٹ کا نیٹ ورک بدل گیا۔ بیک اپ دوبارہ ان لاک کریں۔",
    "Backup preview timed out. Unlock the backup again.":
      "بیک اپ پیش نظارے کا وقت ختم ہو گیا۔ اسے دوبارہ ان لاک کریں۔",
    "The wallet or network changed. Review this payment again.":
      "والیٹ یا نیٹ ورک بدل گیا۔ ادائیگی کا دوبارہ جائزہ لیں۔",
    "Check pending transfers before preparing another payment.":
      "دوسری ادائیگی تیار کرنے سے پہلے زیر التوا منتقلیاں جانچیں۔",
    "Invalid holdings page.": "ملکیت کا صفحہ درست نہیں۔",
    "Holdings changed while loading. Refresh your balances.":
      "لوڈ ہونے کے دوران ملکیت بدل گئی۔ بیلنس تازہ کریں۔",
    "This wallet exceeds the supported holdings limit.":
      "اس والیٹ کی ملکیت معاون حد سے زیادہ ہے۔",
    "Rejection reason": "مسترد ہونے کی وجہ",
    "Block hash": "بلاک ہیش",
    "Check written backup": "تحریری بیک اپ جانچیں",
    "Choose a backup method and verify it before continuing.":
      "بیک اپ کا طریقہ منتخب کریں اور آگے بڑھنے سے پہلے تصدیق کریں۔",
    "Custom network": "حسب ضرورت نیٹ ورک",
    "Enter the requested words from your written backup.":
      "اپنے تحریری بیک اپ سے مطلوبہ الفاظ درج کریں۔",
    "Show recovery words": "بازیابی کے الفاظ دکھائیں",
    "These words do not match. Check your written backup and try again.":
      "الفاظ یکساں نہیں۔ تحریری بیک اپ جانچیں اور دوبارہ کوشش کریں۔",
    "Transfers and network activity": "منتقلیاں اور نیٹ ورک سرگرمی",
    "Word {number}": "لفظ {number}",
    "Reviewing request...": "درخواست کا جائزہ لیا جا رہا ہے…",
    "The wallet is checking this request before it asks for your approval.":
      "آپ کی منظوری مانگنے سے پہلے والیٹ اس درخواست کی جانچ کر رہا ہے۔",
  },
  "vi-VN": {
    Activity: "Lịch sử giao dịch",
    Appearance: "Giao diện",
    "Back up": "Sao lưu",
    "Backup password": "Mật khẩu bản sao lưu",
    "Backup verified. Your wallet is ready to save on this device.":
      "Đã xác minh bản sao lưu. Bạn có thể lưu ví trên thiết bị này.",
    "Cancel setup": "Hủy thiết lập",
    "Check payment status": "Kiểm tra trạng thái thanh toán",
    "Checking recipient and fee…": "Đang kiểm tra người nhận và phí…",
    "Choose the server used to connect your wallet to the network.":
      "Chọn máy chủ dùng để kết nối ví với mạng.",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "Chọn nơi lưu tệp. Không thể khôi phục mật khẩu sao lưu nếu bị mất.",
    "Confirm and send": "Xác nhận và gửi",
    "Confirm password": "Xác nhận mật khẩu",
    "Copied.": "Đã sao chép.",
    "Copy asset ID": "Sao chép ID tài sản",
    "Copy failed. Try again.": "Sao chép thất bại. Hãy thử lại.",
    "Copy transaction ID": "Sao chép ID giao dịch",
    Dark: "Tối",
    "Edit payment": "Sửa thanh toán",
    Execution: "Thực thi",
    "File saved. Reopen it and enter its password to verify your backup.":
      "Đã lưu tệp. Hãy mở lại và nhập mật khẩu để xác minh bản sao lưu.",
    Finish: "Hoàn tất",
    Light: "Sáng",
    "Load more assets": "Tải thêm tài sản",
    "Loading activity…": "Đang tải lịch sử giao dịch…",
    "Loading transaction details…": "Đang tải chi tiết giao dịch…",
    "Maximum network fee": "Phí mạng tối đa",
    "Maximum total debit": "Tổng khấu trừ tối đa",
    "Network activity": "Hoạt động mạng",
    "Network connection": "Kết nối mạng",
    "Network fee": "Phí mạng",
    "Network fee updated": "Phí mạng đã cập nhật",
    Next: "Tiếp theo",
    "No activity yet. Your transfers will appear here.":
      "Chưa có giao dịch. Các khoản chuyển sẽ xuất hiện tại đây.",
    "No assets yet. Receive funds to get started.":
      "Chưa có tài sản. Hãy nhận tiền để bắt đầu.",
    "No holding": "Chưa nắm giữ",
    "Open encrypted backup": "Mở bản sao lưu mã hóa",
    "Page {page}": "Trang {page}",
    "Paste a wallet address or enter a registered alias.":
      "Dán địa chỉ ví hoặc nhập bí danh đã đăng ký.",
    "Payment confirmation unavailable": "Không thể xác nhận thanh toán",
    "Payment rejected": "Thanh toán bị từ chối",
    "Payment review unavailable": "Không thể xem lại thanh toán",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "Trạng thái thanh toán đang được xác nhận. Kiểm tra lại sẽ không gửi thêm thanh toán.",
    "Payment submitted": "Đã gửi thanh toán",
    "Please wait…": "Vui lòng chờ…",
    Previous: "Trước",
    "Protecting your wallet…": "Đang bảo vệ ví…",
    "QR save failed.": "Lưu mã QR thất bại.",
    "QR saved.": "Đã lưu mã QR.",
    "Receive funds": "Nhận tiền",
    "Recent activity": "Giao dịch gần đây",
    "Recovery phrase is unavailable.": "Không có cụm từ khôi phục.",
    "Restore encrypted backup": "Khôi phục bản sao lưu mã hóa",
    "Review again": "Xem lại",
    "Review payment": "Xem lại thanh toán",
    "Review the updated maximum amounts before confirming again.":
      "Xem lại các mức tối đa đã cập nhật trước khi xác nhận lần nữa.",
    "Review this payment again before sending.":
      "Xem lại khoản thanh toán này trước khi gửi.",
    "Review this wallet before saving it on this device.":
      "Kiểm tra ví này trước khi lưu trên thiết bị.",
    "Review timed out. Review this payment again.":
      "Đã hết thời gian xem lại. Hãy xem lại khoản thanh toán này.",
    "Save QR": "Lưu mã QR",
    "Save encrypted backup": "Lưu bản sao lưu mã hóa",
    "Saving…": "Đang lưu…",
    "Scan a wallet address QR.": "Quét mã QR địa chỉ ví.",
    "Server address": "Địa chỉ máy chủ",
    "Share this address with the sender. Make sure they use the same network.":
      "Chia sẻ địa chỉ này với người gửi. Đảm bảo họ dùng cùng mạng.",
    System: "Theo hệ thống",
    "The server must match your selected network before you can send funds.":
      "Máy chủ phải khớp với mạng đã chọn thì bạn mới có thể gửi tiền.",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "Đây là các mức tối đa bạn cho phép. Phí cuối cùng có thể thấp hơn.",
    "This backup belongs to a different wallet.":
      "Bản sao lưu này thuộc về ví khác.",
    "Transaction ID": "ID giao dịch",
    "Transaction details": "Chi tiết giao dịch",
    "Transaction details unavailable.": "Không có chi tiết giao dịch.",
    "Try again": "Thử lại",
    "Unable to check the recipient and network fee.":
      "Không thể kiểm tra người nhận và phí mạng.",
    "Unable to load activity.": "Không thể tải lịch sử giao dịch.",
    "Unable to open backup.": "Không thể mở bản sao lưu.",
    "Unable to verify backup.": "Không thể xác minh bản sao lưu.",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "Dùng ít nhất 12 ký tự. Có thể dùng dấu cách và dán mật khẩu.",
    "Verify backup": "Xác minh bản sao lưu",
    "View all activity": "Xem tất cả giao dịch",
    "View transaction details": "Xem chi tiết giao dịch",
    "Waiting for confirmation": "Đang chờ xác nhận",
    "Wallet address QR code": "Mã QR địa chỉ ví",
    "Your network fee and maximum total will appear before you send.":
      "Phí mạng và tổng tối đa sẽ hiển thị trước khi bạn gửi.",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "Khoản thanh toán đã có mã giao dịch. Trạng thái cuối cùng chưa có.",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "Không thể mở khóa bản sao lưu. Kiểm tra mật khẩu và đảm bảo tệp còn nguyên vẹn.",
    "A backup operation is still finishing. Please wait and try again.":
      "Thao tác sao lưu vẫn đang hoàn tất. Vui lòng chờ rồi thử lại.",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "Dùng mật khẩu có ít nhất 12 ký tự và không quá 1024 byte UTF-8.",
    "Passwords do not match.": "Mật khẩu không khớp.",
    "Wallet restoration is finishing. Please wait.":
      "Đang hoàn tất khôi phục ví. Vui lòng chờ.",
    "Unlock the backup again before restoring this wallet.":
      "Mở khóa lại bản sao lưu trước khi khôi phục ví này.",
    "The wallet network changed. Unlock the backup again.":
      "Mạng của ví đã thay đổi. Hãy mở khóa lại bản sao lưu.",
    "Backup preview timed out. Unlock the backup again.":
      "Bản xem trước đã hết hạn. Hãy mở khóa lại bản sao lưu.",
    "The wallet or network changed. Review this payment again.":
      "Ví hoặc mạng đã thay đổi. Hãy xem lại khoản thanh toán này.",
    "Check pending transfers before preparing another payment.":
      "Kiểm tra các khoản chuyển đang chờ trước khi chuẩn bị khoản thanh toán khác.",
    "Invalid holdings page.": "Trang tài sản nắm giữ không hợp lệ.",
    "Holdings changed while loading. Refresh your balances.":
      "Tài sản nắm giữ đã thay đổi trong khi tải. Hãy làm mới số dư.",
    "This wallet exceeds the supported holdings limit.":
      "Số tài sản nắm giữ của ví này vượt giới hạn được hỗ trợ.",
    "Rejection reason": "Lý do từ chối",
    "Block hash": "Mã băm khối",
    "Check written backup": "Kiểm tra bản sao lưu đã ghi",
    "Choose a backup method and verify it before continuing.":
      "Chọn cách sao lưu và xác minh trước khi tiếp tục.",
    "Custom network": "Mạng tùy chỉnh",
    "Enter the requested words from your written backup.":
      "Nhập các từ được yêu cầu từ bản sao lưu đã ghi.",
    "Show recovery words": "Hiện các từ khôi phục",
    "These words do not match. Check your written backup and try again.":
      "Các từ không khớp. Kiểm tra bản sao lưu đã ghi và thử lại.",
    "Transfers and network activity": "Chuyển tiền và hoạt động mạng",
    "Word {number}": "Từ thứ {number}",
    "Reviewing request...": "Đang xem xét yêu cầu…",
    "The wallet is checking this request before it asks for your approval.":
      "Ví đang kiểm tra yêu cầu này trước khi xin bạn phê duyệt.",
  },
  "zh-CN": {
    Activity: "交易记录",
    Appearance: "外观",
    "Back up": "备份",
    "Backup password": "备份密码",
    "Backup verified. Your wallet is ready to save on this device.":
      "备份已验证。可以将钱包保存在此设备上。",
    "Cancel setup": "取消设置",
    "Check payment status": "查看付款状态",
    "Checking recipient and fee…": "正在核查收款方和手续费…",
    "Choose the server used to connect your wallet to the network.":
      "选择用于将钱包连接到网络的服务器。",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "选择文件保存位置。备份密码丢失后无法找回。",
    "Confirm and send": "确认并付款",
    "Confirm password": "确认密码",
    "Copied.": "已复制。",
    "Copy asset ID": "复制资产ID",
    "Copy failed. Try again.": "复制失败，请重试。",
    "Copy transaction ID": "复制交易ID",
    Dark: "深色",
    "Edit payment": "编辑付款",
    Execution: "执行",
    "File saved. Reopen it and enter its password to verify your backup.":
      "文件已保存。请重新打开并输入密码，以验证备份。",
    Finish: "完成",
    Light: "浅色",
    "Load more assets": "加载更多资产",
    "Loading activity…": "正在加载交易记录…",
    "Loading transaction details…": "正在加载交易详情…",
    "Maximum network fee": "网络手续费上限",
    "Maximum total debit": "扣款总额上限",
    "Network activity": "网络活动",
    "Network connection": "网络连接",
    "Network fee": "网络手续费",
    "Network fee updated": "网络手续费已更新",
    Next: "下一步",
    "No activity yet. Your transfers will appear here.":
      "暂无交易记录。您的转账将在此显示。",
    "No assets yet. Receive funds to get started.":
      "暂无资产。收款后即可开始使用。",
    "No holding": "未持有",
    "Open encrypted backup": "打开加密备份",
    "Page {page}": "第{page}页",
    "Paste a wallet address or enter a registered alias.":
      "粘贴钱包地址或输入已注册的别名。",
    "Payment confirmation unavailable": "无法确认付款",
    "Payment rejected": "付款被拒绝",
    "Payment review unavailable": "无法查看付款确认信息",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "付款状态仍在确认中。再次查询不会重复付款。",
    "Payment submitted": "付款已提交",
    "Please wait…": "请稍候…",
    Previous: "上一步",
    "Protecting your wallet…": "正在保护您的钱包…",
    "QR save failed.": "二维码保存失败。",
    "QR saved.": "二维码已保存。",
    "Receive funds": "收款",
    "Recent activity": "最近交易记录",
    "Recovery phrase is unavailable.": "恢复短语不可用。",
    "Restore encrypted backup": "恢复加密备份",
    "Review again": "重新核查",
    "Review payment": "核查付款",
    "Review the updated maximum amounts before confirming again.":
      "请核查更新后的金额上限，再次确认。",
    "Review this payment again before sending.": "请在付款前重新核查此笔付款。",
    "Review this wallet before saving it on this device.":
      "在此设备上保存前，请核查此钱包。",
    "Review timed out. Review this payment again.":
      "核查已超时。请重新核查此笔付款。",
    "Save QR": "保存二维码",
    "Save encrypted backup": "保存加密备份",
    "Saving…": "正在保存…",
    "Scan a wallet address QR.": "扫描钱包地址二维码。",
    "Server address": "服务器地址",
    "Share this address with the sender. Make sure they use the same network.":
      "将此地址分享给付款方，并确认对方使用相同的网络。",
    System: "跟随系统",
    "The server must match your selected network before you can send funds.":
      "付款前，服务器必须与您选择的网络一致。",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "这些是您授权的金额上限，最终手续费可能更低。",
    "This backup belongs to a different wallet.": "此备份属于另一个钱包。",
    "Transaction ID": "交易ID",
    "Transaction details": "交易详情",
    "Transaction details unavailable.": "交易详情不可用。",
    "Try again": "重试",
    "Unable to check the recipient and network fee.":
      "无法核查收款方和网络手续费。",
    "Unable to load activity.": "无法加载交易记录。",
    "Unable to open backup.": "无法打开备份。",
    "Unable to verify backup.": "无法验证备份。",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "请至少使用12个字符。支持空格和粘贴密码。",
    "Verify backup": "验证备份",
    "View all activity": "查看全部交易记录",
    "View transaction details": "查看交易详情",
    "Waiting for confirmation": "等待确认",
    "Wallet address QR code": "钱包地址二维码",
    "Your network fee and maximum total will appear before you send.":
      "付款前会显示网络手续费和总额上限。",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "您的付款已有交易编号，但最终状态尚不可用。",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "无法解锁此备份。请检查密码是否正确、文件是否完整。",
    "A backup operation is still finishing. Please wait and try again.":
      "备份操作仍在结束处理中。请稍候重试。",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "密码至少需要12个字符，且UTF-8编码不超过1024字节。",
    "Passwords do not match.": "两次输入的密码不一致。",
    "Wallet restoration is finishing. Please wait.":
      "钱包恢复即将完成。请稍候。",
    "Unlock the backup again before restoring this wallet.":
      "恢复此钱包前，请重新解锁备份。",
    "The wallet network changed. Unlock the backup again.":
      "钱包网络已更改。请重新解锁备份。",
    "Backup preview timed out. Unlock the backup again.":
      "备份预览已超时。请重新解锁备份。",
    "The wallet or network changed. Review this payment again.":
      "钱包或网络已更改。请重新核查此笔付款。",
    "Check pending transfers before preparing another payment.":
      "准备另一笔付款前，请检查待确认的转账。",
    "Invalid holdings page.": "资产列表页面无效。",
    "Holdings changed while loading. Refresh your balances.":
      "加载期间持有资产已发生变化。请刷新余额。",
    "This wallet exceeds the supported holdings limit.":
      "此钱包持有的资产数量超出支持的上限。",
    "Rejection reason": "拒绝原因",
    "Block hash": "区块哈希",
    "Check written backup": "检查手写备份",
    "Choose a backup method and verify it before continuing.":
      "请选择备份方式并验证后再继续。",
    "Custom network": "自定义网络",
    "Enter the requested words from your written backup.":
      "请从手写备份中输入指定的单词。",
    "Show recovery words": "显示恢复单词",
    "These words do not match. Check your written backup and try again.":
      "单词不匹配。请检查手写备份并重试。",
    "Transfers and network activity": "转账和网络活动",
    "Word {number}": "第{number}个单词",
    "Reviewing request...": "正在核查请求…",
    "The wallet is checking this request before it asks for your approval.":
      "钱包会先核查此请求，再请求您的批准。",
  },
  "zh-TW": {
    Activity: "交易紀錄",
    Appearance: "外觀",
    "Back up": "備份",
    "Backup password": "備份密碼",
    "Backup verified. Your wallet is ready to save on this device.":
      "備份已驗證。可以將錢包儲存在此裝置上。",
    "Cancel setup": "取消設定",
    "Check payment status": "查看付款狀態",
    "Checking recipient and fee…": "正在核對收款方及手續費…",
    "Choose the server used to connect your wallet to the network.":
      "選擇用於將錢包連線至網路的伺服器。",
    "Choose where to save your file. A lost backup password cannot be recovered.":
      "選擇檔案儲存位置。備份密碼遺失後無法找回。",
    "Confirm and send": "確認並付款",
    "Confirm password": "確認密碼",
    "Copied.": "已複製。",
    "Copy asset ID": "複製資產ID",
    "Copy failed. Try again.": "複製失敗，請重試。",
    "Copy transaction ID": "複製交易ID",
    Dark: "深色",
    "Edit payment": "編輯付款",
    Execution: "執行",
    "File saved. Reopen it and enter its password to verify your backup.":
      "檔案已儲存。請重新開啟並輸入密碼，以驗證備份。",
    Finish: "完成",
    Light: "淺色",
    "Load more assets": "載入更多資產",
    "Loading activity…": "正在載入交易紀錄…",
    "Loading transaction details…": "正在載入交易詳情…",
    "Maximum network fee": "網路手續費上限",
    "Maximum total debit": "扣款總額上限",
    "Network activity": "網路活動",
    "Network connection": "網路連線",
    "Network fee": "網路手續費",
    "Network fee updated": "網路手續費已更新",
    Next: "下一步",
    "No activity yet. Your transfers will appear here.":
      "尚無交易紀錄。您的轉帳將在此顯示。",
    "No assets yet. Receive funds to get started.":
      "尚無資產。收款後即可開始使用。",
    "No holding": "未持有",
    "Open encrypted backup": "開啟加密備份",
    "Page {page}": "第{page}頁",
    "Paste a wallet address or enter a registered alias.":
      "貼上錢包地址或輸入已註冊的別名。",
    "Payment confirmation unavailable": "無法確認付款",
    "Payment rejected": "付款遭拒",
    "Payment review unavailable": "無法查看付款確認資訊",
    "Payment status is still being confirmed. Checking again will not send another payment.":
      "付款狀態仍在確認中。再次查詢不會重複付款。",
    "Payment submitted": "付款已提交",
    "Please wait…": "請稍候…",
    Previous: "上一步",
    "Protecting your wallet…": "正在保護您的錢包…",
    "QR save failed.": "QR碼儲存失敗。",
    "QR saved.": "QR碼已儲存。",
    "Receive funds": "收款",
    "Recent activity": "最近交易紀錄",
    "Recovery phrase is unavailable.": "復原助記詞無法使用。",
    "Restore encrypted backup": "還原加密備份",
    "Review again": "重新核對",
    "Review payment": "核對付款",
    "Review the updated maximum amounts before confirming again.":
      "請核對更新後的金額上限，再次確認。",
    "Review this payment again before sending.": "請在付款前重新核對此筆付款。",
    "Review this wallet before saving it on this device.":
      "在此裝置上儲存前，請核對此錢包。",
    "Review timed out. Review this payment again.":
      "核對已逾時。請重新核對此筆付款。",
    "Save QR": "儲存QR碼",
    "Save encrypted backup": "儲存加密備份",
    "Saving…": "正在儲存…",
    "Scan a wallet address QR.": "掃描錢包地址QR碼。",
    "Server address": "伺服器地址",
    "Share this address with the sender. Make sure they use the same network.":
      "將此地址分享給付款方，並確認對方使用相同的網路。",
    System: "跟隨系統",
    "The server must match your selected network before you can send funds.":
      "付款前，伺服器必須與您選擇的網路一致。",
    "These are the maximum amounts you authorize. The final fee may be lower.":
      "這些是您授權的金額上限，最終手續費可能更低。",
    "This backup belongs to a different wallet.": "此備份屬於另一個錢包。",
    "Transaction ID": "交易ID",
    "Transaction details": "交易詳情",
    "Transaction details unavailable.": "交易詳情無法取得。",
    "Try again": "重試",
    "Unable to check the recipient and network fee.":
      "無法核對收款方及網路手續費。",
    "Unable to load activity.": "無法載入交易紀錄。",
    "Unable to open backup.": "無法開啟備份。",
    "Unable to verify backup.": "無法驗證備份。",
    "Use at least 12 characters. Spaces and pasted passwords are supported.":
      "請至少使用12個字元。支援空格及貼上密碼。",
    "Verify backup": "驗證備份",
    "View all activity": "查看全部交易紀錄",
    "View transaction details": "查看交易詳情",
    "Waiting for confirmation": "等待確認",
    "Wallet address QR code": "錢包地址QR碼",
    "Your network fee and maximum total will appear before you send.":
      "付款前會顯示網路手續費及總額上限。",
    "Your payment has a transaction reference. Its final status is not available yet.":
      "您的付款已有交易編號，但最終狀態尚未確認。",
    "Unable to unlock this backup. Check the password and that the file is intact.":
      "無法解鎖此備份。請檢查密碼是否正確、檔案是否完整。",
    "A backup operation is still finishing. Please wait and try again.":
      "備份操作仍在結束處理中。請稍候重試。",
    "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.":
      "密碼至少需要12個字元，且UTF-8編碼不超過1024位元組。",
    "Passwords do not match.": "兩次輸入的密碼不一致。",
    "Wallet restoration is finishing. Please wait.":
      "錢包還原即將完成。請稍候。",
    "Unlock the backup again before restoring this wallet.":
      "還原此錢包前，請重新解鎖備份。",
    "The wallet network changed. Unlock the backup again.":
      "錢包網路已變更。請重新解鎖備份。",
    "Backup preview timed out. Unlock the backup again.":
      "備份預覽已逾時。請重新解鎖備份。",
    "The wallet or network changed. Review this payment again.":
      "錢包或網路已變更。請重新核對此筆付款。",
    "Check pending transfers before preparing another payment.":
      "準備另一筆付款前，請檢查待確認的轉帳。",
    "Invalid holdings page.": "資產清單頁面無效。",
    "Holdings changed while loading. Refresh your balances.":
      "載入期間持有資產已變更。請重新整理餘額。",
    "This wallet exceeds the supported holdings limit.":
      "此錢包持有的資產數量超出支援的上限。",
    "Rejection reason": "拒絕原因",
    "Block hash": "區塊雜湊",
    "Check written backup": "檢查手寫備份",
    "Choose a backup method and verify it before continuing.":
      "請選擇備份方式並驗證後再繼續。",
    "Custom network": "自訂網路",
    "Enter the requested words from your written backup.":
      "請從手寫備份中輸入指定的單詞。",
    "Show recovery words": "顯示復原單詞",
    "These words do not match. Check your written backup and try again.":
      "單詞不符。請檢查手寫備份並重試。",
    "Transfers and network activity": "轉帳及網路活動",
    "Word {number}": "第{number}個單詞",
    "Reviewing request...": "正在核對請求…",
    "The wallet is checking this request before it asks for your approval.":
      "錢包會先核對此請求，再請求您的核准。",
  },
} satisfies Record<ModernLocale, WalletUxTable>;

const historicalTable = (locale: "egy-Egyp" | "akk-Xsux"): WalletUxTable =>
  Object.fromEntries(
    WALLET_UX_TRANSLATION_KEYS.map((key) => [
      key,
      composeHistoricalTranslation(locale, key),
    ]),
  ) as WalletUxTable;

export const WALLET_UX_TRANSLATIONS = {
  ...MODERN_TRANSLATIONS,
  "egy-Egyp": historicalTable("egy-Egyp"),
  "akk-Xsux": historicalTable("akk-Xsux"),
} satisfies Record<Exclude<SupportedLocale, "en-US">, WalletUxTable>;
