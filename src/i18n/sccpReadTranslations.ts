import { composeHistoricalTranslation } from "@/i18n/ancientTranslations";
import type { SupportedLocale } from "@/i18n/messages";

const keys = [
  "All",
  "Bridge direction",
  "Message ID",
  "Network unavailable",
  "Source-chain return",
  "TAIRA source",
  "Route",
  "Version",
] as const;
type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;
// Route/version labels name the bridge route and its registered revision.
const rows: Record<ModernLocale, string> = {
  "ar-SA":
    "الكل|اتجاه الجسر|معرّف الرسالة|الشبكة غير متاحة|عودة من السلسلة المصدر|المصدر TAIRA|مسار الجسر|إصدار المسار",
  "az-AZ":
    "Hamısı|Körpü istiqaməti|Mesaj identifikatoru|Şəbəkə əlçatan deyil|Mənbə zəncirindən qayıdış|TAIRA mənbəyi|Körpü marşrutu|Marşrut versiyası",
  "ca-ES":
    "Totes|Direcció del pont|Identificador del missatge|Xarxa no disponible|Retorn des de la cadena d’origen|Origen TAIRA|Ruta del pont|Versió de la ruta",
  "cs-CZ":
    "Všechny|Směr mostu|Identifikátor zprávy|Síť není dostupná|Návrat ze zdrojového řetězce|Zdroj TAIRA|Trasa mostu|Verze trasy",
  "de-DE":
    "Alle|Brückenrichtung|Nachrichtenkennung|Netzwerk nicht verfügbar|Rückkehr von der Quellkette|Quelle TAIRA|Brückenroute|Routenversion",
  "es-ES":
    "Todas|Dirección del puente|Identificador del mensaje|Red no disponible|Retorno desde la cadena de origen|Origen TAIRA|Ruta del puente|Versión de la ruta",
  "fa-IR":
    "همه|جهت پل|شناسه پیام|شبکه در دسترس نیست|بازگشت از زنجیره مبدأ|مبدأ TAIRA|مسیر پل|نسخه مسیر",
  "fi-FI":
    "Kaikki|Sillan suunta|Viestin tunniste|Verkko ei ole käytettävissä|Paluu lähdeketjusta|Lähde TAIRA|Siltareitti|Reitin versio",
  "fr-FR":
    "Tous|Sens du pont|Identifiant du message|Réseau indisponible|Retour depuis la chaîne source|Source TAIRA|Itinéraire du pont|Version de l’itinéraire",
  "he-IL":
    "הכול|כיוון הגשר|מזהה הודעה|הרשת אינה זמינה|חזרה משרשרת המקור|מקור TAIRA|נתיב הגשר|גרסת הנתיב",
  "hi-IN":
    "सभी|ब्रिज की दिशा|संदेश पहचानकर्ता|नेटवर्क उपलब्ध नहीं है|स्रोत श्रृंखला से वापसी|TAIRA स्रोत|ब्रिज मार्ग|मार्ग संस्करण",
  "hu-HU":
    "Mind|Híd iránya|Üzenetazonosító|A hálózat nem érhető el|Visszatérés a forrásláncból|TAIRA forrás|Híd útvonala|Útvonal verziója",
  "id-ID":
    "Semua|Arah jembatan|ID pesan|Jaringan tidak tersedia|Kembali dari rantai sumber|Sumber TAIRA|Rute jembatan|Versi rute",
  "it-IT":
    "Tutte|Direzione del bridge|Identificativo del messaggio|Rete non disponibile|Ritorno dalla catena di origine|Origine TAIRA|Percorso del bridge|Versione del percorso",
  "ja-JP":
    "すべて|ブリッジの方向|メッセージID|ネットワークを利用できません|送信元チェーンからの返送|TAIRAからの送信|ブリッジ経路|経路のバージョン",
  "ko-KR":
    "전체|브리지 방향|메시지 ID|네트워크를 사용할 수 없음|원본 체인에서 반환|TAIRA에서 전송|브리지 경로|경로 버전",
  "ms-MY":
    "Semua|Arah jambatan|ID mesej|Rangkaian tidak tersedia|Pemulangan daripada rantaian sumber|Sumber TAIRA|Laluan jambatan|Versi laluan",
  "nb-NO":
    "Alle|Broretning|Meldings-ID|Nettverket er utilgjengelig|Retur fra kildekjeden|Kilde TAIRA|Brorute|Ruteversjon",
  "nl-NL":
    "Alle|Brugrichting|Bericht-ID|Netwerk niet beschikbaar|Terugkeer vanaf de bronketen|Bron TAIRA|Brugroute|Routeversie",
  "pl-PL":
    "Wszystkie|Kierunek mostu|Identyfikator wiadomości|Sieć niedostępna|Powrót z łańcucha źródłowego|Źródło TAIRA|Trasa mostu|Wersja trasy",
  "pt-PT":
    "Todas|Direção da ponte|Identificador da mensagem|Rede indisponível|Regresso da cadeia de origem|Origem TAIRA|Rota da ponte|Versão da rota",
  "ru-RU":
    "Все|Направление моста|Идентификатор сообщения|Сеть недоступна|Возврат из исходной цепочки|Источник TAIRA|Маршрут моста|Версия маршрута",
  "sr-RS":
    "Све|Смер моста|Идентификатор поруке|Мрежа није доступна|Повратак из изворног ланца|Извор TAIRA|Путања моста|Верзија путање",
  "sl-SI":
    "Vse|Smer mostu|Identifikator sporočila|Omrežje ni na voljo|Vrnitev iz izvorne verige|Vir TAIRA|Pot mostu|Različica poti",
  "tr-TR":
    "Tümü|Köprü yönü|Mesaj kimliği|Ağ kullanılamıyor|Kaynak zincirden dönüş|TAIRA kaynağı|Köprü rotası|Rota sürümü",
  "uk-UA":
    "Усі|Напрямок мосту|Ідентифікатор повідомлення|Мережа недоступна|Повернення з вихідного ланцюга|Джерело TAIRA|Маршрут мосту|Версія маршруту",
  "ur-PK":
    "سبھی|برج کی سمت|پیغام شناخت کنندہ|نیٹ ورک دستیاب نہیں|ماخذ چین سے واپسی|TAIRA ماخذ|برج کا راستہ|راستے کا ورژن",
  "vi-VN":
    "Tất cả|Hướng cầu nối|Mã thông điệp|Mạng không khả dụng|Trả về từ chuỗi nguồn|Nguồn TAIRA|Tuyến cầu nối|Phiên bản tuyến",
  "zh-CN":
    "全部|桥接方向|消息标识|网络不可用|从源链返回|从 TAIRA 发出|桥接路径|路径版本",
  "zh-TW":
    "全部|橋接方向|訊息識別碼|網路無法使用|從來源鏈返回|從 TAIRA 發出|橋接路徑|路徑版本",
};

export const SCCP_READ_TRANSLATIONS = Object.fromEntries([
  ["en-US", Object.fromEntries(keys.map((key) => [key, key]))],
  ...Object.entries(rows).map(([locale, row]) => {
    const values = row.split("|");
    if (values.length !== keys.length)
      throw new Error(`Invalid SCCP translations: ${locale}`);
    return [
      locale,
      Object.fromEntries(keys.map((key, index) => [key, values[index]])),
    ];
  }),
  ...(["egy-Egyp", "akk-Xsux"] as const).map((locale) => [
    locale,
    Object.fromEntries(
      keys.map((key) => [key, composeHistoricalTranslation(locale, key)]),
    ),
  ]),
]) as Record<SupportedLocale, Record<string, string>>;
