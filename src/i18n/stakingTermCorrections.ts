import type { SupportedLocale } from "@/i18n/messages";

/**
 * Staking-only keys whose earlier machine translations used wrong senses such
 * as betting, steak, stock, games, committees, age peers, road lanes, or
 * "validation" for "validator", or fell back to English. Modern locales take
 * the corrected copy; the historical scripts keep their existing renderings.
 */
export const STAKING_TERM_CORRECTION_KEYS = [
  "Stake XOR",
  "Available to stake",
  "APY estimate",
  "Active validators",
  "Alias",
  "Claim Rewards",
  "Commission",
  "Commission (bps)",
  "Commission must be a whole number from 0 to 10000.",
  "Connection, account, and validator are required.",
  "Connection, account, dataspace, and validator are required.",
  "Consensus peer ID",
  "Delegated stake",
  "Failed to load lane stake.",
  "Failed to load lane validators.",
  "Failed to load pending rewards.",
  "Failed to load staking state.",
  "Failed to load wallet stake.",
  "Fees / rewards pending",
  "Join consensus",
  "Lane share",
  "Last claimed",
  "Last reward",
  "No pending rewards available to claim.",
  "No pending rewards for this lane/account.",
  "No public lanes found on this Torii endpoint.",
  "No validators found for this lane.",
  "Nominators",
  "Not registered",
  "Observed reward epochs",
  "Operate a validator",
  "Peer ID",
  "Peer id unavailable",
  "Reward claim finalized in block {block}: {hash}",
  "Reward epoch duration (hours)",
  "Select my validator",
  "Selected validator",
  "Self stake",
  "Self stake (XOR)",
  "Signer",
  "Staking details",
  "Staking group",
  "This endpoint does not advertise the required staking write operations.",
  "Through Epoch",
  "Total stake",
  "Validator account",
  "Validator endpoint",
  "Validator registration finalized in block {block}: {hash}",
  "Validator registration payload",
  "Wallet stake balance is unavailable.",
  "stake balance",
  "{label} · {lanes} lane(s) · {validators} validator(s)",
  "Connection, account, validator, and staking policy are required.",
  "No pending unbond requests for the selected validator.",
] as const;

export type StakingTermCorrectionKey =
  (typeof STAKING_TERM_CORRECTION_KEYS)[number];

type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;
type StakingTermTable = Record<StakingTermCorrectionKey, string>;

