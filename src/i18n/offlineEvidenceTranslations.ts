import { composeHistoricalTranslation } from "@/i18n/ancientTranslations";
import type { SupportedLocale } from "@/i18n/messages";

export const OFFLINE_EVIDENCE_TRANSLATION_KEYS = [
  "Offline evidence",
  "Scheme ID",
  "Wallet ID",
  "Entrypoint hash",
  "Epoch boundary",
  "Unverified evidence",
  "Evidence must be verified before use.",
  "Load receipt",
  "Load finality",
  "Load epoch",
  "Ledger finality",
  "Ledger epoch",
  "Action",
  "Request ID",
] as const;

type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;
// Columns follow OFFLINE_EVIDENCE_TRANSLATION_KEYS; load refers to funding an offline wallet.
const rows: Record<ModernLocale, string> = {
  "ar-SA":
    "أدلة المحفظة دون اتصال|معرّف المخطط|معرّف المحفظة|بصمة نقطة الدخول|حد الحقبة|أدلة غير متحقق منها|يجب التحقق من الأدلة قبل استخدامها.|إيصال التمويل|نهائية التمويل|حقبة التمويل|نهائية السجل|حقبة السجل|الإجراء|معرّف الطلب",
  "az-AZ":
    "Oflayn sübutlar|Sxem identifikatoru|Pulqabı identifikatoru|Giriş nöqtəsinin heşi|Dövr sərhədi|Yoxlanılmamış sübutlar|Sübutlar istifadədən əvvəl yoxlanılmalıdır.|Yükləmə qəbzi|Yükləmənin yekunluğu|Yükləmə dövrü|Reyestrin yekunluğu|Reyestr dövrü|Əməliyyat|Sorğu identifikatoru",
  "ca-ES":
    "Evidències fora de línia|Identificador d’esquema|Identificador de cartera|Hash del punt d’entrada|Límit d’època|Evidències sense verificar|Cal verificar les evidències abans d’utilitzar-les.|Rebut de càrrega|Finalitat de la càrrega|Època de càrrega|Finalitat del registre|Època del registre|Operació|Identificador de sol·licitud",
  "cs-CZ":
    "Offline důkazy|Identifikátor schématu|Identifikátor peněženky|Hash vstupního bodu|Hranice epochy|Neověřené důkazy|Důkazy je nutné před použitím ověřit.|Potvrzení dobití|Konečnost dobití|Epocha dobití|Konečnost účetní knihy|Epocha účetní knihy|Akce|Identifikátor požadavku",
  "de-DE":
    "Offline-Nachweise|Schema-ID|Wallet-ID|Hash des Einstiegspunkts|Epochengrenze|Ungeprüfte Nachweise|Nachweise müssen vor der Verwendung geprüft werden.|Aufladebeleg|Finalität der Aufladung|Epoche der Aufladung|Finalität des Ledgers|Epoche des Ledgers|Aktion|Anfrage-ID",
  "es-ES":
    "Evidencias sin conexión|Identificador del esquema|Identificador de la cartera|Hash del punto de entrada|Límite de época|Evidencias sin verificar|Las evidencias deben verificarse antes de usarse.|Recibo de carga|Finalidad de la carga|Época de carga|Finalidad del registro|Época del registro|Acción|Identificador de solicitud",
  "fa-IR":
    "شواهد آفلاین|شناسه طرح|شناسه کیف پول|هش نقطه ورود|مرز دوره|شواهد تأییدنشده|شواهد باید پیش از استفاده تأیید شوند.|رسید شارژ|قطعیت شارژ|دوره شارژ|قطعیت دفتر کل|دوره دفتر کل|عملیات|شناسه درخواست",
  "fi-FI":
    "Offline-todisteet|Mallin tunniste|Lompakon tunniste|Aloituskohdan tiiviste|Aikakauden raja|Vahvistamattomat todisteet|Todisteet on vahvistettava ennen käyttöä.|Latauskuitti|Latauksen lopullisuus|Latauksen aikakausi|Tilikirjan lopullisuus|Tilikirjan aikakausi|Toiminto|Pyynnön tunniste",
  "fr-FR":
    "Preuves hors ligne|Identifiant du schéma|Identifiant du portefeuille|Empreinte du point d’entrée|Limite d’époque|Preuves non vérifiées|Les preuves doivent être vérifiées avant utilisation.|Reçu de chargement|Finalité du chargement|Époque du chargement|Finalité du registre|Époque du registre|Opération|Identifiant de la demande",
  "he-IL":
    "ראיות לא מקוונות|מזהה סכימה|מזהה ארנק|גיבוב נקודת הכניסה|גבול תקופה|ראיות שלא אומתו|יש לאמת את הראיות לפני השימוש.|קבלת טעינה|סופיות הטעינה|תקופת הטעינה|סופיות היומן|תקופת היומן|פעולה|מזהה בקשה",
  "hi-IN":
    "ऑफ़लाइन साक्ष्य|योजना पहचानकर्ता|वॉलेट पहचानकर्ता|प्रवेश बिंदु हैश|युग सीमा|असत्यापित साक्ष्य|उपयोग से पहले साक्ष्य सत्यापित करना आवश्यक है।|लोड रसीद|लोड की अंतिमता|लोड युग|लेजर की अंतिमता|लेजर युग|कार्रवाई|अनुरोध पहचानकर्ता",
  "hu-HU":
    "Offline bizonyítékok|Sémaazonosító|Tárcaazonosító|Belépési pont hash-e|Korszakhatár|Ellenőrizetlen bizonyítékok|A bizonyítékokat használat előtt ellenőrizni kell.|Feltöltési bizonylat|Feltöltés véglegessége|Feltöltési korszak|Főkönyv véglegessége|Főkönyvi korszak|Művelet|Kérelemazonosító",
  "id-ID":
    "Bukti luring|ID skema|ID dompet|Hash titik masuk|Batas epoch|Bukti belum diverifikasi|Bukti harus diverifikasi sebelum digunakan.|Tanda terima pengisian|Finalitas pengisian|Epoch pengisian|Finalitas buku besar|Epoch buku besar|Tindakan|ID permintaan",
  "it-IT":
    "Prove offline|Identificativo dello schema|Identificativo del portafoglio|Hash del punto di ingresso|Confine dell’epoca|Prove non verificate|Le prove devono essere verificate prima dell’uso.|Ricevuta di ricarica|Finalità della ricarica|Epoca della ricarica|Finalità del registro|Epoca del registro|Azione|Identificativo della richiesta",
  "ja-JP":
    "オフラインの証拠|方式ID|ウォレットID|エントリーポイントのハッシュ|エポック境界|未検証の証拠|証拠は使用前に検証する必要があります。|チャージの受領記録|チャージの確定証拠|チャージのエポック|台帳の確定証拠|台帳のエポック|操作|リクエストID",
  "ko-KR":
    "오프라인 증거|체계 ID|지갑 ID|진입점 해시|에포크 경계|검증되지 않은 증거|증거는 사용 전에 검증해야 합니다.|충전 영수증|충전 최종성|충전 에포크|원장 최종성|원장 에포크|작업|요청 ID",
  "ms-MY":
    "Bukti luar talian|ID skim|ID dompet|Cincangan titik masuk|Sempadan epok|Bukti belum disahkan|Bukti mesti disahkan sebelum digunakan.|Resit tambah nilai|Kemuktamadan tambah nilai|Epok tambah nilai|Kemuktamadan lejar|Epok lejar|Tindakan|ID permintaan",
  "nb-NO":
    "Frakoblede bevis|Skjema-ID|Lommebok-ID|Hash for inngangspunkt|Epokegrense|Uverifiserte bevis|Bevis må verifiseres før bruk.|Kvittering for påfyll|Endelighet for påfyll|Epoke for påfyll|Endelighet for hovedbok|Hovedbokepoke|Handling|Forespørsels-ID",
  "nl-NL":
    "Offline bewijzen|Schema-ID|Portemonnee-ID|Hash van ingangspunt|Epochgrens|Ongeverifieerde bewijzen|Bewijzen moeten vóór gebruik worden geverifieerd.|Opwaardeerbewijs|Definitiviteit van opwaardering|Opwaardeerepoch|Definitiviteit van grootboek|Grootboekepoch|Handeling|Verzoek-ID",
  "pl-PL":
    "Dowody offline|Identyfikator schematu|Identyfikator portfela|Hash punktu wejścia|Granica epoki|Niezweryfikowane dowody|Dowody muszą zostać zweryfikowane przed użyciem.|Potwierdzenie doładowania|Ostateczność doładowania|Epoka doładowania|Ostateczność rejestru|Epoka rejestru|Działanie|Identyfikator żądania",
  "pt-PT":
    "Provas offline|Identificador do esquema|Identificador da carteira|Hash do ponto de entrada|Limite de época|Provas não verificadas|As provas devem ser verificadas antes da utilização.|Recibo de carregamento|Finalidade do carregamento|Época do carregamento|Finalidade do registo|Época do registo|Ação|Identificador do pedido",
  "ru-RU":
    "Офлайн-доказательства|Идентификатор схемы|Идентификатор кошелька|Хеш точки входа|Граница эпохи|Непроверенные доказательства|Перед использованием доказательства необходимо проверить.|Квитанция пополнения|Окончательность пополнения|Эпоха пополнения|Окончательность реестра|Эпоха реестра|Действие|Идентификатор запроса",
  "sr-RS":
    "Офлајн докази|Идентификатор шеме|Идентификатор новчаника|Хеш улазне тачке|Граница епохе|Непроверени докази|Докази морају бити проверени пре употребе.|Потврда допуне|Коначност допуне|Епоха допуне|Коначност књиге|Епоха књиге|Радња|Идентификатор захтева",
  "sl-SI":
    "Dokazi brez povezave|Identifikator sheme|Identifikator denarnice|Zgoščena vrednost vstopne točke|Meja epohe|Nepreverjeni dokazi|Dokaze je treba pred uporabo preveriti.|Potrdilo o polnjenju|Dokončnost polnjenja|Epoha polnjenja|Dokončnost knjige|Epoha knjige|Dejanje|Identifikator zahteve",
  "tr-TR":
    "Çevrimdışı kanıtlar|Şema kimliği|Cüzdan kimliği|Giriş noktası özeti|Dönem sınırı|Doğrulanmamış kanıtlar|Kanıtlar kullanılmadan önce doğrulanmalıdır.|Yükleme makbuzu|Yükleme kesinliği|Yükleme dönemi|Defter kesinliği|Defter dönemi|İşlem|İstek kimliği",
  "uk-UA":
    "Офлайн-докази|Ідентифікатор схеми|Ідентифікатор гаманця|Хеш точки входу|Межа епохи|Неперевірені докази|Перед використанням докази потрібно перевірити.|Квитанція поповнення|Остаточність поповнення|Епоха поповнення|Остаточність реєстру|Епоха реєстру|Дія|Ідентифікатор запиту",
  "ur-PK":
    "آف لائن شواہد|اسکیم شناخت کنندہ|والیٹ شناخت کنندہ|داخلہ نقطے کا ہیش|دور کی حد|غیر تصدیق شدہ شواہد|استعمال سے پہلے شواہد کی تصدیق ضروری ہے۔|لوڈ کی رسید|لوڈ کی حتمیت|لوڈ کا دور|لیجر کی حتمیت|لیجر کا دور|کارروائی|درخواست شناخت کنندہ",
  "vi-VN":
    "Bằng chứng ngoại tuyến|Mã lược đồ|Mã ví|Giá trị băm điểm vào|Ranh giới kỷ nguyên|Bằng chứng chưa xác minh|Phải xác minh bằng chứng trước khi sử dụng.|Biên nhận nạp|Tính chung cuộc của lần nạp|Kỷ nguyên nạp|Tính chung cuộc của sổ cái|Kỷ nguyên sổ cái|Thao tác|Mã yêu cầu",
  "zh-CN":
    "离线证据|方案标识|钱包标识|入口点哈希|纪元边界|未经验证的证据|证据必须经过验证才能使用。|充值回执|充值最终性|充值纪元|账本最终性|账本纪元|操作|请求标识",
  "zh-TW":
    "離線證據|方案識別碼|錢包識別碼|進入點雜湊|紀元邊界|未經驗證的證據|證據必須經過驗證才能使用。|儲值收據|儲值最終性|儲值紀元|帳本最終性|帳本紀元|操作|請求識別碼",
};

export const OFFLINE_EVIDENCE_TRANSLATIONS = Object.fromEntries([
  [
    "en-US",
    Object.fromEntries(
      OFFLINE_EVIDENCE_TRANSLATION_KEYS.map((key) => [key, key]),
    ),
  ],
  ...Object.entries(rows).map(([locale, row]) => {
    const values = row.split("|");
    if (values.length !== OFFLINE_EVIDENCE_TRANSLATION_KEYS.length)
      throw new Error(`Invalid offline translations: ${locale}`);
    return [
      locale,
      Object.fromEntries(
        OFFLINE_EVIDENCE_TRANSLATION_KEYS.map((key, index) => [
          key,
          values[index],
        ]),
      ),
    ];
  }),
  ...(["egy-Egyp", "akk-Xsux"] as const).map((locale) => [
    locale,
    Object.fromEntries(
      OFFLINE_EVIDENCE_TRANSLATION_KEYS.map((key) => [
        key,
        composeHistoricalTranslation(locale, key),
      ]),
    ),
  ]),
]) as Record<SupportedLocale, Record<string, string>>;
