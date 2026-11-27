import { composeHistoricalTranslation } from "@/i18n/ancientTranslations";
import type { SupportedLocale } from "@/i18n/messages";

/** First-launch wallet creation copy for the shortened backup-and-save flow. */
export const ONBOARDING_UX_TRANSLATION_KEYS = [
  "Can’t reach the network",
  "Check your internet connection and try again.",
  "Verify written backup",
] as const;

type OnboardingUxKey = (typeof ONBOARDING_UX_TRANSLATION_KEYS)[number];
type OnboardingUxTable = Record<OnboardingUxKey, string>;
type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;

const MODERN_TRANSLATIONS = {
  "ar-SA": {
    "Can’t reach the network": "تعذّر الوصول إلى الشبكة",
    "Check your internet connection and try again.":
      "تحقق من اتصالك بالإنترنت وحاول مجددًا.",
    "Verify written backup": "التحقق من النسخة المكتوبة",
  },
  "az-AZ": {
    "Can’t reach the network": "Şəbəkəyə qoşulmaq mümkün deyil",
    "Check your internet connection and try again.":
      "İnternet bağlantını yoxla və yenidən cəhd et.",
    "Verify written backup": "Yazılı nüsxəni yoxla",
  },
  "ca-ES": {
    "Can’t reach the network": "No es pot accedir a la xarxa",
    "Check your internet connection and try again.":
      "Comprova la connexió a internet i torna-ho a provar.",
    "Verify written backup": "Verifica la còpia escrita",
  },
  "cs-CZ": {
    "Can’t reach the network": "Nelze se připojit k síti",
    "Check your internet connection and try again.":
      "Zkontrolujte připojení k internetu a zkuste to znovu.",
    "Verify written backup": "Ověřit zapsanou zálohu",
  },
  "de-DE": {
    "Can’t reach the network": "Netzwerk nicht erreichbar",
    "Check your internet connection and try again.":
      "Prüfe deine Internetverbindung und versuche es erneut.",
    "Verify written backup": "Schriftliches Backup prüfen",
  },
  "es-ES": {
    "Can’t reach the network": "No se puede conectar con la red",
    "Check your internet connection and try again.":
      "Comprueba tu conexión a internet y reinténtalo.",
    "Verify written backup": "Verificar copia escrita",
  },
  "fa-IR": {
    "Can’t reach the network": "اتصال به شبکه ممکن نیست",
    "Check your internet connection and try again.":
      "اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید.",
    "Verify written backup": "تأیید نسخهٔ نوشته‌شده",
  },
  "fi-FI": {
    "Can’t reach the network": "Verkkoon ei saada yhteyttä",
    "Check your internet connection and try again.":
      "Tarkista internetyhteytesi ja yritä uudelleen.",
    "Verify written backup": "Tarkista kirjoitettu varmuuskopio",
  },
  "fr-FR": {
    "Can’t reach the network": "Impossible de joindre le réseau",
    "Check your internet connection and try again.":
      "Vérifiez votre connexion internet et réessayez.",
    "Verify written backup": "Vérifier la sauvegarde écrite",
  },
  "he-IL": {
    "Can’t reach the network": "לא ניתן להתחבר לרשת",
    "Check your internet connection and try again.":
      "יש לבדוק את החיבור לאינטרנט ולנסות שוב.",
    "Verify written backup": "אימות הגיבוי הכתוב",
  },
  "hi-IN": {
    "Can’t reach the network": "नेटवर्क से कनेक्ट नहीं हो पा रहा",
    "Check your internet connection and try again.":
      "अपना इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।",
    "Verify written backup": "लिखित बैकअप सत्यापित करें",
  },
  "hu-HU": {
    "Can’t reach the network": "A hálózat nem érhető el",
    "Check your internet connection and try again.":
      "Ellenőrizd az internetkapcsolatodat, és próbálkozz újra.",
    "Verify written backup": "Leírt mentés ellenőrzése",
  },
  "id-ID": {
    "Can’t reach the network": "Tidak dapat terhubung ke jaringan",
    "Check your internet connection and try again.":
      "Periksa koneksi internet Anda dan coba lagi.",
    "Verify written backup": "Verifikasi cadangan tertulis",
  },
  "it-IT": {
    "Can’t reach the network": "Rete non raggiungibile",
    "Check your internet connection and try again.":
      "Controlla la connessione a internet e riprova.",
    "Verify written backup": "Verifica il backup scritto",
  },
  "ja-JP": {
    "Can’t reach the network": "ネットワークに接続できません",
    "Check your internet connection and try again.":
      "インターネット接続を確認して、再試行してください。",
    "Verify written backup": "書き留めたバックアップを確認",
  },
  "ko-KR": {
    "Can’t reach the network": "네트워크에 연결할 수 없음",
    "Check your internet connection and try again.":
      "인터넷 연결을 확인하고 다시 시도하세요.",
    "Verify written backup": "기록한 백업 확인",
  },
  "ms-MY": {
    "Can’t reach the network": "Tidak dapat menyambung ke rangkaian",
    "Check your internet connection and try again.":
      "Semak sambungan internet anda dan cuba lagi.",
    "Verify written backup": "Sahkan sandaran bertulis",
  },
  "nb-NO": {
    "Can’t reach the network": "Kan ikke nå nettverket",
    "Check your internet connection and try again.":
      "Kontroller internettforbindelsen din og prøv igjen.",
    "Verify written backup": "Kontroller nedskrevet sikkerhetskopi",
  },
  "nl-NL": {
    "Can’t reach the network": "Netwerk niet bereikbaar",
    "Check your internet connection and try again.":
      "Controleer je internetverbinding en probeer het opnieuw.",
    "Verify written backup": "Opgeschreven back-up controleren",
  },
  "pl-PL": {
    "Can’t reach the network": "Nie można połączyć się z siecią",
    "Check your internet connection and try again.":
      "Sprawdź połączenie internetowe i spróbuj ponownie.",
    "Verify written backup": "Sprawdź zapisaną kopię",
  },
  "pt-PT": {
    "Can’t reach the network": "Não é possível ligar à rede",
    "Check your internet connection and try again.":
      "Verifique a sua ligação à internet e tente novamente.",
    "Verify written backup": "Verificar cópia escrita",
  },
  "ru-RU": {
    "Can’t reach the network": "Не удаётся подключиться к сети",
    "Check your internet connection and try again.":
      "Проверьте подключение к интернету и повторите попытку.",
    "Verify written backup": "Проверить записанную копию",
  },
  "sr-RS": {
    "Can’t reach the network": "Није могуће повезати се са мрежом",
    "Check your internet connection and try again.":
      "Провери интернет везу и покушај поново.",
    "Verify written backup": "Провери записану копију",
  },
  "sl-SI": {
    "Can’t reach the network": "Povezava z mrežo ni mogoča",
    "Check your internet connection and try again.":
      "Preveri internetno povezavo in poskusi znova.",
    "Verify written backup": "Preveri zapisano kopijo",
  },
  "tr-TR": {
    "Can’t reach the network": "Ağa bağlanılamıyor",
    "Check your internet connection and try again.":
      "İnternet bağlantını kontrol et ve tekrar dene.",
    "Verify written backup": "Yazılı yedeği doğrula",
  },
  "uk-UA": {
    "Can’t reach the network": "Не вдається під’єднатися до мережі",
    "Check your internet connection and try again.":
      "Перевірте з’єднання з інтернетом і повторіть спробу.",
    "Verify written backup": "Перевірити записану копію",
  },
  "ur-PK": {
    "Can’t reach the network": "نیٹ ورک سے رابطہ نہیں ہو پا رہا",
    "Check your internet connection and try again.":
      "اپنا انٹرنیٹ کنکشن جانچیں اور دوبارہ کوشش کریں۔",
    "Verify written backup": "تحریری بیک اپ کی تصدیق کریں",
  },
  "vi-VN": {
    "Can’t reach the network": "Không thể kết nối với mạng lưới",
    "Check your internet connection and try again.":
      "Kiểm tra kết nối internet của bạn và thử lại.",
    "Verify written backup": "Xác minh bản sao lưu đã ghi",
  },
  "zh-CN": {
    "Can’t reach the network": "无法连接网络",
    "Check your internet connection and try again.": "请检查互联网连接并重试。",
    "Verify written backup": "验证手写备份",
  },
  "zh-TW": {
    "Can’t reach the network": "無法連線至網路",
    "Check your internet connection and try again.":
      "請檢查網際網路連線，然後重試。",
    "Verify written backup": "驗證手寫備份",
  },
} satisfies Record<ModernLocale, OnboardingUxTable>;

const historicalTable = (locale: "egy-Egyp" | "akk-Xsux"): OnboardingUxTable =>
  Object.fromEntries(
    ONBOARDING_UX_TRANSLATION_KEYS.map((key) => [
      key,
      composeHistoricalTranslation(locale, key),
    ]),
  ) as OnboardingUxTable;

export const ONBOARDING_UX_TRANSLATIONS = {
  ...MODERN_TRANSLATIONS,
  "egy-Egyp": historicalTable("egy-Egyp"),
  "akk-Xsux": historicalTable("akk-Xsux"),
} satisfies Record<Exclude<SupportedLocale, "en-US">, OnboardingUxTable>;
