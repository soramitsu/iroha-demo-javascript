import { composeHistoricalTranslation } from "@/i18n/ancientTranslations";
import type { SupportedLocale } from "@/i18n/messages";

/** Shell, Settings, and Network-page copy for the simplified navigation. */
export const NAVIGATION_UX_TRANSLATION_KEYS = [
  "Network: {name}",
  "Sending paused",
  "Network details",
  "Explorer, governance, bridge, and offline status",
  "Network, language, and appearance",
] as const;

type NavigationUxKey = (typeof NAVIGATION_UX_TRANSLATION_KEYS)[number];
type NavigationUxTable = Record<NavigationUxKey, string>;
type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;

const MODERN_TRANSLATIONS = {
  "ar-SA": {
    "Network: {name}": "الشبكة: {name}",
    "Sending paused": "الإرسال متوقف مؤقتًا",
    "Network details": "تفاصيل الشبكة",
    "Explorer, governance, bridge, and offline status":
      "المستكشف، والإدارة، والجسر، وحالة الدفع دون اتصال",
    "Network, language, and appearance": "الشبكة، واللغة، والمظهر",
  },
  "az-AZ": {
    "Network: {name}": "Şəbəkə: {name}",
    "Sending paused": "Göndərmə müvəqqəti dayandırılıb",
    "Network details": "Şəbəkə təfərrüatları",
    "Explorer, governance, bridge, and offline status":
      "Blokçeyn brauzeri, idarəetmə, körpü və oflayn ödənişlərin vəziyyəti",
    "Network, language, and appearance": "Şəbəkə, dil və görünüş",
  },
  "ca-ES": {
    "Network: {name}": "Xarxa: {name}",
    "Sending paused": "Enviament en pausa",
    "Network details": "Detalls de la xarxa",
    "Explorer, governance, bridge, and offline status":
      "Explorador, governança, pont i estat dels pagaments fora de línia",
    "Network, language, and appearance": "Xarxa, idioma i aparença",
  },
  "cs-CZ": {
    "Network: {name}": "Síť: {name}",
    "Sending paused": "Odesílání pozastaveno",
    "Network details": "Podrobnosti sítě",
    "Explorer, governance, bridge, and offline status":
      "Průzkumník, správa sítě, most a stav offline plateb",
    "Network, language, and appearance": "Síť, jazyk a vzhled",
  },
  "de-DE": {
    "Network: {name}": "Netzwerk: {name}",
    "Sending paused": "Senden pausiert",
    "Network details": "Netzwerkdetails",
    "Explorer, governance, bridge, and offline status":
      "Explorer, Governance, Brücke und Status der Offline-Zahlungen",
    "Network, language, and appearance": "Netzwerk, Sprache und Darstellung",
  },
  "es-ES": {
    "Network: {name}": "Red: {name}",
    "Sending paused": "Envío en pausa",
    "Network details": "Detalles de la red",
    "Explorer, governance, bridge, and offline status":
      "Explorador, gobernanza, puente y estado de los pagos sin conexión",
    "Network, language, and appearance": "Red, idioma y apariencia",
  },
  "fa-IR": {
    "Network: {name}": "شبکه: {name}",
    "Sending paused": "توقف موقت ارسال",
    "Network details": "جزئیات شبکه",
    "Explorer, governance, bridge, and offline status":
      "کاوشگر، حاکمیت، پل و وضعیت پرداخت آفلاین",
    "Network, language, and appearance": "شبکه، زبان و ظاهر",
  },
  "fi-FI": {
    "Network: {name}": "Verkko: {name}",
    "Sending paused": "Lähettäminen tauolla",
    "Network details": "Verkon tiedot",
    "Explorer, governance, bridge, and offline status":
      "Lohkoketjuselain, hallinto, silta ja offline-maksujen tila",
    "Network, language, and appearance": "Verkko, kieli ja ulkoasu",
  },
  "fr-FR": {
    "Network: {name}": "Réseau : {name}",
    "Sending paused": "Envoi en pause",
    "Network details": "Détails du réseau",
    "Explorer, governance, bridge, and offline status":
      "Explorateur, gouvernance, pont et état des paiements hors ligne",
    "Network, language, and appearance": "Réseau, langue et apparence",
  },
  "he-IL": {
    "Network: {name}": "רשת: {name}",
    "Sending paused": "השליחה מושהית",
    "Network details": "פרטי הרשת",
    "Explorer, governance, bridge, and offline status":
      "סייר, ממשל, גשר ומצב תשלומים באופליין",
    "Network, language, and appearance": "רשת, שפה ומראה",
  },
  "hi-IN": {
    "Network: {name}": "नेटवर्क: {name}",
    "Sending paused": "भेजना रुका है",
    "Network details": "नेटवर्क का विवरण",
    "Explorer, governance, bridge, and offline status":
      "एक्सप्लोरर, शासन, पुल और ऑफ़लाइन भुगतान की स्थिति",
    "Network, language, and appearance": "नेटवर्क, भाषा और दिखावट",
  },
  "hu-HU": {
    "Network: {name}": "Hálózat: {name}",
    "Sending paused": "Küldés szüneteltetve",
    "Network details": "Hálózat részletei",
    "Explorer, governance, bridge, and offline status":
      "Blokkláncböngésző, kormányzás, híd és offline fizetések állapota",
    "Network, language, and appearance": "Hálózat, nyelv és megjelenés",
  },
  "id-ID": {
    "Network: {name}": "Jaringan: {name}",
    "Sending paused": "Pengiriman dijeda",
    "Network details": "Detail jaringan",
    "Explorer, governance, bridge, and offline status":
      "Penjelajah, tata kelola, jembatan, dan status pembayaran luring",
    "Network, language, and appearance": "Jaringan, bahasa, dan tampilan",
  },
  "it-IT": {
    "Network: {name}": "Rete: {name}",
    "Sending paused": "Invio in pausa",
    "Network details": "Dettagli della rete",
    "Explorer, governance, bridge, and offline status":
      "Esploratore, governance, ponte e stato dei pagamenti non in linea",
    "Network, language, and appearance": "Rete, lingua e aspetto",
  },
  "ja-JP": {
    "Network: {name}": "ネットワーク：{name}",
    "Sending paused": "送金を一時停止中",
    "Network details": "ネットワークの詳細",
    "Explorer, governance, bridge, and offline status":
      "エクスプローラー、ガバナンス、ブリッジ、およびオフライン決済の状況",
    "Network, language, and appearance": "ネットワーク、言語、および外観",
  },
  "ko-KR": {
    "Network: {name}": "네트워크: {name}",
    "Sending paused": "전송 일시 중지",
    "Network details": "네트워크 세부 정보",
    "Explorer, governance, bridge, and offline status":
      "블록 탐색기, 거버넌스, 브리지 및 오프라인 결제 상태",
    "Network, language, and appearance": "네트워크, 언어 및 화면 설정",
  },
  "ms-MY": {
    "Network: {name}": "Rangkaian: {name}",
    "Sending paused": "Penghantaran dihentikan sementara",
    "Network details": "Butiran rangkaian",
    "Explorer, governance, bridge, and offline status":
      "Penjelajah, tadbir urus, jambatan dan status pembayaran luar talian",
    "Network, language, and appearance": "Rangkaian, bahasa dan paparan",
  },
  "nb-NO": {
    "Network: {name}": "Nettverk: {name}",
    "Sending paused": "Sending på pause",
    "Network details": "Nettverksdetaljer",
    "Explorer, governance, bridge, and offline status":
      "Utforsker, styring, bro og status for betalinger uten nett",
    "Network, language, and appearance": "Nettverk, språk og utseende",
  },
  "nl-NL": {
    "Network: {name}": "Netwerk: {name}",
    "Sending paused": "Verzenden gepauzeerd",
    "Network details": "Netwerkdetails",
    "Explorer, governance, bridge, and offline status":
      "Verkenner, bestuur, brug en status van offlinebetalingen",
    "Network, language, and appearance": "Netwerk, taal en weergave",
  },
  "pl-PL": {
    "Network: {name}": "Sieć: {name}",
    "Sending paused": "Wysyłanie wstrzymane",
    "Network details": "Szczegóły sieci",
    "Explorer, governance, bridge, and offline status":
      "Eksplorator, zarządzanie, most i status płatności offline",
    "Network, language, and appearance": "Sieć, język i wygląd",
  },
  "pt-PT": {
    "Network: {name}": "Rede: {name}",
    "Sending paused": "Envio em pausa",
    "Network details": "Detalhes da rede",
    "Explorer, governance, bridge, and offline status":
      "Explorador, governança, ponte e estado dos pagamentos off-line",
    "Network, language, and appearance": "Rede, idioma e aspeto",
  },
  "ru-RU": {
    "Network: {name}": "Сеть: {name}",
    "Sending paused": "Отправка приостановлена",
    "Network details": "Сведения о сети",
    "Explorer, governance, bridge, and offline status":
      "Обозреватель, управление, мост и статус офлайн-платежей",
    "Network, language, and appearance": "Сеть, язык и оформление",
  },
  "sr-RS": {
    "Network: {name}": "Мрежа: {name}",
    "Sending paused": "Слање паузирано",
    "Network details": "Детаљи мреже",
    "Explorer, governance, bridge, and offline status":
      "Истраживач блокова, управљање, мост и статус плаћања ван мреже",
    "Network, language, and appearance": "Мрежа, језик и изглед",
  },
  "sl-SI": {
    "Network: {name}": "Mreža: {name}",
    "Sending paused": "Pošiljanje začasno ustavljeno",
    "Network details": "Podrobnosti mreže",
    "Explorer, governance, bridge, and offline status":
      "Raziskovalec, upravljanje, most in stanje plačil brez povezave",
    "Network, language, and appearance": "Mreža, jezik in videz",
  },
  "tr-TR": {
    "Network: {name}": "Ağ: {name}",
    "Sending paused": "Gönderim duraklatıldı",
    "Network details": "Ağ ayrıntıları",
    "Explorer, governance, bridge, and offline status":
      "Gezgin, yönetim, köprü ve çevrimdışı ödeme durumu",
    "Network, language, and appearance": "Ağ, dil ve görünüm",
  },
  "uk-UA": {
    "Network: {name}": "Мережа: {name}",
    "Sending paused": "Надсилання призупинено",
    "Network details": "Відомості про мережу",
    "Explorer, governance, bridge, and offline status":
      "Провідник, управління, міст і стан офлайн-платежів",
    "Network, language, and appearance": "Мережа, мова та оформлення",
  },
  "ur-PK": {
    "Network: {name}": "نیٹ ورک: {name}",
    "Sending paused": "بھیجنا موقوف ہے",
    "Network details": "نیٹ ورک کی تفصیلات",
    "Explorer, governance, bridge, and offline status":
      "ایکسپلورر، حکمرانی، پل اور آف لائن ادائیگیوں کی حالت",
    "Network, language, and appearance": "نیٹ ورک، زبان اور ظاہری شکل",
  },
  "vi-VN": {
    "Network: {name}": "Mạng lưới: {name}",
    "Sending paused": "Tạm dừng gửi",
    "Network details": "Chi tiết mạng lưới",
    "Explorer, governance, bridge, and offline status":
      "Trình khám phá, quản trị, cầu nối và trạng thái thanh toán ngoại tuyến",
    "Network, language, and appearance": "Mạng lưới, ngôn ngữ và giao diện",
  },
  "zh-CN": {
    "Network: {name}": "网络：{name}",
    "Sending paused": "发送已暂停",
    "Network details": "网络详情",
    "Explorer, governance, bridge, and offline status":
      "区块链浏览器、治理、跨链桥及离线支付状态",
    "Network, language, and appearance": "网络、语言及外观",
  },
  "zh-TW": {
    "Network: {name}": "網路：{name}",
    "Sending paused": "傳送已暫停",
    "Network details": "網路詳細資訊",
    "Explorer, governance, bridge, and offline status":
      "區塊鏈瀏覽器、治理、跨鏈橋及離線付款狀態",
    "Network, language, and appearance": "網路、語言及外觀",
  },
} satisfies Record<ModernLocale, NavigationUxTable>;

const historicalTable = (locale: "egy-Egyp" | "akk-Xsux"): NavigationUxTable =>
  Object.fromEntries(
    NAVIGATION_UX_TRANSLATION_KEYS.map((key) => [
      key,
      composeHistoricalTranslation(locale, key),
    ]),
  ) as NavigationUxTable;

export const NAVIGATION_UX_TRANSLATIONS = {
  ...MODERN_TRANSLATIONS,
  "egy-Egyp": historicalTable("egy-Egyp"),
  "akk-Xsux": historicalTable("akk-Xsux"),
} satisfies Record<Exclude<SupportedLocale, "en-US">, NavigationUxTable>;
