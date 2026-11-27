import type { SupportedLocale } from "@/i18n/messages";

/**
 * Keys the Staking screen shares with other screens (Send, SCCP, Stats,
 * Subscriptions, VPN, SoraCloud, account setup) whose earlier machine
 * translations used wrong senses, such as a finish line for "Endpoint", a
 * refreshing drink for "Refreshing…", an inheritance for "Asset", or a road
 * lane for "Lane", or broke the spacing around placeholders. Modern locales
 * take the corrected copy; the historical scripts keep their existing
 * renderings. Japanese copy curated in japaneseWalletEditorial.ts stays
 * authoritative, so ja-JP lists only the keys that table does not cover.
 */
export const SHARED_TERM_CORRECTION_KEYS = [
  "Action failed.",
  "Active",
  "Amount exceeds available {label} ({amount} {symbol}).",
  "Asset",
  "Connection error",
  "Endpoint",
  "Fee",
  "Lane",
  "Load more",
  "None",
  "Refresh",
  "Refreshing…",
  "Set up network and wallet first.",
  "Unavailable",
  "Unknown",
  "Validators",
  "Wait for endpoint capability inspection to finish.",
  "Writes are blocked until the endpoint identity is verified.",
  "{label} must be greater than zero.",
] as const;

type SharedTermKey = (typeof SHARED_TERM_CORRECTION_KEYS)[number];
type SharedTermTable = Partial<Record<SharedTermKey, string>>;
type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;

