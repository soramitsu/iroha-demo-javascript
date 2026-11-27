import { composeHistoricalTranslation } from "@/i18n/ancientTranslations";
import type { SupportedLocale } from "@/i18n/messages";

/** Kaigi call copy for the one-click meeting flow, reviewed together for consistent call terms. */
export const KAIGI_UX_TRANSLATION_KEYS = [
  "Meet with anyone",
  "Start a video call and share the link. Your guest joins with one click.",
  "New meeting",
  "Starting meeting…",
  "or",
  "Join with an invite link",
  "Paste invite link",
  "Join",
  "Meeting options",
  "Schedule for later",
  "Meeting links need a live wallet",
  "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.",
  "Checking the network…",
  "Meetings will be available once the network check finishes.",
  "Network not verified",
  "Meeting links are paused until the network identity is verified. You can still connect manually.",
  "Meeting links are unavailable on this network",
  "This network does not support Kaigi meetings yet. You can still connect manually.",
  "Connect manually",
  "Your name",
  "Ready to join?",
  "Hosted by {name}",
  "Starts {time}",
  "Join now",
  "Meeting details",
  "No network access? Exchange connection packets by copy and paste instead.",
  "To start: create an offer packet, send it, then paste their answer packet below.",
  "To join: paste their offer packet below, then create an answer packet and send it back.",
  "Setting up your meeting",
  "Creating a secure meeting link on the network…",
  "Sending your reply to the host…",
  "Connecting to {name}…",
  "Reconnecting…",
  "The connection was lost. Leave the meeting and try again.",
  "Your meeting is ready",
  "Share this link with your guest. They connect automatically while you keep Kaigi open.",
  "Link copied",
  "You",
  "Mute",
  "Unmute",
  "Stop video",
  "Start video",
  "End meeting",
  "Call controls",
  "You left the meeting.",
  "The meeting could not be created, so there is no invite link to share. You can still connect manually below.",
  "Manual offer packet ready below. Send it to the other person.",
  "Optional",
] as const;

type KaigiUxKey = (typeof KAIGI_UX_TRANSLATION_KEYS)[number];
type KaigiUxTable = Record<KaigiUxKey, string>;
type ModernLocale = Exclude<SupportedLocale, "en-US" | "egy-Egyp" | "akk-Xsux">;