const MODERN_TRANSLATIONS = {
  "ar-SA": {
    "Stake XOR": "حصّص XOR",
    "Available to stake": "المتاح للتحصيص",
    "APY estimate": "العائد السنوي المقدّر (APY)",
    "Active validators": "المدققون النشطون",
    Alias: "الاسم البديل",
    "Claim Rewards": "حصّل المكافآت",
    Commission: "العمولة",
    "Commission (bps)": "العمولة (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "يجب أن تكون العمولة عددًا صحيحًا من 0 إلى 10000.",
    "Connection, account, and validator are required.":
      "يلزم الاتصال بالشبكة وتحديد حساب ومدقق.",
    "Connection, account, dataspace, and validator are required.":
      "يلزم تحديد الشبكة والمحفظة وفضاء البيانات والمدقق.",
    "Consensus peer ID": "معرّف عقدة الإجماع",
    "Delegated stake": "المبلغ المحصّص بالتفويض",
    "Failed to load lane stake.": "تعذّر تحميل بيانات التحصيص لمسار التنفيذ.",
    "Failed to load lane validators.": "تعذّر تحميل قائمة مدققي مسار التنفيذ.",
    "Failed to load pending rewards.": "تعذّر تحميل المكافآت غير المحصّلة.",
    "Failed to load staking state.": "تعذّر تحميل حالة التحصيص.",
    "Failed to load wallet stake.": "تعذّر تحميل المبلغ المحصّص من المحفظة.",
    "Fees / rewards pending": "الرسوم / المكافآت غير المحصّلة",
    "Join consensus": "انضم إلى الإجماع",
    "Lane share": "النسبة من تحصيص مسار التنفيذ",
    "Last claimed": "آخر تحصيل",
    "Last reward": "آخر مكافأة",
    "No pending rewards available to claim.": "لا توجد مكافآت متاحة للتحصيل.",
    "No pending rewards for this lane/account.": "لا توجد مكافآت غير محصّلة.",
    "No public lanes found on this Torii endpoint.":
      "لم يُعثر على مسارات تنفيذ عامة في نقطة اتصال Torii هذه.",
    "No validators found for this lane.":
      "لم يُعثر على مدققين لمسار التنفيذ هذا.",
    Nominators: "المفوّضون",
    "Not registered": "غير مسجّل",
    "Observed reward epochs": "حقب المكافآت المرصودة",
    "Operate a validator": "تشغيل مدقق",
    "Peer ID": "معرّف العقدة",
    "Peer id unavailable": "معرّف العقدة غير متاح",
    "Reward claim finalized in block {block}: {hash}":
      "تم اعتماد تحصيل المكافآت نهائيًا في الكتلة {block}: {hash}.",
    "Reward epoch duration (hours)": "مدة حقبة المكافآت (بالساعات)",
    "Select my validator": "اختر مدققي",
    "Selected validator": "المدقق المحدد",
    "Self stake": "مبلغ التحصيص الذاتي",
    "Self stake (XOR)": "مبلغ التحصيص الذاتي (XOR)",
    Signer: "الموقّع",
    "Staking details": "تفاصيل التحصيص",
    "Staking group": "مجموعة التحصيص",
    "This endpoint does not advertise the required staking write operations.":
      "لا تُدرج نقطة الاتصال هذه عمليات الكتابة المطلوبة للتحصيص في وصف واجهتها.",
    "Through Epoch": "حتى نهاية الحقبة",
    "Total stake": "إجمالي المبلغ المحصّص",
    "Validator account": "حساب المدقق",
    "Validator endpoint": "نقطة اتصال المدقق",
    "Validator registration finalized in block {block}: {hash}":
      "تم اعتماد تسجيل المدقق نهائيًا في الكتلة {block}: {hash}.",
    "Validator registration payload": "بيانات معاملة تسجيل المدقق",
    "Wallet stake balance is unavailable.":
      "تعذّرت قراءة رصيد المحفظة المتاح للتحصيص.",
    "stake balance": "الرصيد المتاح للتحصيص",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · مسارات التنفيذ: {lanes} · المدققون: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "يلزم تحديد الشبكة والمحفظة والمدقق وسياسة التحصيص.",
    "No pending unbond requests for the selected validator.":
      "لا توجد طلبات معلّقة لإلغاء التحصيص.",
  },
  "az-AZ": {
    "Stake XOR": "XOR steykinq edin",
    "Available to stake": "Steykinq üçün mövcud məbləğ",
    "APY estimate": "Təxmini APY",
    "Active validators": "Aktiv qiymətləndiricilər",
    Alias: "Alternativ ad",
    "Claim Rewards": "Mükafatları alın",
    Commission: "Komissiya",
    "Commission (bps)": "Komissiya (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Komissiya 0 ilə 10000 arasında tam ədəd olmalıdır.",
    "Connection, account, and validator are required.":
      "Şəbəkə bağlantısı, pul kisəsi hesabı və seçilmiş qiymətləndirici tələb olunur.",
    "Connection, account, dataspace, and validator are required.":
      "Şəbəkə, pul kisəsi, verilənlər məkanı və qiymətləndirici seçilməlidir.",
    "Consensus peer ID": "Konsensus qovşağının ID-si",
    "Delegated stake": "Həvalə edilmiş steykinq məbləği",
    "Failed to load lane stake.":
      "Seçilmiş lane üzrə steykinq məlumatları yüklənmədi.",
    "Failed to load lane validators.":
      "Seçilmiş lane üzrə qiymətləndiricilər yüklənmədi.",
    "Failed to load pending rewards.": "Alınmamış mükafatlar yüklənmədi.",
    "Failed to load staking state.": "Steykinq vəziyyəti yüklənmədi.",
    "Failed to load wallet stake.":
      "Pul kisəsinin steykinq məbləği yüklənmədi.",
    "Fees / rewards pending": "Alınmamış haqlar / mükafatlar",
    "Join consensus": "Konsensusa qoşulun",
    "Lane share": "Lane üzrə steykinq payı",
    "Last claimed": "Son alınma epoxası",
    "Last reward": "Son mükafat epoxası",
    "No pending rewards available to claim.": "Alına bilən mükafat yoxdur.",
    "No pending rewards for this lane/account.": "Alınmamış mükafat yoxdur.",
    "No public lanes found on this Torii endpoint.":
      "Bu Torii son nöqtəsində hamıya açıq Nexus lane tapılmadı.",
    "No validators found for this lane.":
      "Bu lane üçün qiymətləndirici tapılmadı.",
    Nominators: "Delegatorlar",
    "Not registered": "Qeydiyyatsız",
    "Observed reward epochs": "Müşahidə olunan mükafat epoxaları",
    "Operate a validator": "Qiymətləndirici işlədin",
    "Peer ID": "Qovşaq ID-si",
    "Peer id unavailable": "Qovşaq ID-si mövcud deyil",
    "Reward claim finalized in block {block}: {hash}":
      "Mükafatların alınması {block} blokunda yekunlaşdırıldı: {hash}.",
    "Reward epoch duration (hours)": "Mükafat epoxasının müddəti (saat)",
    "Select my validator": "Öz qiymətləndiricimi seçin",
    "Selected validator": "Seçilmiş qiymətləndirici",
    "Self stake": "Öz steykinq məbləği",
    "Self stake (XOR)": "Öz steykinq məbləği (XOR)",
    Signer: "İmzalayan hesab",
    "Staking details": "Steykinq təfərrüatları",
    "Staking group": "Steykinq qrupu",
    "This endpoint does not advertise the required staking write operations.":
      "Bu son nöqtənin API təsvirində tələb olunan steykinq yazma əməliyyatları göstərilmir.",
    "Through Epoch": "Son daxil edilən epoxa",
    "Total stake": "Ümumi steykinq məbləği",
    "Validator account": "Qiymətləndirici hesabı",
    "Validator endpoint": "Qiymətləndiricinin son nöqtəsi",
    "Validator registration finalized in block {block}: {hash}":
      "Qiymətləndiricinin qeydiyyatı {block} blokunda yekunlaşdırıldı: {hash}.",
    "Validator registration payload":
      "Qiymətləndiricinin qeydiyyat məlumat paketi",
    "Wallet stake balance is unavailable.":
      "Pul kisəsinin steykinq üçün mövcud balansını oxumaq mümkün olmadı.",
    "stake balance": "steykinq üçün mövcud balans",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · {lanes} lane · {validators} qiymətləndirici",
    "Connection, account, validator, and staking policy are required.":
      "Şəbəkə, pul kisəsi, qiymətləndirici və steykinq siyasəti seçilməlidir.",
    "No pending unbond requests for the selected validator.":
      "Gözləyən steykinqdən çıxarma sorğusu yoxdur.",
  },
  "ca-ES": {
    "Stake XOR": "Fes staking de XOR",
    "Available to stake": "Disponible per fer staking",
    "APY estimate": "APY estimat",
    "Active validators": "Validadors actius",
    Alias: "Àlies",
    "Claim Rewards": "Cobra les recompenses",
    Commission: "Comissió",
    "Commission (bps)": "Comissió (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "La comissió ha de ser un nombre enter entre 0 i 10000.",
    "Connection, account, and validator are required.":
      "Calen una connexió de xarxa, un compte i un validador.",
    "Connection, account, dataspace, and validator are required.":
      "Calen una xarxa, una cartera, un espai de dades i un validador.",
    "Consensus peer ID": "ID del node de consens",
    "Delegated stake": "Import delegat en staking",
    "Failed to load lane stake.":
      "No s’han pogut carregar les dades de staking de la lane.",
    "Failed to load lane validators.":
      "No s’han pogut carregar els validadors de la lane.",
    "Failed to load pending rewards.":
      "No s’han pogut carregar les recompenses pendents.",
    "Failed to load staking state.":
      "No s’han pogut carregar les dades de staking.",
    "Failed to load wallet stake.":
      "No s’ha pogut carregar l’import en staking de la cartera.",
    "Fees / rewards pending": "Comissions / recompenses pendents",
    "Join consensus": "Uneix-te al consens",
    "Lane share": "Proporció del staking de la lane",
    "Last claimed": "Últim cobrament",
    "Last reward": "Última recompensa",
    "No pending rewards available to claim.":
      "No hi ha recompenses pendents per cobrar.",
    "No pending rewards for this lane/account.":
      "No hi ha recompenses pendents.",
    "No public lanes found on this Torii endpoint.":
      "No s’han trobat lanes públiques en aquest punt d’accés de Torii.",
    "No validators found for this lane.":
      "No s’han trobat validadors per a aquesta lane.",
    Nominators: "Delegadors",
    "Not registered": "Sense registrar",
    "Observed reward epochs": "Èpoques de recompenses observades",
    "Operate a validator": "Gestiona un validador",
    "Peer ID": "ID del node",
    "Peer id unavailable": "ID del node no disponible",
    "Reward claim finalized in block {block}: {hash}":
      "Cobrament de recompenses finalitzat al bloc {block}: {hash}.",
    "Reward epoch duration (hours)": "Durada de l’època de recompenses (hores)",
    "Select my validator": "Selecciona el meu validador",
    "Selected validator": "Validador seleccionat",
    "Self stake": "Import propi en staking",
    "Self stake (XOR)": "Import propi en staking (XOR)",
    Signer: "Signatari",
    "Staking details": "Detalls del staking",
    "Staking group": "Grup de staking",
    "This endpoint does not advertise the required staking write operations.":
      "La descripció de l’API d’aquest punt d’accés no inclou les operacions d’escriptura necessàries per fer staking.",
    "Through Epoch": "Fins a l’època (inclosa)",
    "Total stake": "Total en staking",
    "Validator account": "Compte del validador",
    "Validator endpoint": "URL del validador",
    "Validator registration finalized in block {block}: {hash}":
      "Registre del validador finalitzat al bloc {block}: {hash}.",
    "Validator registration payload": "Dades de registre del validador",
    "Wallet stake balance is unavailable.":
      "No s’ha pogut consultar el saldo de la cartera disponible per fer staking.",
    "stake balance": "saldo disponible per fer staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · lanes: {lanes} · validadors: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Calen una xarxa, una cartera, un validador i una política de staking.",
    "No pending unbond requests for the selected validator.":
      "No hi ha sol·licituds d’unstaking pendents.",
  },
  "cs-CZ": {
    "Stake XOR": "Stakovat XOR",
    "Available to stake": "K dispozici pro staking",
    "APY estimate": "Odhad APY",
    "Active validators": "Aktivní validátoři",
    Alias: "Alternativní název",
    "Claim Rewards": "Vyzvednout odměny",
    Commission: "Provize",
    "Commission (bps)": "Provize (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Provize musí být celé číslo od 0 do 10000.",
    "Connection, account, and validator are required.":
      "Je potřeba připojení k síti, účet a vybraný validátor.",
    "Connection, account, dataspace, and validator are required.":
      "Je potřeba síť, peněženka, datový prostor a validátor.",
    "Consensus peer ID": "ID uzlu konsenzu",
    "Delegated stake": "Delegovaná částka ve stakingu",
    "Failed to load lane stake.":
      "Nepodařilo se načíst částku ve stakingu v kanálu.",
    "Failed to load lane validators.":
      "Nepodařilo se načíst validátory kanálu.",
    "Failed to load pending rewards.":
      "Nepodařilo se načíst nevyzvednuté odměny.",
    "Failed to load staking state.": "Nepodařilo se načíst stav stakingu.",
    "Failed to load wallet stake.":
      "Nepodařilo se načíst částku peněženky ve stakingu.",
    "Fees / rewards pending": "Nevyzvednuté poplatky a odměny",
    "Join consensus": "Zapojit se do konsenzu",
    "Lane share": "Podíl na stakingu kanálu",
    "Last claimed": "Poslední vyzvednutí",
    "Last reward": "Poslední odměna",
    "No pending rewards available to claim.":
      "Nejsou k dispozici žádné odměny k vyzvednutí.",
    "No pending rewards for this lane/account.": "Žádné nevyzvednuté odměny.",
    "No public lanes found on this Torii endpoint.":
      "Na tomto koncovém bodě Torii nebyly nalezeny žádné veřejné kanály.",
    "No validators found for this lane.":
      "Pro tento kanál nebyli nalezeni žádní validátoři.",
    Nominators: "Delegátoři",
    "Not registered": "Neregistrován",
    "Observed reward epochs": "Zaznamenané epochy odměn",
    "Operate a validator": "Provoz vlastního validátora",
    "Peer ID": "ID uzlu",
    "Peer id unavailable": "ID uzlu není k dispozici",
    "Reward claim finalized in block {block}: {hash}":
      "Vyzvednutí odměn bylo dokončeno v bloku {block}: {hash}.",
    "Reward epoch duration (hours)": "Délka epochy odměn (hodiny)",
    "Select my validator": "Vybrat vlastního validátora",
    "Selected validator": "Vybraný validátor",
    "Self stake": "Vlastní staking",
    "Self stake (XOR)": "Vlastní staking (XOR)",
    Signer: "Podepisující účet",
    "Staking details": "Podrobnosti o stakingu",
    "Staking group": "Stakingová skupina",
    "This endpoint does not advertise the required staking write operations.":
      "V popisu tohoto koncového bodu chybí požadované operace zápisu pro staking.",
    "Through Epoch": "Do epochy (včetně)",
    "Total stake": "Celková částka ve stakingu",
    "Validator account": "Účet validátora",
    "Validator endpoint": "Adresa uzlu validátora",
    "Validator registration finalized in block {block}: {hash}":
      "Registrace validátora byla dokončena v bloku {block}: {hash}.",
    "Validator registration payload": "Data transakce registrace validátora",
    "Wallet stake balance is unavailable.":
      "Nelze načíst zůstatek prostředků v peněžence dostupných pro staking.",
    "stake balance": "zůstatek dostupný pro staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · kanály: {lanes} · validátoři: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Je potřeba síť, peněženka, validátor a pravidla stakingu.",
    "No pending unbond requests for the selected validator.":
      "Žádné čekající žádosti o unstaking.",
  },
  "de-DE": {
    "Stake XOR": "XOR staken",
    "Available to stake": "Zum Staken verfügbar",
    "APY estimate": "APY-Schätzung",
    "Active validators": "Aktive Validatoren",
    Alias: "Alias",
    "Claim Rewards": "Belohnungen abholen",
    Commission: "Provision",
    "Commission (bps)": "Provision (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Die Provision muss eine ganze Zahl von 0 bis 10.000 sein.",
    "Connection, account, and validator are required.":
      "Eine Netzwerkverbindung, ein Wallet-Konto und ein ausgewählter Validator sind erforderlich.",
    "Connection, account, dataspace, and validator are required.":
      "Netzwerk, Wallet, Datenraum und Validator müssen festgelegt sein.",
    "Consensus peer ID": "Peer-ID für den Konsens",
    "Delegated stake": "Delegierter Staking-Betrag",
    "Failed to load lane stake.":
      "Die Staking-Daten der Lane konnten nicht geladen werden.",
    "Failed to load lane validators.":
      "Die Validatoren der Lane konnten nicht geladen werden.",
    "Failed to load pending rewards.":
      "Die ausstehenden Belohnungen konnten nicht geladen werden.",
    "Failed to load staking state.":
      "Die Staking-Daten konnten nicht geladen werden.",
    "Failed to load wallet stake.":
      "Der gestakte Betrag dieser Wallet konnte nicht geladen werden.",
    "Fees / rewards pending": "Ausstehende Gebühren / Belohnungen",
    "Join consensus": "Am Konsens teilnehmen",
    "Lane share": "Anteil am Lane-Staking",
    "Last claimed": "Zuletzt abgeholt",
    "Last reward": "Letzte Belohnung",
    "No pending rewards available to claim.":
      "Es sind keine Belohnungen zum Abholen verfügbar.",
    "No pending rewards for this lane/account.":
      "Keine ausstehenden Belohnungen.",
    "No public lanes found on this Torii endpoint.":
      "An diesem Torii-Endpunkt wurden keine öffentlichen Lanes gefunden.",
    "No validators found for this lane.":
      "Für diese Lane wurden keine Validatoren gefunden.",
    Nominators: "Delegatoren",
    "Not registered": "Nicht registriert",
    "Observed reward epochs": "Erfasste Belohnungsepochen",
    "Operate a validator": "Validator betreiben",
    "Peer ID": "Peer-ID",
    "Peer id unavailable": "Peer-ID nicht verfügbar",
    "Reward claim finalized in block {block}: {hash}":
      "Abholung der Belohnungen in Block {block} abgeschlossen: {hash}.",
    "Reward epoch duration (hours)": "Dauer einer Belohnungsepoche (Stunden)",
    "Select my validator": "Eigenen Validator auswählen",
    "Selected validator": "Ausgewählter Validator",
    "Self stake": "Eigener Staking-Betrag",
    "Self stake (XOR)": "Eigener Staking-Betrag (XOR)",
    Signer: "Signierendes Konto",
    "Staking details": "Staking-Details",
    "Staking group": "Staking-Gruppe",
    "This endpoint does not advertise the required staking write operations.":
      "Die API-Beschreibung dieses Endpunkts führt die erforderlichen Schreiboperationen für Staking nicht auf.",
    "Through Epoch": "Bis einschließlich Epoche",
    "Total stake": "Insgesamt gestakt",
    "Validator account": "Validator-Konto",
    "Validator endpoint": "Validator-Endpunkt",
    "Validator registration finalized in block {block}: {hash}":
      "Validator-Registrierung in Block {block} abgeschlossen: {hash}.",
    "Validator registration payload": "Nutzdaten der Validator-Registrierung",
    "Wallet stake balance is unavailable.":
      "Das zum Staken verfügbare Guthaben der Wallet konnte nicht ermittelt werden.",
    "stake balance": "Guthaben zum Staken",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · Lanes: {lanes} · Validatoren: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Netzwerk, Wallet, Validator und Staking-Richtlinie müssen festgelegt sein.",
    "No pending unbond requests for the selected validator.":
      "Keine ausstehenden Unstaking-Anträge.",
  },
  "es-ES": {
    "Stake XOR": "Hacer staking de XOR",
    "Available to stake": "Disponible para hacer staking",
    "APY estimate": "APY estimado",
    "Active validators": "Validadores activos",
    Alias: "Alias",
    "Claim Rewards": "Cobrar recompensas",
    Commission: "Comisión",
    "Commission (bps)": "Comisión (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "La comisión debe ser un número entero entre 0 y 10000.",
    "Connection, account, and validator are required.":
      "Se necesitan una conexión de red, una cuenta y un validador.",
    "Connection, account, dataspace, and validator are required.":
      "Se necesitan una red, una cartera, un espacio de datos y un validador.",
    "Consensus peer ID": "ID del nodo de consenso",
    "Delegated stake": "Importe delegado en staking",
    "Failed to load lane stake.":
      "No se han podido cargar los datos de staking de la lane.",
    "Failed to load lane validators.":
      "No se han podido cargar los validadores de la lane.",
    "Failed to load pending rewards.":
      "No se han podido cargar las recompensas pendientes.",
    "Failed to load staking state.":
      "No se han podido cargar los datos de staking.",
    "Failed to load wallet stake.":
      "No se ha podido cargar el importe en staking de la cartera.",
    "Fees / rewards pending": "Comisiones / recompensas pendientes",
    "Join consensus": "Unirse al consenso",
    "Lane share": "Proporción del staking de la lane",
    "Last claimed": "Último cobro",
    "Last reward": "Última recompensa",
    "No pending rewards available to claim.":
      "No hay recompensas pendientes que cobrar.",
    "No pending rewards for this lane/account.":
      "No hay recompensas pendientes.",
    "No public lanes found on this Torii endpoint.":
      "No se han encontrado lanes públicas en este punto de acceso de Torii.",
    "No validators found for this lane.":
      "No se han encontrado validadores para esta lane.",
    Nominators: "Delegadores",
    "Not registered": "Sin registrar",
    "Observed reward epochs": "Épocas de recompensas observadas",
    "Operate a validator": "Gestionar un validador",
    "Peer ID": "ID del nodo",
    "Peer id unavailable": "ID del nodo no disponible",
    "Reward claim finalized in block {block}: {hash}":
      "Cobro de recompensas finalizado en el bloque {block}: {hash}.",
    "Reward epoch duration (hours)":
      "Duración de la época de recompensas (horas)",
    "Select my validator": "Seleccionar mi validador",
    "Selected validator": "Validador seleccionado",
    "Self stake": "Importe propio en staking",
    "Self stake (XOR)": "Importe propio en staking (XOR)",
    Signer: "Firmante",
    "Staking details": "Detalles del staking",
    "Staking group": "Grupo de staking",
    "This endpoint does not advertise the required staking write operations.":
      "La descripción de la API de este punto de acceso no incluye las operaciones de escritura necesarias para el staking.",
    "Through Epoch": "Hasta la época (incluida)",
    "Total stake": "Total en staking",
    "Validator account": "Cuenta del validador",
    "Validator endpoint": "URL del validador",
    "Validator registration finalized in block {block}: {hash}":
      "Registro del validador finalizado en el bloque {block}: {hash}.",
    "Validator registration payload": "Datos de registro del validador",
    "Wallet stake balance is unavailable.":
      "No se ha podido consultar el saldo de la cartera disponible para hacer staking.",
    "stake balance": "saldo disponible para hacer staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · lanes: {lanes} · validadores: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Se necesitan una red, una cartera, un validador y una política de staking.",
    "No pending unbond requests for the selected validator.":
      "No hay solicitudes de unstaking pendientes.",
  },
  "fa-IR": {
    "Stake XOR": "XOR را استیک کنید",
    "Available to stake": "موجود برای استیکینگ",
    "APY estimate": "برآورد APY",
    "Active validators": "اعتبارسنج‌های فعال",
    Alias: "نام مستعار",
    "Claim Rewards": "دریافت پاداش‌ها",
    Commission: "نرخ کارمزد",
    "Commission (bps)": "نرخ کارمزد (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "نرخ کارمزد باید عددی صحیح از 0 تا 10000 باشد.",
    "Connection, account, and validator are required.":
      "اتصال به شبکه، حساب و اعتبارسنج لازم است.",
    "Connection, account, dataspace, and validator are required.":
      "شبکه، کیف پول، فضای داده و اعتبارسنج باید مشخص باشند.",
    "Consensus peer ID": "شناسه گره اجماع",
    "Delegated stake": "مبلغ استیک‌شده توسط دیگران",
    "Failed to load lane stake.": "اطلاعات استیکینگ مسیر اجرا بارگذاری نشد.",
    "Failed to load lane validators.":
      "فهرست اعتبارسنج‌های مسیر اجرا بارگذاری نشد.",
    "Failed to load pending rewards.":
      "بارگذاری پاداش‌های دریافت‌نشده ناموفق بود.",
    "Failed to load staking state.": "وضعیت استیکینگ بارگذاری نشد.",
    "Failed to load wallet stake.": "مبلغ استیک‌شده کیف پول بارگذاری نشد.",
    "Fees / rewards pending": "کارمزدها / پاداش‌های دریافت‌نشده",
    "Join consensus": "پیوستن به اجماع",
    "Lane share": "سهم از کل استیکینگ مسیر اجرا",
    "Last claimed": "آخرین دریافت",
    "Last reward": "آخرین پاداش",
    "No pending rewards available to claim.": "پاداشی برای دریافت وجود ندارد.",
    "No pending rewards for this lane/account.":
      "پاداش دریافت‌نشده‌ای وجود ندارد.",
    "No public lanes found on this Torii endpoint.":
      "هیچ مسیر اجرای عمومی در این نقطه پایانی Torii یافت نشد.",
    "No validators found for this lane.":
      "هیچ اعتبارسنجی برای این مسیر اجرا یافت نشد.",
    Nominators: "تفویض‌کنندگان",
    "Not registered": "ثبت‌نشده",
    "Observed reward epochs": "ایپاک‌های پاداش مشاهده‌شده",
    "Operate a validator": "راه‌اندازی اعتبارسنج",
    "Peer ID": "شناسه گره",
    "Peer id unavailable": "شناسه گره در دسترس نیست",
    "Reward claim finalized in block {block}: {hash}":
      "دریافت پاداش‌ها در بلاک {block} نهایی شد: {hash}.",
    "Reward epoch duration (hours)": "مدت ایپاک پاداش (ساعت)",
    "Select my validator": "انتخاب اعتبارسنج من",
    "Selected validator": "اعتبارسنج انتخاب‌شده",
    "Self stake": "مبلغ استیک‌شده خود اعتبارسنج",
    "Self stake (XOR)": "مبلغ استیک‌شده خود اعتبارسنج (XOR)",
    Signer: "امضاکننده",
    "Staking details": "جزئیات استیکینگ",
    "Staking group": "گروه استیکینگ",
    "This endpoint does not advertise the required staking write operations.":
      "عملیات نوشتن موردنیاز برای استیکینگ در مشخصات رابط این نقطه پایانی فهرست نشده است.",
    "Through Epoch": "تا پایان ایپاک",
    "Total stake": "کل مبلغ استیک‌شده",
    "Validator account": "حساب اعتبارسنج",
    "Validator endpoint": "نقطه پایانی اعتبارسنج",
    "Validator registration finalized in block {block}: {hash}":
      "ثبت اعتبارسنج در بلاک {block} نهایی شد: {hash}.",
    "Validator registration payload": "داده‌های تراکنش ثبت اعتبارسنج",
    "Wallet stake balance is unavailable.":
      "موجودی کیف پول برای استیکینگ در دسترس نیست.",
    "stake balance": "موجودی قابل‌استفاده برای استیکینگ",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · مسیرهای اجرا: {lanes} · اعتبارسنج‌ها: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "شبکه، کیف پول، اعتبارسنج و سیاست استیکینگ باید مشخص باشند.",
    "No pending unbond requests for the selected validator.":
      "درخواست معلقی برای لغو استیکینگ وجود ندارد.",
  },
  "fi-FI": {
    "Stake XOR": "Siirrä XOR stakingiin",
    "Available to stake": "Käytettävissä stakingiin",
    "APY estimate": "APY-arvio",
    "Active validators": "Aktiiviset validaattorit",
    Alias: "Alias",
    "Claim Rewards": "Lunasta palkinnot",
    Commission: "Provisio",
    "Commission (bps)": "Provisio (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Provision on oltava kokonaisluku väliltä 0–10 000.",
    "Connection, account, and validator are required.":
      "Tarvitaan verkkoyhteys, lompakkotili ja valittu validaattori.",
    "Connection, account, dataspace, and validator are required.":
      "Verkko, lompakko, data-avaruus ja validaattori on valittava.",
    "Consensus peer ID": "Konsensussolmun tunnus",
    "Delegated stake": "Delegoitu staking-määrä",
    "Failed to load lane stake.": "Lanen staking-tietoja ei voitu ladata.",
    "Failed to load lane validators.": "Lanen validaattoreita ei voitu ladata.",
    "Failed to load pending rewards.":
      "Lunastamattomia palkintoja ei voitu ladata.",
    "Failed to load staking state.": "Staking-tietoja ei voitu ladata.",
    "Failed to load wallet stake.":
      "Lompakon stakingissa olevaa määrää ei voitu ladata.",
    "Fees / rewards pending": "Lunastamattomat maksut / palkinnot",
    "Join consensus": "Liity konsensukseen",
    "Lane share": "Osuus lanen staking-määrästä",
    "Last claimed": "Viimeksi lunastettu",
    "Last reward": "Viimeisin palkinto",
    "No pending rewards available to claim.":
      "Lunastettavia palkintoja ei ole.",
    "No pending rewards for this lane/account.":
      "Ei lunastamattomia palkintoja.",
    "No public lanes found on this Torii endpoint.":
      "Tästä Torii-päätepisteestä ei löytynyt julkisia laneja.",
    "No validators found for this lane.":
      "Tälle lanelle ei löytynyt validaattoreita.",
    Nominators: "Delegoijat",
    "Not registered": "Ei rekisteröity",
    "Observed reward epochs": "Palkintojen epookkiväli",
    "Operate a validator": "Ylläpidä validaattoria",
    "Peer ID": "Solmun tunnus",
    "Peer id unavailable": "Solmun tunnus ei saatavilla",
    "Reward claim finalized in block {block}: {hash}":
      "Palkintojen lunastus vahvistettiin lopullisesti lohkossa {block}: {hash}.",
    "Reward epoch duration (hours)": "Palkintoepookin kesto (tuntia)",
    "Select my validator": "Valitse oma validaattori",
    "Selected validator": "Valittu validaattori",
    "Self stake": "Oma staking-määrä",
    "Self stake (XOR)": "Oma staking-määrä (XOR)",
    Signer: "Allekirjoittava tili",
    "Staking details": "Stakingin tiedot",
    "Staking group": "Staking-ryhmä",
    "This endpoint does not advertise the required staking write operations.":
      "Tämän päätepisteen API-kuvauksessa ei ole lueteltu tarvittavia staking-kirjoitusoperaatioita.",
    "Through Epoch": "Epookin loppuun asti",
    "Total stake": "Stakingissa yhteensä",
    "Validator account": "Validaattorin tili",
    "Validator endpoint": "Validaattorin päätepiste",
    "Validator registration finalized in block {block}: {hash}":
      "Validaattorin rekisteröinti vahvistettiin lopullisesti lohkossa {block}: {hash}.",
    "Validator registration payload": "Validaattorin rekisteröintidata",
    "Wallet stake balance is unavailable.":
      "Lompakon stakingiin käytettävissä olevaa saldoa ei voitu lukea.",
    "stake balance": "stakingiin käytettävissä oleva saldo",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · Laneja: {lanes} · Validaattoreita: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Verkko, lompakko, validaattori ja staking-käytäntö on valittava.",
    "No pending unbond requests for the selected validator.":
      "Ei odottavia unstaking-pyyntöjä.",
  },
  "fr-FR": {
    "Stake XOR": "Staker des XOR",
    "Available to stake": "Disponible pour le staking",
    "APY estimate": "APY estimé",
    "Active validators": "Validateurs actifs",
    Alias: "Alias",
    "Claim Rewards": "Récupérer les récompenses",
    Commission: "Taux de commission",
    "Commission (bps)": "Commission (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "La commission doit être un nombre entier compris entre 0 et 10000.",
    "Connection, account, and validator are required.":
      "Une connexion réseau, un compte et un validateur sont nécessaires.",
    "Connection, account, dataspace, and validator are required.":
      "Un réseau, un portefeuille, un espace de données et un validateur sont nécessaires.",
    "Consensus peer ID": "ID du nœud de consensus",
    "Delegated stake": "Montant délégué en staking",
    "Failed to load lane stake.":
      "Les données de staking de la lane n’ont pas pu être chargées.",
    "Failed to load lane validators.":
      "Les validateurs de la lane n’ont pas pu être chargés.",
    "Failed to load pending rewards.":
      "Les récompenses en attente n’ont pas pu être chargées.",
    "Failed to load staking state.":
      "Les données de staking n’ont pas pu être chargées.",
    "Failed to load wallet stake.":
      "Le montant en staking du portefeuille n’a pas pu être chargé.",
    "Fees / rewards pending": "Frais / récompenses en attente",
    "Join consensus": "Rejoindre le consensus",
    "Lane share": "Part du staking de la lane",
    "Last claimed": "Dernière récupération",
    "Last reward": "Dernière récompense",
    "No pending rewards available to claim.":
      "Il n’y a aucune récompense en attente à récupérer.",
    "No pending rewards for this lane/account.":
      "Aucune récompense en attente.",
    "No public lanes found on this Torii endpoint.":
      "Aucune lane publique n’a été trouvée sur ce point d’accès Torii.",
    "No validators found for this lane.":
      "Aucun validateur n’a été trouvé pour cette lane.",
    Nominators: "Délégateurs",
    "Not registered": "Non enregistré",
    "Observed reward epochs": "Époques de récompense observées",
    "Operate a validator": "Exploiter un validateur",
    "Peer ID": "ID du nœud",
    "Peer id unavailable": "ID du nœud indisponible",
    "Reward claim finalized in block {block}: {hash}":
      "Récupération des récompenses finalisée dans le bloc {block} : {hash}.",
    "Reward epoch duration (hours)":
      "Durée d’une époque de récompense (heures)",
    "Select my validator": "Sélectionner mon validateur",
    "Selected validator": "Validateur sélectionné",
    "Self stake": "Montant personnel en staking",
    "Self stake (XOR)": "Montant personnel en staking (XOR)",
    Signer: "Signataire",
    "Staking details": "Détails du staking",
    "Staking group": "Groupe de staking",
    "This endpoint does not advertise the required staking write operations.":
      "La description de l’API de ce point d’accès ne répertorie pas les opérations d’écriture nécessaires au staking.",
    "Through Epoch": "Jusqu’à l’époque incluse",
    "Total stake": "Total en staking",
    "Validator account": "Compte du validateur",
    "Validator endpoint": "URL du validateur",
    "Validator registration finalized in block {block}: {hash}":
      "Enregistrement du validateur finalisé dans le bloc {block} : {hash}.",
    "Validator registration payload": "Données d’enregistrement du validateur",
    "Wallet stake balance is unavailable.":
      "Le solde du portefeuille disponible pour le staking n’a pas pu être récupéré.",
    "stake balance": "solde disponible pour le staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · lanes : {lanes} · validateurs : {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Un réseau, un portefeuille, un validateur et une politique de staking sont nécessaires.",
    "No pending unbond requests for the selected validator.":
      "Aucune demande d’unstaking en attente.",
  },
  "he-IL": {
    "Stake XOR": "בצע סטייקינג של XOR",
    "Available to stake": "זמין לסטייקינג",
    "APY estimate": "APY משוער",
    "Active validators": "מאמתים פעילים",
    Alias: "כינוי",
    "Claim Rewards": "אסוף תגמולים",
    Commission: "עמלה",
    "Commission (bps)": "עמלה (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "העמלה חייבת להיות מספר שלם מ־0 עד 10000.",
    "Connection, account, and validator are required.":
      "נדרשים חיבור לרשת, חשבון ומאמת.",
    "Connection, account, dataspace, and validator are required.":
      "יש להגדיר רשת, ארנק, מרחב נתונים ומאמת.",
    "Consensus peer ID": "מזהה צומת קונצנזוס",
    "Delegated stake": "סכום בסטייקינג מחשבונות אחרים",
    "Failed to load lane stake.":
      "לא ניתן לטעון את נתוני הסטייקינג של נתיב הביצוע.",
    "Failed to load lane validators.":
      "לא ניתן לטעון את רשימת המאמתים של נתיב הביצוע.",
    "Failed to load pending rewards.": "לא ניתן לטעון את התגמולים שטרם נאספו.",
    "Failed to load staking state.": "לא ניתן לטעון את מצב הסטייקינג.",
    "Failed to load wallet stake.": "לא ניתן לטעון את הסכום שבסטייקינג מהארנק.",
    "Fees / rewards pending": "עמלות / תגמולים שטרם נאספו",
    "Join consensus": "הצטרף לקונצנזוס",
    "Lane share": "החלק היחסי בנתיב הביצוע",
    "Last claimed": "איסוף אחרון",
    "Last reward": "תגמול אחרון",
    "No pending rewards available to claim.": "אין תגמולים זמינים לאיסוף.",
    "No pending rewards for this lane/account.": "אין תגמולים שטרם נאספו.",
    "No public lanes found on this Torii endpoint.":
      "לא נמצאו נתיבי ביצוע ציבוריים בנקודת הקצה הזו של Torii.",
    "No validators found for this lane.": "לא נמצאו מאמתים לנתיב הביצוע הזה.",
    Nominators: "מאצילים",
    "Not registered": "לא רשום",
    "Observed reward epochs": "אפוקי התגמולים שנצפו",
    "Operate a validator": "הפעלת מאמת",
    "Peer ID": "מזהה צומת",
    "Peer id unavailable": "מזהה הצומת אינו זמין",
    "Reward claim finalized in block {block}: {hash}":
      "איסוף התגמולים אושר סופית בבלוק {block}: {hash}.",
    "Reward epoch duration (hours)": "משך אפוק תגמולים (שעות)",
    "Select my validator": "בחר את המאמת שלי",
    "Selected validator": "המאמת שנבחר",
    "Self stake": "סכום עצמי בסטייקינג",
    "Self stake (XOR)": "סכום עצמי בסטייקינג (XOR)",
    Signer: "החשבון החותם",
    "Staking details": "פרטי הסטייקינג",
    "Staking group": "קבוצת סטייקינג",
    "This endpoint does not advertise the required staking write operations.":
      "פעולות הכתיבה הדרושות לסטייקינג אינן מופיעות בתיאור הממשק של נקודת הקצה הזו.",
    "Through Epoch": "עד אפוק (כולל)",
    "Total stake": "סך הסכום בסטייקינג",
    "Validator account": "חשבון המאמת",
    "Validator endpoint": "נקודת הקצה של המאמת",
    "Validator registration finalized in block {block}: {hash}":
      "רישום המאמת אושר סופית בבלוק {block}: {hash}.",
    "Validator registration payload": "נתוני עסקת רישום המאמת",
    "Wallet stake balance is unavailable.":
      "לא ניתן לקרוא את יתרת הארנק הזמינה לסטייקינג.",
    "stake balance": "יתרה זמינה לסטייקינג",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · נתיבי ביצוע: {lanes} · מאמתים: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "יש להגדיר רשת, ארנק, מאמת ומדיניות סטייקינג.",
    "No pending unbond requests for the selected validator.":
      "אין בקשות ממתינות לביטול סטייקינג.",
  },
  "hi-IN": {
    "Stake XOR": "XOR की स्टेकिंग करें",
    "Available to stake": "स्टेकिंग के लिए उपलब्ध",
    "APY estimate": "अनुमानित APY",
    "Active validators": "सक्रिय सत्यापनकर्ता",
    Alias: "उपनाम",
    "Claim Rewards": "पुरस्कार प्राप्त करें",
    Commission: "कमीशन",
    "Commission (bps)": "कमीशन (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "कमीशन 0 से 10000 तक का पूर्णांक होना चाहिए।",
    "Connection, account, and validator are required.":
      "नेटवर्क से कनेक्शन, खाता और सत्यापनकर्ता आवश्यक हैं।",
    "Connection, account, dataspace, and validator are required.":
      "नेटवर्क, वॉलेट, डेटास्पेस और सत्यापनकर्ता आवश्यक हैं।",
    "Consensus peer ID": "सहमति नोड की आईडी",
    "Delegated stake": "स्टेकिंग के लिए सौंपी गई राशि",
    "Failed to load lane stake.":
      "निष्पादन लेन की स्टेकिंग राशि लोड नहीं हो सकी।",
    "Failed to load lane validators.":
      "निष्पादन लेन के सत्यापनकर्ता लोड नहीं हो सके।",
    "Failed to load pending rewards.": "लंबित पुरस्कार लोड नहीं हो सके।",
    "Failed to load staking state.": "स्टेकिंग की स्थिति लोड नहीं हो सकी।",
    "Failed to load wallet stake.": "वॉलेट की स्टेकिंग राशि लोड नहीं हो सकी।",
    "Fees / rewards pending": "लंबित शुल्क / पुरस्कार",
    "Join consensus": "सहमति प्रक्रिया में शामिल हों",
    "Lane share": "निष्पादन लेन की स्टेकिंग में अनुपात",
    "Last claimed": "पिछली प्राप्ति का एपोक",
    "Last reward": "पिछले पुरस्कार का एपोक",
    "No pending rewards available to claim.":
      "प्राप्त करने के लिए कोई लंबित पुरस्कार उपलब्ध नहीं हैं।",
    "No pending rewards for this lane/account.": "कोई लंबित पुरस्कार नहीं हैं।",
    "No public lanes found on this Torii endpoint.":
      "इस Torii एंडपॉइंट पर कोई सार्वजनिक निष्पादन लेन नहीं मिली।",
    "No validators found for this lane.":
      "इस निष्पादन लेन के लिए कोई सत्यापनकर्ता नहीं मिला।",
    Nominators: "स्टेकिंग राशि सौंपने वाले",
    "Not registered": "पंजीकृत नहीं",
    "Observed reward epochs": "दर्ज किए गए पुरस्कार एपोक",
    "Operate a validator": "सत्यापनकर्ता चलाएँ",
    "Peer ID": "नोड आईडी",
    "Peer id unavailable": "नोड आईडी उपलब्ध नहीं",
    "Reward claim finalized in block {block}: {hash}":
      "पुरस्कार प्राप्ति को ब्लॉक {block} में अंतिम रूप दिया गया: {hash}।",
    "Reward epoch duration (hours)": "पुरस्कार एपोक की अवधि (घंटे)",
    "Select my validator": "मेरा सत्यापनकर्ता चुनें",
    "Selected validator": "चुना हुआ सत्यापनकर्ता",
    "Self stake": "खुद की स्टेकिंग राशि",
    "Self stake (XOR)": "खुद की स्टेकिंग राशि (XOR)",
    Signer: "हस्ताक्षरकर्ता",
    "Staking details": "स्टेकिंग का विवरण",
    "Staking group": "स्टेकिंग समूह",
    "This endpoint does not advertise the required staking write operations.":
      "यह एंडपॉइंट अपने एपीआई विवरण में स्टेकिंग के लिए ज़रूरी राइट ऑपरेशन सूचीबद्ध नहीं करता है।",
    "Through Epoch": "एपोक के अंत तक",
    "Total stake": "स्टेकिंग की कुल राशि",
    "Validator account": "सत्यापनकर्ता का खाता",
    "Validator endpoint": "सत्यापनकर्ता का एंडपॉइंट",
    "Validator registration finalized in block {block}: {hash}":
      "सत्यापनकर्ता के पंजीकरण को ब्लॉक {block} में अंतिम रूप दिया गया: {hash}।",
    "Validator registration payload": "सत्यापनकर्ता पंजीकरण पेलोड",
    "Wallet stake balance is unavailable.":
      "वॉलेट में स्टेकिंग के लिए उपलब्ध शेष राशि की जानकारी नहीं मिल सकी।",
    "stake balance": "स्टेकिंग के लिए उपलब्ध शेष राशि",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · निष्पादन लेन: {lanes} · सत्यापनकर्ता: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "नेटवर्क, वॉलेट, सत्यापनकर्ता और स्टेकिंग नीति आवश्यक हैं।",
    "No pending unbond requests for the selected validator.":
      "स्टेकिंग हटाने का कोई अनुरोध लंबित नहीं है।",
  },
  "hu-HU": {
    "Stake XOR": "XOR stakingbe helyezése",
    "Available to stake": "Stakingre felhasználható",
    "APY estimate": "Becsült APY",
    "Active validators": "Aktív validátorok",
    Alias: "Megjelenítési név",
    "Claim Rewards": "Jutalmak begyűjtése",
    Commission: "Jutalék",
    "Commission (bps)": "Jutalék (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "A jutaléknak 0 és 10 000 közötti egész számnak kell lennie.",
    "Connection, account, and validator are required.":
      "Hálózati kapcsolat, tárcafiók és kiválasztott validátor szükséges.",
    "Connection, account, dataspace, and validator are required.":
      "A hálózatot, a tárcát, az adatteret és a validátort meg kell adni.",
    "Consensus peer ID": "Konszenzuscsomópont azonosítója",
    "Delegated stake": "Delegált stakingösszeg",
    "Failed to load lane stake.":
      "Nem sikerült betölteni a lane stakingadatait.",
    "Failed to load lane validators.":
      "Nem sikerült betölteni a lane validátorait.",
    "Failed to load pending rewards.":
      "Nem sikerült betölteni a begyűjtésre váró jutalmakat.",
    "Failed to load staking state.":
      "Nem sikerült betölteni a staking állapotát.",
    "Failed to load wallet stake.":
      "Nem sikerült betölteni a tárca stakingbe helyezett összegét.",
    "Fees / rewards pending": "Fel nem vett díjak / jutalmak",
    "Join consensus": "Csatlakozás a konszenzushoz",
    "Lane share": "Részesedés a lane stakingösszegéből",
    "Last claimed": "Utoljára begyűjtve",
    "Last reward": "Utolsó jutalom",
    "No pending rewards available to claim.": "Nincsenek begyűjthető jutalmak.",
    "No pending rewards for this lane/account.":
      "Nincsenek begyűjtésre váró jutalmak.",
    "No public lanes found on this Torii endpoint.":
      "Ezen a Torii-végponton nem található nyilvános lane.",
    "No validators found for this lane.":
      "Ehhez a lane-hez nem található validátor.",
    Nominators: "Delegálók",
    "Not registered": "Nincs regisztrálva",
    "Observed reward epochs": "Jutalmak epochtartománya",
    "Operate a validator": "Validátor üzemeltetése",
    "Peer ID": "Csomópont-azonosító",
    "Peer id unavailable": "A csomópont-azonosító nem érhető el",
    "Reward claim finalized in block {block}: {hash}":
      "A jutalmak begyűjtése véglegesítve a(z) {block}. blokkban: {hash}.",
    "Reward epoch duration (hours)": "Jutalmazási epoch hossza (óra)",
    "Select my validator": "Saját validátor kiválasztása",
    "Selected validator": "Kiválasztott validátor",
    "Self stake": "Saját stakingösszeg",
    "Self stake (XOR)": "Saját stakingösszeg (XOR)",
    Signer: "Aláíró fiók",
    "Staking details": "Staking részletei",
    "Staking group": "Stakingcsoport",
    "This endpoint does not advertise the required staking write operations.":
      "A végpont API-leírása nem tartalmazza a stakinghez szükséges írási műveleteket.",
    "Through Epoch": "Az epoch végéig",
    "Total stake": "Teljes stakingösszeg",
    "Validator account": "Validátor fiókja",
    "Validator endpoint": "Validátor végpontja",
    "Validator registration finalized in block {block}: {hash}":
      "A validátorregisztráció véglegesítve a(z) {block}. blokkban: {hash}.",
    "Validator registration payload": "Validátorregisztrációs adattartalom",
    "Wallet stake balance is unavailable.":
      "A tárca stakingre felhasználható egyenlege nem érhető el.",
    "stake balance": "stakingre felhasználható egyenleg",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · Lane: {lanes} · Validátor: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "A hálózatot, a tárcát, a validátort és a staking szabályzatát meg kell adni.",
    "No pending unbond requests for the selected validator.":
      "Nincs függőben lévő unstaking-kérelem.",
  },
  "id-ID": {
    "Stake XOR": "Lakukan staking XOR",
    "Available to stake": "Tersedia untuk staking",
    "APY estimate": "Estimasi APY",
    "Active validators": "Validator aktif",
    Alias: "Alias",
    "Claim Rewards": "Klaim imbalan",
    Commission: "Komisi",
    "Commission (bps)": "Komisi (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Komisi harus berupa bilangan bulat dari 0 hingga 10000.",
    "Connection, account, and validator are required.":
      "Koneksi jaringan, akun dompet, dan validator yang dipilih diperlukan.",
    "Connection, account, dataspace, and validator are required.":
      "Jaringan, dompet, ruang data, dan validator harus ditentukan.",
    "Consensus peer ID": "ID node konsensus",
    "Delegated stake": "Jumlah staking yang didelegasikan",
    "Failed to load lane stake.": "Gagal memuat data staking lane.",
    "Failed to load lane validators.": "Gagal memuat validator lane.",
    "Failed to load pending rewards.":
      "Gagal memuat imbalan yang belum diklaim.",
    "Failed to load staking state.": "Gagal memuat status staking.",
    "Failed to load wallet stake.": "Gagal memuat jumlah staking dompet.",
    "Fees / rewards pending": "Biaya / imbalan belum diklaim",
    "Join consensus": "Gabung konsensus",
    "Lane share": "Proporsi staking lane",
    "Last claimed": "Epoch klaim terakhir",
    "Last reward": "Epoch imbalan terakhir",
    "No pending rewards available to claim.":
      "Tidak ada imbalan yang tersedia untuk diklaim.",
    "No pending rewards for this lane/account.":
      "Tidak ada imbalan yang belum diklaim.",
    "No public lanes found on this Torii endpoint.":
      "Tidak ada lane publik di endpoint Torii ini.",
    "No validators found for this lane.": "Tidak ada validator untuk lane ini.",
    Nominators: "Delegator",
    "Not registered": "Belum terdaftar",
    "Observed reward epochs": "Epoch imbalan yang terpantau",
    "Operate a validator": "Jalankan validator",
    "Peer ID": "ID node",
    "Peer id unavailable": "ID node tidak tersedia",
    "Reward claim finalized in block {block}: {hash}":
      "Klaim imbalan telah dikonfirmasi secara final pada blok {block}: {hash}.",
    "Reward epoch duration (hours)": "Durasi epoch imbalan (jam)",
    "Select my validator": "Pilih validator saya",
    "Selected validator": "Validator terpilih",
    "Self stake": "Jumlah staking sendiri",
    "Self stake (XOR)": "Jumlah staking sendiri (XOR)",
    Signer: "Akun penanda tangan",
    "Staking details": "Detail staking",
    "Staking group": "Grup staking",
    "This endpoint does not advertise the required staking write operations.":
      "Deskripsi API endpoint ini tidak mencantumkan operasi tulis staking yang diperlukan.",
    "Through Epoch": "Hingga epoch (inklusif)",
    "Total stake": "Total staking",
    "Validator account": "Akun validator",
    "Validator endpoint": "Endpoint validator",
    "Validator registration finalized in block {block}: {hash}":
      "Pendaftaran validator telah dikonfirmasi secara final pada blok {block}: {hash}.",
    "Validator registration payload": "Payload pendaftaran validator",
    "Wallet stake balance is unavailable.":
      "Saldo dompet yang tersedia untuk staking tidak dapat dibaca.",
    "stake balance": "saldo yang tersedia untuk staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · {lanes} lane · {validators} validator",
    "Connection, account, validator, and staking policy are required.":
      "Jaringan, dompet, validator, dan kebijakan staking harus ditentukan.",
    "No pending unbond requests for the selected validator.":
      "Tidak ada permintaan unstaking yang tertunda.",
  },
  "it-IT": {
    "Stake XOR": "Metti XOR in staking",
    "Available to stake": "Disponibile per lo staking",
    "APY estimate": "APY stimato",
    "Active validators": "Validatori attivi",
    Alias: "Alias",
    "Claim Rewards": "Riscuoti premi",
    Commission: "Commissione",
    "Commission (bps)": "Commissione (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "La commissione deve essere un numero intero compreso tra 0 e 10000.",
    "Connection, account, and validator are required.":
      "Sono necessari una connessione di rete, un account e un validatore.",
    "Connection, account, dataspace, and validator are required.":
      "Sono necessari una rete, un portafoglio, uno spazio dati e un validatore.",
    "Consensus peer ID": "ID del nodo di consenso",
    "Delegated stake": "Importo delegato in staking",
    "Failed to load lane stake.":
      "Non è stato possibile caricare i dati di staking della lane.",
    "Failed to load lane validators.":
      "Non è stato possibile caricare i validatori della lane.",
    "Failed to load pending rewards.":
      "Non è stato possibile caricare i premi in sospeso.",
    "Failed to load staking state.":
      "Non è stato possibile caricare i dati di staking.",
    "Failed to load wallet stake.":
      "Non è stato possibile caricare l’importo in staking del portafoglio.",
    "Fees / rewards pending": "Commissioni / premi in sospeso",
    "Join consensus": "Partecipa al consenso",
    "Lane share": "Percentuale dello staking della lane",
    "Last claimed": "Ultima riscossione",
    "Last reward": "Ultimo premio",
    "No pending rewards available to claim.":
      "Non ci sono premi in sospeso da riscuotere.",
    "No pending rewards for this lane/account.": "Nessun premio in sospeso.",
    "No public lanes found on this Torii endpoint.":
      "Non sono state trovate lane pubbliche su questo endpoint Torii.",
    "No validators found for this lane.":
      "Non sono stati trovati validatori per questa lane.",
    Nominators: "Delegatori",
    "Not registered": "Non registrato",
    "Observed reward epochs": "Epoche dei premi rilevate",
    "Operate a validator": "Gestisci un validatore",
    "Peer ID": "ID del nodo",
    "Peer id unavailable": "ID del nodo non disponibile",
    "Reward claim finalized in block {block}: {hash}":
      "Riscossione dei premi finalizzata nel blocco {block}: {hash}.",
    "Reward epoch duration (hours)": "Durata dell’epoca dei premi (ore)",
    "Select my validator": "Seleziona il mio validatore",
    "Selected validator": "Validatore selezionato",
    "Self stake": "Importo personale in staking",
    "Self stake (XOR)": "Importo personale in staking (XOR)",
    Signer: "Firmatario",
    "Staking details": "Dettagli dello staking",
    "Staking group": "Gruppo di staking",
    "This endpoint does not advertise the required staking write operations.":
      "La descrizione dell’API di questo endpoint non elenca le operazioni di scrittura necessarie per lo staking.",
    "Through Epoch": "Fino all’epoca inclusa",
    "Total stake": "Totale in staking",
    "Validator account": "Account del validatore",
    "Validator endpoint": "URL del validatore",
    "Validator registration finalized in block {block}: {hash}":
      "Registrazione del validatore finalizzata nel blocco {block}: {hash}.",
    "Validator registration payload": "Dati di registrazione del validatore",
    "Wallet stake balance is unavailable.":
      "Non è stato possibile leggere il saldo del portafoglio disponibile per lo staking.",
    "stake balance": "saldo disponibile per lo staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · lane: {lanes} · validatori: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Sono necessari una rete, un portafoglio, un validatore e una politica di staking.",
    "No pending unbond requests for the selected validator.":
      "Nessuna richiesta di unstaking in sospeso.",
  },
  "ja-JP": {
    "Stake XOR": "XORをステーキングする",
    "Available to stake": "ステーキング可能な残高",
    "APY estimate": "推定APY",
    "Active validators": "アクティブなバリデーター",
    Alias: "エイリアス",
    "Claim Rewards": "報酬を受け取る",
    Commission: "手数料率",
    "Commission (bps)": "手数料率（bps）",
    "Commission must be a whole number from 0 to 10000.":
      "手数料率は0から10000までの整数で入力してください。",
    "Connection, account, and validator are required.":
      "ネットワークに接続し、ウォレットアカウントとバリデーターを選択してください。",
    "Connection, account, dataspace, and validator are required.":
      "ネットワーク、ウォレット、データスペース、バリデーターを指定してください。",
    "Consensus peer ID": "コンセンサス用ピアID",
    "Delegated stake": "委任されたステーキング額",
    "Failed to load lane stake.":
      "レーンのステーキング情報を読み込めませんでした。",
    "Failed to load lane validators.":
      "レーンのバリデーター一覧を読み込めませんでした。",
    "Failed to load pending rewards.": "未受取の報酬を読み込めませんでした。",
    "Failed to load staking state.": "ステーキング情報を読み込めませんでした。",
    "Failed to load wallet stake.":
      "ウォレットのステーキング額を読み込めませんでした。",
    "Fees / rewards pending": "未受取の手数料・報酬",
    "Join consensus": "コンセンサスに参加する",
    "Lane share": "レーン内のステーキング比率",
    "Last claimed": "最終受取エポック",
    "Last reward": "最終報酬エポック",
    "No pending rewards available to claim.": "受け取れる報酬はありません。",
    "No pending rewards for this lane/account.": "未受取の報酬はありません。",
    "No public lanes found on this Torii endpoint.":
      "このToriiエンドポイントでは公開レーンが見つかりませんでした。",
    "No validators found for this lane.":
      "このレーンのバリデーターが見つかりませんでした。",
    Nominators: "委任者",
    "Not registered": "未登録",
    "Observed reward epochs": "報酬が確認されたエポック",
    "Operate a validator": "バリデーターを運用する",
    "Peer ID": "ピアID",
    "Peer id unavailable": "ピアIDなし",
    "Reward claim finalized in block {block}: {hash}":
      "ブロック{block}で報酬の受け取りが確定しました：{hash}。",
    "Reward epoch duration (hours)": "報酬エポックの長さ（時間）",
    "Select my validator": "自分のバリデーターを選択",
    "Selected validator": "選択中のバリデーター",
    "Self stake": "自己ステーキング額",
    "Self stake (XOR)": "自己ステーキング額（XOR）",
    Signer: "署名アカウント",
    "Staking details": "ステーキングの詳細",
    "Staking group": "ステーキンググループ",
    "This endpoint does not advertise the required staking write operations.":
      "このエンドポイントが公開しているAPI仕様には、必要なステーキングの書き込み操作が記載されていません。",
    "Through Epoch": "報酬対象の最終エポック",
    "Total stake": "合計ステーキング額",
    "Validator account": "バリデーターのアカウント",
    "Validator endpoint": "バリデーターのエンドポイント",
    "Validator registration finalized in block {block}: {hash}":
      "ブロック{block}でバリデーター登録が確定しました：{hash}。",
    "Validator registration payload": "バリデーター登録のペイロード",
    "Wallet stake balance is unavailable.":
      "ウォレットのステーキング可能な残高を取得できませんでした。",
    "stake balance": "ステーキング用の残高",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · レーン: {lanes} · バリデーター: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "ネットワーク、ウォレット、バリデーター、ステーキングポリシーを指定してください。",
    "No pending unbond requests for the selected validator.":
      "保留中のステーキング解除リクエストはありません。",
  },
  "ko-KR": {
    "Stake XOR": "XOR 스테이킹하기",
    "Available to stake": "스테이킹 가능 잔액",
    "APY estimate": "예상 APY",
    "Active validators": "활성 검증인",
    Alias: "별칭",
    "Claim Rewards": "보상 받기",
    Commission: "수수료율",
    "Commission (bps)": "수수료율 (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "수수료율은 0 이상 10000 이하의 정수여야 합니다.",
    "Connection, account, and validator are required.":
      "네트워크에 연결하고 지갑 계정과 검증인을 선택해야 합니다.",
    "Connection, account, dataspace, and validator are required.":
      "네트워크, 지갑, 데이터스페이스, 검증인을 모두 설정해야 합니다.",
    "Consensus peer ID": "합의 참여 피어 ID",
    "Delegated stake": "위임된 스테이킹 수량",
    "Failed to load lane stake.": "레인의 스테이킹 정보를 불러오지 못했습니다.",
    "Failed to load lane validators.":
      "레인의 검증인 목록을 불러오지 못했습니다.",
    "Failed to load pending rewards.": "미수령 보상을 불러오지 못했습니다.",
    "Failed to load staking state.": "스테이킹 정보를 불러오지 못했습니다.",
    "Failed to load wallet stake.":
      "지갑의 스테이킹 수량을 불러오지 못했습니다.",
    "Fees / rewards pending": "미수령 수수료 / 보상",
    "Join consensus": "합의 참여",
    "Lane share": "레인 내 스테이킹 비중",
    "Last claimed": "최근 수령 에포크",
    "Last reward": "최근 보상 에포크",
    "No pending rewards available to claim.": "받을 수 있는 보상이 없습니다.",
    "No pending rewards for this lane/account.": "미수령 보상이 없습니다.",
    "No public lanes found on this Torii endpoint.":
      "이 Torii 엔드포인트에서 공개 레인을 찾지 못했습니다.",
    "No validators found for this lane.":
      "이 레인에서 검증인을 찾지 못했습니다.",
    Nominators: "위임자",
    "Not registered": "미등록",
    "Observed reward epochs": "확인된 보상 에포크",
    "Operate a validator": "검증인 운영",
    "Peer ID": "피어 ID",
    "Peer id unavailable": "피어 ID 없음",
    "Reward claim finalized in block {block}: {hash}":
      "블록 {block}에서 보상 수령이 최종 확정되었습니다: {hash}.",
    "Reward epoch duration (hours)": "보상 에포크 길이 (시간)",
    "Select my validator": "내 검증인 선택",
    "Selected validator": "선택한 검증인",
    "Self stake": "자체 스테이킹 수량",
    "Self stake (XOR)": "자체 스테이킹 수량 (XOR)",
    Signer: "서명 계정",
    "Staking details": "스테이킹 세부 정보",
    "Staking group": "스테이킹 그룹",
    "This endpoint does not advertise the required staking write operations.":
      "이 엔드포인트가 공개한 API 명세에는 필요한 스테이킹 쓰기 작업이 명시되어 있지 않습니다.",
    "Through Epoch": "보상 누적 종료 에포크",
    "Total stake": "총 스테이킹 수량",
    "Validator account": "검증인 계정",
    "Validator endpoint": "검증인 엔드포인트",
    "Validator registration finalized in block {block}: {hash}":
      "블록 {block}에서 검증인 등록이 최종 확정되었습니다: {hash}.",
    "Validator registration payload": "검증인 등록 페이로드",
    "Wallet stake balance is unavailable.":
      "지갑의 스테이킹 가능 잔액을 확인할 수 없습니다.",
    "stake balance": "스테이킹 가능 잔액",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · 레인: {lanes} · 검증인: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "네트워크, 지갑, 검증인, 스테이킹 정책을 모두 설정해야 합니다.",
    "No pending unbond requests for the selected validator.":
      "대기 중인 스테이킹 해제 요청이 없습니다.",
  },
  "ms-MY": {
    "Stake XOR": "Lakukan staking XOR",
    "Available to stake": "Tersedia untuk staking",
    "APY estimate": "Anggaran APY",
    "Active validators": "Pengesah aktif",
    Alias: "Alias",
    "Claim Rewards": "Kutip ganjaran",
    Commission: "Komisen",
    "Commission (bps)": "Komisen (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Komisen mestilah nombor bulat dari 0 hingga 10000.",
    "Connection, account, and validator are required.":
      "Sambungan rangkaian, akaun dompet dan pengesah yang dipilih diperlukan.",
    "Connection, account, dataspace, and validator are required.":
      "Rangkaian, dompet, ruang data dan pengesah mesti ditetapkan.",
    "Consensus peer ID": "ID nod konsensus",
    "Delegated stake": "Jumlah staking yang diwakilkan",
    "Failed to load lane stake.": "Gagal memuatkan data staking lane.",
    "Failed to load lane validators.":
      "Gagal memuatkan pengesah untuk lane ini.",
    "Failed to load pending rewards.":
      "Gagal memuatkan ganjaran yang belum dikutip.",
    "Failed to load staking state.": "Gagal memuatkan status staking.",
    "Failed to load wallet stake.": "Gagal memuatkan jumlah staking dompet.",
    "Fees / rewards pending": "Fi / ganjaran belum dikutip",
    "Join consensus": "Sertai konsensus",
    "Lane share": "Bahagian staking dalam lane",
    "Last claimed": "Epoch kutipan terakhir",
    "Last reward": "Epoch ganjaran terakhir",
    "No pending rewards available to claim.":
      "Tiada ganjaran yang tersedia untuk dikutip.",
    "No pending rewards for this lane/account.":
      "Tiada ganjaran yang belum dikutip.",
    "No public lanes found on this Torii endpoint.":
      "Tiada lane awam ditemui pada titik akhir Torii ini.",
    "No validators found for this lane.":
      "Tiada pengesah ditemui untuk lane ini.",
    Nominators: "Delegator",
    "Not registered": "Belum berdaftar",
    "Observed reward epochs": "Epoch ganjaran yang dipantau",
    "Operate a validator": "Jalankan nod pengesah",
    "Peer ID": "ID nod",
    "Peer id unavailable": "ID nod tidak tersedia",
    "Reward claim finalized in block {block}: {hash}":
      "Kutipan ganjaran dimuktamadkan dalam blok {block}: {hash}.",
    "Reward epoch duration (hours)": "Tempoh epoch ganjaran (jam)",
    "Select my validator": "Pilih pengesah saya",
    "Selected validator": "Pengesah terpilih",
    "Self stake": "Jumlah staking sendiri",
    "Self stake (XOR)": "Jumlah staking sendiri (XOR)",
    Signer: "Akaun penandatangan",
    "Staking details": "Butiran staking",
    "Staking group": "Kumpulan staking",
    "This endpoint does not advertise the required staking write operations.":
      "Huraian API titik akhir ini tidak menyenaraikan operasi tulis staking yang diperlukan.",
    "Through Epoch": "Sehingga epoch (inklusif)",
    "Total stake": "Jumlah staking keseluruhan",
    "Validator account": "Akaun pengesah",
    "Validator endpoint": "Titik akhir pengesah",
    "Validator registration finalized in block {block}: {hash}":
      "Pendaftaran pengesah dimuktamadkan dalam blok {block}: {hash}.",
    "Validator registration payload": "Muatan pendaftaran pengesah",
    "Wallet stake balance is unavailable.":
      "Baki dompet yang tersedia untuk staking tidak dapat dibaca.",
    "stake balance": "baki yang tersedia untuk staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · {lanes} lane · {validators} pengesah",
    "Connection, account, validator, and staking policy are required.":
      "Rangkaian, dompet, pengesah dan dasar staking mesti ditetapkan.",
    "No pending unbond requests for the selected validator.":
      "Tiada permohonan unstaking yang belum selesai.",
  },
  "nb-NO": {
    "Stake XOR": "Start staking av XOR",
    "Available to stake": "Tilgjengelig for staking",
    "APY estimate": "Anslått APY",
    "Active validators": "Aktive validatorer",
    Alias: "Alias",
    "Claim Rewards": "Hent belønninger",
    Commission: "Provisjon",
    "Commission (bps)": "Provisjon (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Provisjonen må være et heltall fra 0 til 10 000.",
    "Connection, account, and validator are required.":
      "Det kreves en nettverkstilkobling, en lommebokkonto og en valgt validator.",
    "Connection, account, dataspace, and validator are required.":
      "Nettverk, lommebok, datarom og validator må være valgt.",
    "Consensus peer ID": "Peer ID for konsensus",
    "Delegated stake": "Delegert stakingbeløp",
    "Failed to load lane stake.":
      "Stakingdataene for denne lanen kunne ikke lastes.",
    "Failed to load lane validators.":
      "Validatorene for denne lanen kunne ikke lastes.",
    "Failed to load pending rewards.":
      "Uavhentede belønninger kunne ikke lastes.",
    "Failed to load staking state.": "Stakingdataene kunne ikke lastes.",
    "Failed to load wallet stake.":
      "Beløpet denne lommeboken har staket, kunne ikke lastes.",
    "Fees / rewards pending": "Uavhentede gebyrer / belønninger",
    "Join consensus": "Bli med i konsensus",
    "Lane share": "Andel av lanens stakingbeløp",
    "Last claimed": "Sist hentet",
    "Last reward": "Siste belønning",
    "No pending rewards available to claim.":
      "Det er ingen belønninger å hente.",
    "No pending rewards for this lane/account.":
      "Ingen uavhentede belønninger.",
    "No public lanes found on this Torii endpoint.":
      "Det ble ikke funnet noen offentlige laner på dette Torii-endepunktet.",
    "No validators found for this lane.":
      "Det ble ikke funnet noen validatorer for denne lanen.",
    Nominators: "Delegatorer",
    "Not registered": "Ikke registrert",
    "Observed reward epochs": "Observerte belønningsepoker",
    "Operate a validator": "Drift en validator",
    "Peer ID": "Peer ID",
    "Peer id unavailable": "Peer ID utilgjengelig",
    "Reward claim finalized in block {block}: {hash}":
      "Henting av belønninger ble endelig bekreftet i blokk {block}: {hash}.",
    "Reward epoch duration (hours)": "Varighet per belønningsepoke (timer)",
    "Select my validator": "Velg min validator",
    "Selected validator": "Valgt validator",
    "Self stake": "Eget stakingbeløp",
    "Self stake (XOR)": "Eget stakingbeløp (XOR)",
    Signer: "Signeringskonto",
    "Staking details": "Stakingdetaljer",
    "Staking group": "Stakinggruppe",
    "This endpoint does not advertise the required staking write operations.":
      "API-beskrivelsen for dette endepunktet oppgir ikke de nødvendige skriveoperasjonene for staking.",
    "Through Epoch": "Til og med epoke",
    "Total stake": "Totalt staket",
    "Validator account": "Validatorkonto",
    "Validator endpoint": "Validatorendepunkt",
    "Validator registration finalized in block {block}: {hash}":
      "Validatorregistrering ble endelig bekreftet i blokk {block}: {hash}.",
    "Validator registration payload":
      "Transaksjonsdata for validatorregistrering",
    "Wallet stake balance is unavailable.":
      "Lommebokens tilgjengelige saldo for staking kunne ikke leses.",
    "stake balance": "saldo for staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · Laner: {lanes} · Validatorer: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Nettverk, lommebok, validator og regler for staking må være valgt.",
    "No pending unbond requests for the selected validator.":
      "Ingen utestående forespørsler om unstaking.",
  },
  "nl-NL": {
    "Stake XOR": "XOR staken",
    "Available to stake": "Beschikbaar om te staken",
    "APY estimate": "Geschatte APY",
    "Active validators": "Actieve validators",
    Alias: "Alias",
    "Claim Rewards": "Beloningen innen",
    Commission: "Commissie",
    "Commission (bps)": "Commissie (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "De commissie moet een geheel getal van 0 tot en met 10.000 zijn.",
    "Connection, account, and validator are required.":
      "Een netwerkverbinding, een walletaccount en een geselecteerde validator zijn vereist.",
    "Connection, account, dataspace, and validator are required.":
      "Netwerk, wallet, dataruimte en validator moeten zijn ingesteld.",
    "Consensus peer ID": "Peer-ID voor consensus",
    "Delegated stake": "Gedelegeerd stakingbedrag",
    "Failed to load lane stake.":
      "De stakinggegevens van deze lane konden niet worden geladen.",
    "Failed to load lane validators.":
      "De validators van deze lane konden niet worden geladen.",
    "Failed to load pending rewards.":
      "De openstaande beloningen konden niet worden geladen.",
    "Failed to load staking state.":
      "De stakinggegevens konden niet worden geladen.",
    "Failed to load wallet stake.":
      "Het gestakete bedrag van deze wallet kon niet worden geladen.",
    "Fees / rewards pending": "Openstaande vergoedingen / beloningen",
    "Join consensus": "Deelnemen aan consensus",
    "Lane share": "Aandeel in lane-staking",
    "Last claimed": "Laatst geïnd",
    "Last reward": "Laatste beloning",
    "No pending rewards available to claim.":
      "Er zijn geen openstaande beloningen om te innen.",
    "No pending rewards for this lane/account.": "Geen openstaande beloningen.",
    "No public lanes found on this Torii endpoint.":
      "Er zijn geen openbare lanes gevonden op dit Torii-eindpunt.",
    "No validators found for this lane.":
      "Er zijn geen validators gevonden voor deze lane.",
    Nominators: "Delegatoren",
    "Not registered": "Niet geregistreerd",
    "Observed reward epochs": "Waargenomen beloningsepochs",
    "Operate a validator": "Een validator draaien",
    "Peer ID": "Peer-ID",
    "Peer id unavailable": "Peer-ID niet beschikbaar",
    "Reward claim finalized in block {block}: {hash}":
      "Inning van beloningen afgerond in blok {block}: {hash}.",
    "Reward epoch duration (hours)": "Duur van beloningsepoch (uren)",
    "Select my validator": "Mijn validator selecteren",
    "Selected validator": "Geselecteerde validator",
    "Self stake": "Eigen stakingbedrag",
    "Self stake (XOR)": "Eigen stakingbedrag (XOR)",
    Signer: "Ondertekenend account",
    "Staking details": "Stakingdetails",
    "Staking group": "Stakinggroep",
    "This endpoint does not advertise the required staking write operations.":
      "De API-beschrijving van dit eindpunt vermeldt de vereiste schrijfbewerkingen voor staking niet.",
    "Through Epoch": "Tot en met epoch",
    "Total stake": "Totaal gestaket",
    "Validator account": "Validatoraccount",
    "Validator endpoint": "Eindpunt van validator",
    "Validator registration finalized in block {block}: {hash}":
      "Validatorregistratie afgerond in blok {block}: {hash}.",
    "Validator registration payload":
      "Transactiegegevens voor validatorregistratie",
    "Wallet stake balance is unavailable.":
      "Het beschikbare walletsaldo om te staken kon niet worden opgehaald.",
    "stake balance": "saldo om te staken",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · Lanes: {lanes} · Validators: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Netwerk, wallet, validator en stakingbeleid moeten zijn ingesteld.",
    "No pending unbond requests for the selected validator.":
      "Geen openstaande verzoeken om te unstaken.",
  },
  "pl-PL": {
    "Stake XOR": "Stakuj XOR",
    "Available to stake": "Dostępne do stakingu",
    "APY estimate": "Szacowane APY",
    "Active validators": "Aktywni walidatorzy",
    Alias: "Nazwa alternatywna",
    "Claim Rewards": "Odbierz nagrody",
    Commission: "Prowizja",
    "Commission (bps)": "Prowizja (pb)",
    "Commission must be a whole number from 0 to 10000.":
      "Prowizja musi być liczbą całkowitą od 0 do 10000.",
    "Connection, account, and validator are required.":
      "Wymagane są połączenie z siecią, konto i wybrany walidator.",
    "Connection, account, dataspace, and validator are required.":
      "Wymagane są sieć, portfel, przestrzeń danych i walidator.",
    "Consensus peer ID": "ID węzła konsensusu",
    "Delegated stake": "Delegowane środki w stakingu",
    "Failed to load lane stake.":
      "Nie udało się wczytać kwoty stakowanej w kanale.",
    "Failed to load lane validators.":
      "Nie udało się wczytać walidatorów kanału.",
    "Failed to load pending rewards.":
      "Nie udało się wczytać nieodebranych nagród.",
    "Failed to load staking state.": "Nie udało się wczytać stanu stakingu.",
    "Failed to load wallet stake.":
      "Nie udało się wczytać kwoty stakowanej z portfela.",
    "Fees / rewards pending": "Nieodebrane opłaty i nagrody",
    "Join consensus": "Dołącz do konsensusu",
    "Lane share": "Udział w stakingu kanału",
    "Last claimed": "Ostatni odbiór",
    "Last reward": "Ostatnia nagroda",
    "No pending rewards available to claim.": "Nie ma nagród do odebrania.",
    "No pending rewards for this lane/account.": "Brak nieodebranych nagród.",
    "No public lanes found on this Torii endpoint.":
      "Nie znaleziono publicznych kanałów w tym punkcie końcowym Torii.",
    "No validators found for this lane.":
      "Nie znaleziono walidatorów dla tego kanału.",
    Nominators: "Delegujący",
    "Not registered": "Niezarejestrowany",
    "Observed reward epochs": "Uwzględnione epoki nagród",
    "Operate a validator": "Zarządzanie własnym walidatorem",
    "Peer ID": "ID węzła",
    "Peer id unavailable": "Identyfikator węzła niedostępny",
    "Reward claim finalized in block {block}: {hash}":
      "Odbiór nagród sfinalizowany w bloku {block}: {hash}.",
    "Reward epoch duration (hours)": "Czas trwania epoki nagród (godziny)",
    "Select my validator": "Wybierz swojego walidatora",
    "Selected validator": "Wybrany walidator",
    "Self stake": "Własny staking",
    "Self stake (XOR)": "Własny staking (XOR)",
    Signer: "Konto podpisujące",
    "Staking details": "Szczegóły stakingu",
    "Staking group": "Grupa stakingowa",
    "This endpoint does not advertise the required staking write operations.":
      "Opis tego punktu końcowego nie zawiera wymaganych operacji zapisu dla stakingu.",
    "Through Epoch": "Do epoki (włącznie)",
    "Total stake": "Łączna stakowana kwota",
    "Validator account": "Konto walidatora",
    "Validator endpoint": "Adres węzła walidatora",
    "Validator registration finalized in block {block}: {hash}":
      "Rejestracja walidatora sfinalizowana w bloku {block}: {hash}.",
    "Validator registration payload": "Dane transakcji rejestracji walidatora",
    "Wallet stake balance is unavailable.":
      "Nie można odczytać salda środków w portfelu dostępnych do stakingu.",
    "stake balance": "saldo dostępne do stakingu",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · kanały: {lanes} · walidatorzy: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Wymagane są sieć, portfel, walidator i zasady stakingu.",
    "No pending unbond requests for the selected validator.":
      "Brak oczekujących wniosków o unstaking.",
  },
  "pt-PT": {
    "Stake XOR": "Fazer staking de XOR",
    "Available to stake": "Disponível para staking",
    "APY estimate": "APY estimado",
    "Active validators": "Validadores ativos",
    Alias: "Alias",
    "Claim Rewards": "Receber recompensas",
    Commission: "Comissão",
    "Commission (bps)": "Comissão (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "A comissão deve ser um número inteiro entre 0 e 10000.",
    "Connection, account, and validator are required.":
      "São necessários uma ligação à rede, uma conta e um validador.",
    "Connection, account, dataspace, and validator are required.":
      "São necessários uma rede, uma carteira, um espaço de dados e um validador.",
    "Consensus peer ID": "ID do nó de consenso",
    "Delegated stake": "Montante delegado em staking",
    "Failed to load lane stake.":
      "Não foi possível carregar os dados de staking da lane.",
    "Failed to load lane validators.":
      "Não foi possível carregar os validadores da lane.",
    "Failed to load pending rewards.":
      "Não foi possível carregar as recompensas pendentes.",
    "Failed to load staking state.":
      "Não foi possível carregar os dados de staking.",
    "Failed to load wallet stake.":
      "Não foi possível carregar o montante em staking da carteira.",
    "Fees / rewards pending": "Comissões / recompensas pendentes",
    "Join consensus": "Participar no consenso",
    "Lane share": "Percentagem do staking da lane",
    "Last claimed": "Último recebimento",
    "Last reward": "Última recompensa",
    "No pending rewards available to claim.":
      "Não há recompensas pendentes para receber.",
    "No pending rewards for this lane/account.": "Sem recompensas pendentes.",
    "No public lanes found on this Torii endpoint.":
      "Não foram encontradas lanes públicas neste ponto de acesso Torii.",
    "No validators found for this lane.":
      "Não foram encontrados validadores para esta lane.",
    Nominators: "Delegadores",
    "Not registered": "Não registado",
    "Observed reward epochs": "Épocas de recompensas observadas",
    "Operate a validator": "Operar um validador",
    "Peer ID": "ID do nó",
    "Peer id unavailable": "ID do nó indisponível",
    "Reward claim finalized in block {block}: {hash}":
      "Receção das recompensas finalizada no bloco {block}: {hash}.",
    "Reward epoch duration (hours)": "Duração da época de recompensas (horas)",
    "Select my validator": "Selecionar o meu validador",
    "Selected validator": "Validador selecionado",
    "Self stake": "Montante próprio em staking",
    "Self stake (XOR)": "Montante próprio em staking (XOR)",
    Signer: "Signatário",
    "Staking details": "Detalhes do staking",
    "Staking group": "Grupo de staking",
    "This endpoint does not advertise the required staking write operations.":
      "A descrição da API deste ponto de acesso não inclui as operações de escrita necessárias para fazer staking.",
    "Through Epoch": "Até à época (inclusive)",
    "Total stake": "Total em staking",
    "Validator account": "Conta do validador",
    "Validator endpoint": "URL do validador",
    "Validator registration finalized in block {block}: {hash}":
      "Registo do validador finalizado no bloco {block}: {hash}.",
    "Validator registration payload": "Dados de registo do validador",
    "Wallet stake balance is unavailable.":
      "Não foi possível consultar o saldo da carteira disponível para staking.",
    "stake balance": "saldo disponível para staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · lanes: {lanes} · validadores: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "São necessários uma rede, uma carteira, um validador e uma política de staking.",
    "No pending unbond requests for the selected validator.":
      "Sem pedidos de unstaking pendentes.",
  },
  "ru-RU": {
    "Stake XOR": "Отправить XOR в стейкинг",
    "Available to stake": "Доступно для стейкинга",
    "APY estimate": "Оценка APY",
    "Active validators": "Активные валидаторы",
    Alias: "Псевдоним",
    "Claim Rewards": "Получить награды",
    Commission: "Комиссия",
    "Commission (bps)": "Комиссия (б. п.)",
    "Commission must be a whole number from 0 to 10000.":
      "Комиссия должна быть целым числом от 0 до 10000.",
    "Connection, account, and validator are required.":
      "Требуются подключение к сети, аккаунт и выбранный валидатор.",
    "Connection, account, dataspace, and validator are required.":
      "Необходимо выбрать сеть, кошелёк, пространство данных и валидатора.",
    "Consensus peer ID": "Идентификатор узла консенсуса",
    "Delegated stake": "Делегировано в стейкинг",
    "Failed to load lane stake.":
      "Не удалось загрузить данные о стейкинге в лейне.",
    "Failed to load lane validators.":
      "Не удалось загрузить список валидаторов лейна.",
    "Failed to load pending rewards.":
      "Не удалось загрузить данные о неполученных наградах.",
    "Failed to load staking state.": "Не удалось загрузить данные стейкинга.",
    "Failed to load wallet stake.":
      "Не удалось загрузить данные о стейкинге кошелька.",
    "Fees / rewards pending": "Неполученные комиссии и награды",
    "Join consensus": "Присоединиться к консенсусу",
    "Lane share": "Доля в стейкинге лейна",
    "Last claimed": "Последнее получение",
    "Last reward": "Последняя награда",
    "No pending rewards available to claim.":
      "Нет наград, доступных для получения.",
    "No pending rewards for this lane/account.": "Нет неполученных наград.",
    "No public lanes found on this Torii endpoint.":
      "По этому адресу Torii не найдены публичные лейны.",
    "No validators found for this lane.":
      "Для этого лейна валидаторы не найдены.",
    Nominators: "Делегаторы",
    "Not registered": "Не зарегистрирован",
    "Observed reward epochs": "Учтённые эпохи наград",
    "Operate a validator": "Управление своим валидатором",
    "Peer ID": "Идентификатор узла",
    "Peer id unavailable": "Идентификатор узла недоступен",
    "Reward claim finalized in block {block}: {hash}":
      "Получение наград завершено в блоке {block}: {hash}.",
    "Reward epoch duration (hours)": "Длительность эпохи наград (часы)",
    "Select my validator": "Выбрать своего валидатора",
    "Selected validator": "Выбранный валидатор",
    "Self stake": "Собственный стейкинг",
    "Self stake (XOR)": "Собственный стейкинг (XOR)",
    Signer: "Подписант",
    "Staking details": "Подробности о стейкинге",
    "Staking group": "Группа стейкинга",
    "This endpoint does not advertise the required staking write operations.":
      "В описании этой конечной точки не указаны необходимые операции записи для стейкинга.",
    "Through Epoch": "До эпохи включительно",
    "Total stake": "Всего в стейкинге",
    "Validator account": "Аккаунт валидатора",
    "Validator endpoint": "Адрес узла валидатора",
    "Validator registration finalized in block {block}: {hash}":
      "Регистрация валидатора завершена в блоке {block}: {hash}.",
    "Validator registration payload":
      "Данные транзакции регистрации валидатора",
    "Wallet stake balance is unavailable.":
      "Не удалось получить данные о доступном для стейкинга балансе кошелька.",
    "stake balance": "баланс для стейкинга",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · лейны: {lanes} · валидаторы: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Необходимо выбрать сеть, кошелёк, валидатора и политику стейкинга.",
    "No pending unbond requests for the selected validator.":
      "Нет незавершённых заявок на анстейкинг.",
  },
  "sr-RS": {
    "Stake XOR": "Стејкујте XOR",
    "Available to stake": "Доступно за стејкинг",
    "APY estimate": "Процена APY",
    "Active validators": "Активни валидатори",
    Alias: "Алтернативни назив",
    "Claim Rewards": "Преузмите награде",
    Commission: "Провизија",
    "Commission (bps)": "Провизија (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Провизија мора бити цео број од 0 до 10000.",
    "Connection, account, and validator are required.":
      "Потребни су веза са мрежом, налог и изабрани валидатор.",
    "Connection, account, dataspace, and validator are required.":
      "Потребно је изабрати мрежу, новчаник, простор података и валидатора.",
    "Consensus peer ID": "Идентификатор чвора консензуса",
    "Delegated stake": "Делегирана средства у стејкингу",
    "Failed to load lane stake.":
      "Није могуће учитати податке о стејкингу у лејну.",
    "Failed to load lane validators.":
      "Није могуће учитати листу валидатора лејна.",
    "Failed to load pending rewards.":
      "Није могуће учитати податке о непреузетим наградама.",
    "Failed to load staking state.": "Није могуће учитати податке о стејкингу.",
    "Failed to load wallet stake.":
      "Није могуће учитати податке о стејкингу новчаника.",
    "Fees / rewards pending": "Непреузете накнаде и награде",
    "Join consensus": "Придружите се консензусу",
    "Lane share": "Удео у стејкингу лејна",
    "Last claimed": "Последње преузимање",
    "Last reward": "Последња награда",
    "No pending rewards available to claim.":
      "Нема награда доступних за преузимање.",
    "No pending rewards for this lane/account.": "Нема непреузетих награда.",
    "No public lanes found on this Torii endpoint.":
      "На овој приступној тачки Torii нису пронађени јавни лејнови.",
    "No validators found for this lane.":
      "Нису пронађени валидатори за овај лејн.",
    Nominators: "Делегатори",
    "Not registered": "Нерегистрован",
    "Observed reward epochs": "Обухваћене епохе награда",
    "Operate a validator": "Управљање сопственим валидатором",
    "Peer ID": "Идентификатор чвора",
    "Peer id unavailable": "Идентификатор чвора није доступан",
    "Reward claim finalized in block {block}: {hash}":
      "Преузимање награда је коначно потврђено у блоку {block}: {hash}.",
    "Reward epoch duration (hours)": "Трајање епохе награда (сати)",
    "Select my validator": "Изаберите свог валидатора",
    "Selected validator": "Изабрани валидатор",
    "Self stake": "Сопствена стејкована количина",
    "Self stake (XOR)": "Сопствена стејкована количина (XOR)",
    Signer: "Потписник",
    "Staking details": "Детаљи стејкинга",
    "Staking group": "Група за стејкинг",
    "This endpoint does not advertise the required staking write operations.":
      "Опис ове приступне тачке не садржи потребне операције уписа за стејкинг.",
    "Through Epoch": "Закључно са епохом",
    "Total stake": "Укупно стејковано",
    "Validator account": "Налог валидатора",
    "Validator endpoint": "Адреса чвора валидатора",
    "Validator registration finalized in block {block}: {hash}":
      "Регистрација валидатора је коначно потврђена у блоку {block}: {hash}.",
    "Validator registration payload":
      "Подаци трансакције регистрације валидатора",
    "Wallet stake balance is unavailable.":
      "Није могуће очитати салдо новчаника доступан за стејкинг.",
    "stake balance": "салдо доступан за стејкинг",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · лејнови: {lanes} · валидатори: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Потребно је изабрати мрежу, новчаник, валидатора и правила стејкинга.",
    "No pending unbond requests for the selected validator.":
      "Нема захтева за прекид стејкинга на чекању.",
  },
  "sl-SI": {
    "Stake XOR": "Vložite XOR v staking",
    "Available to stake": "Na voljo za staking",
    "APY estimate": "Ocena APY",
    "Active validators": "Aktivni validatorji",
    Alias: "Vzdevek",
    "Claim Rewards": "Prevzemite nagrade",
    Commission: "Provizija",
    "Commission (bps)": "Provizija (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Provizija mora biti celo število od 0 do 10000.",
    "Connection, account, and validator are required.":
      "Potrebni so omrežna povezava, račun denarnice in izbrani validator.",
    "Connection, account, dataspace, and validator are required.":
      "Treba je določiti omrežje, denarnico, podatkovni prostor in validatorja.",
    "Consensus peer ID": "ID vozlišča za konsenz",
    "Delegated stake": "Delegirani znesek v stakingu",
    "Failed to load lane stake.":
      "Podatkov o stakingu za izbrani izvedbeni segment ni bilo mogoče naložiti.",
    "Failed to load lane validators.":
      "Validatorjev za izbrani izvedbeni segment ni bilo mogoče naložiti.",
    "Failed to load pending rewards.":
      "Neprevzetih nagrad ni bilo mogoče naložiti.",
    "Failed to load staking state.": "Stanja stakinga ni bilo mogoče naložiti.",
    "Failed to load wallet stake.":
      "Zneska denarnice v stakingu ni bilo mogoče naložiti.",
    "Fees / rewards pending": "Neprevzete pristojbine / nagrade",
    "Join consensus": "Pridružite se konsenzu",
    "Lane share": "Delež stakinga v izvedbenem segmentu",
    "Last claimed": "Epoha zadnjega prevzema",
    "Last reward": "Epoha zadnje nagrade",
    "No pending rewards available to claim.":
      "Ni nagrad, ki bi jih bilo mogoče prevzeti.",
    "No pending rewards for this lane/account.": "Ni neprevzetih nagrad.",
    "No public lanes found on this Torii endpoint.":
      "Na tej končni točki Torii ni javnih izvedbenih segmentov.",
    "No validators found for this lane.":
      "Za ta izvedbeni segment ni validatorjev.",
    Nominators: "Delegatorji",
    "Not registered": "Neregistriran",
    "Observed reward epochs": "Spremljane epohe nagrad",
    "Operate a validator": "Upravljanje lastnega validatorja",
    "Peer ID": "ID vozlišča",
    "Peer id unavailable": "ID vozlišča ni na voljo",
    "Reward claim finalized in block {block}: {hash}":
      "Prevzem nagrad je bil dokončan v bloku {block}: {hash}.",
    "Reward epoch duration (hours)": "Trajanje epohe nagrad (ure)",
    "Select my validator": "Izberite svojega validatorja",
    "Selected validator": "Izbrani validator",
    "Self stake": "Lastni znesek v stakingu",
    "Self stake (XOR)": "Lastni znesek v stakingu (XOR)",
    Signer: "Podpisnik",
    "Staking details": "Podrobnosti stakinga",
    "Staking group": "Skupina za staking",
    "This endpoint does not advertise the required staking write operations.":
      "Ta končna točka v opisu API ne navaja potrebnih operacij za oddajo transakcij stakinga.",
    "Through Epoch": "Do vključno epohe",
    "Total stake": "Skupni znesek v stakingu",
    "Validator account": "Račun validatorja",
    "Validator endpoint": "Končna točka validatorja",
    "Validator registration finalized in block {block}: {hash}":
      "Registracija validatorja je bila dokončana v bloku {block}: {hash}.",
    "Validator registration payload":
      "Podatkovni paket za registracijo validatorja",
    "Wallet stake balance is unavailable.":
      "Razpoložljivega stanja denarnice za staking ni bilo mogoče prebrati.",
    "stake balance": "razpoložljivo stanje za staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · izvedbeni segmenti: {lanes} · validatorji: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Treba je določiti omrežje, denarnico, validatorja in pravila stakinga.",
    "No pending unbond requests for the selected validator.":
      "Ni čakajočih zahtev za unstaking.",
  },
  "tr-TR": {
    "Stake XOR": "XOR ile staking yapın",
    "Available to stake": "Staking için kullanılabilir",
    "APY estimate": "Tahmini APY",
    "Active validators": "Aktif doğrulayıcılar",
    Alias: "Takma ad",
    "Claim Rewards": "Ödülleri alın",
    Commission: "Komisyon",
    "Commission (bps)": "Komisyon (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Komisyon, 0 ile 10000 arasında bir tam sayı olmalıdır.",
    "Connection, account, and validator are required.":
      "Ağ bağlantısı, cüzdan hesabı ve seçili bir doğrulayıcı gereklidir.",
    "Connection, account, dataspace, and validator are required.":
      "Ağ, cüzdan, veri alanı ve doğrulayıcı belirtilmelidir.",
    "Consensus peer ID": "Konsensüs düğüm kimliği",
    "Delegated stake": "Delege edilen staking tutarı",
    "Failed to load lane stake.":
      "Seçili lane üzerindeki staking verileri yüklenemedi.",
    "Failed to load lane validators.":
      "Seçili lane üzerindeki doğrulayıcılar yüklenemedi.",
    "Failed to load pending rewards.": "Bekleyen ödüller yüklenemedi.",
    "Failed to load staking state.": "Staking durumu yüklenemedi.",
    "Failed to load wallet stake.":
      "Cüzdanla staking yapılan tutar yüklenemedi.",
    "Fees / rewards pending": "Bekleyen ücretler / ödüller",
    "Join consensus": "Konsensüse katılın",
    "Lane share": "Lane içindeki staking payı",
    "Last claimed": "Son ödül alım epoch’u",
    "Last reward": "Son ödül epoch’u",
    "No pending rewards available to claim.": "Alınabilecek bekleyen ödül yok.",
    "No pending rewards for this lane/account.": "Bekleyen ödül yok.",
    "No public lanes found on this Torii endpoint.":
      "Bu Torii uç noktasında herkese açık Nexus lane bulunamadı.",
    "No validators found for this lane.":
      "Bu lane için doğrulayıcı bulunamadı.",
    Nominators: "Delegatörler",
    "Not registered": "Kayıtlı değil",
    "Observed reward epochs": "Gözlemlenen ödül epoch’ları",
    "Operate a validator": "Doğrulayıcı çalıştırın",
    "Peer ID": "Düğüm kimliği",
    "Peer id unavailable": "Düğüm kimliği yok",
    "Reward claim finalized in block {block}: {hash}":
      "Ödül alım işlemi {block} numaralı blokta kesinleşti: {hash}.",
    "Reward epoch duration (hours)": "Ödül epoch’unun süresi (saat)",
    "Select my validator": "Doğrulayıcımı seçin",
    "Selected validator": "Seçili doğrulayıcı",
    "Self stake": "Kendi staking tutarı",
    "Self stake (XOR)": "Kendi staking tutarı (XOR)",
    Signer: "İmzalayan hesap",
    "Staking details": "Staking ayrıntıları",
    "Staking group": "Staking grubu",
    "This endpoint does not advertise the required staking write operations.":
      "Bu uç noktanın API tanımında gerekli staking yazma işlemleri listelenmiyor.",
    "Through Epoch": "Dahil edilen son epoch",
    "Total stake": "Toplam staking tutarı",
    "Validator account": "Doğrulayıcı hesabı",
    "Validator endpoint": "Doğrulayıcı uç noktası",
    "Validator registration finalized in block {block}: {hash}":
      "Doğrulayıcı kaydı {block} numaralı blokta kesinleşti: {hash}.",
    "Validator registration payload": "Doğrulayıcı kayıt işleminin verileri",
    "Wallet stake balance is unavailable.":
      "Cüzdanın staking için kullanılabilir bakiyesi okunamadı.",
    "stake balance": "staking için kullanılabilir bakiye",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · {lanes} lane · {validators} doğrulayıcı",
    "Connection, account, validator, and staking policy are required.":
      "Ağ, cüzdan, doğrulayıcı ve staking politikası belirtilmelidir.",
    "No pending unbond requests for the selected validator.":
      "Bekleyen unstaking talebi yok.",
  },
  "uk-UA": {
    "Stake XOR": "Додати XOR до стейкінгу",
    "Available to stake": "Доступно для стейкінгу",
    "APY estimate": "Оцінка APY",
    "Active validators": "Активні валідатори",
    Alias: "Псевдонім",
    "Claim Rewards": "Отримати винагороди",
    Commission: "Комісія",
    "Commission (bps)": "Комісія (б. п.)",
    "Commission must be a whole number from 0 to 10000.":
      "Комісія має бути цілим числом від 0 до 10000.",
    "Connection, account, and validator are required.":
      "Потрібні підключення до мережі, обліковий запис і вибраний валідатор.",
    "Connection, account, dataspace, and validator are required.":
      "Потрібно вибрати мережу, гаманець, простір даних і валідатора.",
    "Consensus peer ID": "Ідентифікатор вузла консенсусу",
    "Delegated stake": "Делеговані кошти у стейкінгу",
    "Failed to load lane stake.":
      "Не вдалося завантажити дані про стейкінг у лейні.",
    "Failed to load lane validators.":
      "Не вдалося завантажити список валідаторів лейну.",
    "Failed to load pending rewards.":
      "Не вдалося завантажити дані про неотримані винагороди.",
    "Failed to load staking state.": "Не вдалося завантажити дані стейкінгу.",
    "Failed to load wallet stake.":
      "Не вдалося завантажити дані про стейкінг гаманця.",
    "Fees / rewards pending": "Неотримані комісії та винагороди",
    "Join consensus": "Приєднатися до консенсусу",
    "Lane share": "Частка у стейкінгу лейну",
    "Last claimed": "Останнє отримання",
    "Last reward": "Остання винагорода",
    "No pending rewards available to claim.":
      "Немає винагород, доступних для отримання.",
    "No pending rewards for this lane/account.": "Немає неотриманих винагород.",
    "No public lanes found on this Torii endpoint.":
      "За цією адресою Torii публічних лейнів не знайдено.",
    "No validators found for this lane.":
      "Для цього лейну валідаторів не знайдено.",
    Nominators: "Делегатори",
    "Not registered": "Не зареєстрований",
    "Observed reward epochs": "Враховані епохи винагород",
    "Operate a validator": "Керування власним валідатором",
    "Peer ID": "Ідентифікатор вузла",
    "Peer id unavailable": "Ідентифікатор вузла недоступний",
    "Reward claim finalized in block {block}: {hash}":
      "Отримання винагород завершено в блоці {block}: {hash}.",
    "Reward epoch duration (hours)": "Тривалість епохи винагород (години)",
    "Select my validator": "Вибрати свого валідатора",
    "Selected validator": "Вибраний валідатор",
    "Self stake": "Власний стейкінг",
    "Self stake (XOR)": "Власний стейкінг (XOR)",
    Signer: "Підписувач",
    "Staking details": "Відомості про стейкінг",
    "Staking group": "Група стейкінгу",
    "This endpoint does not advertise the required staking write operations.":
      "В описі цієї кінцевої точки не вказано потрібних операцій запису для стейкінгу.",
    "Through Epoch": "До епохи включно",
    "Total stake": "Усього у стейкінгу",
    "Validator account": "Обліковий запис валідатора",
    "Validator endpoint": "Адреса вузла валідатора",
    "Validator registration finalized in block {block}: {hash}":
      "Реєстрацію валідатора завершено в блоці {block}: {hash}.",
    "Validator registration payload": "Дані транзакції реєстрації валідатора",
    "Wallet stake balance is unavailable.":
      "Не вдалося отримати дані про доступний для стейкінгу баланс гаманця.",
    "stake balance": "баланс для стейкінгу",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · лейни: {lanes} · валідатори: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "Потрібно вибрати мережу, гаманець, валідатора й політику стейкінгу.",
    "No pending unbond requests for the selected validator.":
      "Немає незавершених заявок на анстейкінг.",
  },
  "ur-PK": {
    "Stake XOR": "XOR کی اسٹیکنگ کریں",
    "Available to stake": "اسٹیکنگ کے لیے دستیاب",
    "APY estimate": "APY کا تخمینہ",
    "Active validators": "فعال تصدیق کنندہ",
    Alias: "عرفی نام",
    "Claim Rewards": "انعامات وصول کریں",
    Commission: "کمیشن",
    "Commission (bps)": "کمیشن (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "کمیشن 0 سے 10000 تک کوئی صحیح عدد ہونا چاہیے۔",
    "Connection, account, and validator are required.":
      "نیٹ ورک سے کنکشن، اکاؤنٹ اور تصدیق کنندہ درکار ہیں۔",
    "Connection, account, dataspace, and validator are required.":
      "نیٹ ورک، والیٹ، ڈیٹا اسپیس اور تصدیق کنندہ درکار ہیں۔",
    "Consensus peer ID": "اتفاق رائے کے نوڈ کی آئی ڈی",
    "Delegated stake": "اسٹیکنگ کے لیے سونپی گئی رقم",
    "Failed to load lane stake.":
      "ایگزیکیوشن لین میں اسٹیکنگ کی معلومات لوڈ نہیں ہو سکیں۔",
    "Failed to load lane validators.":
      "ایگزیکیوشن لین کے تصدیق کنندہ لوڈ نہیں ہو سکے۔",
    "Failed to load pending rewards.": "زیرِ التوا انعامات لوڈ نہیں ہو سکے۔",
    "Failed to load staking state.": "اسٹیکنگ کی حالت لوڈ نہیں ہو سکی۔",
    "Failed to load wallet stake.": "والیٹ کی اسٹیکنگ کی رقم لوڈ نہیں ہو سکی۔",
    "Fees / rewards pending": "زیرِ التوا فیس / انعامات",
    "Join consensus": "اتفاق رائے میں شامل ہوں",
    "Lane share": "ایگزیکیوشن لین کی اسٹیکنگ میں تناسب",
    "Last claimed": "آخری وصولی کا ایپوک",
    "Last reward": "آخری انعام کا ایپوک",
    "No pending rewards available to claim.":
      "وصول کرنے کے لیے کوئی زیرِ التوا انعامات دستیاب نہیں ہیں۔",
    "No pending rewards for this lane/account.":
      "کوئی انعامات زیرِ التوا نہیں ہیں۔",
    "No public lanes found on this Torii endpoint.":
      "اس Torii اینڈ پوائنٹ پر کوئی عوامی ایگزیکیوشن لین نہیں ملی۔",
    "No validators found for this lane.":
      "اس ایگزیکیوشن لین کے لیے کوئی تصدیق کنندہ نہیں ملا۔",
    Nominators: "اسٹیکنگ کی رقم سونپنے والے",
    "Not registered": "رجسٹرڈ نہیں",
    "Observed reward epochs": "انعامات کے مشاہدہ شدہ ایپوک",
    "Operate a validator": "تصدیق کنندہ چلائیں",
    "Peer ID": "نوڈ کی آئی ڈی",
    "Peer id unavailable": "نوڈ کی آئی ڈی دستیاب نہیں",
    "Reward claim finalized in block {block}: {hash}":
      "انعامات کی وصولی بلاک {block} میں حتمی طور پر مکمل ہو گئی: {hash}۔",
    "Reward epoch duration (hours)": "انعامی ایپوک کا دورانیہ (گھنٹے)",
    "Select my validator": "میرا تصدیق کنندہ منتخب کریں",
    "Selected validator": "منتخب تصدیق کنندہ",
    "Self stake": "اپنی اسٹیکنگ کی رقم",
    "Self stake (XOR)": "اپنی اسٹیکنگ کی رقم (XOR)",
    Signer: "دستخط کنندہ",
    "Staking details": "اسٹیکنگ کی تفصیلات",
    "Staking group": "اسٹیکنگ گروپ",
    "This endpoint does not advertise the required staking write operations.":
      "اس اینڈ پوائنٹ کی اے پی آئی تفصیل میں اسٹیکنگ کے لیے درکار رائٹ آپریشنز درج نہیں ہیں۔",
    "Through Epoch": "ایپوک کے اختتام تک",
    "Total stake": "اسٹیکنگ کی کل رقم",
    "Validator account": "تصدیق کنندہ کا اکاؤنٹ",
    "Validator endpoint": "تصدیق کنندہ کا اینڈ پوائنٹ",
    "Validator registration finalized in block {block}: {hash}":
      "تصدیق کنندہ کی رجسٹریشن بلاک {block} میں حتمی طور پر مکمل ہو گئی: {hash}۔",
    "Validator registration payload": "تصدیق کنندہ کی رجسٹریشن کا پے لوڈ",
    "Wallet stake balance is unavailable.":
      "والیٹ میں اسٹیکنگ کے لیے دستیاب رقم کی معلومات میسر نہیں ہیں۔",
    "stake balance": "اسٹیکنگ کے لیے دستیاب رقم",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · ایگزیکیوشن لین: {lanes} · تصدیق کنندہ: {validators}",
    "Connection, account, validator, and staking policy are required.":
      "نیٹ ورک، والیٹ، تصدیق کنندہ اور اسٹیکنگ پالیسی درکار ہیں۔",
    "No pending unbond requests for the selected validator.":
      "اسٹیکنگ ختم کرنے کی کوئی درخواست زیرِ التوا نہیں ہے۔",
  },
  "vi-VN": {
    "Stake XOR": "Thực hiện staking XOR",
    "Available to stake": "Có thể staking",
    "APY estimate": "APY ước tính",
    "Active validators": "Trình xác thực đang hoạt động",
    Alias: "Bí danh",
    "Claim Rewards": "Nhận phần thưởng",
    Commission: "Tỷ lệ hoa hồng",
    "Commission (bps)": "Tỷ lệ hoa hồng (bps)",
    "Commission must be a whole number from 0 to 10000.":
      "Tỷ lệ hoa hồng phải là số nguyên từ 0 đến 10000.",
    "Connection, account, and validator are required.":
      "Vui lòng kết nối mạng và chọn tài khoản ví cùng trình xác thực.",
    "Connection, account, dataspace, and validator are required.":
      "Cần chọn mạng, ví, không gian dữ liệu và trình xác thực.",
    "Consensus peer ID": "ID nút đồng thuận",
    "Delegated stake": "Lượng staking được ủy quyền",
    "Failed to load lane stake.": "Không thể tải dữ liệu staking của lane.",
    "Failed to load lane validators.":
      "Không thể tải danh sách trình xác thực của lane.",
    "Failed to load pending rewards.": "Không thể tải phần thưởng chờ nhận.",
    "Failed to load staking state.": "Không thể tải trạng thái staking.",
    "Failed to load wallet stake.": "Không thể tải lượng XOR mà ví đã staking.",
    "Fees / rewards pending": "Phí / phần thưởng chờ nhận",
    "Join consensus": "Tham gia đồng thuận",
    "Lane share": "Tỷ trọng staking trong lane",
    "Last claimed": "Epoch nhận phần thưởng gần nhất",
    "Last reward": "Epoch có phần thưởng gần nhất",
    "No pending rewards available to claim.":
      "Không có phần thưởng nào có thể nhận.",
    "No pending rewards for this lane/account.":
      "Không có phần thưởng chờ nhận.",
    "No public lanes found on this Torii endpoint.":
      "Không tìm thấy lane công khai nào tại điểm cuối Torii này.",
    "No validators found for this lane.":
      "Không tìm thấy trình xác thực nào cho lane này.",
    Nominators: "Tài khoản ủy quyền",
    "Not registered": "Chưa đăng ký",
    "Observed reward epochs": "Các epoch ghi nhận phần thưởng",
    "Operate a validator": "Vận hành trình xác thực",
    "Peer ID": "ID nút",
    "Peer id unavailable": "Không có ID nút",
    "Reward claim finalized in block {block}: {hash}":
      "Giao dịch nhận phần thưởng đã được xác nhận hoàn tất trong khối {block}: {hash}.",
    "Reward epoch duration (hours)": "Thời lượng epoch thưởng (giờ)",
    "Select my validator": "Chọn trình xác thực của tôi",
    "Selected validator": "Trình xác thực đã chọn",
    "Self stake": "Lượng XOR tự có đã staking",
    "Self stake (XOR)": "Lượng XOR tự có để staking",
    Signer: "Tài khoản ký",
    "Staking details": "Chi tiết staking",
    "Staking group": "Nhóm staking",
    "This endpoint does not advertise the required staking write operations.":
      "Tài liệu API do điểm cuối này công bố không liệt kê các thao tác ghi cần thiết cho staking.",
    "Through Epoch": "Đến hết epoch",
    "Total stake": "Tổng lượng đã staking",
    "Validator account": "Tài khoản trình xác thực",
    "Validator endpoint": "Điểm cuối trình xác thực",
    "Validator registration finalized in block {block}: {hash}":
      "Giao dịch đăng ký trình xác thực đã được xác nhận hoàn tất trong khối {block}: {hash}.",
    "Validator registration payload": "Dữ liệu đăng ký trình xác thực",
    "Wallet stake balance is unavailable.":
      "Không thể đọc số dư khả dụng để staking của ví.",
    "stake balance": "số dư khả dụng để staking",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · {lanes} lane · {validators} trình xác thực",
    "Connection, account, validator, and staking policy are required.":
      "Cần chọn mạng, ví, trình xác thực và chính sách staking.",
    "No pending unbond requests for the selected validator.":
      "Không có yêu cầu hủy staking nào đang chờ xử lý.",
  },
  "zh-CN": {
    "Stake XOR": "质押 XOR",
    "Available to stake": "可质押余额",
    "APY estimate": "预估 APY",
    "Active validators": "活跃验证器",
    Alias: "别名",
    "Claim Rewards": "领取奖励",
    Commission: "佣金率",
    "Commission (bps)": "佣金率（bps）",
    "Commission must be a whole number from 0 to 10000.":
      "佣金率必须是 0 到 10000 之间的整数。",
    "Connection, account, and validator are required.":
      "请连接网络并选择钱包账户和验证器。",
    "Connection, account, dataspace, and validator are required.":
      "请设置网络、钱包、数据空间和验证器。",
    "Consensus peer ID": "共识节点 ID",
    "Delegated stake": "委托质押量",
    "Failed to load lane stake.": "无法加载此执行通道的质押数据。",
    "Failed to load lane validators.": "无法加载此执行通道的验证器列表。",
    "Failed to load pending rewards.": "无法加载待领取奖励。",
    "Failed to load staking state.": "无法加载质押信息。",
    "Failed to load wallet stake.": "无法加载此钱包的已质押数量。",
    "Fees / rewards pending": "待领取手续费及奖励",
    "Join consensus": "参与共识",
    "Lane share": "执行通道内质押占比",
    "Last claimed": "上次领取纪元",
    "Last reward": "上次奖励纪元",
    "No pending rewards available to claim.": "没有可领取的奖励。",
    "No pending rewards for this lane/account.": "暂无待领取奖励。",
    "No public lanes found on this Torii endpoint.":
      "此 Torii 端点上未找到公共执行通道。",
    "No validators found for this lane.": "此执行通道中未找到验证器。",
    Nominators: "委托者",
    "Not registered": "未注册",
    "Observed reward epochs": "已记录奖励的纪元",
    "Operate a validator": "运行验证器",
    "Peer ID": "节点 ID",
    "Peer id unavailable": "暂无节点 ID",
    "Reward claim finalized in block {block}: {hash}":
      "奖励领取已在区块 {block} 中最终确认：{hash}。",
    "Reward epoch duration (hours)": "奖励纪元时长（小时）",
    "Select my validator": "选择我的验证器",
    "Selected validator": "已选验证器",
    "Self stake": "自身质押量",
    "Self stake (XOR)": "自身质押量（XOR）",
    Signer: "签名账户",
    "Staking details": "质押详情",
    "Staking group": "质押组",
    "This endpoint does not advertise the required staking write operations.":
      "此端点公布的 API 说明中未列出所需的质押写入操作。",
    "Through Epoch": "奖励累计至纪元",
    "Total stake": "总质押量",
    "Validator account": "验证器账户",
    "Validator endpoint": "验证器端点",
    "Validator registration finalized in block {block}: {hash}":
      "验证器注册已在区块 {block} 中最终确认：{hash}。",
    "Validator registration payload": "验证器注册交易数据",
    "Wallet stake balance is unavailable.": "无法读取钱包的可质押余额。",
    "stake balance": "可质押余额",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · {lanes} 个执行通道 · {validators} 个验证器",
    "Connection, account, validator, and staking policy are required.":
      "请设置网络、钱包、验证器和质押规则。",
    "No pending unbond requests for the selected validator.":
      "暂无待处理的解除质押申请。",
  },
  "zh-TW": {
    "Stake XOR": "質押 XOR",
    "Available to stake": "可質押餘額",
    "APY estimate": "預估 APY",
    "Active validators": "活躍驗證器",
    Alias: "別名",
    "Claim Rewards": "領取獎勵",
    Commission: "佣金率",
    "Commission (bps)": "佣金率（bps）",
    "Commission must be a whole number from 0 to 10000.":
      "佣金率必須為 0 到 10000 之間的整數。",
    "Connection, account, and validator are required.":
      "請連線至網路並選擇錢包帳戶和驗證器。",
    "Connection, account, dataspace, and validator are required.":
      "請設定網路、錢包、資料空間和驗證器。",
    "Consensus peer ID": "共識節點 ID",
    "Delegated stake": "委託質押量",
    "Failed to load lane stake.": "無法載入此執行通道的質押資料。",
    "Failed to load lane validators.": "無法載入此執行通道的驗證器清單。",
    "Failed to load pending rewards.": "無法載入待領取獎勵。",
    "Failed to load staking state.": "無法載入質押資訊。",
    "Failed to load wallet stake.": "無法載入此錢包的已質押數量。",
    "Fees / rewards pending": "待領取手續費及獎勵",
    "Join consensus": "參與共識",
    "Lane share": "執行通道內質押占比",
    "Last claimed": "上次領取紀元",
    "Last reward": "上次獎勵紀元",
    "No pending rewards available to claim.": "沒有可領取的獎勵。",
    "No pending rewards for this lane/account.": "目前沒有待領取獎勵。",
    "No public lanes found on this Torii endpoint.":
      "在此 Torii 端點找不到公開執行通道。",
    "No validators found for this lane.": "找不到此執行通道的驗證器。",
    Nominators: "委託者",
    "Not registered": "未註冊",
    "Observed reward epochs": "已記錄獎勵的紀元",
    "Operate a validator": "運行驗證器",
    "Peer ID": "節點 ID",
    "Peer id unavailable": "無節點 ID",
    "Reward claim finalized in block {block}: {hash}":
      "獎勵領取已在區塊 {block} 中最終確認：{hash}。",
    "Reward epoch duration (hours)": "獎勵紀元持續時間（小時）",
    "Select my validator": "選擇我的驗證器",
    "Selected validator": "已選驗證器",
    "Self stake": "自身質押量",
    "Self stake (XOR)": "自身質押量（XOR）",
    Signer: "簽署帳戶",
    "Staking details": "質押詳情",
    "Staking group": "質押群組",
    "This endpoint does not advertise the required staking write operations.":
      "此端點公布的 API 說明未列出所需的質押寫入操作。",
    "Through Epoch": "獎勵累計至紀元",
    "Total stake": "總質押量",
    "Validator account": "驗證器帳戶",
    "Validator endpoint": "驗證器端點",
    "Validator registration finalized in block {block}: {hash}":
      "驗證器註冊已在區塊 {block} 中最終確認：{hash}。",
    "Validator registration payload": "驗證器註冊交易資料",
    "Wallet stake balance is unavailable.": "無法讀取錢包的可質押餘額。",
    "stake balance": "可質押餘額",
    "{label} · {lanes} lane(s) · {validators} validator(s)":
      "{label} · {lanes} 個執行通道 · {validators} 個驗證器",
    "Connection, account, validator, and staking policy are required.":
      "請設定網路、錢包、驗證器和質押規則。",
    "No pending unbond requests for the selected validator.":
      "目前沒有待處理的解除質押申請。",
  },
} satisfies Record<ModernLocale, StakingTermTable>;

export const STAKING_TERM_CORRECTIONS = {
  ...MODERN_TRANSLATIONS,
  "egy-Egyp": {},
  "akk-Xsux": {},
} satisfies Record<
  Exclude<SupportedLocale, "en-US">,
  Partial<StakingTermTable>
>;