const MODERN_TRANSLATIONS = {
  "ar-SA": {
    "Connection error": "خطأ في الاتصال",
    "Action failed.": "فشلت العملية.",
    Active: "نشط",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "يتجاوز المبلغ الرصيد المتاح ({label}: {amount} {symbol}).",
    Asset: "الأصل",
    Endpoint: "نقطة الاتصال",
    Fee: "رسم المعاملة",
    Lane: "مسار التنفيذ",
    "Load more": "تحميل المزيد",
    None: "لا شيء",
    Refresh: "تحديث",
    "Refreshing…": "جارٍ التحديث…",
    "Set up network and wallet first.": "يرجى إعداد الشبكة والمحفظة أولًا.",
    Unavailable: "غير متاح",
    Unknown: "غير معروف",
    Validators: "المدققون",
    "Wait for endpoint capability inspection to finish.":
      "يرجى الانتظار حتى يكتمل فحص إمكانات نقطة الاتصال.",
    "Writes are blocked until the endpoint identity is verified.":
      "عمليات الكتابة محظورة حتى يتم التحقق من هوية نقطة الاتصال.",
    "{label} must be greater than zero.":
      "يجب أن تكون قيمة {label} أكبر من الصفر.",
  },
  "az-AZ": {
    "Connection error": "Bağlantı xətası",
    "Action failed.": "Əməliyyat uğursuz oldu.",
    Active: "Aktiv",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Məbləğ mövcud balansdan çoxdur ({label}: {amount} {symbol}).",
    Asset: "Aktiv",
    Endpoint: "Son nöqtə",
    Fee: "Əməliyyat haqqı",
    Lane: "Lane",
    "Load more": "Daha çox yüklə",
    None: "Heç biri",
    Refresh: "Yenilə",
    "Refreshing…": "Yenilənir…",
    "Set up network and wallet first.":
      "Əvvəlcə şəbəkəni və pul kisəsini sazlayın.",
    Unavailable: "Mövcud deyil",
    Unknown: "Naməlum",
    Validators: "Qiymətləndiricilər",
    "Wait for endpoint capability inspection to finish.":
      "Son nöqtənin imkanlarının yoxlanılması tamamlanana qədər gözləyin.",
    "Writes are blocked until the endpoint identity is verified.":
      "Son nöqtənin kimliyi təsdiqlənənə qədər yazma əməliyyatları bloklanır.",
    "{label} must be greater than zero.": "{label} sıfırdan böyük olmalıdır.",
  },
  "ca-ES": {
    "Connection error": "Error de connexió",
    "Action failed.": "L’operació ha fallat.",
    Active: "Actiu",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "L’import supera el saldo disponible ({label}: {amount} {symbol}).",
    Asset: "Actiu",
    Endpoint: "Punt d’accés",
    Fee: "Comissió de xarxa",
    Lane: "Lane",
    "Load more": "Carrega’n més",
    None: "Cap",
    Refresh: "Actualitza",
    "Refreshing…": "Actualitzant…",
    "Set up network and wallet first.":
      "Configura primer la xarxa i la cartera.",
    Unavailable: "No disponible",
    Unknown: "Desconegut",
    Validators: "Validadors",
    "Wait for endpoint capability inspection to finish.":
      "Espera que es completi la comprovació de les capacitats del punt d’accés.",
    "Writes are blocked until the endpoint identity is verified.":
      "Les operacions d’escriptura estan bloquejades fins que es verifiqui la identitat del punt d’accés.",
    "{label} must be greater than zero.":
      "El valor del camp «{label}» ha de ser superior a zero.",
  },
  "cs-CZ": {
    "Connection error": "Chyba připojení",
    "Action failed.": "Akce se nezdařila.",
    Active: "Aktivní",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Částka přesahuje dostupný zůstatek ({label}: {amount} {symbol}).",
    Asset: "Aktivum",
    Endpoint: "Koncový bod",
    Fee: "Poplatek",
    Lane: "Kanál",
    "Load more": "Načíst další",
    None: "Nic",
    Refresh: "Obnovit",
    "Refreshing…": "Obnovování…",
    "Set up network and wallet first.": "Nejprve nastavte síť a peněženku.",
    Unavailable: "Nedostupné",
    Unknown: "Neznámé",
    Validators: "Validátoři",
    "Wait for endpoint capability inspection to finish.":
      "Počkejte na dokončení kontroly podporovaných funkcí koncového bodu.",
    "Writes are blocked until the endpoint identity is verified.":
      "Operace zápisu jsou blokovány, dokud nebude ověřena identita koncového bodu.",
    "{label} must be greater than zero.":
      "Hodnota pole „{label}“ musí být větší než nula.",
  },
  "de-DE": {
    "Connection error": "Verbindungsfehler",
    "Action failed.": "Die Aktion ist fehlgeschlagen.",
    Active: "Aktiv",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Der Betrag übersteigt das verfügbare Guthaben ({label}: {amount} {symbol}).",
    Asset: "Vermögenswert",
    Endpoint: "Endpunkt",
    Fee: "Gebühr",
    Lane: "Lane",
    "Load more": "Mehr laden",
    None: "Keine",
    Refresh: "Aktualisieren",
    "Refreshing…": "Wird aktualisiert…",
    "Set up network and wallet first.":
      "Richten Sie zuerst das Netzwerk und die Wallet ein.",
    Unavailable: "Nicht verfügbar",
    Unknown: "Unbekannt",
    Validators: "Validatoren",
    "Wait for endpoint capability inspection to finish.":
      "Warten Sie, bis die Prüfung der unterstützten Funktionen des Endpunkts abgeschlossen ist.",
    "Writes are blocked until the endpoint identity is verified.":
      "Schreiboperationen sind blockiert, bis die Identität des Endpunkts verifiziert ist.",
    "{label} must be greater than zero.":
      "Der Wert für „{label}“ muss größer als null sein.",
  },
  "es-ES": {
    "Connection error": "Error de conexión",
    "Action failed.": "La operación ha fallado.",
    Active: "Activo",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "La cantidad supera el saldo disponible ({label}: {amount} {symbol}).",
    Asset: "Activo",
    Endpoint: "Punto de acceso",
    Fee: "Comisión de red",
    Lane: "Lane",
    "Load more": "Cargar más",
    None: "Ninguno",
    Refresh: "Actualizar",
    "Refreshing…": "Actualizando…",
    "Set up network and wallet first.":
      "Configura primero la red y la cartera.",
    Unavailable: "No disponible",
    Unknown: "Desconocido",
    Validators: "Validadores",
    "Wait for endpoint capability inspection to finish.":
      "Espera a que termine la comprobación de las capacidades del punto de acceso.",
    "Writes are blocked until the endpoint identity is verified.":
      "Las operaciones de escritura están bloqueadas hasta que se verifique la identidad del punto de acceso.",
    "{label} must be greater than zero.":
      "El valor del campo «{label}» debe ser mayor que cero.",
  },
  "fa-IR": {
    "Connection error": "خطای اتصال",
    "Action failed.": "عملیات ناموفق بود.",
    Active: "فعال",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "مقدار واردشده از موجودی در دسترس بیشتر است ({label}: {amount} {symbol}).",
    Asset: "دارایی",
    Endpoint: "نقطه پایانی",
    Fee: "کارمزد",
    Lane: "مسیر اجرا",
    "Load more": "بارگذاری بیشتر",
    None: "هیچ‌کدام",
    Refresh: "تازه‌سازی",
    "Refreshing…": "در حال تازه‌سازی…",
    "Set up network and wallet first.": "ابتدا شبکه و کیف پول را تنظیم کنید.",
    Unavailable: "در دسترس نیست",
    Unknown: "نامشخص",
    Validators: "اعتبارسنج‌ها",
    "Wait for endpoint capability inspection to finish.":
      "منتظر بمانید تا بررسی قابلیت‌های نقطه پایانی کامل شود.",
    "Writes are blocked until the endpoint identity is verified.":
      "تا زمان تأیید هویت نقطه پایانی، عملیات نوشتن مجاز نیست.",
    "{label} must be greater than zero.": "{label} باید بیشتر از صفر باشد.",
  },
  "fi-FI": {
    "Connection error": "Yhteysvirhe",
    "Action failed.": "Toiminto epäonnistui.",
    Active: "Aktiivinen",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Määrä ylittää käytettävissä olevan saldon ({label}: {amount} {symbol}).",
    Asset: "Omaisuuserä",
    Endpoint: "Päätepiste",
    Fee: "Maksu",
    Lane: "Lane",
    "Load more": "Lataa lisää",
    None: "Ei mitään",
    Refresh: "Päivitä",
    "Refreshing…": "Päivitetään…",
    "Set up network and wallet first.": "Määritä ensin verkko ja lompakko.",
    Unavailable: "Ei käytettävissä",
    Unknown: "Tuntematon",
    Validators: "Validaattorit",
    "Wait for endpoint capability inspection to finish.":
      "Odota, kunnes päätepisteen tukemien toimintojen tarkistus on valmis.",
    "Writes are blocked until the endpoint identity is verified.":
      "Kirjoitusoperaatiot on estetty, kunnes päätepisteen identiteetti on varmennettu.",
    "{label} must be greater than zero.":
      "{label}: arvon on oltava suurempi kuin nolla.",
  },
  "fr-FR": {
    "Connection error": "Erreur de connexion",
    "Action failed.": "L’opération a échoué.",
    Active: "Actif",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Le montant dépasse le solde disponible ({label} : {amount} {symbol}).",
    Asset: "Actif",
    Endpoint: "Point d’accès",
    Fee: "Frais",
    Lane: "Lane",
    "Load more": "Charger plus",
    None: "Aucun",
    Refresh: "Actualiser",
    "Refreshing…": "Actualisation…",
    "Set up network and wallet first.":
      "Configurez d’abord le réseau et le portefeuille.",
    Unavailable: "Indisponible",
    Unknown: "Inconnu",
    Validators: "Validateurs",
    "Wait for endpoint capability inspection to finish.":
      "Attendez la fin de la vérification des capacités du point d’accès.",
    "Writes are blocked until the endpoint identity is verified.":
      "Les opérations d’écriture sont bloquées tant que l’identité du point d’accès n’a pas été vérifiée.",
    "{label} must be greater than zero.":
      "La valeur du champ « {label} » doit être supérieure à zéro.",
  },
  "he-IL": {
    "Connection error": "שגיאת חיבור",
    "Action failed.": "הפעולה נכשלה.",
    Active: "פעיל",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "הסכום חורג מהיתרה הזמינה ({label}: {amount} {symbol}).",
    Asset: "נכס",
    Endpoint: "נקודת קצה",
    Fee: "עמלת רשת",
    Lane: "נתיב ביצוע",
    "Load more": "טען עוד",
    None: "אין",
    Refresh: "רענן",
    "Refreshing…": "מרענן נתונים…",
    "Set up network and wallet first.": "יש להגדיר תחילה את הרשת ואת הארנק.",
    Unavailable: "אין זמינות",
    Unknown: "לא ידוע",
    Validators: "מאמתים",
    "Wait for endpoint capability inspection to finish.":
      "יש להמתין לסיום בדיקת היכולות של נקודת הקצה.",
    "Writes are blocked until the endpoint identity is verified.":
      "פעולות הכתיבה חסומות עד לאימות זהות נקודת הקצה.",
    "{label} must be greater than zero.":
      "הערך בשדה {label} חייב להיות גדול מאפס.",
  },
  "hi-IN": {
    "Connection error": "कनेक्शन में त्रुटि",
    "Action failed.": "कार्रवाई विफल रही।",
    Active: "सक्रिय",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "राशि उपलब्ध शेष राशि से अधिक है ({label}: {amount} {symbol})।",
    Asset: "एसेट",
    Endpoint: "एंडपॉइंट",
    Fee: "शुल्क",
    Lane: "निष्पादन लेन",
    "Load more": "और लोड करें",
    None: "कोई नहीं",
    Refresh: "रीफ़्रेश करें",
    "Refreshing…": "रीफ़्रेश हो रहा है…",
    "Set up network and wallet first.": "पहले नेटवर्क और वॉलेट सेट अप करें।",
    Unavailable: "अनुपलब्ध",
    Unknown: "अज्ञात",
    Validators: "सत्यापनकर्ता",
    "Wait for endpoint capability inspection to finish.":
      "एंडपॉइंट की क्षमताओं की जाँच पूरी होने तक प्रतीक्षा करें।",
    "Writes are blocked until the endpoint identity is verified.":
      "एंडपॉइंट की पहचान सत्यापित होने तक राइट ऑपरेशन की अनुमति नहीं है।",
    "{label} must be greater than zero.": "{label} शून्य से अधिक होनी चाहिए।",
  },
  "hu-HU": {
    "Connection error": "Kapcsolati hiba",
    "Action failed.": "A művelet nem sikerült.",
    Active: "Aktív",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Az összeg meghaladja a rendelkezésre álló egyenleget ({label}: {amount} {symbol}).",
    Asset: "Eszköz",
    Endpoint: "Végpont",
    Fee: "Díj",
    Lane: "Lane",
    "Load more": "Továbbiak betöltése",
    None: "Nincs",
    Refresh: "Frissítés",
    "Refreshing…": "Frissítés…",
    "Set up network and wallet first.":
      "Először állítsa be a hálózatot és a tárcát.",
    Unavailable: "Nem érhető el",
    Unknown: "Ismeretlen",
    Validators: "Validátorok",
    "Wait for endpoint capability inspection to finish.":
      "Várja meg, amíg befejeződik a végpont támogatott funkcióinak ellenőrzése.",
    "Writes are blocked until the endpoint identity is verified.":
      "Az írási műveletek a végpont azonosságának igazolásáig tiltva vannak.",
    "{label} must be greater than zero.":
      "{label}: az értéknek nullánál nagyobbnak kell lennie.",
  },
  "id-ID": {
    "Connection error": "Kesalahan koneksi",
    "Action failed.": "Tindakan gagal.",
    Active: "Aktif",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Jumlah melebihi saldo yang tersedia ({label}: {amount} {symbol}).",
    Asset: "Aset",
    Endpoint: "Alamat endpoint",
    Fee: "Biaya",
    Lane: "Lane",
    "Load more": "Muat lebih banyak",
    None: "Tidak ada",
    Refresh: "Muat ulang",
    "Refreshing…": "Memuat ulang…",
    "Set up network and wallet first.":
      "Atur jaringan dan dompet terlebih dahulu.",
    Unavailable: "Tidak tersedia",
    Unknown: "Tidak diketahui",
    Validators: "Validator",
    "Wait for endpoint capability inspection to finish.":
      "Tunggu hingga pemeriksaan kapabilitas endpoint selesai.",
    "Writes are blocked until the endpoint identity is verified.":
      "Operasi tulis diblokir hingga identitas endpoint terverifikasi.",
    "{label} must be greater than zero.": "{label} harus lebih besar dari nol.",
  },
  "it-IT": {
    "Connection error": "Errore di connessione",
    "Action failed.": "L’operazione non è riuscita.",
    Active: "Attivo",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "L’importo supera il saldo disponibile ({label}: {amount} {symbol}).",
    Asset: "Criptoasset",
    Endpoint: "Endpoint API",
    Fee: "Commissione di rete",
    Lane: "Lane",
    "Load more": "Carica altro",
    None: "Nessuno",
    Refresh: "Aggiorna",
    "Refreshing…": "Aggiornamento…",
    "Set up network and wallet first.":
      "Configura prima la rete e il portafoglio.",
    Unavailable: "Non disponibile",
    Unknown: "Sconosciuto",
    Validators: "Validatori",
    "Wait for endpoint capability inspection to finish.":
      "Attendi il completamento della verifica delle funzionalità dell’endpoint.",
    "Writes are blocked until the endpoint identity is verified.":
      "Le operazioni di scrittura sono bloccate finché l’identità dell’endpoint non viene verificata.",
    "{label} must be greater than zero.":
      "Il valore del campo «{label}» deve essere maggiore di zero.",
  },
  "ja-JP": {
    "Connection error": "接続エラー",
    "Action failed.": "操作に失敗しました。",
    Active: "アクティブ",
    Asset: "資産",
    Fee: "手数料",
    Lane: "レーン",
    "Load more": "さらに読み込む",
    None: "なし",
    "Set up network and wallet first.":
      "先にネットワークとウォレットを設定してください。",
    Unknown: "不明",
    Validators: "バリデーター",
  },
  "ko-KR": {
    "Connection error": "연결 오류",
    "Action failed.": "작업에 실패했습니다.",
    Active: "활성",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "입력한 금액이 사용 가능한 잔액을 초과합니다 ({label}: {amount} {symbol}).",
    Asset: "자산",
    Endpoint: "엔드포인트",
    Fee: "수수료",
    Lane: "레인",
    "Load more": "더 보기",
    None: "없음",
    Refresh: "새로고침",
    "Refreshing…": "새로고침 중…",
    "Set up network and wallet first.": "먼저 네트워크와 지갑을 설정해 주세요.",
    Unavailable: "사용 불가",
    Unknown: "알 수 없음",
    Validators: "검증인",
    "Wait for endpoint capability inspection to finish.":
      "엔드포인트의 지원 기능 확인이 완료될 때까지 기다려 주세요.",
    "Writes are blocked until the endpoint identity is verified.":
      "엔드포인트의 식별 정보가 검증될 때까지 쓰기 작업이 차단됩니다.",
    "{label} must be greater than zero.": "{label} 값은 0보다 커야 합니다.",
  },
  "ms-MY": {
    "Connection error": "Ralat sambungan",
    "Action failed.": "Tindakan gagal.",
    Active: "Aktif",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Amaun melebihi baki yang tersedia ({label}: {amount} {symbol}).",
    Asset: "Aset",
    Endpoint: "Titik akhir",
    Fee: "Fi transaksi",
    Lane: "Lane",
    "Load more": "Muat lagi",
    None: "Tiada",
    Refresh: "Muat semula",
    "Refreshing…": "Memuat semula…",
    "Set up network and wallet first.":
      "Konfigurasikan rangkaian dan dompet terlebih dahulu.",
    Unavailable: "Tidak tersedia",
    Unknown: "Tidak diketahui",
    Validators: "Pengesah",
    "Wait for endpoint capability inspection to finish.":
      "Tunggu sehingga pemeriksaan keupayaan titik akhir selesai.",
    "Writes are blocked until the endpoint identity is verified.":
      "Operasi tulis disekat sehingga identiti titik akhir disahkan.",
    "{label} must be greater than zero.":
      "{label} mestilah lebih besar daripada sifar.",
  },
  "nb-NO": {
    "Connection error": "Tilkoblingsfeil",
    "Action failed.": "Handlingen mislyktes.",
    Active: "Aktiv",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Beløpet overstiger tilgjengelig saldo ({label}: {amount} {symbol}).",
    Asset: "Eiendel",
    Endpoint: "Endepunkt",
    Fee: "Gebyr",
    Lane: "Lane",
    "Load more": "Last inn flere",
    None: "Ingen",
    Refresh: "Oppdater",
    "Refreshing…": "Oppdaterer…",
    "Set up network and wallet first.": "Sett opp nettverk og lommebok først.",
    Unavailable: "Ikke tilgjengelig",
    Unknown: "Ukjent",
    Validators: "Validatorer",
    "Wait for endpoint capability inspection to finish.":
      "Vent til kontrollen av endepunktets støttede funksjoner er fullført.",
    "Writes are blocked until the endpoint identity is verified.":
      "Skriveoperasjoner er blokkert til endepunktets identitet er verifisert.",
    "{label} must be greater than zero.": "{label} må være større enn null.",
  },
  "nl-NL": {
    "Connection error": "Verbindingsfout",
    "Action failed.": "De actie is mislukt.",
    Active: "Actief",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Het bedrag is hoger dan het beschikbare saldo ({label}: {amount} {symbol}).",
    Asset: "Token",
    Endpoint: "Eindpunt",
    Fee: "Vergoeding",
    Lane: "Lane",
    "Load more": "Meer laden",
    None: "Geen",
    Refresh: "Vernieuwen",
    "Refreshing…": "Bezig met vernieuwen…",
    "Set up network and wallet first.":
      "Stel eerst het netwerk en de wallet in.",
    Unavailable: "Niet beschikbaar",
    Unknown: "Onbekend",
    Validators: "Validatoren",
    "Wait for endpoint capability inspection to finish.":
      "Wacht tot is gecontroleerd welke functies het eindpunt ondersteunt.",
    "Writes are blocked until the endpoint identity is verified.":
      "Schrijfbewerkingen zijn geblokkeerd totdat de identiteit van het eindpunt is geverifieerd.",
    "{label} must be greater than zero.":
      "De waarde voor ‘{label}’ moet groter zijn dan nul.",
  },
  "pl-PL": {
    "Connection error": "Błąd połączenia",
    "Action failed.": "Nie udało się wykonać operacji.",
    Active: "Aktywne",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Kwota przekracza dostępne saldo ({label}: {amount} {symbol}).",
    Asset: "Aktywo",
    Endpoint: "Punkt końcowy",
    Fee: "Opłata",
    Lane: "Kanał",
    "Load more": "Wczytaj więcej",
    None: "Brak",
    Refresh: "Odśwież",
    "Refreshing…": "Odświeżanie…",
    "Set up network and wallet first.": "Najpierw skonfiguruj sieć i portfel.",
    Unavailable: "Niedostępne",
    Unknown: "Nieznane",
    Validators: "Walidatorzy",
    "Wait for endpoint capability inspection to finish.":
      "Poczekaj na zakończenie sprawdzania możliwości punktu końcowego.",
    "Writes are blocked until the endpoint identity is verified.":
      "Operacje zapisu są zablokowane do czasu potwierdzenia tożsamości punktu końcowego.",
    "{label} must be greater than zero.":
      "Wartość pola „{label}” musi być większa od zera.",
  },
  "pt-PT": {
    "Connection error": "Erro de ligação",
    "Action failed.": "A operação falhou.",
    Active: "Ativo",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "O valor excede o saldo disponível ({label}: {amount} {symbol}).",
    Asset: "Ativo",
    Endpoint: "Ponto de acesso",
    Fee: "Taxa",
    Lane: "Lane",
    "Load more": "Carregar mais",
    None: "Nenhum",
    Refresh: "Atualizar",
    "Refreshing…": "A atualizar…",
    "Set up network and wallet first.":
      "Configure primeiro a rede e a carteira.",
    Unavailable: "Indisponível",
    Unknown: "Desconhecido",
    Validators: "Validadores",
    "Wait for endpoint capability inspection to finish.":
      "Aguarde a conclusão da verificação das capacidades do ponto de acesso.",
    "Writes are blocked until the endpoint identity is verified.":
      "As operações de escrita estão bloqueadas até que a identidade do ponto de acesso seja verificada.",
    "{label} must be greater than zero.":
      "O valor do campo «{label}» tem de ser superior a zero.",
  },
  "ru-RU": {
    "Connection error": "Ошибка подключения",
    "Action failed.": "Не удалось выполнить действие.",
    Active: "Активно",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Сумма превышает доступный баланс ({label}: {amount} {symbol}).",
    Asset: "Актив",
    Endpoint: "Конечная точка",
    Fee: "Комиссия сети",
    Lane: "Лейн",
    "Load more": "Загрузить ещё",
    None: "Нет",
    Refresh: "Обновить",
    "Refreshing…": "Обновление…",
    "Set up network and wallet first.": "Сначала настройте сеть и кошелёк.",
    Unavailable: "Недоступно",
    Unknown: "Неизвестно",
    Validators: "Валидаторы",
    "Wait for endpoint capability inspection to finish.":
      "Дождитесь завершения проверки возможностей конечной точки.",
    "Writes are blocked until the endpoint identity is verified.":
      "Операции записи заблокированы до подтверждения подлинности конечной точки.",
    "{label} must be greater than zero.":
      "Значение поля «{label}» должно быть больше нуля.",
  },
  "sl-SI": {
    "Connection error": "Napaka pri povezavi",
    "Action failed.": "Dejanje ni uspelo.",
    Active: "Aktivno",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Znesek presega razpoložljivo stanje ({label}: {amount} {symbol}).",
    Asset: "Sredstvo",
    Endpoint: "Končna točka",
    Fee: "Omrežna pristojbina",
    Lane: "Izvedbeni segment",
    "Load more": "Naloži več",
    None: "Brez",
    Refresh: "Osveži",
    "Refreshing…": "Osveževanje…",
    "Set up network and wallet first.":
      "Najprej nastavite omrežje in denarnico.",
    Unavailable: "Ni na voljo",
    Unknown: "Neznano",
    Validators: "Validatorji",
    "Wait for endpoint capability inspection to finish.":
      "Počakajte, da se preverjanje zmožnosti končne točke konča.",
    "Writes are blocked until the endpoint identity is verified.":
      "Oddaja transakcij je onemogočena, dokler identiteta končne točke ni preverjena.",
    "{label} must be greater than zero.": "{label} mora biti večji od nič.",
  },
  "sr-RS": {
    "Connection error": "Грешка при повезивању",
    "Action failed.": "Операција није успела.",
    Active: "Активно",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Износ премашује доступни салдо ({label}: {amount} {symbol}).",
    Asset: "Токен",
    Endpoint: "Приступна тачка",
    Fee: "Накнада",
    Lane: "Лејн",
    "Load more": "Учитај још",
    None: "Нема",
    Refresh: "Освежи",
    "Refreshing…": "Освежавање…",
    "Set up network and wallet first.": "Прво подесите мрежу и новчаник.",
    Unavailable: "Недоступно",
    Unknown: "Непознато",
    Validators: "Валидатори",
    "Wait for endpoint capability inspection to finish.":
      "Сачекајте да се заврши провера могућности приступне тачке.",
    "Writes are blocked until the endpoint identity is verified.":
      "Операције уписа су блокиране док се не потврди идентитет приступне тачке.",
    "{label} must be greater than zero.":
      "Вредност поља „{label}“ мора бити већа од нуле.",
  },
  "tr-TR": {
    "Connection error": "Bağlantı hatası",
    "Action failed.": "İşlem başarısız oldu.",
    Active: "Aktif",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Tutar, kullanılabilir bakiyeyi aşıyor ({label}: {amount} {symbol}).",
    Asset: "Varlık",
    Endpoint: "Uç nokta",
    Fee: "Ücret",
    Lane: "Lane",
    "Load more": "Daha fazlasını yükle",
    None: "Yok",
    Refresh: "Yenile",
    "Refreshing…": "Yenileniyor…",
    "Set up network and wallet first.": "Önce ağı ve cüzdanı yapılandırın.",
    Unavailable: "Kullanılamıyor",
    Unknown: "Bilinmiyor",
    Validators: "Doğrulayıcılar",
    "Wait for endpoint capability inspection to finish.":
      "Uç noktanın desteklediği işlemler kontrol edilene kadar bekleyin.",
    "Writes are blocked until the endpoint identity is verified.":
      "Uç noktanın kimliği doğrulanana kadar yazma işlemleri engellenir.",
    "{label} must be greater than zero.": "{label} sıfırdan büyük olmalıdır.",
  },
  "uk-UA": {
    "Connection error": "Помилка з’єднання",
    "Action failed.": "Не вдалося виконати дію.",
    Active: "Активно",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Сума перевищує доступний баланс ({label}: {amount} {symbol}).",
    Asset: "Актив",
    Endpoint: "Кінцева точка",
    Fee: "Комісія мережі",
    Lane: "Лейн",
    "Load more": "Завантажити ще",
    None: "Немає",
    Refresh: "Оновити",
    "Refreshing…": "Оновлення…",
    "Set up network and wallet first.":
      "Спочатку налаштуйте мережу й гаманець.",
    Unavailable: "Недоступно",
    Unknown: "Невідомо",
    Validators: "Валідатори",
    "Wait for endpoint capability inspection to finish.":
      "Дочекайтеся завершення перевірки можливостей кінцевої точки.",
    "Writes are blocked until the endpoint identity is verified.":
      "Операції запису заблоковано до підтвердження автентичності кінцевої точки.",
    "{label} must be greater than zero.":
      "Значення поля «{label}» має бути більшим за нуль.",
  },
  "ur-PK": {
    "Connection error": "کنکشن میں خرابی",
    "Action failed.": "کارروائی ناکام ہو گئی۔",
    Active: "فعال",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "رقم دستیاب بیلنس سے زیادہ ہے ({label}: {amount} {symbol})۔",
    Asset: "اثاثہ",
    Endpoint: "اینڈ پوائنٹ",
    Fee: "فیس",
    Lane: "ایگزیکیوشن لین",
    "Load more": "مزید لوڈ کریں",
    None: "کوئی نہیں",
    Refresh: "ریفریش کریں",
    "Refreshing…": "ریفریش ہو رہا ہے…",
    "Set up network and wallet first.": "پہلے نیٹ ورک اور والیٹ سیٹ اپ کریں۔",
    Unavailable: "دستیاب نہیں",
    Unknown: "نامعلوم",
    Validators: "تصدیق کنندگان",
    "Wait for endpoint capability inspection to finish.":
      "اینڈ پوائنٹ کی صلاحیتوں کی جانچ مکمل ہونے کا انتظار کریں۔",
    "Writes are blocked until the endpoint identity is verified.":
      "اینڈ پوائنٹ کی شناخت کی تصدیق ہونے تک رائٹ آپریشنز کی اجازت نہیں ہے۔",
    "{label} must be greater than zero.": "{label} صفر سے زیادہ ہونی چاہیے۔",
  },
  "vi-VN": {
    "Connection error": "Lỗi kết nối",
    "Action failed.": "Thao tác không thành công.",
    Active: "Đang hoạt động",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Số tiền vượt quá số dư khả dụng ({label}: {amount} {symbol}).",
    Asset: "Tài sản",
    Endpoint: "Điểm cuối",
    Fee: "Phí",
    Lane: "Lane",
    "Load more": "Tải thêm",
    None: "Không có",
    Refresh: "Làm mới",
    "Refreshing…": "Đang làm mới…",
    "Set up network and wallet first.": "Vui lòng thiết lập mạng và ví trước.",
    Unavailable: "Không khả dụng",
    Unknown: "Không xác định",
    Validators: "Trình xác thực",
    "Wait for endpoint capability inspection to finish.":
      "Vui lòng chờ quá trình kiểm tra khả năng hỗ trợ của điểm cuối hoàn tất.",
    "Writes are blocked until the endpoint identity is verified.":
      "Các thao tác ghi bị chặn cho đến khi danh tính của điểm cuối được xác minh.",
    "{label} must be greater than zero.": "{label} phải lớn hơn 0.",
  },
  "zh-CN": {
    "Connection error": "连接错误",
    "Action failed.": "操作失败。",
    Active: "活跃",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "数量超过可用余额（{label}：{amount} {symbol}）。",
    Asset: "资产",
    Endpoint: "端点",
    Fee: "手续费",
    Lane: "执行通道",
    "Load more": "加载更多",
    None: "无",
    Refresh: "刷新",
    "Refreshing…": "刷新中…",
    "Set up network and wallet first.": "请先设置网络和钱包。",
    Unavailable: "不可用",
    Unknown: "未知",
    Validators: "验证器",
    "Wait for endpoint capability inspection to finish.":
      "请等待端点功能检查完成。",
    "Writes are blocked until the endpoint identity is verified.":
      "端点身份通过验证前，无法执行写入操作。",
    "{label} must be greater than zero.": "{label} 必须大于 0。",
  },
  "zh-TW": {
    "Connection error": "連線錯誤",
    "Action failed.": "操作失敗。",
    Active: "活躍",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "金額超過可用餘額（{label}：{amount} {symbol}）。",
    Asset: "資產",
    Endpoint: "端點",
    Fee: "手續費",
    Lane: "執行通道",
    "Load more": "載入更多",
    None: "無",
    Refresh: "重新整理",
    "Refreshing…": "重新整理中…",
    "Set up network and wallet first.": "請先設定網路和錢包。",
    Unavailable: "無法使用",
    Unknown: "未知",
    Validators: "驗證器",
    "Wait for endpoint capability inspection to finish.":
      "請等待端點功能檢查完成。",
    "Writes are blocked until the endpoint identity is verified.":
      "端點身分通過驗證前，無法執行寫入操作。",
    "{label} must be greater than zero.": "{label} 必須大於 0。",
  },
} satisfies Record<ModernLocale, SharedTermTable>;

export const SHARED_TERM_CORRECTIONS = {
  ...MODERN_TRANSLATIONS,
  "egy-Egyp": {},
  "akk-Xsux": {},
} satisfies Record<Exclude<SupportedLocale, "en-US">, SharedTermTable>;