const MODERN_TRANSLATIONS = {
  "ar-SA": {
    "Meet with anyone": "اجتمع مع أي شخص",
    "Start a video call and share the link. Your guest joins with one click.":
      "ابدأ مكالمة فيديو وشارك الرابط. ينضم ضيفك بنقرة واحدة.",
    "New meeting": "اجتماع جديد",
    "Starting meeting…": "جارٍ بدء الاجتماع…",
    or: "أو",
    "Join with an invite link": "الانضمام عبر رابط دعوة",
    "Paste invite link": "ألصق رابط الدعوة",
    Join: "انضم",
    "Meeting options": "خيارات الاجتماع",
    "Schedule for later": "جدولة لوقت لاحق",
    "Meeting links need a live wallet":
      "روابط الاجتماعات تتطلب محفظة مسجّلة على الشبكة",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "هذه المحفظة محفوظة على هذا الجهاز فقط. بدّل إلى محفظة مسجّلة على الشبكة لإنشاء الاجتماعات أو الانضمام إليها، أو اتصل يدويًا.",
    "Checking the network…": "جارٍ التحقق من الشبكة…",
    "Meetings will be available once the network check finishes.":
      "ستتوفر الاجتماعات عند اكتمال التحقق من الشبكة.",
    "Network not verified": "لم يتم التحقق من الشبكة",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "روابط الاجتماعات معطّلة مؤقتًا حتى يتم التحقق من هوية الشبكة. لا يزال بإمكانك الاتصال يدويًا.",
    "Meeting links are unavailable on this network":
      "روابط الاجتماعات غير متاحة على هذه الشبكة",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "لا تدعم هذه الشبكة اجتماعات Kaigi بعد. لا يزال بإمكانك الاتصال يدويًا.",
    "Connect manually": "اتصل يدويًا",
    "Your name": "اسمك",
    "Ready to join?": "هل أنت مستعد للانضمام؟",
    "Hosted by {name}": "المضيف: {name}",
    "Starts {time}": "يبدأ في {time}",
    "Join now": "انضم الآن",
    "Meeting details": "تفاصيل الاجتماع",
    "No network access? Exchange connection packets by copy and paste instead.":
      "لا يمكنك الوصول إلى الشبكة؟ تبادل حزم الاتصال بالنسخ واللصق بدلًا من ذلك.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "للبدء: أنشئ حزمة عرض وأرسلها، ثم ألصق حزمة إجابة الطرف الآخر أدناه.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "للانضمام: ألصق حزمة عرض الطرف الآخر أدناه، ثم أنشئ حزمة إجابة وأرسلها إليه.",
    "Setting up your meeting": "جارٍ إعداد اجتماعك",
    "Creating a secure meeting link on the network…":
      "جارٍ إنشاء رابط اجتماع آمن على الشبكة…",
    "Sending your reply to the host…": "جارٍ إرسال ردك إلى المضيف…",
    "Connecting to {name}…": "جارٍ الاتصال بـ {name}…",
    "Reconnecting…": "جارٍ إعادة الاتصال…",
    "The connection was lost. Leave the meeting and try again.":
      "انقطع الاتصال. غادر الاجتماع وحاول مجددًا.",
    "Your meeting is ready": "اجتماعك جاهز",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "شارك هذا الرابط مع ضيفك. سيتصل تلقائيًا ما دمت تُبقي Kaigi مفتوحًا.",
    "Link copied": "تم نسخ الرابط",
    You: "أنت",
    Mute: "اكتم الميكروفون",
    Unmute: "ألغِ كتم الميكروفون",
    "Stop video": "أوقف الفيديو",
    "Start video": "شغّل الفيديو",
    "End meeting": "أنهِ الاجتماع",
    "Call controls": "عناصر التحكم بالمكالمة",
    "You left the meeting.": "لقد غادرت الاجتماع.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "تعذّر إنشاء الاجتماع، لذا لا يوجد رابط دعوة لمشاركته. لا يزال بإمكانك الاتصال يدويًا من القسم أدناه.",
    "Manual offer packet ready below. Send it to the other person.":
      "حزمة عرض الاتصال اليدوي جاهزة أدناه. أرسلها إلى الطرف الآخر.",
    Optional: "اختياري",
  },
  "az-AZ": {
    "Meet with anyone": "İstənilən şəxslə görüşün",
    "Start a video call and share the link. Your guest joins with one click.":
      "Video zəngə başlayın və keçidi paylaşın. Qonağınız bir kliklə qoşulsun.",
    "New meeting": "Yeni görüş",
    "Starting meeting…": "Görüş başladılır…",
    or: "və ya",
    "Join with an invite link": "Dəvət keçidi ilə qoşulun",
    "Paste invite link": "Dəvət keçidini yapışdırın",
    Join: "Qoşulun",
    "Meeting options": "Görüş seçimləri",
    "Schedule for later": "Sonraya planlaşdırın",
    "Meeting links need a live wallet":
      "Görüş keçidləri üçün şəbəkədə qeydiyyatlı pul kisəsi lazımdır",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Bu pul kisəsi yalnız bu cihazda saxlanılır. Görüş yaratmaq və ya görüşə qoşulmaq üçün şəbəkədə qeydiyyatlı pul kisəsinə keçin, yaxud əl ilə qoşulun.",
    "Checking the network…": "Şəbəkə yoxlanılır…",
    "Meetings will be available once the network check finishes.":
      "Şəbəkə yoxlaması bitdikdən sonra görüşlər əlçatan olacaq.",
    "Network not verified": "Şəbəkə təsdiqlənməyib",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Şəbəkənin kimliyi təsdiqlənənədək görüş keçidləri dayandırılıb. Yenə də əl ilə qoşula bilərsiniz.",
    "Meeting links are unavailable on this network":
      "Bu şəbəkədə görüş keçidləri əlçatan deyil",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Bu şəbəkə hələ Kaigi görüşlərini dəstəkləmir. Yenə də əl ilə qoşula bilərsiniz.",
    "Connect manually": "Əl ilə qoşulun",
    "Your name": "Adınız",
    "Ready to join?": "Qoşulmağa hazırsınız?",
    "Hosted by {name}": "Təşkilatçı: {name}",
    "Starts {time}": "Başlama vaxtı: {time}",
    "Join now": "İndi qoşulun",
    "Meeting details": "Görüş məlumatları",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Şəbəkəyə giriş yoxdur? Əvəzində bağlantı paketlərini kopyalayıb yapışdıraraq mübadilə edin.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Başlamaq üçün: təklif paketi yaradıb göndərin, sonra qarşı tərəfin cavab paketini aşağıya yapışdırın.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Qoşulmaq üçün: qarşı tərəfin təklif paketini aşağıya yapışdırın, sonra cavab paketi yaradıb ona göndərin.",
    "Setting up your meeting": "Görüşünüz hazırlanır",
    "Creating a secure meeting link on the network…":
      "Şəbəkədə təhlükəsiz görüş keçidi yaradılır…",
    "Sending your reply to the host…": "Cavabınız təşkilatçıya göndərilir…",
    "Connecting to {name}…": "{name} ilə bağlantı qurulur…",
    "Reconnecting…": "Yenidən qoşulur…",
    "The connection was lost. Leave the meeting and try again.":
      "Bağlantı kəsildi. Görüşdən çıxın və yenidən cəhd edin.",
    "Your meeting is ready": "Görüşünüz hazırdır",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Bu keçidi qonağınızla paylaşın. Kaigi açıq qaldığı müddətdə qonağınız avtomatik qoşulacaq.",
    "Link copied": "Keçid kopyalandı",
    You: "Siz",
    Mute: "Mikrofonu söndürün",
    Unmute: "Mikrofonu yandırın",
    "Stop video": "Videonu dayandırın",
    "Start video": "Videonu başladın",
    "End meeting": "Görüşü bitirin",
    "Call controls": "Zəng idarəetmə elementləri",
    "You left the meeting.": "Görüşdən çıxdınız.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Toplantı yaradıla bilmədi, ona görə paylaşmaq üçün dəvət keçidi yoxdur. Aşağıdakı bölmədən yenə də əl ilə qoşula bilərsiniz.",
    "Manual offer packet ready below. Send it to the other person.":
      "Əl ilə qoşulmaq üçün təklif paketi aşağıda hazırdır. Onu qarşı tərəfə göndərin.",
    Optional: "İstəyə bağlı",
  },
  "ca-ES": {
    "Meet with anyone": "Reuniu-vos amb qui vulgueu",
    "Start a video call and share the link. Your guest joins with one click.":
      "Inicieu una videotrucada i compartiu l’enllaç. El convidat s’hi uneix amb un clic.",
    "New meeting": "Reunió nova",
    "Starting meeting…": "S’està iniciant la reunió…",
    or: "o",
    "Join with an invite link": "Uniu-vos amb un enllaç d’invitació",
    "Paste invite link": "Enganxeu l’enllaç d’invitació",
    Join: "Uniu-vos-hi",
    "Meeting options": "Opcions de la reunió",
    "Schedule for later": "Programa per a més endavant",
    "Meeting links need a live wallet":
      "Els enllaços de reunió requereixen una cartera registrada a la xarxa",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Aquesta cartera només està desada en aquest dispositiu. Canvieu a una cartera registrada a la xarxa per crear reunions o unir-vos-hi, o connecteu-vos manualment.",
    "Checking the network…": "S’està comprovant la xarxa…",
    "Meetings will be available once the network check finishes.":
      "Les reunions estaran disponibles quan acabi la comprovació de la xarxa.",
    "Network not verified": "Xarxa no verificada",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Els enllaços de reunió estan suspesos fins que es verifiqui la identitat de la xarxa. Encara us podeu connectar manualment.",
    "Meeting links are unavailable on this network":
      "Els enllaços de reunió no estan disponibles en aquesta xarxa",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Aquesta xarxa encara no admet reunions de Kaigi. Encara us podeu connectar manualment.",
    "Connect manually": "Connecteu-vos manualment",
    "Your name": "El vostre nom",
    "Ready to join?": "A punt per unir-vos-hi?",
    "Hosted by {name}": "Amfitrió: {name}",
    "Starts {time}": "Inici: {time}",
    "Join now": "Uniu-vos-hi ara",
    "Meeting details": "Detalls de la reunió",
    "No network access? Exchange connection packets by copy and paste instead.":
      "No teniu accés a la xarxa? Podeu intercanviar paquets de connexió copiant-los i enganxant-los.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Per començar: creeu un paquet d’oferta, envieu-lo i enganxeu el paquet de resposta de l’altra persona a continuació.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Per unir-vos-hi: enganxeu el paquet d’oferta de l’altra persona a continuació, creeu un paquet de resposta i envieu-l’hi.",
    "Setting up your meeting": "S’està preparant la reunió",
    "Creating a secure meeting link on the network…":
      "S’està creant un enllaç de reunió segur a la xarxa…",
    "Sending your reply to the host…":
      "S’està enviant la vostra resposta a l’amfitrió…",
    "Connecting to {name}…": "S’està connectant amb {name}…",
    "Reconnecting…": "S’està tornant a connectar…",
    "The connection was lost. Leave the meeting and try again.":
      "S’ha perdut la connexió. Sortiu de la reunió i torneu-ho a provar.",
    "Your meeting is ready": "La reunió ja està a punt",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Compartiu aquest enllaç amb el convidat. Es connectarà automàticament mentre mantingueu Kaigi obert.",
    "Link copied": "Enllaç copiat",
    You: "Vós",
    Mute: "Silencia el micròfon",
    Unmute: "Activa el micròfon",
    "Stop video": "Atura el vídeo",
    "Start video": "Inicia el vídeo",
    "End meeting": "Finalitza la reunió",
    "Call controls": "Controls de la trucada",
    "You left the meeting.": "Heu sortit de la reunió.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "No s’ha pogut crear la reunió, així que no hi ha cap enllaç d’invitació per compartir. Encara podeu connectar-vos manualment més avall.",
    "Manual offer packet ready below. Send it to the other person.":
      "El paquet d’oferta per a la connexió manual ja està disponible més avall. Envieu-lo a l’altra persona.",
    Optional: "Opcional",
  },
  "cs-CZ": {
    "Meet with anyone": "Setkejte se s kýmkoli",
    "Start a video call and share the link. Your guest joins with one click.":
      "Zahajte videohovor a sdílejte odkaz. Váš host se připojí jedním kliknutím.",
    "New meeting": "Nová schůzka",
    "Starting meeting…": "Zahajování schůzky…",
    or: "nebo",
    "Join with an invite link": "Připojení přes odkaz s pozvánkou",
    "Paste invite link": "Vložte odkaz s pozvánkou",
    Join: "Připojit se",
    "Meeting options": "Možnosti schůzky",
    "Schedule for later": "Naplánovat na později",
    "Meeting links need a live wallet":
      "Odkazy na schůzky vyžadují peněženku registrovanou v síti",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Tato peněženka je uložená pouze v tomto zařízení. Chcete-li vytvářet schůzky nebo se k nim připojovat, přepněte na peněženku registrovanou v síti, nebo se připojte ručně.",
    "Checking the network…": "Kontrola sítě…",
    "Meetings will be available once the network check finishes.":
      "Schůzky budou dostupné po dokončení kontroly sítě.",
    "Network not verified": "Síť není ověřena",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Odkazy na schůzky jsou do ověření identity sítě pozastavené. Stále se můžete připojit ručně.",
    "Meeting links are unavailable on this network":
      "Odkazy na schůzky nejsou v této síti dostupné",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Tato síť zatím nepodporuje schůzky Kaigi. Stále se můžete připojit ručně.",
    "Connect manually": "Připojit se ručně",
    "Your name": "Vaše jméno",
    "Ready to join?": "Chcete se připojit?",
    "Hosted by {name}": "Hostitel: {name}",
    "Starts {time}": "Začátek: {time}",
    "Join now": "Připojit se nyní",
    "Meeting details": "Podrobnosti schůzky",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Nemáte přístup k síti? Vyměňte si místo toho připojovací pakety pomocí kopírování a vkládání.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Pro zahájení: vytvořte paket nabídky, odešlete ho a poté níže vložte paket odpovědi druhé osoby.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Pro připojení: níže vložte paket nabídky druhé osoby, poté vytvořte paket odpovědi a odešlete ho zpět.",
    "Setting up your meeting": "Příprava vaší schůzky",
    "Creating a secure meeting link on the network…":
      "Vytváření zabezpečeného odkazu na schůzku v síti…",
    "Sending your reply to the host…": "Odesílání vaší odpovědi hostiteli…",
    "Connecting to {name}…": "Navazování spojení s {name}…",
    "Reconnecting…": "Obnovování připojení…",
    "The connection was lost. Leave the meeting and try again.":
      "Spojení bylo přerušeno. Opusťte schůzku a zkuste to znovu.",
    "Your meeting is ready": "Vaše schůzka je připravena",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Sdílejte tento odkaz se svým hostem. Připojí se automaticky, pokud necháte Kaigi otevřené.",
    "Link copied": "Odkaz zkopírován",
    You: "Vy",
    Mute: "Ztlumit mikrofon",
    Unmute: "Zapnout mikrofon",
    "Stop video": "Vypnout video",
    "Start video": "Zapnout video",
    "End meeting": "Ukončit schůzku",
    "Call controls": "Ovládání hovoru",
    "You left the meeting.": "Opustili jste schůzku.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Schůzku se nepodařilo vytvořit, takže není k dispozici odkaz s pozvánkou ke sdílení. Níže se stále můžete připojit ručně.",
    "Manual offer packet ready below. Send it to the other person.":
      "Níže je připravený balíček s nabídkou ručního připojení. Pošlete ho druhé osobě.",
    Optional: "Nepovinné",
  },
  "de-DE": {
    "Meet with anyone": "Treffen Sie sich mit allen",
    "Start a video call and share the link. Your guest joins with one click.":
      "Starten Sie einen Videoanruf und teilen Sie den Link. Ihr Gast nimmt mit einem Klick teil.",
    "New meeting": "Neue Besprechung",
    "Starting meeting…": "Besprechung wird gestartet…",
    or: "oder",
    "Join with an invite link": "Über Einladungslink teilnehmen",
    "Paste invite link": "Einladungslink einfügen",
    Join: "Teilnehmen",
    "Meeting options": "Besprechungsoptionen",
    "Schedule for later": "Für später planen",
    "Meeting links need a live wallet":
      "Besprechungslinks erfordern eine im Netzwerk registrierte Wallet",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Diese Wallet ist nur auf diesem Gerät gespeichert. Wechseln Sie zu einer im Netzwerk registrierten Wallet, um Besprechungen zu erstellen oder daran teilzunehmen, oder verbinden Sie sich manuell.",
    "Checking the network…": "Netzwerk wird geprüft…",
    "Meetings will be available once the network check finishes.":
      "Besprechungen sind verfügbar, sobald die Netzwerkprüfung abgeschlossen ist.",
    "Network not verified": "Netzwerk nicht verifiziert",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Besprechungslinks sind deaktiviert, bis die Identität des Netzwerks verifiziert ist. Sie können sich weiterhin manuell verbinden.",
    "Meeting links are unavailable on this network":
      "Besprechungslinks sind in diesem Netzwerk nicht verfügbar",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Dieses Netzwerk unterstützt noch keine Kaigi-Besprechungen. Sie können sich weiterhin manuell verbinden.",
    "Connect manually": "Manuell verbinden",
    "Your name": "Ihr Name",
    "Ready to join?": "Bereit zur Teilnahme?",
    "Hosted by {name}": "Gastgeber: {name}",
    "Starts {time}": "Beginn: {time}",
    "Join now": "Jetzt teilnehmen",
    "Meeting details": "Besprechungsdetails",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Kein Netzwerkzugriff? Tauschen Sie stattdessen Verbindungspakete per Kopieren und Einfügen aus.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Zum Starten: Erstellen und senden Sie ein Angebotspaket. Fügen Sie dann unten das Antwortpaket der anderen Person ein.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Zur Teilnahme: Fügen Sie unten das Angebotspaket der anderen Person ein. Erstellen Sie dann ein Antwortpaket und senden Sie es zurück.",
    "Setting up your meeting": "Ihre Besprechung wird eingerichtet",
    "Creating a secure meeting link on the network…":
      "Sicherer Besprechungslink wird im Netzwerk erstellt…",
    "Sending your reply to the host…":
      "Ihre Antwort wird an den Gastgeber gesendet…",
    "Connecting to {name}…": "Verbindung mit {name} wird hergestellt…",
    "Reconnecting…": "Verbindung wird wiederhergestellt…",
    "The connection was lost. Leave the meeting and try again.":
      "Die Verbindung wurde unterbrochen. Verlassen Sie die Besprechung und versuchen Sie es erneut.",
    "Your meeting is ready": "Ihre Besprechung ist bereit",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Teilen Sie diesen Link mit Ihrem Gast. Die Verbindung wird automatisch hergestellt, solange Sie Kaigi geöffnet lassen.",
    "Link copied": "Link kopiert",
    You: "Sie",
    Mute: "Stummschalten",
    Unmute: "Stummschaltung aufheben",
    "Stop video": "Video ausschalten",
    "Start video": "Video einschalten",
    "End meeting": "Besprechung beenden",
    "Call controls": "Anrufsteuerung",
    "You left the meeting.": "Sie haben die Besprechung verlassen.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Die Besprechung konnte nicht erstellt werden. Daher gibt es keinen Einladungslink zum Teilen. Sie können sich unten weiterhin manuell verbinden.",
    "Manual offer packet ready below. Send it to the other person.":
      "Das Angebotspaket für die manuelle Verbindung steht unten bereit. Senden Sie es an die andere Person.",
    Optional: "Freiwillig",
  },
  "es-ES": {
    "Meet with anyone": "Reúnete con quien quieras",
    "Start a video call and share the link. Your guest joins with one click.":
      "Inicia una videollamada y comparte el enlace. Tu invitado se une con un clic.",
    "New meeting": "Nueva reunión",
    "Starting meeting…": "Iniciando reunión…",
    or: "o",
    "Join with an invite link": "Únete con un enlace de invitación",
    "Paste invite link": "Pega el enlace de invitación",
    Join: "Unirse",
    "Meeting options": "Opciones de la reunión",
    "Schedule for later": "Programar para más tarde",
    "Meeting links need a live wallet":
      "Los enlaces de reunión requieren una cartera registrada en la red",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Esta cartera solo está guardada en este dispositivo. Cambia a una cartera registrada en la red para crear reuniones o unirte a ellas, o conéctate manualmente.",
    "Checking the network…": "Comprobando la red…",
    "Meetings will be available once the network check finishes.":
      "Las reuniones estarán disponibles cuando termine la comprobación de la red.",
    "Network not verified": "Red no verificada",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Los enlaces de reunión están suspendidos hasta que se verifique la identidad de la red. Puedes seguir conectándote manualmente.",
    "Meeting links are unavailable on this network":
      "Los enlaces de reunión no están disponibles en esta red",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Esta red aún no admite reuniones de Kaigi. Puedes seguir conectándote manualmente.",
    "Connect manually": "Conectar manualmente",
    "Your name": "Tu nombre",
    "Ready to join?": "¿Todo listo para unirte?",
    "Hosted by {name}": "Anfitrión: {name}",
    "Starts {time}": "Inicio: {time}",
    "Join now": "Unirse ahora",
    "Meeting details": "Detalles de la reunión",
    "No network access? Exchange connection packets by copy and paste instead.":
      "¿No tienes acceso a la red? Intercambia paquetes de conexión copiándolos y pegándolos.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Para empezar: crea un paquete de oferta, envíalo y pega abajo el paquete de respuesta de la otra persona.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Para unirte: pega abajo el paquete de oferta de la otra persona, crea un paquete de respuesta y envíaselo.",
    "Setting up your meeting": "Preparando tu reunión",
    "Creating a secure meeting link on the network…":
      "Creando un enlace de reunión seguro en la red…",
    "Sending your reply to the host…": "Enviando tu respuesta al anfitrión…",
    "Connecting to {name}…": "Conectando con {name}…",
    "Reconnecting…": "Reconectando…",
    "The connection was lost. Leave the meeting and try again.":
      "Se ha perdido la conexión. Sal de la reunión y vuelve a intentarlo.",
    "Your meeting is ready": "Tu reunión está lista",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Comparte este enlace con tu invitado. Se conectará automáticamente mientras mantengas Kaigi abierto.",
    "Link copied": "Enlace copiado",
    You: "Tú",
    Mute: "Silenciar micrófono",
    Unmute: "Activar micrófono",
    "Stop video": "Detener vídeo",
    "Start video": "Iniciar vídeo",
    "End meeting": "Finalizar reunión",
    "Call controls": "Controles de llamada",
    "You left the meeting.": "Has salido de la reunión.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "No se ha podido crear la reunión, así que no hay ningún enlace de invitación para compartir. Aún puede conectarse manualmente más abajo.",
    "Manual offer packet ready below. Send it to the other person.":
      "El paquete de oferta para la conexión manual ya está disponible más abajo. Envíelo a la otra persona.",
    Optional: "Opcional",
  },
  "fa-IR": {
    "Meet with anyone": "با هر کسی دیدار کنید",
    "Start a video call and share the link. Your guest joins with one click.":
      "تماس تصویری را شروع کنید و پیوند را به اشتراک بگذارید. مهمان شما با یک کلیک می‌پیوندد.",
    "New meeting": "جلسه جدید",
    "Starting meeting…": "در حال شروع جلسه…",
    or: "یا",
    "Join with an invite link": "پیوستن با پیوند دعوت",
    "Paste invite link": "پیوند دعوت را جای‌گذاری کنید",
    Join: "بپیوندید",
    "Meeting options": "گزینه‌های جلسه",
    "Schedule for later": "زمان‌بندی برای بعد",
    "Meeting links need a live wallet":
      "پیوندهای جلسه به کیف پول ثبت‌شده در شبکه نیاز دارند",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "این کیف پول فقط در این دستگاه ذخیره شده است. برای ایجاد جلسه یا پیوستن به آن، به کیف پول ثبت‌شده در شبکه بروید یا به‌صورت دستی متصل شوید.",
    "Checking the network…": "در حال بررسی شبکه…",
    "Meetings will be available once the network check finishes.":
      "پس از پایان بررسی شبکه، جلسات در دسترس خواهند بود.",
    "Network not verified": "شبکه تأیید نشده است",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "پیوندهای جلسه تا تأیید هویت شبکه غیرفعال هستند. همچنان می‌توانید به‌صورت دستی متصل شوید.",
    "Meeting links are unavailable on this network":
      "پیوندهای جلسه در این شبکه در دسترس نیستند",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "این شبکه هنوز از جلسات Kaigi پشتیبانی نمی‌کند. همچنان می‌توانید به‌صورت دستی متصل شوید.",
    "Connect manually": "دستی متصل شوید",
    "Your name": "نام شما",
    "Ready to join?": "آماده پیوستن هستید؟",
    "Hosted by {name}": "میزبان: {name}",
    "Starts {time}": "زمان شروع: {time}",
    "Join now": "اکنون بپیوندید",
    "Meeting details": "جزئیات جلسه",
    "No network access? Exchange connection packets by copy and paste instead.":
      "به شبکه دسترسی ندارید؟ به‌جای آن، بسته‌های اتصال را با کپی و جای‌گذاری مبادله کنید.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "برای شروع: یک بسته پیشنهاد ایجاد و ارسال کنید، سپس بسته پاسخ طرف مقابل را در زیر جای‌گذاری کنید.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "برای پیوستن: بسته پیشنهاد طرف مقابل را در زیر جای‌گذاری کنید، سپس یک بسته پاسخ ایجاد کنید و برای او بفرستید.",
    "Setting up your meeting": "در حال آماده‌سازی جلسه شما",
    "Creating a secure meeting link on the network…":
      "در حال ایجاد پیوند امن جلسه در شبکه…",
    "Sending your reply to the host…": "در حال ارسال پاسخ شما به میزبان…",
    "Connecting to {name}…": "در حال اتصال به {name}…",
    "Reconnecting…": "در حال اتصال مجدد…",
    "The connection was lost. Leave the meeting and try again.":
      "اتصال قطع شد. از جلسه خارج شوید و دوباره تلاش کنید.",
    "Your meeting is ready": "جلسه شما آماده است",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "این پیوند را با مهمان خود به اشتراک بگذارید. تا زمانی که Kaigi را باز نگه دارید، مهمان به‌طور خودکار متصل می‌شود.",
    "Link copied": "پیوند کپی شد",
    You: "شما",
    Mute: "میکروفون را خاموش کنید",
    Unmute: "میکروفون را روشن کنید",
    "Stop video": "ویدیو را متوقف کنید",
    "Start video": "ویدیو را شروع کنید",
    "End meeting": "جلسه را پایان دهید",
    "Call controls": "کنترل‌های تماس",
    "You left the meeting.": "از جلسه خارج شدید.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "ایجاد جلسه ناموفق بود، بنابراین پیوند دعوتی برای اشتراک‌گذاری وجود ندارد. همچنان می‌توانید از بخش زیر به‌صورت دستی متصل شوید.",
    "Manual offer packet ready below. Send it to the other person.":
      "بستهٔ پیشنهاد اتصال دستی در بخش زیر آماده است. آن را برای طرف مقابل ارسال کنید.",
    Optional: "اختیاری",
  },
  "fi-FI": {
    "Meet with anyone": "Tapaa kenet tahansa",
    "Start a video call and share the link. Your guest joins with one click.":
      "Aloita videopuhelu ja jaa linkki. Vieraasi liittyy yhdellä napsautuksella.",
    "New meeting": "Uusi kokous",
    "Starting meeting…": "Kokousta käynnistetään…",
    or: "tai",
    "Join with an invite link": "Liity kutsulinkillä",
    "Paste invite link": "Liitä kutsulinkki",
    Join: "Liity",
    "Meeting options": "Kokouksen asetukset",
    "Schedule for later": "Ajoita myöhemmäksi",
    "Meeting links need a live wallet":
      "Kokouslinkit edellyttävät verkkoon rekisteröityä lompakkoa",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Tämä lompakko on tallennettu vain tälle laitteelle. Vaihda verkkoon rekisteröityyn lompakkoon, jotta voit luoda kokouksia tai liittyä niihin, tai yhdistä manuaalisesti.",
    "Checking the network…": "Verkkoa tarkistetaan…",
    "Meetings will be available once the network check finishes.":
      "Kokoukset ovat käytettävissä, kun verkon tarkistus valmistuu.",
    "Network not verified": "Verkkoa ei ole vahvistettu",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Kokouslinkit ovat poissa käytöstä, kunnes verkon identiteetti on vahvistettu. Voit silti yhdistää manuaalisesti.",
    "Meeting links are unavailable on this network":
      "Kokouslinkit eivät ole käytettävissä tässä verkossa",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Tämä verkko ei vielä tue Kaigi-kokouksia. Voit silti yhdistää manuaalisesti.",
    "Connect manually": "Yhdistä manuaalisesti",
    "Your name": "Nimesi",
    "Ready to join?": "Oletko valmis liittymään?",
    "Hosted by {name}": "Järjestäjä: {name}",
    "Starts {time}": "Alkaa {time}",
    "Join now": "Liity nyt",
    "Meeting details": "Kokouksen tiedot",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Eikö verkkoon ole pääsyä? Vaihtakaa sen sijaan yhteyspaketteja kopioimalla ja liittämällä.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Aloittaminen: luo tarjouspaketti ja lähetä se. Liitä sitten toisen osapuolen vastauspaketti alle.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Liittyminen: liitä toisen osapuolen tarjouspaketti alle. Luo sitten vastauspaketti ja lähetä se takaisin.",
    "Setting up your meeting": "Kokoustasi valmistellaan",
    "Creating a secure meeting link on the network…":
      "Verkkoon luodaan suojattua kokouslinkkiä…",
    "Sending your reply to the host…": "Vastaustasi lähetetään järjestäjälle…",
    "Connecting to {name}…": "Muodostetaan yhteyttä: {name}…",
    "Reconnecting…": "Yhdistetään uudelleen…",
    "The connection was lost. Leave the meeting and try again.":
      "Yhteys katkesi. Poistu kokouksesta ja yritä uudelleen.",
    "Your meeting is ready": "Kokouksesi on valmis",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Jaa tämä linkki vieraallesi. Hän yhdistyy automaattisesti, kun pidät Kaigin avoinna.",
    "Link copied": "Linkki kopioitu",
    You: "Sinä",
    Mute: "Mykistä",
    Unmute: "Poista mykistys",
    "Stop video": "Pysäytä video",
    "Start video": "Käynnistä video",
    "End meeting": "Lopeta kokous",
    "Call controls": "Puhelun säätimet",
    "You left the meeting.": "Poistuit kokouksesta.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Kokousta ei voitu luoda, joten jaettavaa kutsulinkkiä ei ole. Voit silti muodostaa yhteyden manuaalisesti alla.",
    "Manual offer packet ready below. Send it to the other person.":
      "Manuaalisen yhteyden tarjouspaketti on valmiina alla. Lähetä se toiselle henkilölle.",
    Optional: "Valinnainen",
  },
  "fr-FR": {
    "Meet with anyone": "Retrouvez qui vous voulez",
    "Start a video call and share the link. Your guest joins with one click.":
      "Lancez un appel vidéo et partagez le lien. Votre invité vous rejoint en un clic.",
    "New meeting": "Nouvelle réunion",
    "Starting meeting…": "Démarrage de la réunion…",
    or: "ou",
    "Join with an invite link": "Rejoindre avec un lien d’invitation",
    "Paste invite link": "Collez le lien d’invitation",
    Join: "Rejoindre",
    "Meeting options": "Options de la réunion",
    "Schedule for later": "Planifier pour plus tard",
    "Meeting links need a live wallet":
      "Les liens de réunion nécessitent un portefeuille enregistré sur le réseau",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Ce portefeuille est enregistré uniquement sur cet appareil. Utilisez un portefeuille enregistré sur le réseau pour créer ou rejoindre des réunions, ou connectez-vous manuellement.",
    "Checking the network…": "Vérification du réseau…",
    "Meetings will be available once the network check finishes.":
      "Les réunions seront disponibles une fois la vérification du réseau terminée.",
    "Network not verified": "Réseau non vérifié",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Les liens de réunion sont suspendus jusqu’à la vérification de l’identité du réseau. Vous pouvez toujours vous connecter manuellement.",
    "Meeting links are unavailable on this network":
      "Les liens de réunion ne sont pas disponibles sur ce réseau",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Ce réseau ne prend pas encore en charge les réunions Kaigi. Vous pouvez toujours vous connecter manuellement.",
    "Connect manually": "Se connecter manuellement",
    "Your name": "Votre nom",
    "Ready to join?": "Prêt à rejoindre la réunion ?",
    "Hosted by {name}": "Hôte : {name}",
    "Starts {time}": "Début : {time}",
    "Join now": "Rejoindre maintenant",
    "Meeting details": "Détails de la réunion",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Pas d’accès au réseau ? Échangez plutôt des paquets de connexion par copier-coller.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Pour démarrer : créez un paquet d’offre, envoyez-le, puis collez ci-dessous le paquet de réponse de l’autre personne.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Pour rejoindre : collez ci-dessous le paquet d’offre de l’autre personne, puis créez un paquet de réponse et renvoyez-le-lui.",
    "Setting up your meeting": "Préparation de votre réunion",
    "Creating a secure meeting link on the network…":
      "Création d’un lien de réunion sécurisé sur le réseau…",
    "Sending your reply to the host…": "Envoi de votre réponse à l’hôte…",
    "Connecting to {name}…": "Connexion à {name}…",
    "Reconnecting…": "Reconnexion…",
    "The connection was lost. Leave the meeting and try again.":
      "La connexion a été perdue. Quittez la réunion et réessayez.",
    "Your meeting is ready": "Votre réunion est prête",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Partagez ce lien avec votre invité. Il se connectera automatiquement tant que vous garderez Kaigi ouvert.",
    "Link copied": "Lien copié",
    You: "Vous",
    Mute: "Couper le micro",
    Unmute: "Activer le micro",
    "Stop video": "Arrêter la vidéo",
    "Start video": "Démarrer la vidéo",
    "End meeting": "Terminer la réunion",
    "Call controls": "Commandes d’appel",
    "You left the meeting.": "Vous avez quitté la réunion.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "La réunion n’a pas pu être créée. Il n’y a donc aucun lien d’invitation à partager. Vous pouvez toujours vous connecter manuellement ci-dessous.",
    "Manual offer packet ready below. Send it to the other person.":
      "Le paquet d’offre pour la connexion manuelle est disponible ci-dessous. Envoyez-le à l’autre personne.",
    Optional: "Facultatif",
  },
  "he-IL": {
    "Meet with anyone": "להיפגש עם כל אחד",
    "Start a video call and share the link. Your guest joins with one click.":
      "התחילו שיחת וידאו ושתפו את הקישור. האורח יצטרף בלחיצה אחת.",
    "New meeting": "פגישה חדשה",
    "Starting meeting…": "הפגישה מתחילה…",
    or: "או",
    "Join with an invite link": "הצטרפות באמצעות קישור הזמנה",
    "Paste invite link": "הדביקו קישור הזמנה",
    Join: "הצטרפו",
    "Meeting options": "אפשרויות הפגישה",
    "Schedule for later": "תזמון למועד מאוחר יותר",
    "Meeting links need a live wallet": "קישורי פגישות דורשים ארנק שרשום ברשת",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "הארנק הזה שמור רק במכשיר הזה. עברו לארנק שרשום ברשת כדי ליצור פגישות או להצטרף אליהן, או התחברו ידנית.",
    "Checking the network…": "הרשת נבדקת…",
    "Meetings will be available once the network check finishes.":
      "הפגישות יהיו זמינות לאחר סיום בדיקת הרשת.",
    "Network not verified": "הרשת לא אומתה",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "קישורי הפגישות מושבתים עד לאימות זהות הרשת. עדיין ניתן להתחבר ידנית.",
    "Meeting links are unavailable on this network":
      "קישורי פגישות אינם זמינים ברשת הזאת",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "הרשת הזאת עדיין לא תומכת בפגישות Kaigi. עדיין ניתן להתחבר ידנית.",
    "Connect manually": "התחברו ידנית",
    "Your name": "השם שלכם",
    "Ready to join?": "מוכנים להצטרף?",
    "Hosted by {name}": "באירוח של {name}",
    "Starts {time}": "תחילת הפגישה: {time}",
    "Join now": "הצטרפו עכשיו",
    "Meeting details": "פרטי הפגישה",
    "No network access? Exchange connection packets by copy and paste instead.":
      "אין גישה לרשת? החליפו חבילות חיבור באמצעות העתקה והדבקה במקום זאת.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "כדי להתחיל: צרו חבילת הצעה, שלחו אותה והדביקו למטה את חבילת התשובה של הצד השני.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "כדי להצטרף: הדביקו למטה את חבילת ההצעה של הצד השני, ואז צרו חבילת תשובה ושלחו אותה בחזרה.",
    "Setting up your meeting": "הפגישה שלכם בהכנה",
    "Creating a secure meeting link on the network…":
      "נוצר קישור מאובטח לפגישה ברשת…",
    "Sending your reply to the host…": "התשובה שלכם נשלחת למארח…",
    "Connecting to {name}…": "מתבצע חיבור אל {name}…",
    "Reconnecting…": "מתבצע חיבור מחדש…",
    "The connection was lost. Leave the meeting and try again.":
      "החיבור נותק. צאו מהפגישה ונסו שוב.",
    "Your meeting is ready": "הפגישה שלכם מוכנה",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "שתפו את הקישור הזה עם האורח. הוא יתחבר אוטומטית כל עוד Kaigi נשאר פתוח.",
    "Link copied": "הקישור הועתק",
    You: "אתם",
    Mute: "השתיקו מיקרופון",
    Unmute: "בטלו השתקה",
    "Stop video": "כבו וידאו",
    "Start video": "הפעילו וידאו",
    "End meeting": "סיימו פגישה",
    "Call controls": "פקדי השיחה",
    "You left the meeting.": "יצאתם מהפגישה.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "לא ניתן היה ליצור את הפגישה, ולכן אין קישור הזמנה לשיתוף. עדיין אפשר להתחבר ידנית בחלק שלמטה.",
    "Manual offer packet ready below. Send it to the other person.":
      "חבילת ההצעה לחיבור ידני מוכנה למטה. יש לשלוח אותה לאדם השני.",
    Optional: "לא חובה",
  },
  "hi-IN": {
    "Meet with anyone": "किसी से भी मिलें",
    "Start a video call and share the link. Your guest joins with one click.":
      "वीडियो कॉल शुरू करें और लिंक शेयर करें। आपके अतिथि एक क्लिक में शामिल हो सकते हैं।",
    "New meeting": "नई मीटिंग",
    "Starting meeting…": "मीटिंग शुरू हो रही है…",
    or: "या",
    "Join with an invite link": "आमंत्रण लिंक से शामिल हों",
    "Paste invite link": "आमंत्रण लिंक पेस्ट करें",
    Join: "शामिल हों",
    "Meeting options": "मीटिंग के विकल्प",
    "Schedule for later": "बाद के लिए शेड्यूल करें",
    "Meeting links need a live wallet":
      "मीटिंग लिंक के लिए नेटवर्क पर पंजीकृत वॉलेट चाहिए",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "यह वॉलेट सिर्फ़ इस डिवाइस पर सेव है। मीटिंग बनाने या उसमें शामिल होने के लिए नेटवर्क पर पंजीकृत वॉलेट पर स्विच करें, या मैन्युअल रूप से कनेक्ट करें।",
    "Checking the network…": "नेटवर्क की जाँच हो रही है…",
    "Meetings will be available once the network check finishes.":
      "नेटवर्क की जाँच पूरी होने के बाद मीटिंग उपलब्ध होंगी।",
    "Network not verified": "नेटवर्क सत्यापित नहीं है",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "नेटवर्क की पहचान सत्यापित होने तक मीटिंग लिंक निष्क्रिय हैं। आप अब भी मैन्युअल रूप से कनेक्ट कर सकते हैं।",
    "Meeting links are unavailable on this network":
      "इस नेटवर्क पर मीटिंग लिंक उपलब्ध नहीं हैं",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "यह नेटवर्क अभी Kaigi मीटिंग का समर्थन नहीं करता। आप अब भी मैन्युअल रूप से कनेक्ट कर सकते हैं।",
    "Connect manually": "मैन्युअल रूप से कनेक्ट करें",
    "Your name": "आपका नाम",
    "Ready to join?": "शामिल होने के लिए तैयार हैं?",
    "Hosted by {name}": "मेज़बान: {name}",
    "Starts {time}": "शुरू होने का समय: {time}",
    "Join now": "अभी शामिल हों",
    "Meeting details": "मीटिंग की जानकारी",
    "No network access? Exchange connection packets by copy and paste instead.":
      "नेटवर्क का ऐक्सेस नहीं है? इसके बजाय कनेक्शन पैकेट कॉपी और पेस्ट करके एक-दूसरे को भेजें।",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "शुरू करने के लिए: प्रस्ताव पैकेट बनाएँ और भेजें, फिर दूसरे व्यक्ति का उत्तर पैकेट नीचे पेस्ट करें।",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "शामिल होने के लिए: दूसरे व्यक्ति का प्रस्ताव पैकेट नीचे पेस्ट करें, फिर उत्तर पैकेट बनाएँ और उन्हें वापस भेजें।",
    "Setting up your meeting": "आपकी मीटिंग तैयार की जा रही है",
    "Creating a secure meeting link on the network…":
      "नेटवर्क पर सुरक्षित मीटिंग लिंक बनाया जा रहा है…",
    "Sending your reply to the host…": "आपका जवाब मेज़बान को भेजा जा रहा है…",
    "Connecting to {name}…": "{name} से कनेक्ट हो रहा है…",
    "Reconnecting…": "फिर से कनेक्ट हो रहा है…",
    "The connection was lost. Leave the meeting and try again.":
      "कनेक्शन टूट गया। मीटिंग से बाहर निकलें और फिर से कोशिश करें।",
    "Your meeting is ready": "आपकी मीटिंग तैयार है",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "यह लिंक अपने अतिथि के साथ शेयर करें। जब तक आप Kaigi खुला रखेंगे, वे अपने-आप कनेक्ट हो जाएँगे।",
    "Link copied": "लिंक कॉपी हो गया",
    You: "आप",
    Mute: "माइक बंद करें",
    Unmute: "माइक चालू करें",
    "Stop video": "वीडियो बंद करें",
    "Start video": "वीडियो चालू करें",
    "End meeting": "मीटिंग समाप्त करें",
    "Call controls": "कॉल कंट्रोल",
    "You left the meeting.": "आप मीटिंग से बाहर निकल गए हैं।",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "मीटिंग नहीं बन सकी, इसलिए साझा करने के लिए कोई आमंत्रण लिंक नहीं है। आप अब भी नीचे मैन्युअल रूप से कनेक्ट कर सकते हैं।",
    "Manual offer packet ready below. Send it to the other person.":
      "मैन्युअल कनेक्शन के लिए प्रस्ताव पैकेट नीचे तैयार है। इसे दूसरे व्यक्ति को भेजें।",
    Optional: "वैकल्पिक",
  },
  "hu-HU": {
    "Meet with anyone": "Találkozzon bárkivel",
    "Start a video call and share the link. Your guest joins with one click.":
      "Indítson videóhívást, és ossza meg a hivatkozást. Vendége egy kattintással csatlakozhat.",
    "New meeting": "Új értekezlet",
    "Starting meeting…": "Értekezlet indítása…",
    or: "vagy",
    "Join with an invite link": "Csatlakozás meghívó hivatkozással",
    "Paste invite link": "Illessze be a meghívó hivatkozást",
    Join: "Csatlakozás",
    "Meeting options": "Értekezlet beállításai",
    "Schedule for later": "Ütemezés későbbre",
    "Meeting links need a live wallet":
      "Az értekezlethivatkozásokhoz a hálózaton regisztrált pénztárca szükséges",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Ez a pénztárca csak ezen az eszközön van mentve. Értekezletek létrehozásához vagy a csatlakozáshoz váltson a hálózaton regisztrált pénztárcára, vagy csatlakozzon kézzel.",
    "Checking the network…": "Hálózat ellenőrzése…",
    "Meetings will be available once the network check finishes.":
      "Az értekezletek a hálózat ellenőrzése után lesznek elérhetők.",
    "Network not verified": "A hálózat nincs ellenőrizve",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Az értekezlethivatkozások a hálózat azonosságának ellenőrzéséig nem használhatók. Kézzel továbbra is csatlakozhat.",
    "Meeting links are unavailable on this network":
      "Az értekezlethivatkozások nem érhetők el ezen a hálózaton",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Ez a hálózat még nem támogatja a Kaigi-értekezleteket. Kézzel továbbra is csatlakozhat.",
    "Connect manually": "Csatlakozás kézzel",
    "Your name": "Az Ön neve",
    "Ready to join?": "Készen áll a csatlakozásra?",
    "Hosted by {name}": "Szervező: {name}",
    "Starts {time}": "Kezdés: {time}",
    "Join now": "Csatlakozás most",
    "Meeting details": "Értekezlet részletei",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Nincs hálózati hozzáférése? Cseréljenek helyette kapcsolódási csomagokat másolással és beillesztéssel.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Az indításhoz: hozzon létre egy ajánlatcsomagot, küldje el, majd illessze be alább a másik fél válaszcsomagját.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "A csatlakozáshoz: illessze be alább a másik fél ajánlatcsomagját, majd hozzon létre egy válaszcsomagot, és küldje vissza.",
    "Setting up your meeting": "Értekezlet előkészítése",
    "Creating a secure meeting link on the network…":
      "Biztonságos értekezlethivatkozás létrehozása a hálózaton…",
    "Sending your reply to the host…": "Válasz küldése a szervezőnek…",
    "Connecting to {name}…": "Kapcsolódás: {name}…",
    "Reconnecting…": "Újracsatlakozás…",
    "The connection was lost. Leave the meeting and try again.":
      "A kapcsolat megszakadt. Lépjen ki az értekezletből, és próbálja újra.",
    "Your meeting is ready": "Az értekezlet készen áll",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Ossza meg ezt a hivatkozást a vendégével. A vendég automatikusan kapcsolódik, amíg a Kaigi nyitva marad.",
    "Link copied": "Hivatkozás másolva",
    You: "Ön",
    Mute: "Némítás",
    Unmute: "Némítás feloldása",
    "Stop video": "Videó kikapcsolása",
    "Start video": "Videó bekapcsolása",
    "End meeting": "Értekezlet befejezése",
    "Call controls": "Hívásvezérlők",
    "You left the meeting.": "Kilépett az értekezletből.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Nem sikerült létrehozni az értekezletet, ezért nincs megosztható meghívóhivatkozás. Alább továbbra is csatlakozhat manuálisan.",
    "Manual offer packet ready below. Send it to the other person.":
      "Alább készen áll a kézi csatlakozáshoz szükséges ajánlatcsomag. Küldje el a másik félnek.",
    Optional: "Nem kötelező",
  },
  "id-ID": {
    "Meet with anyone": "Bertemu dengan siapa saja",
    "Start a video call and share the link. Your guest joins with one click.":
      "Mulai panggilan video dan bagikan tautannya. Tamu Anda bergabung dengan satu klik.",
    "New meeting": "Rapat baru",
    "Starting meeting…": "Memulai rapat…",
    or: "atau",
    "Join with an invite link": "Bergabung dengan tautan undangan",
    "Paste invite link": "Tempel tautan undangan",
    Join: "Gabung",
    "Meeting options": "Opsi rapat",
    "Schedule for later": "Jadwalkan untuk nanti",
    "Meeting links need a live wallet":
      "Tautan rapat memerlukan dompet yang terdaftar di jaringan",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Dompet ini hanya tersimpan di perangkat ini. Beralihlah ke dompet yang terdaftar di jaringan untuk membuat atau bergabung ke rapat, atau hubungkan secara manual.",
    "Checking the network…": "Memeriksa jaringan…",
    "Meetings will be available once the network check finishes.":
      "Rapat akan tersedia setelah pemeriksaan jaringan selesai.",
    "Network not verified": "Jaringan belum terverifikasi",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Tautan rapat dinonaktifkan sementara hingga identitas jaringan terverifikasi. Anda tetap dapat terhubung secara manual.",
    "Meeting links are unavailable on this network":
      "Tautan rapat tidak tersedia di jaringan ini",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Jaringan ini belum mendukung rapat Kaigi. Anda tetap dapat terhubung secara manual.",
    "Connect manually": "Hubungkan secara manual",
    "Your name": "Nama Anda",
    "Ready to join?": "Siap bergabung?",
    "Hosted by {name}": "Diselenggarakan oleh {name}",
    "Starts {time}": "Mulai {time}",
    "Join now": "Gabung sekarang",
    "Meeting details": "Detail rapat",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Tidak ada akses jaringan? Sebagai gantinya, bertukar paket koneksi dengan menyalin dan menempelkannya.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Untuk memulai: buat paket penawaran, kirimkan, lalu tempel paket jawaban dari peserta lain di bawah.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Untuk bergabung: tempel paket penawaran dari peserta lain di bawah, lalu buat paket jawaban dan kirimkan kembali.",
    "Setting up your meeting": "Menyiapkan rapat Anda",
    "Creating a secure meeting link on the network…":
      "Membuat tautan rapat yang aman di jaringan…",
    "Sending your reply to the host…":
      "Mengirim balasan Anda ke penyelenggara…",
    "Connecting to {name}…": "Menghubungkan ke {name}…",
    "Reconnecting…": "Menghubungkan kembali…",
    "The connection was lost. Leave the meeting and try again.":
      "Koneksi terputus. Keluar dari rapat dan coba lagi.",
    "Your meeting is ready": "Rapat Anda siap",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Bagikan tautan ini kepada tamu Anda. Mereka akan terhubung otomatis selama Kaigi tetap terbuka.",
    "Link copied": "Tautan disalin",
    You: "Anda",
    Mute: "Bisukan mikrofon",
    Unmute: "Aktifkan mikrofon",
    "Stop video": "Hentikan video",
    "Start video": "Mulai video",
    "End meeting": "Akhiri rapat",
    "Call controls": "Kontrol panggilan",
    "You left the meeting.": "Anda telah keluar dari rapat.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Rapat tidak dapat dibuat, jadi tidak ada tautan undangan untuk dibagikan. Anda masih dapat terhubung secara manual melalui bagian di bawah.",
    "Manual offer packet ready below. Send it to the other person.":
      "Paket penawaran koneksi manual sudah siap di bawah. Kirimkan kepada lawan bicara Anda.",
    Optional: "Opsional",
  },
  "it-IT": {
    "Meet with anyone": "Incontra chi vuoi",
    "Start a video call and share the link. Your guest joins with one click.":
      "Avvia una videochiamata e condividi il link. Il tuo invitato partecipa con un clic.",
    "New meeting": "Nuova riunione",
    "Starting meeting…": "Avvio della riunione…",
    or: "oppure",
    "Join with an invite link": "Partecipa con un link di invito",
    "Paste invite link": "Incolla il link di invito",
    Join: "Partecipa",
    "Meeting options": "Opzioni della riunione",
    "Schedule for later": "Pianifica per dopo",
    "Meeting links need a live wallet":
      "I link delle riunioni richiedono un portafoglio registrato sulla rete",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Questo portafoglio è salvato solo su questo dispositivo. Passa a un portafoglio registrato sulla rete per creare riunioni o parteciparvi, oppure connettiti manualmente.",
    "Checking the network…": "Verifica della rete…",
    "Meetings will be available once the network check finishes.":
      "Le riunioni saranno disponibili al termine della verifica della rete.",
    "Network not verified": "Rete non verificata",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "I link delle riunioni sono sospesi finché l’identità della rete non viene verificata. Puoi comunque connetterti manualmente.",
    "Meeting links are unavailable on this network":
      "I link delle riunioni non sono disponibili su questa rete",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Questa rete non supporta ancora le riunioni Kaigi. Puoi comunque connetterti manualmente.",
    "Connect manually": "Connetti manualmente",
    "Your name": "Il tuo nome",
    "Ready to join?": "Vuoi partecipare?",
    "Hosted by {name}": "Organizzatore: {name}",
    "Starts {time}": "Inizio: {time}",
    "Join now": "Partecipa ora",
    "Meeting details": "Dettagli della riunione",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Non hai accesso alla rete? Scambia i pacchetti di connessione tramite copia e incolla.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Per iniziare: crea un pacchetto di offerta, invialo e incolla qui sotto il pacchetto di risposta dell’altra persona.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Per partecipare: incolla qui sotto il pacchetto di offerta dell’altra persona, poi crea un pacchetto di risposta e invialo a quella persona.",
    "Setting up your meeting": "Preparazione della riunione",
    "Creating a secure meeting link on the network…":
      "Creazione di un link sicuro alla riunione sulla rete…",
    "Sending your reply to the host…":
      "Invio della risposta all’organizzatore…",
    "Connecting to {name}…": "Connessione con {name}…",
    "Reconnecting…": "Riconnessione…",
    "The connection was lost. Leave the meeting and try again.":
      "La connessione si è interrotta. Esci dalla riunione e riprova.",
    "Your meeting is ready": "La tua riunione è pronta",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Condividi questo link con il tuo invitato. Si connetterà automaticamente finché lasci Kaigi aperto.",
    "Link copied": "Link copiato",
    You: "Tu",
    Mute: "Disattiva microfono",
    Unmute: "Attiva microfono",
    "Stop video": "Interrompi video",
    "Start video": "Avvia video",
    "End meeting": "Termina riunione",
    "Call controls": "Controlli della chiamata",
    "You left the meeting.": "Hai lasciato la riunione.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Non è stato possibile creare la riunione, quindi non c’è un link di invito da condividere. Puoi comunque connetterti manualmente qui sotto.",
    "Manual offer packet ready below. Send it to the other person.":
      "Il pacchetto di offerta per la connessione manuale è pronto qui sotto. Invialo all’altra persona.",
    Optional: "Facoltativo",
  },
  "ja-JP": {
    "Meet with anyone": "誰とでも気軽にミーティング",
    "Start a video call and share the link. Your guest joins with one click.":
      "ビデオ通話を開始してリンクを共有しましょう。ゲストはワンクリックで参加できます。",
    "New meeting": "新しいミーティング",
    "Starting meeting…": "ミーティングを開始しています…",
    or: "または",
    "Join with an invite link": "招待リンクで参加",
    "Paste invite link": "招待リンクを貼り付け",
    Join: "参加",
    "Meeting options": "ミーティングのオプション",
    "Schedule for later": "日時を指定して予約",
    "Meeting links need a live wallet":
      "ミーティングリンクにはネットワークに登録済みのウォレットが必要です",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "このウォレットはこのデバイスにのみ保存されています。ミーティングを作成・参加するには、ネットワークに登録済みのウォレットに切り替えるか、手動で接続してください。",
    "Checking the network…": "ネットワークを確認しています…",
    "Meetings will be available once the network check finishes.":
      "ネットワークの確認が完了すると、ミーティングを利用できます。",
    "Network not verified": "ネットワークを検証できませんでした",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "ネットワークの識別情報が検証されるまで、ミーティングリンクは利用できません。手動での接続は引き続き利用できます。",
    "Meeting links are unavailable on this network":
      "このネットワークではミーティングリンクを利用できません",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "このネットワークはまだKaigiミーティングに対応していません。手動での接続は引き続き利用できます。",
    "Connect manually": "手動で接続",
    "Your name": "お名前",
    "Ready to join?": "参加する準備はできましたか？",
    "Hosted by {name}": "ホスト：{name}",
    "Starts {time}": "開始日時：{time}",
    "Join now": "今すぐ参加",
    "Meeting details": "ミーティングの詳細",
    "No network access? Exchange connection packets by copy and paste instead.":
      "ネットワークにアクセスできませんか？コピー＆ペーストで接続パケットを交換できます。",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "開始する場合：オファーパケットを作成して送信し、相手から届いた応答パケットを下に貼り付けてください。",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "参加する場合：相手のオファーパケットを下に貼り付け、応答パケットを作成して返信してください。",
    "Setting up your meeting": "ミーティングを準備しています",
    "Creating a secure meeting link on the network…":
      "ネットワーク上に安全なミーティングリンクを作成しています…",
    "Sending your reply to the host…": "ホストに返信を送信しています…",
    "Connecting to {name}…": "{name}さんに接続しています…",
    "Reconnecting…": "再接続しています…",
    "The connection was lost. Leave the meeting and try again.":
      "接続が切れました。ミーティングから退出し、もう一度お試しください。",
    "Your meeting is ready": "ミーティングの準備ができました",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "このリンクをゲストに共有してください。Kaigiを開いたままにしておくと、ゲストは自動的に接続されます。",
    "Link copied": "リンクをコピーしました",
    You: "自分",
    Mute: "ミュート",
    Unmute: "ミュート解除",
    "Stop video": "ビデオを停止",
    "Start video": "ビデオを開始",
    "End meeting": "ミーティングを終了",
    "Call controls": "通話コントロール",
    "You left the meeting.": "ミーティングから退出しました。",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "会議を作成できなかったため、共有できる招待リンクはありません。下のセクションから手動で接続できます。",
    "Manual offer packet ready below. Send it to the other person.":
      "手動接続用のオファーパケットを下に用意しました。相手に送信してください。",
    Optional: "任意",
  },
  "ko-KR": {
    "Meet with anyone": "누구와든 만나세요",
    "Start a video call and share the link. Your guest joins with one click.":
      "영상 통화를 시작하고 링크를 공유하세요. 초대받은 사람은 한 번의 클릭으로 참여할 수 있습니다.",
    "New meeting": "새 회의",
    "Starting meeting…": "회의 시작 중…",
    or: "또는",
    "Join with an invite link": "초대 링크로 참여",
    "Paste invite link": "초대 링크 붙여넣기",
    Join: "참여",
    "Meeting options": "회의 옵션",
    "Schedule for later": "나중으로 예약",
    "Meeting links need a live wallet":
      "회의 링크를 이용하려면 네트워크에 등록된 지갑이 필요합니다",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "이 지갑은 이 기기에만 저장되어 있습니다. 회의를 만들거나 참여하려면 네트워크에 등록된 지갑으로 전환하거나 수동으로 연결하세요.",
    "Checking the network…": "네트워크 확인 중…",
    "Meetings will be available once the network check finishes.":
      "네트워크 확인이 끝나면 회의를 이용할 수 있습니다.",
    "Network not verified": "네트워크가 검증되지 않음",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "네트워크의 신원이 검증될 때까지 회의 링크를 사용할 수 없습니다. 수동 연결은 계속 이용할 수 있습니다.",
    "Meeting links are unavailable on this network":
      "이 네트워크에서는 회의 링크를 이용할 수 없습니다",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "이 네트워크는 아직 Kaigi 회의를 지원하지 않습니다. 수동 연결은 계속 이용할 수 있습니다.",
    "Connect manually": "수동으로 연결",
    "Your name": "이름",
    "Ready to join?": "참여할 준비가 되셨나요?",
    "Hosted by {name}": "호스트: {name}",
    "Starts {time}": "시작: {time}",
    "Join now": "지금 참여",
    "Meeting details": "회의 세부정보",
    "No network access? Exchange connection packets by copy and paste instead.":
      "네트워크에 접근할 수 없나요? 대신 연결 패킷을 복사하고 붙여넣어 서로 교환하세요.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "시작하려면 제안 패킷을 만들어 보낸 후, 상대방의 응답 패킷을 아래에 붙여넣으세요.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "참여하려면 상대방의 제안 패킷을 아래에 붙여넣은 후, 응답 패킷을 만들어 보내세요.",
    "Setting up your meeting": "회의 준비 중",
    "Creating a secure meeting link on the network…":
      "네트워크에 안전한 회의 링크를 만드는 중…",
    "Sending your reply to the host…": "호스트에게 응답을 보내는 중…",
    "Connecting to {name}…": "{name} 님과 연결 중…",
    "Reconnecting…": "다시 연결 중…",
    "The connection was lost. Leave the meeting and try again.":
      "연결이 끊어졌습니다. 회의에서 나간 후 다시 시도하세요.",
    "Your meeting is ready": "회의가 준비되었습니다",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "초대할 사람에게 이 링크를 공유하세요. Kaigi를 열어 두면 상대방이 자동으로 연결됩니다.",
    "Link copied": "링크 복사됨",
    You: "나",
    Mute: "음소거",
    Unmute: "음소거 해제",
    "Stop video": "비디오 중지",
    "Start video": "비디오 시작",
    "End meeting": "회의 종료",
    "Call controls": "통화 제어",
    "You left the meeting.": "회의에서 나갔습니다.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "회의를 만들지 못해 공유할 초대 링크가 없습니다. 아래에서 수동으로 연결할 수 있습니다.",
    "Manual offer packet ready below. Send it to the other person.":
      "수동 연결용 제안 패킷이 아래에 준비되었습니다. 상대방에게 보내세요.",
    Optional: "선택 사항",
  },
  "ms-MY": {
    "Meet with anyone": "Bertemu dengan sesiapa sahaja",
    "Start a video call and share the link. Your guest joins with one click.":
      "Mulakan panggilan video dan kongsi pautannya. Tetamu anda boleh menyertai dengan satu klik.",
    "New meeting": "Mesyuarat baharu",
    "Starting meeting…": "Memulakan mesyuarat…",
    or: "atau",
    "Join with an invite link": "Sertai melalui pautan jemputan",
    "Paste invite link": "Tampal pautan jemputan",
    Join: "Sertai",
    "Meeting options": "Pilihan mesyuarat",
    "Schedule for later": "Jadualkan untuk kemudian",
    "Meeting links need a live wallet":
      "Pautan mesyuarat memerlukan dompet yang berdaftar pada rangkaian",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Dompet ini disimpan pada peranti ini sahaja. Tukar kepada dompet yang berdaftar pada rangkaian untuk mencipta atau menyertai mesyuarat, atau sambung secara manual.",
    "Checking the network…": "Menyemak rangkaian…",
    "Meetings will be available once the network check finishes.":
      "Mesyuarat akan tersedia setelah semakan rangkaian selesai.",
    "Network not verified": "Rangkaian belum disahkan",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Pautan mesyuarat dinyahaktifkan sementara sehingga identiti rangkaian disahkan. Anda masih boleh menyambung secara manual.",
    "Meeting links are unavailable on this network":
      "Pautan mesyuarat tidak tersedia pada rangkaian ini",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Rangkaian ini belum menyokong mesyuarat Kaigi. Anda masih boleh menyambung secara manual.",
    "Connect manually": "Sambung secara manual",
    "Your name": "Nama anda",
    "Ready to join?": "Sedia untuk menyertai?",
    "Hosted by {name}": "Dihoskan oleh {name}",
    "Starts {time}": "Bermula {time}",
    "Join now": "Sertai sekarang",
    "Meeting details": "Butiran mesyuarat",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Tiada akses rangkaian? Sebagai alternatif, salin dan tampal paket sambungan untuk saling bertukar paket.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Untuk bermula: cipta paket tawaran dan hantarkannya, kemudian tampal paket jawapan pihak satu lagi di bawah.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Untuk menyertai: tampal paket tawaran pihak satu lagi di bawah, kemudian cipta paket jawapan dan hantarkannya kembali.",
    "Setting up your meeting": "Menyediakan mesyuarat anda",
    "Creating a secure meeting link on the network…":
      "Mencipta pautan mesyuarat yang selamat pada rangkaian…",
    "Sending your reply to the host…": "Menghantar balasan anda kepada hos…",
    "Connecting to {name}…": "Menyambung kepada {name}…",
    "Reconnecting…": "Menyambung semula…",
    "The connection was lost. Leave the meeting and try again.":
      "Sambungan terputus. Keluar daripada mesyuarat dan cuba lagi.",
    "Your meeting is ready": "Mesyuarat anda sudah sedia",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Kongsi pautan ini dengan tetamu anda. Mereka akan disambungkan secara automatik selagi Kaigi kekal terbuka.",
    "Link copied": "Pautan disalin",
    You: "Anda",
    Mute: "Bisukan mikrofon",
    Unmute: "Nyahbisukan mikrofon",
    "Stop video": "Hentikan video",
    "Start video": "Mulakan video",
    "End meeting": "Tamatkan mesyuarat",
    "Call controls": "Kawalan panggilan",
    "You left the meeting.": "Anda telah keluar daripada mesyuarat.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Mesyuarat tidak dapat dibuat, jadi tiada pautan jemputan untuk dikongsi. Anda masih boleh menyambung secara manual di bawah.",
    "Manual offer packet ready below. Send it to the other person.":
      "Paket tawaran sambungan manual sudah tersedia di bawah. Hantarkannya kepada pihak satu lagi.",
    Optional: "Pilihan",
  },
  "nb-NO": {
    "Meet with anyone": "Møt hvem du vil",
    "Start a video call and share the link. Your guest joins with one click.":
      "Start en videosamtale og del lenken. Gjesten din blir med med ett klikk.",
    "New meeting": "Nytt møte",
    "Starting meeting…": "Starter møtet…",
    or: "eller",
    "Join with an invite link": "Bli med via en invitasjonslenke",
    "Paste invite link": "Lim inn invitasjonslenke",
    Join: "Bli med",
    "Meeting options": "Møtealternativer",
    "Schedule for later": "Planlegg til senere",
    "Meeting links need a live wallet":
      "Møtelenker krever en lommebok registrert på nettverket",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Denne lommeboken er bare lagret på denne enheten. Bytt til en lommebok registrert på nettverket for å opprette eller bli med i møter, eller koble til manuelt.",
    "Checking the network…": "Kontrollerer nettverket…",
    "Meetings will be available once the network check finishes.":
      "Møter blir tilgjengelige når nettverkskontrollen er ferdig.",
    "Network not verified": "Nettverket er ikke verifisert",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Møtelenker er deaktivert til nettverkets identitet er verifisert. Du kan fortsatt koble til manuelt.",
    "Meeting links are unavailable on this network":
      "Møtelenker er ikke tilgjengelige på dette nettverket",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Dette nettverket støtter ikke Kaigi-møter ennå. Du kan fortsatt koble til manuelt.",
    "Connect manually": "Koble til manuelt",
    "Your name": "Navnet ditt",
    "Ready to join?": "Klar til å bli med?",
    "Hosted by {name}": "Vert: {name}",
    "Starts {time}": "Starter {time}",
    "Join now": "Bli med nå",
    "Meeting details": "Møtedetaljer",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Ingen tilgang til nettverket? Utveksle tilkoblingspakker ved å kopiere og lime inn i stedet.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "For å starte: Opprett en tilbudspakke, send den, og lim deretter inn svarpakken fra den andre personen nedenfor.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "For å bli med: Lim inn tilbudspakken fra den andre personen nedenfor, opprett deretter en svarpakke og send den tilbake.",
    "Setting up your meeting": "Klargjør møtet ditt",
    "Creating a secure meeting link on the network…":
      "Oppretter en sikker møtelenke på nettverket…",
    "Sending your reply to the host…": "Sender svaret ditt til verten…",
    "Connecting to {name}…": "Kobler til {name}…",
    "Reconnecting…": "Kobler til på nytt…",
    "The connection was lost. Leave the meeting and try again.":
      "Forbindelsen ble brutt. Forlat møtet og prøv igjen.",
    "Your meeting is ready": "Møtet ditt er klart",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Del denne lenken med gjesten din. Gjesten kobles til automatisk så lenge du holder Kaigi åpent.",
    "Link copied": "Lenken er kopiert",
    You: "Du",
    Mute: "Slå av mikrofon",
    Unmute: "Slå på mikrofon",
    "Stop video": "Slå av kamera",
    "Start video": "Slå på kamera",
    "End meeting": "Avslutt møtet",
    "Call controls": "Samtalekontroller",
    "You left the meeting.": "Du har forlatt møtet.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Møtet kunne ikke opprettes, så det finnes ingen invitasjonslenke å dele. Du kan fortsatt koble til manuelt nedenfor.",
    "Manual offer packet ready below. Send it to the other person.":
      "Tilbudspakken for manuell tilkobling er klar nedenfor. Send den til den andre personen.",
    Optional: "Valgfritt",
  },
  "nl-NL": {
    "Meet with anyone": "Spreek af met wie u wilt",
    "Start a video call and share the link. Your guest joins with one click.":
      "Start een videogesprek en deel de link. Uw gast neemt met één klik deel.",
    "New meeting": "Nieuwe vergadering",
    "Starting meeting…": "Vergadering wordt gestart…",
    or: "of",
    "Join with an invite link": "Deelnemen via een uitnodigingslink",
    "Paste invite link": "Plak de uitnodigingslink",
    Join: "Deelnemen",
    "Meeting options": "Vergaderopties",
    "Schedule for later": "Plannen voor later",
    "Meeting links need a live wallet":
      "Vergaderlinks vereisen een portemonnee die op het netwerk is geregistreerd",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Deze portemonnee is alleen op dit apparaat opgeslagen. Schakel over naar een portemonnee die op het netwerk is geregistreerd om vergaderingen te maken of eraan deel te nemen, of maak handmatig verbinding.",
    "Checking the network…": "Netwerk wordt gecontroleerd…",
    "Meetings will be available once the network check finishes.":
      "Vergaderingen zijn beschikbaar zodra de netwerkcontrole is voltooid.",
    "Network not verified": "Netwerk niet geverifieerd",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Vergaderlinks zijn uitgeschakeld totdat de identiteit van het netwerk is geverifieerd. U kunt nog steeds handmatig verbinding maken.",
    "Meeting links are unavailable on this network":
      "Vergaderlinks zijn niet beschikbaar op dit netwerk",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Dit netwerk ondersteunt nog geen Kaigi-vergaderingen. U kunt nog steeds handmatig verbinding maken.",
    "Connect manually": "Handmatig verbinden",
    "Your name": "Uw naam",
    "Ready to join?": "Klaar om deel te nemen?",
    "Hosted by {name}": "Georganiseerd door {name}",
    "Starts {time}": "Begint {time}",
    "Join now": "Nu deelnemen",
    "Meeting details": "Vergadergegevens",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Geen toegang tot het netwerk? Wissel in plaats daarvan verbindingspakketten uit door ze te kopiëren en te plakken.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Om te starten: maak een aanbodpakket, verstuur het en plak daarna hieronder het antwoordpakket van de andere persoon.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Om deel te nemen: plak hieronder het aanbodpakket van de andere persoon, maak daarna een antwoordpakket en stuur het terug.",
    "Setting up your meeting": "Uw vergadering wordt voorbereid",
    "Creating a secure meeting link on the network…":
      "Beveiligde vergaderlink wordt op het netwerk gemaakt…",
    "Sending your reply to the host…":
      "Uw antwoord wordt naar de organisator verstuurd…",
    "Connecting to {name}…": "Verbinding maken met {name}…",
    "Reconnecting…": "Opnieuw verbinden…",
    "The connection was lost. Leave the meeting and try again.":
      "De verbinding is verbroken. Verlaat de vergadering en probeer het opnieuw.",
    "Your meeting is ready": "Uw vergadering is klaar",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Deel deze link met uw gast. Uw gast wordt automatisch verbonden zolang u Kaigi openhoudt.",
    "Link copied": "Link gekopieerd",
    You: "U",
    Mute: "Microfoon dempen",
    Unmute: "Dempen opheffen",
    "Stop video": "Video uitschakelen",
    "Start video": "Video inschakelen",
    "End meeting": "Vergadering beëindigen",
    "Call controls": "Gespreksbediening",
    "You left the meeting.": "U hebt de vergadering verlaten.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "De vergadering kon niet worden aangemaakt, dus er is geen uitnodigingslink om te delen. U kunt hieronder nog steeds handmatig verbinding maken.",
    "Manual offer packet ready below. Send it to the other person.":
      "Het aanbodpakket voor een handmatige verbinding staat hieronder klaar. Stuur het naar de andere persoon.",
    Optional: "Optioneel",
  },
  "pl-PL": {
    "Meet with anyone": "Spotkaj się z kim chcesz",
    "Start a video call and share the link. Your guest joins with one click.":
      "Rozpocznij rozmowę wideo i udostępnij link. Twój gość dołączy jednym kliknięciem.",
    "New meeting": "Nowe spotkanie",
    "Starting meeting…": "Rozpoczynanie spotkania…",
    or: "lub",
    "Join with an invite link": "Dołącz za pomocą linku zaproszenia",
    "Paste invite link": "Wklej link zaproszenia",
    Join: "Dołącz",
    "Meeting options": "Opcje spotkania",
    "Schedule for later": "Zaplanuj na później",
    "Meeting links need a live wallet":
      "Linki do spotkań wymagają portfela zarejestrowanego w sieci",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Ten portfel jest zapisany tylko na tym urządzeniu. Przełącz się na portfel zarejestrowany w sieci, aby tworzyć spotkania lub do nich dołączać, albo połącz się ręcznie.",
    "Checking the network…": "Sprawdzanie sieci…",
    "Meetings will be available once the network check finishes.":
      "Spotkania będą dostępne po zakończeniu sprawdzania sieci.",
    "Network not verified": "Sieć nie została zweryfikowana",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Linki do spotkań są wyłączone do czasu zweryfikowania tożsamości sieci. Nadal możesz połączyć się ręcznie.",
    "Meeting links are unavailable on this network":
      "Linki do spotkań są niedostępne w tej sieci",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Ta sieć nie obsługuje jeszcze spotkań Kaigi. Nadal możesz połączyć się ręcznie.",
    "Connect manually": "Połącz ręcznie",
    "Your name": "Twoje imię",
    "Ready to join?": "Chcesz dołączyć?",
    "Hosted by {name}": "Organizator: {name}",
    "Starts {time}": "Początek: {time}",
    "Join now": "Dołącz teraz",
    "Meeting details": "Szczegóły spotkania",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Brak dostępu do sieci? Zamiast tego wymieńcie pakiety połączenia przez kopiowanie i wklejanie.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Aby rozpocząć: utwórz pakiet oferty, wyślij go, a następnie wklej poniżej pakiet odpowiedzi drugiej osoby.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Aby dołączyć: wklej poniżej pakiet oferty drugiej osoby, a następnie utwórz pakiet odpowiedzi i odeślij go.",
    "Setting up your meeting": "Przygotowywanie spotkania",
    "Creating a secure meeting link on the network…":
      "Tworzenie bezpiecznego linku do spotkania w sieci…",
    "Sending your reply to the host…": "Wysyłanie odpowiedzi do organizatora…",
    "Connecting to {name}…": "Łączenie z {name}…",
    "Reconnecting…": "Ponowne łączenie…",
    "The connection was lost. Leave the meeting and try again.":
      "Połączenie zostało przerwane. Opuść spotkanie i spróbuj ponownie.",
    "Your meeting is ready": "Twoje spotkanie jest gotowe",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Udostępnij ten link swojemu gościowi. Połączy się automatycznie, jeśli pozostawisz Kaigi otwarte.",
    "Link copied": "Link skopiowany",
    You: "Ty",
    Mute: "Wycisz",
    Unmute: "Wyłącz wyciszenie",
    "Stop video": "Wyłącz wideo",
    "Start video": "Włącz wideo",
    "End meeting": "Zakończ spotkanie",
    "Call controls": "Sterowanie rozmową",
    "You left the meeting.": "Opuszczono spotkanie.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Nie udało się utworzyć spotkania, więc nie ma linku zaproszenia do udostępnienia. Nadal możesz połączyć się ręcznie w sekcji poniżej.",
    "Manual offer packet ready below. Send it to the other person.":
      "Poniżej jest gotowy pakiet oferty do ręcznego nawiązania połączenia. Wyślij go drugiej osobie.",
    Optional: "Opcjonalnie",
  },
  "pt-PT": {
    "Meet with anyone": "Reúna-se com quem quiser",
    "Start a video call and share the link. Your guest joins with one click.":
      "Inicie uma videochamada e partilhe a ligação. O seu convidado entra com um clique.",
    "New meeting": "Nova reunião",
    "Starting meeting…": "A iniciar a reunião…",
    or: "ou",
    "Join with an invite link": "Participar através de uma ligação de convite",
    "Paste invite link": "Cole a ligação de convite",
    Join: "Participar",
    "Meeting options": "Opções da reunião",
    "Schedule for later": "Agendar para mais tarde",
    "Meeting links need a live wallet":
      "As ligações de reunião exigem uma carteira registada na rede",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Esta carteira está guardada apenas neste dispositivo. Mude para uma carteira registada na rede para criar reuniões ou participar nas mesmas, ou ligue-se manualmente.",
    "Checking the network…": "A verificar a rede…",
    "Meetings will be available once the network check finishes.":
      "As reuniões estarão disponíveis quando a verificação da rede terminar.",
    "Network not verified": "Rede não verificada",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "As ligações de reunião estão suspensas até que a identidade da rede seja verificada. Pode continuar a ligar-se manualmente.",
    "Meeting links are unavailable on this network":
      "As ligações de reunião não estão disponíveis nesta rede",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Esta rede ainda não suporta reuniões Kaigi. Pode continuar a ligar-se manualmente.",
    "Connect manually": "Ligar manualmente",
    "Your name": "O seu nome",
    "Ready to join?": "Tudo a postos para participar?",
    "Hosted by {name}": "Anfitrião: {name}",
    "Starts {time}": "Início: {time}",
    "Join now": "Participar agora",
    "Meeting details": "Detalhes da reunião",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Sem acesso à rede? Em alternativa, troque pacotes de ligação através de copiar e colar.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Para começar: crie um pacote de oferta, envie-o e cole abaixo o pacote de resposta da outra pessoa.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Para participar: cole abaixo o pacote de oferta da outra pessoa, crie um pacote de resposta e envie-lho.",
    "Setting up your meeting": "A preparar a sua reunião",
    "Creating a secure meeting link on the network…":
      "A criar uma ligação segura para a reunião na rede…",
    "Sending your reply to the host…": "A enviar a sua resposta ao anfitrião…",
    "Connecting to {name}…": "A ligar a {name}…",
    "Reconnecting…": "A restabelecer a ligação…",
    "The connection was lost. Leave the meeting and try again.":
      "A ligação foi interrompida. Saia da reunião e tente novamente.",
    "Your meeting is ready": "A sua reunião está pronta",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Partilhe esta ligação com o seu convidado. A ligação será estabelecida automaticamente enquanto mantiver o Kaigi aberto.",
    "Link copied": "Ligação copiada",
    You: "O utilizador",
    Mute: "Desativar microfone",
    Unmute: "Ativar microfone",
    "Stop video": "Parar vídeo",
    "Start video": "Iniciar vídeo",
    "End meeting": "Terminar reunião",
    "Call controls": "Controlos da chamada",
    "You left the meeting.": "Saiu da reunião.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Não foi possível criar a reunião, pelo que não há uma ligação de convite para partilhar. Ainda pode ligar-se manualmente abaixo.",
    "Manual offer packet ready below. Send it to the other person.":
      "O pacote de oferta para a ligação manual já está disponível abaixo. Envie-o à outra pessoa.",
    Optional: "Opcional",
  },
  "ru-RU": {
    "Meet with anyone": "Встречайтесь с кем угодно",
    "Start a video call and share the link. Your guest joins with one click.":
      "Начните видеозвонок и поделитесь ссылкой. Ваш гость присоединится одним нажатием.",
    "New meeting": "Новая встреча",
    "Starting meeting…": "Запуск встречи…",
    or: "или",
    "Join with an invite link": "Присоединиться по ссылке-приглашению",
    "Paste invite link": "Вставьте ссылку-приглашение",
    Join: "Присоединиться",
    "Meeting options": "Параметры встречи",
    "Schedule for later": "Запланировать на потом",
    "Meeting links need a live wallet":
      "Для ссылок на встречи нужен кошелёк, зарегистрированный в сети",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Этот кошелёк сохранён только на этом устройстве. Переключитесь на кошелёк, зарегистрированный в сети, чтобы создавать встречи или присоединяться к ним, либо подключитесь вручную.",
    "Checking the network…": "Проверка сети…",
    "Meetings will be available once the network check finishes.":
      "Встречи станут доступны после завершения проверки сети.",
    "Network not verified": "Сеть не проверена",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Ссылки на встречи отключены до подтверждения подлинности сети. Вы по-прежнему можете подключиться вручную.",
    "Meeting links are unavailable on this network":
      "Ссылки на встречи недоступны в этой сети",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Эта сеть пока не поддерживает встречи Kaigi. Вы по-прежнему можете подключиться вручную.",
    "Connect manually": "Подключиться вручную",
    "Your name": "Ваше имя",
    "Ready to join?": "Готовы присоединиться?",
    "Hosted by {name}": "Организатор: {name}",
    "Starts {time}": "Начало: {time}",
    "Join now": "Присоединиться сейчас",
    "Meeting details": "Сведения о встрече",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Нет доступа к сети? Обменяйтесь пакетами подключения с помощью копирования и вставки.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Чтобы начать: создайте пакет предложения, отправьте его, затем вставьте ниже пакет ответа собеседника.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Чтобы присоединиться: вставьте ниже пакет предложения собеседника, затем создайте пакет ответа и отправьте его обратно.",
    "Setting up your meeting": "Подготовка встречи",
    "Creating a secure meeting link on the network…":
      "Создание защищённой ссылки на встречу в сети…",
    "Sending your reply to the host…": "Отправка вашего ответа организатору…",
    "Connecting to {name}…": "Устанавливаем соединение с {name}…",
    "Reconnecting…": "Повторное подключение…",
    "The connection was lost. Leave the meeting and try again.":
      "Соединение прервано. Выйдите из встречи и попробуйте снова.",
    "Your meeting is ready": "Ваша встреча готова",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Поделитесь этой ссылкой с гостем. Он подключится автоматически, пока Kaigi остаётся открытым.",
    "Link copied": "Ссылка скопирована",
    You: "Вы",
    Mute: "Выключить микрофон",
    Unmute: "Включить микрофон",
    "Stop video": "Выключить видео",
    "Start video": "Включить видео",
    "End meeting": "Завершить встречу",
    "Call controls": "Управление звонком",
    "You left the meeting.": "Вы вышли из встречи.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Не удалось создать встречу, поэтому нет ссылки для приглашения, которой можно поделиться. Ниже вы по-прежнему можете подключиться вручную.",
    "Manual offer packet ready below. Send it to the other person.":
      "Ниже подготовлен пакет предложения для ручного подключения. Отправьте его собеседнику.",
    Optional: "Необязательно",
  },
  "sl-SI": {
    "Meet with anyone": "Srečajte se s komer koli",
    "Start a video call and share the link. Your guest joins with one click.":
      "Začnite videoklic in delite povezavo. Vaš gost se pridruži z enim klikom.",
    "New meeting": "Nov sestanek",
    "Starting meeting…": "Zaganjanje sestanka…",
    or: "ali",
    "Join with an invite link": "Pridružite se s povezavo za povabilo",
    "Paste invite link": "Prilepite povezavo za povabilo",
    Join: "Pridruži se",
    "Meeting options": "Možnosti sestanka",
    "Schedule for later": "Načrtuj za pozneje",
    "Meeting links need a live wallet":
      "Povezave do sestankov zahtevajo denarnico, registrirano v omrežju",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Ta denarnica je shranjena samo v tej napravi. Za ustvarjanje sestankov ali pridruževanje preklopite na denarnico, registrirano v omrežju, ali pa se povežite ročno.",
    "Checking the network…": "Preverjanje omrežja…",
    "Meetings will be available once the network check finishes.":
      "Sestanki bodo na voljo po končanem preverjanju omrežja.",
    "Network not verified": "Omrežje ni preverjeno",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Povezave do sestankov so onemogočene, dokler identiteta omrežja ni preverjena. Še vedno se lahko povežete ročno.",
    "Meeting links are unavailable on this network":
      "Povezave do sestankov v tem omrežju niso na voljo",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "To omrežje še ne podpira sestankov Kaigi. Še vedno se lahko povežete ročno.",
    "Connect manually": "Poveži se ročno",
    "Your name": "Vaše ime",
    "Ready to join?": "Ste pripravljeni na pridružitev?",
    "Hosted by {name}": "Gostitelj: {name}",
    "Starts {time}": "Začetek: {time}",
    "Join now": "Pridruži se zdaj",
    "Meeting details": "Podrobnosti sestanka",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Nimate dostopa do omrežja? Namesto tega si izmenjajte povezovalne pakete s kopiranjem in lepljenjem.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Za začetek: ustvarite paket ponudbe in ga pošljite, nato spodaj prilepite paket odgovora druge osebe.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Za pridružitev: spodaj prilepite paket ponudbe druge osebe, nato ustvarite paket odgovora in ga pošljite nazaj.",
    "Setting up your meeting": "Priprava sestanka",
    "Creating a secure meeting link on the network…":
      "Ustvarjanje varne povezave do sestanka v omrežju…",
    "Sending your reply to the host…": "Pošiljanje vašega odgovora gostitelju…",
    "Connecting to {name}…": "Vzpostavljanje povezave z osebo {name}…",
    "Reconnecting…": "Ponovno povezovanje…",
    "The connection was lost. Leave the meeting and try again.":
      "Povezava je bila prekinjena. Zapustite sestanek in poskusite znova.",
    "Your meeting is ready": "Vaš sestanek je pripravljen",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Delite to povezavo s svojim gostom. Povezal se bo samodejno, dokler bo Kaigi odprt.",
    "Link copied": "Povezava kopirana",
    You: "Vi",
    Mute: "Izklopi mikrofon",
    Unmute: "Vklopi mikrofon",
    "Stop video": "Ustavi video",
    "Start video": "Začni video",
    "End meeting": "Končaj sestanek",
    "Call controls": "Kontrolniki klica",
    "You left the meeting.": "Zapustili ste sestanek.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Sestanka ni bilo mogoče ustvariti, zato ni povezave za povabilo, ki bi jo lahko delili. Še vedno se lahko ročno povežete spodaj.",
    "Manual offer packet ready below. Send it to the other person.":
      "Spodaj je pripravljen paket ponudbe za ročno povezavo. Pošljite ga drugi osebi.",
    Optional: "Neobvezno",
  },
  "sr-RS": {
    "Meet with anyone": "Састаните се са било ким",
    "Start a video call and share the link. Your guest joins with one click.":
      "Започните видео-позив и поделите везу. Ваш гост се придружује једним кликом.",
    "New meeting": "Нови састанак",
    "Starting meeting…": "Покретање састанка…",
    or: "или",
    "Join with an invite link": "Придружите се путем везе за позив",
    "Paste invite link": "Налепите везу за позив",
    Join: "Придружи се",
    "Meeting options": "Опције састанка",
    "Schedule for later": "Закажи за касније",
    "Meeting links need a live wallet":
      "Везе за састанке захтевају новчаник регистрован на мрежи",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Овај новчаник је сачуван само на овом уређају. Пређите на новчаник регистрован на мрежи да бисте креирали састанке или им се придружили, или се повежите ручно.",
    "Checking the network…": "Провера мреже…",
    "Meetings will be available once the network check finishes.":
      "Састанци ће бити доступни када се провера мреже заврши.",
    "Network not verified": "Мрежа није проверена",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Везе за састанке су онемогућене док се не потврди идентитет мреже. И даље можете да се повежете ручно.",
    "Meeting links are unavailable on this network":
      "Везе за састанке нису доступне на овој мрежи",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Ова мрежа још не подржава Kaigi састанке. И даље можете да се повежете ручно.",
    "Connect manually": "Повежи се ручно",
    "Your name": "Ваше име",
    "Ready to join?": "Спремни сте да се придружите?",
    "Hosted by {name}": "Домаћин: {name}",
    "Starts {time}": "Почетак: {time}",
    "Join now": "Придружи се сада",
    "Meeting details": "Детаљи састанка",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Немате приступ мрежи? Уместо тога, размените пакете за повезивање копирањем и лепљењем.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "За почетак: креирајте пакет понуде, пошаљите га, а затим испод налепите пакет одговора друге особе.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "За придруживање: испод налепите пакет понуде друге особе, затим креирајте пакет одговора и пошаљите га назад.",
    "Setting up your meeting": "Припрема вашег састанка",
    "Creating a secure meeting link on the network…":
      "Креирање безбедне везе за састанак на мрежи…",
    "Sending your reply to the host…": "Слање вашег одговора домаћину…",
    "Connecting to {name}…": "Успостављање везе са особом {name}…",
    "Reconnecting…": "Поновно повезивање…",
    "The connection was lost. Leave the meeting and try again.":
      "Веза је прекинута. Напустите састанак и покушајте поново.",
    "Your meeting is ready": "Ваш састанак је спреман",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Поделите ову везу са гостом. Гост ће се аутоматски повезати док је Kaigi отворен.",
    "Link copied": "Веза је копирана",
    You: "Ви",
    Mute: "Искључи микрофон",
    Unmute: "Укључи микрофон",
    "Stop video": "Искључи видео",
    "Start video": "Укључи видео",
    "End meeting": "Заврши састанак",
    "Call controls": "Контроле позива",
    "You left the meeting.": "Напустили сте састанак.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Креирање састанка није успело, па нема линка за позивање који можете да поделите. И даље можете да се повежете ручно у одељку испод.",
    "Manual offer packet ready below. Send it to the other person.":
      "Испод је спреман пакет понуде за ручно повезивање. Пошаљите га другој особи.",
    Optional: "Опционо",
  },
  "tr-TR": {
    "Meet with anyone": "Dilediğiniz kişiyle görüşün",
    "Start a video call and share the link. Your guest joins with one click.":
      "Görüntülü arama başlatın ve bağlantıyı paylaşın. Misafiriniz tek tıkla katılsın.",
    "New meeting": "Yeni toplantı",
    "Starting meeting…": "Toplantı başlatılıyor…",
    or: "veya",
    "Join with an invite link": "Davet bağlantısıyla katılın",
    "Paste invite link": "Davet bağlantısını yapıştırın",
    Join: "Katıl",
    "Meeting options": "Toplantı seçenekleri",
    "Schedule for later": "Daha sonrası için planla",
    "Meeting links need a live wallet":
      "Toplantı bağlantıları için ağa kayıtlı bir cüzdan gerekir",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Bu cüzdan yalnızca bu cihazda kayıtlı. Toplantı oluşturmak veya toplantılara katılmak için ağa kayıtlı bir cüzdana geçin ya da manuel olarak bağlanın.",
    "Checking the network…": "Ağ kontrol ediliyor…",
    "Meetings will be available once the network check finishes.":
      "Ağ kontrolü tamamlandığında toplantılar kullanılabilir olacak.",
    "Network not verified": "Ağ doğrulanmadı",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Ağın kimliği doğrulanana kadar toplantı bağlantıları devre dışı. Yine de manuel olarak bağlanabilirsiniz.",
    "Meeting links are unavailable on this network":
      "Bu ağda toplantı bağlantıları kullanılamıyor",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Bu ağ henüz Kaigi toplantılarını desteklemiyor. Yine de manuel olarak bağlanabilirsiniz.",
    "Connect manually": "Manuel bağlan",
    "Your name": "Adınız",
    "Ready to join?": "Katılmaya hazır mısınız?",
    "Hosted by {name}": "Toplantı sahibi: {name}",
    "Starts {time}": "Başlangıç: {time}",
    "Join now": "Şimdi katıl",
    "Meeting details": "Toplantı ayrıntıları",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Ağa erişiminiz yok mu? Bunun yerine bağlantı paketlerini kopyalayıp yapıştırarak karşılıklı paylaşın.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Başlatmak için: bir teklif paketi oluşturup gönderin, ardından karşı tarafın yanıt paketini aşağıya yapıştırın.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Katılmak için: karşı tarafın teklif paketini aşağıya yapıştırın, ardından bir yanıt paketi oluşturup geri gönderin.",
    "Setting up your meeting": "Toplantınız hazırlanıyor",
    "Creating a secure meeting link on the network…":
      "Ağda güvenli bir toplantı bağlantısı oluşturuluyor…",
    "Sending your reply to the host…":
      "Yanıtınız toplantı sahibine gönderiliyor…",
    "Connecting to {name}…": "{name} ile bağlantı kuruluyor…",
    "Reconnecting…": "Yeniden bağlanılıyor…",
    "The connection was lost. Leave the meeting and try again.":
      "Bağlantı kesildi. Toplantıdan ayrılıp tekrar deneyin.",
    "Your meeting is ready": "Toplantınız hazır",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Bu bağlantıyı misafirinizle paylaşın. Kaigi açık kaldığı sürece misafiriniz otomatik olarak bağlanır.",
    "Link copied": "Bağlantı kopyalandı",
    You: "Siz",
    Mute: "Mikrofonu kapat",
    Unmute: "Mikrofonu aç",
    "Stop video": "Videoyu durdur",
    "Start video": "Videoyu başlat",
    "End meeting": "Toplantıyı bitir",
    "Call controls": "Arama denetimleri",
    "You left the meeting.": "Toplantıdan ayrıldınız.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Toplantı oluşturulamadığı için paylaşılabilecek bir davet bağlantısı yok. Aşağıdaki bölümden yine de manuel olarak bağlanabilirsiniz.",
    "Manual offer packet ready below. Send it to the other person.":
      "Manuel bağlantı için teklif paketi aşağıda hazır. Karşı tarafa gönderin.",
    Optional: "İsteğe bağlı",
  },
  "uk-UA": {
    "Meet with anyone": "Зустрічайтеся з будь-ким",
    "Start a video call and share the link. Your guest joins with one click.":
      "Почніть відеодзвінок і поділіться посиланням. Ваш гість приєднається одним натисканням.",
    "New meeting": "Нова зустріч",
    "Starting meeting…": "Запуск зустрічі…",
    or: "або",
    "Join with an invite link": "Приєднатися за посиланням-запрошенням",
    "Paste invite link": "Вставте посилання-запрошення",
    Join: "Приєднатися",
    "Meeting options": "Параметри зустрічі",
    "Schedule for later": "Запланувати на потім",
    "Meeting links need a live wallet":
      "Для посилань на зустрічі потрібен гаманець, зареєстрований у мережі",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Цей гаманець збережено лише на цьому пристрої. Перейдіть на гаманець, зареєстрований у мережі, щоб створювати зустрічі чи приєднуватися до них, або підключіться вручну.",
    "Checking the network…": "Перевірка мережі…",
    "Meetings will be available once the network check finishes.":
      "Зустрічі стануть доступними після завершення перевірки мережі.",
    "Network not verified": "Мережу не перевірено",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Посилання на зустрічі вимкнено до підтвердження справжності мережі. Ви й далі можете підключитися вручну.",
    "Meeting links are unavailable on this network":
      "Посилання на зустрічі недоступні в цій мережі",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Ця мережа поки не підтримує зустрічі Kaigi. Ви й далі можете підключитися вручну.",
    "Connect manually": "Підключитися вручну",
    "Your name": "Ваше ім’я",
    "Ready to join?": "Готові приєднатися?",
    "Hosted by {name}": "Організатор: {name}",
    "Starts {time}": "Початок: {time}",
    "Join now": "Приєднатися зараз",
    "Meeting details": "Відомості про зустріч",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Немає доступу до мережі? Натомість обміняйтеся пакетами підключення за допомогою копіювання та вставлення.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Щоб почати: створіть пакет пропозиції, надішліть його, а потім вставте нижче пакет відповіді співрозмовника.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Щоб приєднатися: вставте нижче пакет пропозиції співрозмовника, потім створіть пакет відповіді й надішліть його у відповідь.",
    "Setting up your meeting": "Підготовка зустрічі",
    "Creating a secure meeting link on the network…":
      "Створення захищеного посилання на зустріч у мережі…",
    "Sending your reply to the host…":
      "Надсилання вашої відповіді організатору…",
    "Connecting to {name}…": "Встановлюємо з’єднання з {name}…",
    "Reconnecting…": "Повторне підключення…",
    "The connection was lost. Leave the meeting and try again.":
      "З’єднання втрачено. Вийдіть із зустрічі та спробуйте ще раз.",
    "Your meeting is ready": "Ваша зустріч готова",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Поділіться цим посиланням із гостем. Він підключиться автоматично, поки Kaigi залишається відкритим.",
    "Link copied": "Посилання скопійовано",
    You: "Ви",
    Mute: "Вимкнути мікрофон",
    Unmute: "Увімкнути мікрофон",
    "Stop video": "Вимкнути відео",
    "Start video": "Увімкнути відео",
    "End meeting": "Завершити зустріч",
    "Call controls": "Керування дзвінком",
    "You left the meeting.": "Ви вийшли із зустрічі.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Не вдалося створити зустріч, тому немає посилання для запрошення, яким можна поділитися. Нижче ви все ще можете підключитися вручну.",
    "Manual offer packet ready below. Send it to the other person.":
      "Нижче доступний готовий пакет пропозиції для ручного підключення. Надішліть його співрозмовнику.",
    Optional: "Необов’язково",
  },
  "ur-PK": {
    "Meet with anyone": "کسی سے بھی ملیں",
    "Start a video call and share the link. Your guest joins with one click.":
      "ویڈیو کال شروع کریں اور لنک شیئر کریں۔ آپ کے مہمان ایک کلک سے شامل ہو سکتے ہیں۔",
    "New meeting": "نئی میٹنگ",
    "Starting meeting…": "میٹنگ شروع ہو رہی ہے…",
    or: "یا",
    "Join with an invite link": "دعوتی لنک سے شامل ہوں",
    "Paste invite link": "دعوتی لنک پیسٹ کریں",
    Join: "شامل ہوں",
    "Meeting options": "میٹنگ کے اختیارات",
    "Schedule for later": "بعد کے لیے وقت مقرر کریں",
    "Meeting links need a live wallet":
      "میٹنگ لنکس کے لیے نیٹ ورک پر رجسٹرڈ والیٹ درکار ہے",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "یہ والیٹ صرف اس ڈیوائس پر محفوظ ہے۔ میٹنگ بنانے یا اس میں شامل ہونے کے لیے نیٹ ورک پر رجسٹرڈ والیٹ استعمال کریں، یا دستی طور پر منسلک ہوں۔",
    "Checking the network…": "نیٹ ورک کی جانچ ہو رہی ہے…",
    "Meetings will be available once the network check finishes.":
      "نیٹ ورک کی جانچ مکمل ہونے کے بعد میٹنگز دستیاب ہوں گی۔",
    "Network not verified": "نیٹ ورک کی تصدیق نہیں ہوئی",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "نیٹ ورک کی شناخت کی تصدیق ہونے تک میٹنگ لنکس غیر فعال ہیں۔ آپ اب بھی دستی طور پر منسلک ہو سکتے ہیں۔",
    "Meeting links are unavailable on this network":
      "اس نیٹ ورک پر میٹنگ لنکس دستیاب نہیں ہیں",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "یہ نیٹ ورک ابھی Kaigi میٹنگز کو سپورٹ نہیں کرتا۔ آپ اب بھی دستی طور پر منسلک ہو سکتے ہیں۔",
    "Connect manually": "دستی طور پر منسلک ہوں",
    "Your name": "آپ کا نام",
    "Ready to join?": "شامل ہونے کے لیے تیار ہیں؟",
    "Hosted by {name}": "میزبان: {name}",
    "Starts {time}": "آغاز: {time}",
    "Join now": "ابھی شامل ہوں",
    "Meeting details": "میٹنگ کی تفصیلات",
    "No network access? Exchange connection packets by copy and paste instead.":
      "نیٹ ورک تک رسائی نہیں ہے؟ اس کے بجائے کنکشن پیکٹس کاپی اور پیسٹ کر کے ایک دوسرے کو بھیجیں۔",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "شروع کرنے کے لیے: پیشکش کا پیکٹ بنائیں اور بھیجیں، پھر دوسرے شخص کا جوابی پیکٹ نیچے پیسٹ کریں۔",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "شامل ہونے کے لیے: دوسرے شخص کی پیشکش کا پیکٹ نیچے پیسٹ کریں، پھر جوابی پیکٹ بنائیں اور واپس بھیجیں۔",
    "Setting up your meeting": "آپ کی میٹنگ تیار کی جا رہی ہے",
    "Creating a secure meeting link on the network…":
      "نیٹ ورک پر میٹنگ کا محفوظ لنک بنایا جا رہا ہے…",
    "Sending your reply to the host…": "آپ کا جواب میزبان کو بھیجا جا رہا ہے…",
    "Connecting to {name}…": "{name} سے رابطہ قائم ہو رہا ہے…",
    "Reconnecting…": "دوبارہ رابطہ قائم ہو رہا ہے…",
    "The connection was lost. Leave the meeting and try again.":
      "کنکشن منقطع ہو گیا۔ میٹنگ سے نکلیں اور دوبارہ کوشش کریں۔",
    "Your meeting is ready": "آپ کی میٹنگ تیار ہے",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "یہ لنک اپنے مہمان کے ساتھ شیئر کریں۔ جب تک آپ Kaigi کھلا رکھیں گے، وہ خودکار طور پر منسلک ہو جائیں گے۔",
    "Link copied": "لنک کاپی ہو گیا",
    You: "آپ",
    Mute: "مائیک بند کریں",
    Unmute: "مائیک کھولیں",
    "Stop video": "ویڈیو بند کریں",
    "Start video": "ویڈیو شروع کریں",
    "End meeting": "میٹنگ ختم کریں",
    "Call controls": "کال کنٹرولز",
    "You left the meeting.": "آپ میٹنگ سے نکل گئے ہیں۔",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "میٹنگ نہیں بن سکی، اس لیے شیئر کرنے کے لیے دعوتی لنک موجود نہیں ہے۔ آپ اب بھی نیچے دیے گئے حصے سے دستی طور پر رابطہ قائم کر سکتے ہیں۔",
    "Manual offer packet ready below. Send it to the other person.":
      "دستی کنکشن کی پیشکش کا پیکٹ نیچے تیار ہے۔ اسے دوسرے شخص کو بھیجیں۔",
    Optional: "اختیاری",
  },
  "vi-VN": {
    "Meet with anyone": "Gặp gỡ bất kỳ ai",
    "Start a video call and share the link. Your guest joins with one click.":
      "Bắt đầu cuộc gọi video và chia sẻ liên kết. Khách mời chỉ cần nhấp một lần để tham gia.",
    "New meeting": "Cuộc họp mới",
    "Starting meeting…": "Đang bắt đầu cuộc họp…",
    or: "hoặc",
    "Join with an invite link": "Tham gia bằng liên kết mời",
    "Paste invite link": "Dán liên kết mời",
    Join: "Tham gia",
    "Meeting options": "Tùy chọn cuộc họp",
    "Schedule for later": "Lên lịch cho lúc khác",
    "Meeting links need a live wallet":
      "Liên kết cuộc họp cần ví đã đăng ký trên mạng",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "Ví này chỉ được lưu trên thiết bị này. Hãy chuyển sang ví đã đăng ký trên mạng để tạo hoặc tham gia cuộc họp, hoặc kết nối thủ công.",
    "Checking the network…": "Đang kiểm tra mạng…",
    "Meetings will be available once the network check finishes.":
      "Bạn có thể sử dụng cuộc họp sau khi quá trình kiểm tra mạng hoàn tất.",
    "Network not verified": "Mạng chưa được xác minh",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "Liên kết cuộc họp tạm ngừng hoạt động cho đến khi danh tính mạng được xác minh. Bạn vẫn có thể kết nối thủ công.",
    "Meeting links are unavailable on this network":
      "Liên kết cuộc họp không khả dụng trên mạng này",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "Mạng này chưa hỗ trợ cuộc họp Kaigi. Bạn vẫn có thể kết nối thủ công.",
    "Connect manually": "Kết nối thủ công",
    "Your name": "Tên của bạn",
    "Ready to join?": "Bạn đã sẵn sàng tham gia?",
    "Hosted by {name}": "Người chủ trì: {name}",
    "Starts {time}": "Bắt đầu: {time}",
    "Join now": "Tham gia ngay",
    "Meeting details": "Chi tiết cuộc họp",
    "No network access? Exchange connection packets by copy and paste instead.":
      "Không truy cập được mạng? Thay vào đó, hãy trao đổi các gói kết nối bằng cách sao chép và dán.",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "Để bắt đầu: tạo và gửi gói đề nghị, sau đó dán gói trả lời của người kia vào bên dưới.",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "Để tham gia: dán gói đề nghị của người kia vào bên dưới, sau đó tạo gói trả lời và gửi lại.",
    "Setting up your meeting": "Đang chuẩn bị cuộc họp của bạn",
    "Creating a secure meeting link on the network…":
      "Đang tạo liên kết cuộc họp an toàn trên mạng…",
    "Sending your reply to the host…":
      "Đang gửi phản hồi của bạn đến người chủ trì…",
    "Connecting to {name}…": "Đang kết nối với {name}…",
    "Reconnecting…": "Đang kết nối lại…",
    "The connection was lost. Leave the meeting and try again.":
      "Kết nối đã bị ngắt. Hãy rời cuộc họp và thử lại.",
    "Your meeting is ready": "Cuộc họp của bạn đã sẵn sàng",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "Chia sẻ liên kết này với khách mời. Họ sẽ tự động kết nối khi bạn vẫn mở Kaigi.",
    "Link copied": "Đã sao chép liên kết",
    You: "Bạn",
    Mute: "Tắt micrô",
    Unmute: "Bật micrô",
    "Stop video": "Tắt video",
    "Start video": "Bật video",
    "End meeting": "Kết thúc cuộc họp",
    "Call controls": "Các nút điều khiển cuộc gọi",
    "You left the meeting.": "Bạn đã rời cuộc họp.",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "Không thể tạo cuộc họp nên không có liên kết mời để chia sẻ. Bạn vẫn có thể kết nối thủ công ở phần bên dưới.",
    "Manual offer packet ready below. Send it to the other person.":
      "Gói đề nghị kết nối thủ công đã sẵn sàng bên dưới. Hãy gửi gói này cho người còn lại.",
    Optional: "Không bắt buộc",
  },
  "zh-CN": {
    "Meet with anyone": "与任何人轻松会面",
    "Start a video call and share the link. Your guest joins with one click.":
      "发起视频通话并分享链接，对方一键即可加入。",
    "New meeting": "新建会议",
    "Starting meeting…": "正在启动会议…",
    or: "或",
    "Join with an invite link": "通过邀请链接加入",
    "Paste invite link": "粘贴邀请链接",
    Join: "加入",
    "Meeting options": "会议选项",
    "Schedule for later": "预约会议",
    "Meeting links need a live wallet": "使用会议链接需要已在网络上注册的钱包",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "此钱包仅保存在本设备上。要创建或加入会议，请切换到已在网络上注册的钱包，也可以手动连接。",
    "Checking the network…": "正在检查网络…",
    "Meetings will be available once the network check finishes.":
      "网络检查完成后即可使用会议功能。",
    "Network not verified": "网络尚未验证",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "在网络身份验证通过之前，会议链接暂不可用。您仍可手动连接。",
    "Meeting links are unavailable on this network": "此网络不支持会议链接",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "此网络尚不支持 Kaigi 会议。您仍可手动连接。",
    "Connect manually": "手动连接",
    "Your name": "您的姓名",
    "Ready to join?": "准备好加入了吗？",
    "Hosted by {name}": "主持人：{name}",
    "Starts {time}": "开始时间：{time}",
    "Join now": "立即加入",
    "Meeting details": "会议详情",
    "No network access? Exchange connection packets by copy and paste instead.":
      "无法访问网络？您可以通过复制粘贴来交换连接数据包。",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "发起连接：创建并发送提议数据包，然后将对方的应答数据包粘贴到下方。",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "加入连接：将对方的提议数据包粘贴到下方，然后创建应答数据包并发送给对方。",
    "Setting up your meeting": "正在准备会议",
    "Creating a secure meeting link on the network…":
      "正在网络上创建安全的会议链接…",
    "Sending your reply to the host…": "正在向主持人发送您的回复…",
    "Connecting to {name}…": "正在与 {name} 建立连接…",
    "Reconnecting…": "正在重新连接…",
    "The connection was lost. Leave the meeting and try again.":
      "连接已断开。请退出会议后重试。",
    "Your meeting is ready": "会议已准备就绪",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "将此链接分享给受邀者。保持 Kaigi 开启，对方即可自动连接。",
    "Link copied": "链接已复制",
    You: "您",
    Mute: "静音",
    Unmute: "取消静音",
    "Stop video": "关闭视频",
    "Start video": "开启视频",
    "End meeting": "结束会议",
    "Call controls": "通话控件",
    "You left the meeting.": "您已离开会议。",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "会议创建失败，因此没有可分享的邀请链接。您仍可在下方手动连接。",
    "Manual offer packet ready below. Send it to the other person.":
      "用于手动连接的提议数据包已在下方准备就绪。请发送给对方。",
    Optional: "可选",
  },
  "zh-TW": {
    "Meet with anyone": "與任何人輕鬆見面",
    "Start a video call and share the link. Your guest joins with one click.":
      "發起視訊通話並分享連結，對方只要按一下就能加入。",
    "New meeting": "建立會議",
    "Starting meeting…": "正在啟動會議…",
    or: "或",
    "Join with an invite link": "透過邀請連結加入",
    "Paste invite link": "貼上邀請連結",
    Join: "加入",
    "Meeting options": "會議選項",
    "Schedule for later": "預約會議",
    "Meeting links need a live wallet": "使用會議連結需要已在網路上註冊的錢包",
    "This wallet is saved on this device only. Switch to a live wallet to create or join meetings, or connect manually.":
      "此錢包僅儲存在這部裝置上。若要建立或加入會議，請切換至已在網路上註冊的錢包，也可以手動連線。",
    "Checking the network…": "正在檢查網路…",
    "Meetings will be available once the network check finishes.":
      "網路檢查完成後即可使用會議功能。",
    "Network not verified": "網路尚未驗證",
    "Meeting links are paused until the network identity is verified. You can still connect manually.":
      "在網路身分通過驗證前，會議連結暫時無法使用。您仍可手動連線。",
    "Meeting links are unavailable on this network": "此網路無法使用會議連結",
    "This network does not support Kaigi meetings yet. You can still connect manually.":
      "此網路尚未支援 Kaigi 會議。您仍可手動連線。",
    "Connect manually": "手動連線",
    "Your name": "您的姓名",
    "Ready to join?": "準備好加入了嗎？",
    "Hosted by {name}": "主持人：{name}",
    "Starts {time}": "開始時間：{time}",
    "Join now": "立即加入",
    "Meeting details": "會議詳細資料",
    "No network access? Exchange connection packets by copy and paste instead.":
      "無法存取網路？您可以透過複製貼上來交換連線封包。",
    "To start: create an offer packet, send it, then paste their answer packet below.":
      "發起連線：建立並傳送提議封包，再將對方的回應封包貼到下方。",
    "To join: paste their offer packet below, then create an answer packet and send it back.":
      "加入連線：將對方的提議封包貼到下方，再建立回應封包並傳回給對方。",
    "Setting up your meeting": "正在準備會議",
    "Creating a secure meeting link on the network…":
      "正在網路上建立安全的會議連結…",
    "Sending your reply to the host…": "正在傳送您的回覆給主持人…",
    "Connecting to {name}…": "正在與 {name} 建立連線…",
    "Reconnecting…": "正在重新連線…",
    "The connection was lost. Leave the meeting and try again.":
      "連線已中斷。請離開會議後再試一次。",
    "Your meeting is ready": "會議已準備就緒",
    "Share this link with your guest. They connect automatically while you keep Kaigi open.":
      "將此連結分享給受邀者。只要保持 Kaigi 開啟，對方就會自動連線。",
    "Link copied": "已複製連結",
    You: "您",
    Mute: "靜音",
    Unmute: "取消靜音",
    "Stop video": "關閉視訊",
    "Start video": "開啟視訊",
    "End meeting": "結束會議",
    "Call controls": "通話控制項",
    "You left the meeting.": "您已離開會議。",
    "The meeting could not be created, so there is no invite link to share. You can still connect manually below.":
      "會議建立失敗，因此沒有可分享的邀請連結。您仍可在下方手動連線。",
    "Manual offer packet ready below. Send it to the other person.":
      "手動連線用的提議封包已在下方備妥。請傳送給對方。",
    Optional: "選填",
  },
} satisfies Record<ModernLocale, KaigiUxTable>;

const historicalTable = (locale: "egy-Egyp" | "akk-Xsux"): KaigiUxTable =>
  Object.fromEntries(
    KAIGI_UX_TRANSLATION_KEYS.map((key) => [
      key,
      composeHistoricalTranslation(locale, key),
    ]),
  ) as KaigiUxTable;

export const KAIGI_UX_TRANSLATIONS = {
  ...MODERN_TRANSLATIONS,
  "egy-Egyp": historicalTable("egy-Egyp"),
  "akk-Xsux": historicalTable("akk-Xsux"),
} satisfies Record<Exclude<SupportedLocale, "en-US">, KaigiUxTable>;
