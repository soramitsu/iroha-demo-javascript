import type { SupportedLocale } from "@/i18n/messages";

/**
 * Keys the Staking screen shares with other screens, plus the two keys of the
 * Kaigi signal-read warning, whose earlier machine translations used wrong
 * senses, such as a refreshing drink for "Refreshing…" or a road lane for
 * "Lane", broke the spacing around placeholders, or fell back to English.
 * Modern locales take the corrected copy; the historical scripts keep their
 * existing renderings.
 */
export const SHARED_TERM_CORRECTION_KEYS = [
  "Action failed.",
  "Amount exceeds available {label} ({amount} {symbol}).",
  "Asset",
  "Connection error",
  "Endpoint",
  "Fee",
  "Lane",
  "None",
  "Refresh",
  "Refreshing…",
  "Set up network and wallet first.",
  "Unavailable",
  "Wait for endpoint capability inspection to finish.",
  "Waiting for signal",
  "Writes are blocked until the endpoint identity is verified.",
  "{label} must be greater than zero.",
] as const;

export type SharedTermCorrectionKey =
  (typeof SHARED_TERM_CORRECTION_KEYS)[number];

type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;
type SharedTermTable = Record<SharedTermCorrectionKey, string>;

const MODERN_TRANSLATIONS = {
  "ar-SA": {
    "Action failed.": "فشلت العملية.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "يتجاوز المبلغ الرصيد المتاح ({label}: {amount} {symbol}).",
    Asset: "الأصل",
    "Connection error": "خطأ في الاتصال",
    Endpoint: "نقطة الاتصال",
    Fee: "رسم المعاملة",
    Lane: "مسار التنفيذ",
    None: "لا شيء",
    Refresh: "تحديث",
    "Refreshing…": "جارٍ التحديث…",
    "Set up network and wallet first.": "يرجى إعداد الشبكة والمحفظة أولًا.",
    Unavailable: "غير متاح",
    "Wait for endpoint capability inspection to finish.":
      "يرجى الانتظار حتى يكتمل فحص إمكانات نقطة الاتصال.",
    "Waiting for signal": "بانتظار الإشارة",
    "Writes are blocked until the endpoint identity is verified.":
      "عمليات الكتابة محظورة حتى يتم التحقق من هوية نقطة الاتصال.",
    "{label} must be greater than zero.":
      "يجب أن تكون قيمة {label} أكبر من الصفر.",
  },
  "az-AZ": {
    "Action failed.": "Əməliyyat uğursuz oldu.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Məbləğ mövcud balansdan çoxdur ({label}: {amount} {symbol}).",
    Asset: "Aktiv",
    "Connection error": "Bağlantı xətası",
    Endpoint: "Son nöqtə",
    Fee: "Əməliyyat haqqı",
    Lane: "Lane",
    None: "Heç biri",
    Refresh: "Yenilə",
    "Refreshing…": "Yenilənir…",
    "Set up network and wallet first.":
      "Əvvəlcə şəbəkəni və pul kisəsini sazlayın.",
    Unavailable: "Mövcud deyil",
    "Wait for endpoint capability inspection to finish.":
      "Son nöqtənin imkanlarının yoxlanılması tamamlanana qədər gözləyin.",
    "Waiting for signal": "Siqnal gözlənilir",
    "Writes are blocked until the endpoint identity is verified.":
      "Son nöqtənin kimliyi təsdiqlənənə qədər yazma əməliyyatları bloklanır.",
    "{label} must be greater than zero.": "{label} sıfırdan böyük olmalıdır.",
  },
  "ca-ES": {
    "Action failed.": "L’operació ha fallat.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "L’import supera el saldo disponible ({label}: {amount} {symbol}).",
    Asset: "Actiu",
    "Connection error": "Error de connexió",
    Endpoint: "Punt d’accés",
    Fee: "Comissió de xarxa",
    Lane: "Lane",
    None: "Cap",
    Refresh: "Actualitza",
    "Refreshing…": "Actualitzant…",
    "Set up network and wallet first.":
      "Configura primer la xarxa i la cartera.",
    Unavailable: "No disponible",
    "Wait for endpoint capability inspection to finish.":
      "Espera que es completi la comprovació de les capacitats del punt d’accés.",
    "Waiting for signal": "En espera de senyal",
    "Writes are blocked until the endpoint identity is verified.":
      "Les operacions d’escriptura estan bloquejades fins que es verifiqui la identitat del punt d’accés.",
    "{label} must be greater than zero.":
      "El valor del camp «{label}» ha de ser superior a zero.",
  },
  "cs-CZ": {
    "Action failed.": "Akce se nezdařila.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Částka přesahuje dostupný zůstatek ({label}: {amount} {symbol}).",
    Asset: "Aktivum",
    "Connection error": "Chyba připojení",
    Endpoint: "Koncový bod",
    Fee: "Poplatek",
    Lane: "Kanál",
    None: "Nic",
    Refresh: "Obnovit",
    "Refreshing…": "Obnovování…",
    "Set up network and wallet first.": "Nejprve nastavte síť a peněženku.",
    Unavailable: "Nedostupné",
    "Wait for endpoint capability inspection to finish.":
      "Počkejte na dokončení kontroly podporovaných funkcí koncového bodu.",
    "Waiting for signal": "Čekání na signál",
    "Writes are blocked until the endpoint identity is verified.":
      "Operace zápisu jsou blokovány, dokud nebude ověřena identita koncového bodu.",
    "{label} must be greater than zero.":
      "Hodnota pole „{label}“ musí být větší než nula.",
  },
  "de-DE": {
    "Action failed.": "Die Aktion ist fehlgeschlagen.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Der Betrag übersteigt das verfügbare Guthaben ({label}: {amount} {symbol}).",
    Asset: "Vermögenswert",
    "Connection error": "Verbindungsfehler",
    Endpoint: "Endpunkt",
    Fee: "Gebühr",
    Lane: "Lane",
    None: "Keine",
    Refresh: "Aktualisieren",
    "Refreshing…": "Wird aktualisiert…",
    "Set up network and wallet first.":
      "Richten Sie zuerst das Netzwerk und die Wallet ein.",
    Unavailable: "Nicht verfügbar",
    "Wait for endpoint capability inspection to finish.":
      "Warten Sie, bis die Prüfung der unterstützten Funktionen des Endpunkts abgeschlossen ist.",
    "Waiting for signal": "Warten auf ein Signal",
    "Writes are blocked until the endpoint identity is verified.":
      "Schreiboperationen sind blockiert, bis die Identität des Endpunkts verifiziert ist.",
    "{label} must be greater than zero.":
      "Der Wert für „{label}“ muss größer als null sein.",
  },
  "es-ES": {
    "Action failed.": "La operación ha fallado.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "La cantidad supera el saldo disponible ({label}: {amount} {symbol}).",
    Asset: "Activo",
    "Connection error": "Error de conexión",
    Endpoint: "Punto de acceso",
    Fee: "Comisión de red",
    Lane: "Lane",
    None: "Ninguno",
    Refresh: "Actualizar",
    "Refreshing…": "Actualizando…",
    "Set up network and wallet first.":
      "Configura primero la red y la cartera.",
    Unavailable: "No disponible",
    "Wait for endpoint capability inspection to finish.":
      "Espera a que termine la comprobación de las capacidades del punto de acceso.",
    "Waiting for signal": "Esperando señal",
    "Writes are blocked until the endpoint identity is verified.":
      "Las operaciones de escritura están bloqueadas hasta que se verifique la identidad del punto de acceso.",
    "{label} must be greater than zero.":
      "El valor del campo «{label}» debe ser mayor que cero.",
  },
  "fa-IR": {
    "Action failed.": "عملیات ناموفق بود.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "مقدار واردشده از موجودی در دسترس بیشتر است ({label}: {amount} {symbol}).",
    Asset: "دارایی",
    "Connection error": "خطای اتصال",
    Endpoint: "نقطه پایانی",
    Fee: "کارمزد",
    Lane: "مسیر اجرا",
    None: "هیچ‌کدام",
    Refresh: "تازه‌سازی",
    "Refreshing…": "در حال تازه‌سازی…",
    "Set up network and wallet first.": "ابتدا شبکه و کیف پول را تنظیم کنید.",
    Unavailable: "در دسترس نیست",
    "Wait for endpoint capability inspection to finish.":
      "منتظر بمانید تا بررسی قابلیت‌های نقطه پایانی کامل شود.",
    "Waiting for signal": "در انتظار دریافت سیگنال",
    "Writes are blocked until the endpoint identity is verified.":
      "تا زمان تأیید هویت نقطه پایانی، عملیات نوشتن مجاز نیست.",
    "{label} must be greater than zero.": "{label} باید بیشتر از صفر باشد.",
  },
  "fi-FI": {
    "Action failed.": "Toiminto epäonnistui.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Määrä ylittää käytettävissä olevan saldon ({label}: {amount} {symbol}).",
    Asset: "Omaisuuserä",
    "Connection error": "Yhteysvirhe",
    Endpoint: "Päätepiste",
    Fee: "Maksu",
    Lane: "Lane",
    None: "Ei mitään",
    Refresh: "Päivitä",
    "Refreshing…": "Päivitetään…",
    "Set up network and wallet first.": "Määritä ensin verkko ja lompakko.",
    Unavailable: "Ei käytettävissä",
    "Wait for endpoint capability inspection to finish.":
      "Odota, kunnes päätepisteen tukemien toimintojen tarkistus on valmis.",
    "Waiting for signal": "Odotetaan signaalia",
    "Writes are blocked until the endpoint identity is verified.":
      "Kirjoitusoperaatiot on estetty, kunnes päätepisteen identiteetti on varmennettu.",
    "{label} must be greater than zero.":
      "{label}: arvon on oltava suurempi kuin nolla.",
  },
  "fr-FR": {
    "Action failed.": "L’opération a échoué.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Le montant dépasse le solde disponible ({label} : {amount} {symbol}).",
    Asset: "Actif",
    "Connection error": "Erreur de connexion",
    Endpoint: "Point d’accès",
    Fee: "Frais",
    Lane: "Lane",
    None: "Aucun",
    Refresh: "Actualiser",
    "Refreshing…": "Actualisation…",
    "Set up network and wallet first.":
      "Configurez d’abord le réseau et le portefeuille.",
    Unavailable: "Indisponible",
    "Wait for endpoint capability inspection to finish.":
      "Attendez la fin de la vérification des capacités du point d’accès.",
    "Waiting for signal": "En attente d’un signal",
    "Writes are blocked until the endpoint identity is verified.":
      "Les opérations d’écriture sont bloquées tant que l’identité du point d’accès n’a pas été vérifiée.",
    "{label} must be greater than zero.":
      "La valeur du champ « {label} » doit être supérieure à zéro.",
  },
  "he-IL": {
    "Action failed.": "הפעולה נכשלה.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "הסכום חורג מהיתרה הזמינה ({label}: {amount} {symbol}).",
    Asset: "נכס",
    "Connection error": "שגיאת חיבור",
    Endpoint: "נקודת קצה",
    Fee: "עמלת רשת",
    Lane: "נתיב ביצוע",
    None: "אין",
    Refresh: "רענן",
    "Refreshing…": "מרענן נתונים…",
    "Set up network and wallet first.": "יש להגדיר תחילה את הרשת ואת הארנק.",
    Unavailable: "אין זמינות",
    "Wait for endpoint capability inspection to finish.":
      "יש להמתין לסיום בדיקת היכולות של נקודת הקצה.",
    "Waiting for signal": "בהמתנה לאות",
    "Writes are blocked until the endpoint identity is verified.":
      "פעולות הכתיבה חסומות עד לאימות זהות נקודת הקצה.",
    "{label} must be greater than zero.":
      "הערך בשדה {label} חייב להיות גדול מאפס.",
  },
  "hi-IN": {
    "Action failed.": "कार्रवाई विफल रही।",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "राशि उपलब्ध शेष राशि से अधिक है ({label}: {amount} {symbol})।",
    Asset: "एसेट",
    "Connection error": "कनेक्शन में त्रुटि",
    Endpoint: "एंडपॉइंट",
    Fee: "शुल्क",
    Lane: "निष्पादन लेन",
    None: "कोई नहीं",
    Refresh: "रीफ़्रेश करें",
    "Refreshing…": "रीफ़्रेश हो रहा है…",
    "Set up network and wallet first.": "पहले नेटवर्क और वॉलेट सेट अप करें।",
    Unavailable: "अनुपलब्ध",
    "Wait for endpoint capability inspection to finish.":
      "एंडपॉइंट की क्षमताओं की जाँच पूरी होने तक प्रतीक्षा करें।",
    "Waiting for signal": "सिग्नल की प्रतीक्षा है",
    "Writes are blocked until the endpoint identity is verified.":
      "एंडपॉइंट की पहचान सत्यापित होने तक राइट ऑपरेशन की अनुमति नहीं है।",
    "{label} must be greater than zero.": "{label} शून्य से अधिक होनी चाहिए।",
  },
  "hu-HU": {
    "Action failed.": "A művelet nem sikerült.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Az összeg meghaladja a rendelkezésre álló egyenleget ({label}: {amount} {symbol}).",
    Asset: "Eszköz",
    "Connection error": "Kapcsolati hiba",
    Endpoint: "Végpont",
    Fee: "Díj",
    Lane: "Lane",
    None: "Nincs",
    Refresh: "Frissítés",
    "Refreshing…": "Frissítés…",
    "Set up network and wallet first.":
      "Először állítsa be a hálózatot és a tárcát.",
    Unavailable: "Nem érhető el",
    "Wait for endpoint capability inspection to finish.":
      "Várja meg, amíg befejeződik a végpont támogatott funkcióinak ellenőrzése.",
    "Waiting for signal": "Várakozás a jelre",
    "Writes are blocked until the endpoint identity is verified.":
      "Az írási műveletek a végpont azonosságának igazolásáig tiltva vannak.",
    "{label} must be greater than zero.":
      "{label}: az értéknek nullánál nagyobbnak kell lennie.",
  },
  "id-ID": {
    "Action failed.": "Tindakan gagal.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Jumlah melebihi saldo yang tersedia ({label}: {amount} {symbol}).",
    Asset: "Aset",
    "Connection error": "Kesalahan koneksi",
    Endpoint: "Alamat endpoint",
    Fee: "Biaya",
    Lane: "Lane",
    None: "Tidak ada",
    Refresh: "Muat ulang",
    "Refreshing…": "Memuat ulang…",
    "Set up network and wallet first.":
      "Atur jaringan dan dompet terlebih dahulu.",
    Unavailable: "Tidak tersedia",
    "Wait for endpoint capability inspection to finish.":
      "Tunggu hingga pemeriksaan kapabilitas endpoint selesai.",
    "Waiting for signal": "Menunggu sinyal",
    "Writes are blocked until the endpoint identity is verified.":
      "Operasi tulis diblokir hingga identitas endpoint terverifikasi.",
    "{label} must be greater than zero.": "{label} harus lebih besar dari nol.",
  },
  "it-IT": {
    "Action failed.": "L’operazione non è riuscita.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "L’importo supera il saldo disponibile ({label}: {amount} {symbol}).",
    Asset: "Criptoasset",
    "Connection error": "Errore di connessione",
    Endpoint: "Endpoint API",
    Fee: "Commissione di rete",
    Lane: "Lane",
    None: "Nessuno",
    Refresh: "Aggiorna",
    "Refreshing…": "Aggiornamento…",
    "Set up network and wallet first.":
      "Configura prima la rete e il portafoglio.",
    Unavailable: "Non disponibile",
    "Wait for endpoint capability inspection to finish.":
      "Attendi il completamento della verifica delle funzionalità dell’endpoint.",
    "Waiting for signal": "In attesa di un segnale",
    "Writes are blocked until the endpoint identity is verified.":
      "Le operazioni di scrittura sono bloccate finché l’identità dell’endpoint non viene verificata.",
    "{label} must be greater than zero.":
      "Il valore del campo «{label}» deve essere maggiore di zero.",
  },
  "ja-JP": {
    "Action failed.": "操作に失敗しました。",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "金額が利用可能な{label}（{amount} {symbol}）を超えています。",
    Asset: "資産",
    "Connection error": "接続エラー",
    Endpoint: "サーバー",
    Fee: "手数料",
    Lane: "レーン",
    None: "なし",
    Refresh: "更新",
    "Refreshing…": "更新中…",
    "Set up network and wallet first.":
      "先にネットワークとウォレットを設定してください。",
    Unavailable: "利用できません",
    "Wait for endpoint capability inspection to finish.":
      "サーバーの対応機能の確認が終わるまでお待ちください。",
    "Waiting for signal": "信号の受信待ち",
    "Writes are blocked until the endpoint identity is verified.":
      "サーバーの識別情報を確認するまで、書き込み操作は利用できません。",
    "{label} must be greater than zero.":
      "{label}は0より大きい値にしてください。",
  },
  "ko-KR": {
    "Action failed.": "작업에 실패했습니다.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "입력한 금액이 사용 가능한 잔액을 초과합니다 ({label}: {amount} {symbol}).",
    Asset: "자산",
    "Connection error": "연결 오류",
    Endpoint: "엔드포인트",
    Fee: "수수료",
    Lane: "레인",
    None: "없음",
    Refresh: "새로고침",
    "Refreshing…": "새로고침 중…",
    "Set up network and wallet first.": "먼저 네트워크와 지갑을 설정해 주세요.",
    Unavailable: "사용 불가",
    "Wait for endpoint capability inspection to finish.":
      "엔드포인트의 지원 기능 확인이 완료될 때까지 기다려 주세요.",
    "Waiting for signal": "신호 수신 대기 중",
    "Writes are blocked until the endpoint identity is verified.":
      "엔드포인트의 식별 정보가 검증될 때까지 쓰기 작업이 차단됩니다.",
    "{label} must be greater than zero.": "{label} 값은 0보다 커야 합니다.",
  },
  "ms-MY": {
    "Action failed.": "Tindakan gagal.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Amaun melebihi baki yang tersedia ({label}: {amount} {symbol}).",
    Asset: "Aset",
    "Connection error": "Ralat sambungan",
    Endpoint: "Titik akhir",
    Fee: "Fi transaksi",
    Lane: "Lane",
    None: "Tiada",
    Refresh: "Muat semula",
    "Refreshing…": "Memuat semula…",
    "Set up network and wallet first.":
      "Konfigurasikan rangkaian dan dompet terlebih dahulu.",
    Unavailable: "Tidak tersedia",
    "Wait for endpoint capability inspection to finish.":
      "Tunggu sehingga pemeriksaan keupayaan titik akhir selesai.",
    "Waiting for signal": "Menunggu isyarat",
    "Writes are blocked until the endpoint identity is verified.":
      "Operasi tulis disekat sehingga identiti titik akhir disahkan.",
    "{label} must be greater than zero.":
      "{label} mestilah lebih besar daripada sifar.",
  },
  "nb-NO": {
    "Action failed.": "Handlingen mislyktes.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Beløpet overstiger tilgjengelig saldo ({label}: {amount} {symbol}).",
    Asset: "Eiendel",
    "Connection error": "Tilkoblingsfeil",
    Endpoint: "Endepunkt",
    Fee: "Gebyr",
    Lane: "Lane",
    None: "Ingen",
    Refresh: "Oppdater",
    "Refreshing…": "Oppdaterer…",
    "Set up network and wallet first.": "Sett opp nettverk og lommebok først.",
    Unavailable: "Ikke tilgjengelig",
    "Wait for endpoint capability inspection to finish.":
      "Vent til kontrollen av endepunktets støttede funksjoner er fullført.",
    "Waiting for signal": "Venter på signal",
    "Writes are blocked until the endpoint identity is verified.":
      "Skriveoperasjoner er blokkert til endepunktets identitet er verifisert.",
    "{label} must be greater than zero.": "{label} må være større enn null.",
  },
  "nl-NL": {
    "Action failed.": "De actie is mislukt.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Het bedrag is hoger dan het beschikbare saldo ({label}: {amount} {symbol}).",
    Asset: "Token",
    "Connection error": "Verbindingsfout",
    Endpoint: "Eindpunt",
    Fee: "Vergoeding",
    Lane: "Lane",
    None: "Geen",
    Refresh: "Vernieuwen",
    "Refreshing…": "Bezig met vernieuwen…",
    "Set up network and wallet first.":
      "Stel eerst het netwerk en de wallet in.",
    Unavailable: "Niet beschikbaar",
    "Wait for endpoint capability inspection to finish.":
      "Wacht tot is gecontroleerd welke functies het eindpunt ondersteunt.",
    "Waiting for signal": "Wachten op een signaal",
    "Writes are blocked until the endpoint identity is verified.":
      "Schrijfbewerkingen zijn geblokkeerd totdat de identiteit van het eindpunt is geverifieerd.",
    "{label} must be greater than zero.":
      "De waarde voor ‘{label}’ moet groter zijn dan nul.",
  },
  "pl-PL": {
    "Action failed.": "Nie udało się wykonać operacji.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Kwota przekracza dostępne saldo ({label}: {amount} {symbol}).",
    Asset: "Aktywo",
    "Connection error": "Błąd połączenia",
    Endpoint: "Punkt końcowy",
    Fee: "Opłata",
    Lane: "Kanał",
    None: "Brak",
    Refresh: "Odśwież",
    "Refreshing…": "Odświeżanie…",
    "Set up network and wallet first.": "Najpierw skonfiguruj sieć i portfel.",
    Unavailable: "Niedostępne",
    "Wait for endpoint capability inspection to finish.":
      "Poczekaj na zakończenie sprawdzania możliwości punktu końcowego.",
    "Waiting for signal": "Oczekiwanie na sygnał",
    "Writes are blocked until the endpoint identity is verified.":
      "Operacje zapisu są zablokowane do czasu potwierdzenia tożsamości punktu końcowego.",
    "{label} must be greater than zero.":
      "Wartość pola „{label}” musi być większa od zera.",
  },
  "pt-PT": {
    "Action failed.": "A operação falhou.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "O valor excede o saldo disponível ({label}: {amount} {symbol}).",
    Asset: "Ativo",
    "Connection error": "Erro de ligação",
    Endpoint: "Ponto de acesso",
    Fee: "Taxa",
    Lane: "Lane",
    None: "Nenhum",
    Refresh: "Atualizar",
    "Refreshing…": "A atualizar…",
    "Set up network and wallet first.":
      "Configure primeiro a rede e a carteira.",
    Unavailable: "Indisponível",
    "Wait for endpoint capability inspection to finish.":
      "Aguarde a conclusão da verificação das capacidades do ponto de acesso.",
    "Waiting for signal": "A aguardar sinal",
    "Writes are blocked until the endpoint identity is verified.":
      "As operações de escrita estão bloqueadas até que a identidade do ponto de acesso seja verificada.",
    "{label} must be greater than zero.":
      "O valor do campo «{label}» tem de ser superior a zero.",
  },
  "ru-RU": {
    "Action failed.": "Не удалось выполнить действие.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Сумма превышает доступный баланс ({label}: {amount} {symbol}).",
    Asset: "Актив",
    "Connection error": "Ошибка подключения",
    Endpoint: "Конечная точка",
    Fee: "Комиссия сети",
    Lane: "Лейн",
    None: "Нет",
    Refresh: "Обновить",
    "Refreshing…": "Обновление…",
    "Set up network and wallet first.": "Сначала настройте сеть и кошелёк.",
    Unavailable: "Недоступно",
    "Wait for endpoint capability inspection to finish.":
      "Дождитесь завершения проверки возможностей конечной точки.",
    "Waiting for signal": "Ожидание сигнала",
    "Writes are blocked until the endpoint identity is verified.":
      "Операции записи заблокированы до подтверждения подлинности конечной точки.",
    "{label} must be greater than zero.":
      "Значение поля «{label}» должно быть больше нуля.",
  },
  "sr-RS": {
    "Action failed.": "Операција није успела.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Износ премашује доступни салдо ({label}: {amount} {symbol}).",
    Asset: "Токен",
    "Connection error": "Грешка при повезивању",
    Endpoint: "Приступна тачка",
    Fee: "Накнада",
    Lane: "Лејн",
    None: "Нема",
    Refresh: "Освежи",
    "Refreshing…": "Освежавање…",
    "Set up network and wallet first.": "Прво подесите мрежу и новчаник.",
    Unavailable: "Недоступно",
    "Wait for endpoint capability inspection to finish.":
      "Сачекајте да се заврши провера могућности приступне тачке.",
    "Waiting for signal": "Чека се сигнал",
    "Writes are blocked until the endpoint identity is verified.":
      "Операције уписа су блокиране док се не потврди идентитет приступне тачке.",
    "{label} must be greater than zero.":
      "Вредност поља „{label}“ мора бити већа од нуле.",
  },
  "sl-SI": {
    "Action failed.": "Dejanje ni uspelo.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Znesek presega razpoložljivo stanje ({label}: {amount} {symbol}).",
    Asset: "Sredstvo",
    "Connection error": "Napaka pri povezavi",
    Endpoint: "Končna točka",
    Fee: "Omrežna pristojbina",
    Lane: "Izvedbeni segment",
    None: "Brez",
    Refresh: "Osveži",
    "Refreshing…": "Osveževanje…",
    "Set up network and wallet first.":
      "Najprej nastavite omrežje in denarnico.",
    Unavailable: "Ni na voljo",
    "Wait for endpoint capability inspection to finish.":
      "Počakajte, da se preverjanje zmožnosti končne točke konča.",
    "Waiting for signal": "Čakanje na signal",
    "Writes are blocked until the endpoint identity is verified.":
      "Oddaja transakcij je onemogočena, dokler identiteta končne točke ni preverjena.",
    "{label} must be greater than zero.": "{label} mora biti večji od nič.",
  },
  "tr-TR": {
    "Action failed.": "İşlem başarısız oldu.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Tutar, kullanılabilir bakiyeyi aşıyor ({label}: {amount} {symbol}).",
    Asset: "Varlık",
    "Connection error": "Bağlantı hatası",
    Endpoint: "Uç nokta",
    Fee: "Ücret",
    Lane: "Lane",
    None: "Yok",
    Refresh: "Yenile",
    "Refreshing…": "Yenileniyor…",
    "Set up network and wallet first.": "Önce ağı ve cüzdanı yapılandırın.",
    Unavailable: "Kullanılamıyor",
    "Wait for endpoint capability inspection to finish.":
      "Uç noktanın desteklediği işlemler kontrol edilene kadar bekleyin.",
    "Waiting for signal": "Sinyal bekleniyor",
    "Writes are blocked until the endpoint identity is verified.":
      "Uç noktanın kimliği doğrulanana kadar yazma işlemleri engellenir.",
    "{label} must be greater than zero.": "{label} sıfırdan büyük olmalıdır.",
  },
  "uk-UA": {
    "Action failed.": "Не вдалося виконати дію.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Сума перевищує доступний баланс ({label}: {amount} {symbol}).",
    Asset: "Актив",
    "Connection error": "Помилка з’єднання",
    Endpoint: "Кінцева точка",
    Fee: "Комісія мережі",
    Lane: "Лейн",
    None: "Немає",
    Refresh: "Оновити",
    "Refreshing…": "Оновлення…",
    "Set up network and wallet first.":
      "Спочатку налаштуйте мережу й гаманець.",
    Unavailable: "Недоступно",
    "Wait for endpoint capability inspection to finish.":
      "Дочекайтеся завершення перевірки можливостей кінцевої точки.",
    "Waiting for signal": "Очікування сигналу",
    "Writes are blocked until the endpoint identity is verified.":
      "Операції запису заблоковано до підтвердження автентичності кінцевої точки.",
    "{label} must be greater than zero.":
      "Значення поля «{label}» має бути більшим за нуль.",
  },
  "ur-PK": {
    "Action failed.": "کارروائی ناکام ہو گئی۔",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "رقم دستیاب بیلنس سے زیادہ ہے ({label}: {amount} {symbol})۔",
    Asset: "اثاثہ",
    "Connection error": "کنکشن میں خرابی",
    Endpoint: "اینڈ پوائنٹ",
    Fee: "فیس",
    Lane: "ایگزیکیوشن لین",
    None: "کوئی نہیں",
    Refresh: "ریفریش کریں",
    "Refreshing…": "ریفریش ہو رہا ہے…",
    "Set up network and wallet first.": "پہلے نیٹ ورک اور والیٹ سیٹ اپ کریں۔",
    Unavailable: "دستیاب نہیں",
    "Wait for endpoint capability inspection to finish.":
      "اینڈ پوائنٹ کی صلاحیتوں کی جانچ مکمل ہونے کا انتظار کریں۔",
    "Waiting for signal": "سگنل کا انتظار ہے",
    "Writes are blocked until the endpoint identity is verified.":
      "اینڈ پوائنٹ کی شناخت کی تصدیق ہونے تک رائٹ آپریشنز کی اجازت نہیں ہے۔",
    "{label} must be greater than zero.": "{label} صفر سے زیادہ ہونی چاہیے۔",
  },
  "vi-VN": {
    "Action failed.": "Thao tác không thành công.",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "Số tiền vượt quá số dư khả dụng ({label}: {amount} {symbol}).",
    Asset: "Tài sản",
    "Connection error": "Lỗi kết nối",
    Endpoint: "Điểm cuối",
    Fee: "Phí",
    Lane: "Lane",
    None: "Không có",
    Refresh: "Làm mới",
    "Refreshing…": "Đang làm mới…",
    "Set up network and wallet first.": "Vui lòng thiết lập mạng và ví trước.",
    Unavailable: "Không khả dụng",
    "Wait for endpoint capability inspection to finish.":
      "Vui lòng chờ quá trình kiểm tra khả năng hỗ trợ của điểm cuối hoàn tất.",
    "Waiting for signal": "Đang chờ tín hiệu",
    "Writes are blocked until the endpoint identity is verified.":
      "Các thao tác ghi bị chặn cho đến khi danh tính của điểm cuối được xác minh.",
    "{label} must be greater than zero.": "{label} phải lớn hơn 0.",
  },
  "zh-CN": {
    "Action failed.": "操作失败。",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "数量超过可用余额（{label}：{amount} {symbol}）。",
    Asset: "资产",
    "Connection error": "连接错误",
    Endpoint: "端点",
    Fee: "手续费",
    Lane: "执行通道",
    None: "无",
    Refresh: "刷新",
    "Refreshing…": "刷新中…",
    "Set up network and wallet first.": "请先设置网络和钱包。",
    Unavailable: "不可用",
    "Wait for endpoint capability inspection to finish.":
      "请等待端点功能检查完成。",
    "Waiting for signal": "正在等待信号",
    "Writes are blocked until the endpoint identity is verified.":
      "端点身份通过验证前，无法执行写入操作。",
    "{label} must be greater than zero.": "{label} 必须大于 0。",
  },
  "zh-TW": {
    "Action failed.": "操作失敗。",
    "Amount exceeds available {label} ({amount} {symbol}).":
      "金額超過可用餘額（{label}：{amount} {symbol}）。",
    Asset: "資產",
    "Connection error": "連線錯誤",
    Endpoint: "端點",
    Fee: "手續費",
    Lane: "執行通道",
    None: "無",
    Refresh: "重新整理",
    "Refreshing…": "重新整理中…",
    "Set up network and wallet first.": "請先設定網路和錢包。",
    Unavailable: "無法使用",
    "Wait for endpoint capability inspection to finish.":
      "請等待端點功能檢查完成。",
    "Waiting for signal": "正在等待訊號",
    "Writes are blocked until the endpoint identity is verified.":
      "端點身分通過驗證前，無法執行寫入操作。",
    "{label} must be greater than zero.": "{label} 必須大於 0。",
  },
} satisfies Record<ModernLocale, SharedTermTable>;

export const SHARED_TERM_CORRECTIONS = {
  ...MODERN_TRANSLATIONS,
  "egy-Egyp": {},
  "akk-Xsux": {},
} satisfies Record<Exclude<SupportedLocale, "en-US">, Partial<SharedTermTable>>;
