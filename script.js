// ========================================================
// KARYAMITRA COMPLETE DYNAMIC & INTERACTIVE CLIENT ENGINE
// ========================================================

const isCapacitorNative = window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'capacitor:';
const API_BASE = isCapacitorNative ? 'https://karyamitra-preview.netlify.app/api' : '/api';
const entryPageName = window.location.pathname.split('/').pop().toLowerCase();
let redirectStoredUserToHome = false;
if (entryPageName === '' || entryPageName === 'index.html' || entryPageName === 'splash.html') {
  try {
    const storedUser = JSON.parse(localStorage.getItem('karyamitraUser') || 'null');
    redirectStoredUserToHome = Boolean(storedUser && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(storedUser.email || '')));
  } catch (error) {
    redirectStoredUserToHome = false;
  }
  if (redirectStoredUserToHome) window.location.replace('home.html');
}
const translationCache = new Map();
const originalTextByNode = new WeakMap();
let translationObserver = null;
let translationTimer = null;
let translationInProgress = false;
let translationPending = false;
let translationBlockedUntil = Number(localStorage.getItem('karyamitraTranslationBlockedUntil') || 0);

function getAppLanguage() {
  return localStorage.getItem('karyamitraLanguage')
    || getCurrentUser().language
    || 'en-US';
}

function getTranslationLanguage(language = getAppLanguage()) {
  return language.split('-')[0];
}

const voiceResponseTranslations = {
  te: {
    'Opening the platform.': 'ప్లాట్‌ఫారమ్‌ను తెరుస్తున్నాను.',
    'Opening platform.': 'ప్లాట్‌ఫారమ్‌ను తెరుస్తున్నాను.',
    'Opening home.': 'హోమ్‌ను తెరుస్తున్నాను.',
    'Opening homepage.': 'హోమ్ పేజీని తెరుస్తున్నాను.',
    'Opening services.': 'సేవలను తెరుస్తున్నాను.',
    'Opening service page.': 'సేవల పేజీని తెరుస్తున్నాను.',
    'Opening post.': 'పోస్ట్‌ను తెరుస్తున్నాను.',
    'Opening surveys.': 'సేవల పేజీని తెరుస్తున్నాను.',
    'Your human support request was sent.': 'మీ మానవ సహాయ అభ్యర్థన పంపబడింది.',
    'Opening help desk.': 'సహాయ కేంద్రాన్ని తెరుస్తున్నాను.',
    'Opening service.': 'సేవలను తెరుస్తున్నాను.',
    'Opening work.': 'పని పేజీని తెరుస్తున్నాను.',
    'Opening profile.': 'ప్రొఫైల్‌ను తెరుస్తున్నాను.',
    'Opening home page.': 'హోమ్ పేజీని తెరుస్తున్నాను.',
    'Opening community.': 'కమ్యూనిటీని తెరుస్తున్నాను.',
    'Opening login.': 'లాగిన్ పేజీని తెరుస్తున్నాను.',
    'Opening the search bar.': 'సెర్చ్ బార్‌ను తెరుస్తున్నాను.',
    'Opening the posting options.': 'పోస్టింగ్ ఎంపికలను తెరుస్తున్నాను.',
    'Opening location settings.': 'లొకేషన్ సెట్టింగ్‌లను తెరుస్తున్నాను.',
    'Going back.': 'వెనక్కి వెళ్తున్నాను.',
    'Submitting your information.': 'మీ సమాచారాన్ని సమర్పిస్తున్నాను.',
    'Applying now.': 'ఇప్పుడు దరఖాస్తు చేస్తున్నాను.',
    'Opening contact options.': 'సంప్రదింపు ఎంపికలను తెరుస్తున్నాను.',
    'Opening booking options.': 'బుకింగ్ ఎంపికలను తెరుస్తున్నాను.',
    'Using your current location.': 'మీ ప్రస్తుత స్థానాన్ని ఉపయోగిస్తున్నాను.',
    'Opening the reply form.': 'ప్రత్యుత్తరం ఫారమ్‌ను తెరుస్తున్నాను.',
    'Marking this as helpful.': 'ఇది ఉపయోగకరంగా గుర్తిస్తున్నాను.',
    'Showing all categories.': 'అన్ని వర్గాలను చూపిస్తున్నాను.',
    'Updating your availability.': 'మీ అందుబాటును నవీకరిస్తున్నాను.',
    'Signing you out.': 'మీ ఖాతా నుంచి సైన్ అవుట్ చేస్తున్నాను.',
    'Showing the password.': 'పాస్‌వర్డ్‌ను చూపిస్తున్నాను.',
    'Opening account creation.': 'ఖాతా సృష్టి పేజీని తెరుస్తున్నాను.',
    'There is no search bar on this page.': 'ఈ పేజీలో శోధన పెట్టె లేదు.',
    'Open a page with the Post button to create a listing.': 'జాబితాను సృష్టించడానికి పోస్ట్ బటన్ ఉన్న పేజీని తెరవండి.',
    'Added your words to the current field.': 'మీరు చెప్పినదాన్ని ప్రస్తుత ఫీల్డ్‌లో చేర్చాను.',
    'That action is not available on this page.': 'ఈ పేజీలో ఆ చర్య అందుబాటులో లేదు.',
    'Voice recognition is already starting. Please try again.': 'వాయిస్ గుర్తింపు ఇప్పటికే ప్రారంభమవుతోంది. దయచేసి మళ్లీ ప్రయత్నించండి.',
    'I could not start the microphone. Please allow microphone access and try again.': 'మైక్రోఫోన్‌ను ప్రారంభించలేకపోయాను. దయచేసి మైక్రోఫోన్ అనుమతించి మళ్లీ ప్రయత్నించండి.',
    'Your service work profile has been removed.': 'మీ సేవా పని ప్రొఫైల్ తొలగించబడింది.',
    'Booking request sent.': 'బుకింగ్ అభ్యర్థన పంపబడింది.',
    'Your job was marked as fulfilled and archived.': 'మీ ఉద్యోగం పూర్తయినట్లు గుర్తించి ఆర్కైవ్ చేశాను.',
    'Your job listing was deleted.': 'మీ ఉద్యోగ జాబితా తొలగించబడింది.',
    'Your application was submitted.': 'మీ దరఖాస్తు సమర్పించబడింది.',
    'Your community post was deleted.': 'మీ కమ్యూనిటీ పోస్ట్ తొలగించబడింది.',
    'Your reply was posted.': 'మీ ప్రత్యుత్తరం పోస్ట్ చేయబడింది.',
    'Your job post was accepted and published.': 'మీ ఉద్యోగ పోస్ట్ ఆమోదించి ప్రచురించబడింది.',
    'Your service post was accepted and published.': 'మీ సేవా పోస్ట్ ఆమోదించి ప్రచురించబడింది.',
    'Your community post was accepted and published.': 'మీ కమ్యూనిటీ పోస్ట్ ఆమోదించి ప్రచురించబడింది.',
    'Opening account and privacy settings.': 'ఖాతా మరియు గోప్యతా సెట్టింగ్‌లను తెరుస్తున్నాను.',
    'Voice assistant': 'వాయిస్ అసిస్టెంట్',
    'Listening...': 'వింటున్నాను...',
    'Please say a command, such as “find an electrician”.': 'దయచేసి ఒక ఆదేశం చెప్పండి. ఉదాహరణకు, ఎలక్ట్రీషియన్‌ను వెతకండి అని చెప్పండి.',
    'Voice recognition is not supported in this browser.': 'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు.',
    'Microphone permission was denied. Allow access and try again.': 'మైక్రోఫోన్ అనుమతి తిరస్కరించబడింది. అనుమతించి మళ్లీ ప్రయత్నించండి.',
    'I did not hear anything. Please say that again.': 'నాకు ఏమీ వినిపించలేదు. దయచేసి మళ్లీ చెప్పండి.',
    'I did not understand. Please say that again.': 'నాకు అర్థం కాలేదు. దయచేసి మళ్లీ చెప్పండి.',
    'Voice recognition failed. Please check microphone access and try again.': 'వాయిస్ గుర్తింపు విఫలమైంది. మైక్రోఫోన్ అనుమతిని తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
    'Voice responses are now on.': 'వాయిస్ స్పందనలు ఇప్పుడు ఆన్‌లో ఉన్నాయి.',
    'Voice responses are now off.': 'వాయిస్ స్పందనలు ఇప్పుడు ఆఫ్‌లో ఉన్నాయి.',
    'Language updated.': 'భాష నవీకరించబడింది.',
    'No Telugu speech voice is available. Install a Telugu text-to-speech voice in your device settings, then restart your browser.': 'తెలుగు వాయిస్ అందుబాటులో లేదు. మీ పరికర సెట్టింగ్‌లలో తెలుగు టెక్స్ట్-టు-స్పీచ్ వాయిస్‌ను ఇన్‌స్టాల్ చేసి, బ్రౌజర్‌ను మళ్లీ ప్రారంభించండి.',
    'Speech could not be played. Check that voice responses are enabled and that your browser supports this language.': 'వాయిస్ వినిపించలేదు. వాయిస్ స్పందనలు ఆన్‌లో ఉన్నాయో, మీ బ్రౌజర్ ఈ భాషకు మద్దతు ఇస్తుందో తనిఖీ చేయండి.'
  },
  hi: {
    'Opening the platform.': 'प्लेटफ़ॉर्म खोल रहा हूँ।',
    'Opening platform.': 'प्लेटफ़ॉर्म खोल रहा हूँ।',
    'Opening home.': 'होम खोल रहा हूँ।',
    'Opening homepage.': 'होम पेज खोल रहा हूँ।',
    'Opening services.': 'सेवाएँ खोल रहा हूँ।',
    'Opening service page.': 'सेवा पेज खोल रहा हूँ।',
    'Opening post.': 'पोस्ट खोल रहा हूँ।',
    'Opening surveys.': 'सेवा पेज खोल रहा हूँ।',
    'Your human support request was sent.': 'आपका मानव सहायता अनुरोध भेज दिया गया है।',
    'Opening help desk.': 'सहायता केंद्र खोल रहा हूँ।',
    'Opening work.': 'काम का पेज खोल रहा हूँ।',
    'Opening profile.': 'प्रोफ़ाइल खोल रहा हूँ।',
    'Opening home page.': 'होम पेज खोल रहा हूँ।',
    'Opening community.': 'कम्युनिटी खोल रहा हूँ।',
    'Opening login.': 'लॉगिन पेज खोल रहा हूँ।',
    'Opening the search bar.': 'सर्च बार खोल रहा हूँ।',
    'Opening the posting options.': 'पोस्ट करने के विकल्प खोल रहा हूँ।',
    'Opening location settings.': 'लोकेशन सेटिंग्स खोल रहा हूँ।',
    'Going back.': 'वापस जा रहा हूँ।',
    'Submitting your information.': 'आपकी जानकारी जमा कर रहा हूँ।',
    'Applying now.': 'अभी आवेदन कर रहा हूँ।',
    'Opening contact options.': 'संपर्क विकल्प खोल रहा हूँ।',
    'Opening booking options.': 'बुकिंग विकल्प खोल रहा हूँ।',
    'Language updated.': 'भाषा अपडेट हो गई है।'
  },
  ta: {
    'Opening the platform.': 'தளத்தைத் திறக்கிறேன்.',
    'Opening platform.': 'தளத்தைத் திறக்கிறேன்.',
    'Opening home.': 'முகப்பைத் திறக்கிறேன்.',
    'Opening homepage.': 'முகப்புப் பக்கத்தைத் திறக்கிறேன்.',
    'Opening services.': 'சேவைகளைத் திறக்கிறேன்.',
    'Opening post.': 'பதிவைத் திறக்கிறேன்.',
    'Opening surveys.': 'சேவைப் பக்கத்தைத் திறக்கிறேன்.',
    'Opening work.': 'வேலைப் பக்கத்தைத் திறக்கிறேன்.',
    'Opening profile.': 'சுயவிவரத்தைத் திறக்கிறேன்.',
    'Opening community.': 'சமூகத்தைத் திறக்கிறேன்.',
    'Opening home page.': 'முகப்புப் பக்கத்தைத் திறக்கிறேன்.',
    'Opening login.': 'உள்நுழைவு பக்கத்தைத் திறக்கிறேன்.',
    'Opening service page.': 'சேவைப் பக்கத்தைத் திறக்கிறேன்.',
    'Opening the search bar.': 'தேடல் பட்டியைத் திறக்கிறேன்.',
    'Opening the posting options.': 'பதிவு விருப்பங்களைத் திறக்கிறேன்.',
    'Going back.': 'பின்செல்கிறேன்.',
    'Language updated.': 'மொழி புதுப்பிக்கப்பட்டது.'
  },
  kn: {
    'Opening the platform.': 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening platform.': 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening home.': 'ಹೋಮ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening homepage.': 'ಹೋಮ್ ಪುಟ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening services.': 'ಸೇವೆಗಳನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening post.': 'ಪೋಸ್ಟ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening surveys.': 'ಸೇವೆ ಪುಟ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening work.': 'ಕೆಲಸದ ಪುಟ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening profile.': 'ಪ್ರೊಫೈಲ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening community.': 'ಸಮುದಾಯವನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening home page.': 'ಹೋಮ್ ಪುಟ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening login.': 'ಲಾಗಿನ್ ಪುಟ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening service page.': 'ಸೇವೆ ಪುಟ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening the search bar.': 'ಹುಡುಕಾಟ ಪಟ್ಟಿಯನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Opening the posting options.': 'ಪೋಸ್ಟ್ ಆಯ್ಕೆಗಳನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    'Going back.': 'ಹಿಂದಕ್ಕೆ ಹೋಗುತ್ತಿದ್ದೇನೆ.',
    'Language updated.': 'ಭಾಷೆ ನವೀಕರಿಸಲಾಗಿದೆ.'
  }
};

const canonicalActionMessages = {
  homepage: 'Opening homepage.',
  login: 'Opening login.',
  services: 'Opening services.',
  work: 'Opening work.',
  post: 'Opening post.',
  community: 'Opening community.',
  profile: 'Opening profile.',
  platform: 'Opening platform.'
};

const builtInActionTranslations = {
  ur: {
    'Opening home.': 'ہوم کھول رہا ہوں۔',
    'Opening homepage.': 'ہوم پیج کھول رہا ہوں۔',
    'Opening services.': 'سروسز کھول رہا ہوں۔',
    'Opening work.': 'کام کا صفحہ کھول رہا ہوں۔',
    'Opening post.': 'پوسٹ کھول رہا ہوں۔',
    'Opening community.': 'کمیونٹی کھول رہا ہوں۔',
    'Opening profile.': 'پروفائل کھول رہا ہوں۔',
    'Opening platform.': 'پلیٹ فارم کھول رہا ہوں۔',
    'Opening login.': 'لاگ اِن صفحہ کھول رہا ہوں۔',
    'Going back.': 'واپس جا رہا ہوں۔'
  },
  bn: {
    'Opening home.': 'হোম খুলছি।',
    'Opening homepage.': 'হোম পেজ খুলছি।',
    'Opening services.': 'সেবাগুলি খুলছি।',
    'Opening work.': 'কাজের পেজ খুলছি।',
    'Opening post.': 'পোস্ট খুলছি।',
    'Opening community.': 'কমিউনিটি খুলছি।',
    'Opening profile.': 'প্রোফাইল খুলছি।',
    'Opening platform.': 'প্ল্যাটফর্ম খুলছি।',
    'Opening login.': 'লগইন পেজ খুলছি।',
    'Going back.': 'পিছনে যাচ্ছি।'
  },
  mr: {
    'Opening home.': 'होम उघडत आहे.',
    'Opening homepage.': 'होम पेज उघडत आहे.',
    'Opening services.': 'सेवा उघडत आहे.',
    'Opening work.': 'कामाचे पेज उघडत आहे.',
    'Opening post.': 'पोस्ट उघडत आहे.',
    'Opening community.': 'कम्युनिटी उघडत आहे.',
    'Opening profile.': 'प्रोफाइल उघडत आहे.',
    'Opening platform.': 'प्लॅटफॉर्म उघडत आहे.',
    'Opening login.': 'लॉगिन पेज उघडत आहे.',
    'Going back.': 'मागे जात आहे.'
  },
  gu: {
    'Opening home.': 'હોમ ખોલી રહ્યો છું.',
    'Opening homepage.': 'હોમ પેજ ખોલી રહ્યો છું.',
    'Opening services.': 'સેવાઓ ખોલી રહ્યો છું.',
    'Opening work.': 'કામનું પેજ ખોલી રહ્યો છું.',
    'Opening post.': 'પોસ્ટ ખોલી રહ્યો છું.',
    'Opening community.': 'સમુદાય ખોલી રહ્યો છું.',
    'Opening profile.': 'પ્રોફાઇલ ખોલી રહ્યો છું.',
    'Opening platform.': 'પ્લેટફોર્મ ખોલી રહ્યો છું.',
    'Opening login.': 'લૉગિન પેજ ખોલી રહ્યો છું.',
    'Going back.': 'પાછળ જઈ રહ્યો છું.'
  },
  ml: {
    'Opening home.': 'ഹോം തുറക്കുന്നു.',
    'Opening homepage.': 'ഹോം പേജ് തുറക്കുന്നു.',
    'Opening services.': 'സേവനങ്ങൾ തുറക്കുന്നു.',
    'Opening work.': 'ജോലി പേജ് തുറക്കുന്നു.',
    'Opening post.': 'പോസ്റ്റ് തുറക്കുന്നു.',
    'Opening community.': 'കമ്മ്യൂണിറ്റി തുറക്കുന്നു.',
    'Opening profile.': 'പ്രൊഫൈൽ തുറക്കുന്നു.',
    'Opening platform.': 'പ്ലാറ്റ്ഫോം തുറക്കുന്നു.',
    'Opening login.': 'ലോഗിൻ പേജ് തുറക്കുന്നു.',
    'Going back.': 'തിരികെ പോകുന്നു.'
  },
  pa: {
    'Opening home.': 'ਹੋਮ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening homepage.': 'ਹੋਮ ਪੇਜ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening services.': 'ਸੇਵਾਵਾਂ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening work.': 'ਕੰਮ ਦਾ ਪੰਨਾ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening post.': 'ਪੋਸਟ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening community.': 'ਕਮਿਊਨਿਟੀ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening profile.': 'ਪ੍ਰੋਫ਼ਾਈਲ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening platform.': 'ਪਲੇਟਫਾਰਮ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Opening login.': 'ਲੌਗਇਨ ਪੰਨਾ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    'Going back.': 'ਪਿੱਛੇ ਜਾ ਰਿਹਾ ਹਾਂ।'
  },
  ar: {
    'Opening home.': 'أفتح الصفحة الرئيسية.',
    'Opening homepage.': 'أفتح الصفحة الرئيسية.',
    'Opening services.': 'أفتح الخدمات.',
    'Opening work.': 'أفتح صفحة العمل.',
    'Opening post.': 'أفتح المنشور.',
    'Opening community.': 'أفتح المجتمع.',
    'Opening profile.': 'أفتح الملف الشخصي.',
    'Opening platform.': 'أفتح المنصة.',
    'Opening login.': 'أفتح صفحة تسجيل الدخول.',
    'Going back.': 'أعود إلى الصفحة السابقة.'
  },
  es: {
    'Opening home.': 'Abriendo el inicio.',
    'Opening homepage.': 'Abriendo la página de inicio.',
    'Opening services.': 'Abriendo los servicios.',
    'Opening work.': 'Abriendo la página de empleo.',
    'Opening post.': 'Abriendo la publicación.',
    'Opening community.': 'Abriendo la comunidad.',
    'Opening profile.': 'Abriendo el perfil.',
    'Opening platform.': 'Abriendo la plataforma.',
    'Opening login.': 'Abriendo el inicio de sesión.',
    'Going back.': 'Volviendo.'
  },
  fr: {
    'Opening home.': 'Ouverture de l’accueil.',
    'Opening homepage.': 'Ouverture de la page d’accueil.',
    'Opening services.': 'Ouverture des services.',
    'Opening work.': 'Ouverture de la page des emplois.',
    'Opening post.': 'Ouverture de la publication.',
    'Opening community.': 'Ouverture de la communauté.',
    'Opening profile.': 'Ouverture du profil.',
    'Opening platform.': 'Ouverture de la plateforme.',
    'Opening login.': 'Ouverture de la page de connexion.',
    'Going back.': 'Retour à la page précédente.'
  },
  de: {
    'Opening home.': 'Startseite wird geöffnet.',
    'Opening homepage.': 'Startseite wird geöffnet.',
    'Opening services.': 'Dienste werden geöffnet.',
    'Opening work.': 'Arbeitsseite wird geöffnet.',
    'Opening post.': 'Beitrag wird geöffnet.',
    'Opening community.': 'Community wird geöffnet.',
    'Opening profile.': 'Profil wird geöffnet.',
    'Opening platform.': 'Plattform wird geöffnet.',
    'Opening login.': 'Anmeldeseite wird geöffnet.',
    'Going back.': 'Zurück zur vorherigen Seite.'
  },
  pt: {
    'Opening home.': 'Abrindo o início.',
    'Opening homepage.': 'Abrindo a página inicial.',
    'Opening services.': 'Abrindo os serviços.',
    'Opening work.': 'Abrindo a página de trabalho.',
    'Opening post.': 'Abrindo a publicação.',
    'Opening community.': 'Abrindo a comunidade.',
    'Opening profile.': 'Abrindo o perfil.',
    'Opening platform.': 'Abrindo a plataforma.',
    'Opening login.': 'Abrindo a página de login.',
    'Going back.': 'Voltando à página anterior.'
  },
  zh: {
    'Opening home.': '正在打开首页。',
    'Opening homepage.': '正在打开主页。',
    'Opening services.': '正在打开服务。',
    'Opening work.': '正在打开工作页面。',
    'Opening post.': '正在打开帖子。',
    'Opening community.': '正在打开社区。',
    'Opening profile.': '正在打开个人资料。',
    'Opening platform.': '正在打开平台。',
    'Opening login.': '正在打开登录页面。',
    'Going back.': '正在返回上一页。'
  },
  ja: {
    'Opening home.': 'ホームを開きます。',
    'Opening homepage.': 'ホームページを開きます。',
    'Opening services.': 'サービスを開きます。',
    'Opening work.': '仕事のページを開きます。',
    'Opening post.': '投稿を開きます。',
    'Opening community.': 'コミュニティを開きます。',
    'Opening profile.': 'プロフィールを開きます。',
    'Opening platform.': 'プラットフォームを開きます。',
    'Opening login.': 'ログインページを開きます。',
    'Going back.': '前のページに戻ります。'
  },
  ko: {
    'Opening home.': '홈을 엽니다.',
    'Opening homepage.': '홈페이지를 엽니다.',
    'Opening services.': '서비스를 엽니다.',
    'Opening work.': '일자리 페이지를 엽니다.',
    'Opening post.': '게시물을 엽니다.',
    'Opening community.': '커뮤니티를 엽니다.',
    'Opening profile.': '프로필을 엽니다.',
    'Opening platform.': '플랫폼을 엽니다.',
    'Opening login.': '로그인 페이지를 엽니다.',
    'Going back.': '이전 페이지로 돌아갑니다.'
  },
  ru: {
    'Opening home.': 'Открываю главную страницу.',
    'Opening homepage.': 'Открываю главную страницу.',
    'Opening services.': 'Открываю раздел услуг.',
    'Opening work.': 'Открываю страницу работы.',
    'Opening post.': 'Открываю публикацию.',
    'Opening community.': 'Открываю сообщество.',
    'Opening profile.': 'Открываю профиль.',
    'Opening platform.': 'Открываю платформу.',
    'Opening login.': 'Открываю страницу входа.',
    'Going back.': 'Возвращаюсь на предыдущую страницу.'
  }
};

function getLocalizedVoiceMessage(message) {
  const language = getTranslationLanguage();
  return (voiceResponseTranslations[language] || {})[message]
    || (builtInActionTranslations[language] || {})[message]
    || message;
}

function getPageActionMessage(action) {
  return canonicalActionMessages[action] || 'Opening ' + action + '.';
}

function rememberOriginalText(element, attribute) {
  if (!attribute && element.nodeType === Node.TEXT_NODE) {
    if (!originalTextByNode.has(element)) originalTextByNode.set(element, element.textContent);
    return originalTextByNode.get(element);
  }
  const key = attribute
    ? 'original' + attribute.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('')
    : 'originalText';
  if (!element.dataset[key]) element.dataset[key] = attribute ? element.getAttribute(attribute) : element.textContent;
  return element.dataset[key];
}

async function translateText(text, targetLanguage = getTranslationLanguage(), sourceLanguage = 'en') {
  const source = String(text || '').trim();
  if (!source || targetLanguage === sourceLanguage) return source;
  const cacheKey = sourceLanguage + '|' + targetLanguage + '|' + source;
  if (translationCache.has(cacheKey)) return translationCache.get(cacheKey);
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(API_BASE + '/translate?text=' + encodeURIComponent(source) + '&source=' + encodeURIComponent(sourceLanguage) + '&target=' + encodeURIComponent(targetLanguage), { signal: controller.signal });
    clearTimeout(timeout);
    const data = await response.json();
    const translated = data && data.success && data.text;
    if (translated) {
      translationCache.set(cacheKey, translated);
      return translated;
    }
  } catch (error) {
    if (error.name !== 'AbortError') console.warn('Translation unavailable:', error);
  }
  return source;
}

async function translatePage() {
  const targetLanguage = getTranslationLanguage();
  document.documentElement.lang = getAppLanguage();
  if (targetLanguage === 'en') return;
  if (translationInProgress) {
    translationPending = true;
    return;
  }
  translationInProgress = true;
  if (translationObserver) translationObserver.disconnect();
  try {
    const nodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      const value = node.textContent.trim();
      if (!parent || !value || value.length < 2 || /^(SCRIPT|STYLE|OPTION)$/.test(parent.tagName)) continue;
      nodes.push(node);
    }

    const textNodes = nodes.slice(0, 300);
    for (let index = 0; index < textNodes.length; index += 8) {
      await Promise.all(textNodes.slice(index, index + 8).map(async node => {
        const original = rememberOriginalText(node);
        const translated = await translateText(original, targetLanguage);
        if (translated) node.textContent = node.textContent.replace(node.textContent.trim(), translated);
      }));
    }

    const controls = document.querySelectorAll('input[placeholder], textarea[placeholder], [title], [aria-label]');
    for (const control of Array.from(controls).slice(0, 150)) {
      for (const attribute of ['placeholder', 'title', 'aria-label']) {
        if (!control.hasAttribute(attribute)) continue;
        const original = rememberOriginalText(control, attribute);
        control.setAttribute(attribute, await translateText(original, targetLanguage));
      }
    }
  } finally {
    translationInProgress = false;
    if (translationObserver) translationObserver.observe(document.body, { childList: true, subtree: true });
    if (translationPending) {
      translationPending = false;
      clearTimeout(translationTimer);
      translationTimer = setTimeout(() => translatePage(), 150);
    }
  }
}

function setupLanguageSupport() {
  document.documentElement.lang = getAppLanguage();
  const select = document.getElementById('appLanguageSelect');
  if (select) {
    select.value = getAppLanguage();
    select.addEventListener('change', async () => {
      localStorage.setItem('karyamitraLanguage', select.value);
      document.documentElement.lang = select.value;
      const status = document.getElementById('profilePreferencesStatus');
      if (status) status.textContent = 'Saving language preference...';
      const result = await saveProfileUpdates({ language: select.value });
      if (status) status.textContent = result && result.success
        ? 'Language preference saved.'
        : (result && result.error) || 'Language saved on this device, but could not sync to your profile.';
      translatePage();
      announceVoiceAction('Language updated.');
    });
  }
  translatePage();
  translationObserver = new MutationObserver(() => {
    clearTimeout(translationTimer);
    translationTimer = setTimeout(() => translatePage(), 350);
  });
  translationObserver.observe(document.body, { childList: true, subtree: true });
}

// Current session helper
function getCurrentUser() {
  const stored = localStorage.getItem('karyamitraUser');
  if (stored) {
    try { return JSON.parse(stored); } catch (e) { }
  }
  return {};
}

function storeCurrentUser(user) {
  localStorage.setItem('karyamitraUser', JSON.stringify(user));
  localStorage.setItem('karyamitraLanguage', user.language || 'en-US');
  localStorage.setItem('karyamitraVoiceResponses', user.voiceEnabled === true ? 'on' : 'off');
}

function getVoiceResponsesEnabled() {
  const saved = localStorage.getItem('karyamitraVoiceResponses');
  return saved === 'on';
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}

function dialPhoneNumber(phone, contactName) {
  const rawPhone = String(phone || '').trim();
  if (!rawPhone) {
    alert('No contact phone was provided' + (contactName ? ' for ' + contactName : '') + '.');
    return;
  }
  const cleanPhone = (rawPhone.trim().startsWith('+') ? '+' : '') + rawPhone.replace(/\D/g, '');
  if ((cleanPhone.match(/\d/g) || []).length < 7) {
    alert('The contact phone number is not valid.');
    return;
  }
  window.location.href = 'tel:' + cleanPhone;
}

let activeChatRefreshTimer = null;
async function openListingChat(conversation) {
  const user = getCurrentUser();
  if (!user.email) {
    alert('Sign in before sending a direct message.');
    return;
  }
  if (activeChatRefreshTimer) clearInterval(activeChatRefreshTimer);

  const threadQuery = conversation.threadId
    ? 'threadId=' + encodeURIComponent(conversation.threadId)
    : 'listingType=' + encodeURIComponent(conversation.listingType)
      + '&listingId=' + encodeURIComponent(conversation.listingId)
      + '&participantEmail=' + encodeURIComponent(user.email);
  const loadThread = async () => {
    const data = await fetchJson('/messages/thread?' + threadQuery + '&viewerEmail=' + encodeURIComponent(user.email));
    const container = document.getElementById('chatMessages');
    if (!data || !data.success) {
      if (container) container.textContent = (data && data.error) || 'The conversation could not be loaded.';
      return data;
    }
    if (!container) return data;
    container.innerHTML = data.messages.length
      ? data.messages.map(message => `
          <article class="chat-message ${message.senderEmail === user.email.toLowerCase() ? 'chat-message-own' : ''}">
            <strong>${escapeHtml(message.senderName || 'Member')}</strong>
            <p>${escapeHtml(message.text)}</p>
            <small>${escapeHtml(formatActivityTime(message.createdAt))}</small>
          </article>`).join('')
      : '<p class="tool-copy">Start the conversation with a message.</p>';
    container.scrollTop = container.scrollHeight;
    return data;
  };
  showCustomModal('💬 ' + escapeHtml(conversation.listingTitle || 'Direct message'), `
    <div class="chat-dialog">
      <p class="tool-copy">Conversation with ${escapeHtml(conversation.otherPartyName || conversation.ownerName || 'listing owner')}</p>
      <div class="chat-messages" id="chatMessages" aria-live="polite"></div>
      <form class="chat-compose" id="chatComposeForm">
        <textarea id="chatMessageInput" maxlength="5000" aria-label="Message" placeholder="Write a message..." required></textarea>
        <button class="primary-btn" id="sendChatMessageBtn" type="submit">Send</button>
      </form>
    </div>
  `);
  await loadThread();
  const notificationState = await loadNotificationItems();
  updateNotificationBadge(notificationState.unread);
  const form = document.getElementById('chatComposeForm');
  if (form) form.addEventListener('submit', async event => {
    event.preventDefault();
    const input = document.getElementById('chatMessageInput');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    const button = document.getElementById('sendChatMessageBtn');
    if (button) button.disabled = true;
    const payload = {
      listingType: conversation.listingType,
      listingId: conversation.listingId,
      senderEmail: user.email,
      senderName: user.name || 'Member',
      text
    };
    if (conversation.threadId) payload.threadId = conversation.threadId;
    const result = await fetchJson('/messages', { method: 'POST', body: JSON.stringify(payload) });
    if (!result || !result.success) {
      if (button) button.disabled = false;
      alert((result && result.error) || 'Your message could not be sent.');
      return;
    }
    if (!conversation.threadId) conversation.threadId = result.message.threadId;
    input.value = '';
    if (button) button.disabled = false;
    await loadThread();
  });
  activeChatRefreshTimer = setInterval(async () => {
    const modal = document.getElementById('customHistoryModal');
    if (!modal || !modal.classList.contains('open')) {
      clearInterval(activeChatRefreshTimer);
      activeChatRefreshTimer = null;
      return;
    }
    await loadThread();
  }, 4000);
}

function getSupportReadStorageKey(ticketId) {
  return 'karyamitraSupportRead:' + String(ticketId);
}

async function loadMySupportTickets(email) {
  const data = await fetchJson('/support/my-requests?email=' + encodeURIComponent(email));
  if (!data || !data.success) throw new Error((data && data.error) || 'Your support chats could not be loaded.');
  return data.requests || [];
}

function getTicketTranscript(ticket) {
  if (Array.isArray(ticket.chatHistory) && ticket.chatHistory.length) {
    return ticket.chatHistory.filter(entry => entry && entry.text).map(entry => ({
      role: entry.role === 'assistant' ? 'assistant' : 'user',
      text: String(entry.text),
      createdAt: entry.createdAt || ticket.createdAt
    }));
  }
  const issue = String(ticket.issue || '');
  const transcript = [];
  const parts = issue.split(/\n{2,}/);
  parts.forEach(part => {
    const match = part.match(/^(You|Assistant):\s*\n?([\s\S]*)$/i);
    if (match) transcript.push({ role: match[1].toLowerCase() === 'assistant' ? 'assistant' : 'user', text: match[2] });
  });
  return transcript.length ? transcript : (issue ? [{ role: 'user', text: issue }] : []);
}

function renderConversationTranscript(entries) {
  return entries.map(entry => `
    <article class="chat-message ${entry.role === 'user' ? 'chat-message-own' : ''}">
      <strong>${entry.role === 'user' ? 'You' : 'KaryaMitra Assistant'}</strong>
      <p class="chat-prewrap">${escapeHtml(entry.text)}</p>
      ${entry.createdAt ? `<small>${escapeHtml(formatActivityTime(entry.createdAt))}</small>` : ''}
    </article>`).join('');
}

async function openSupportTicketChat(ticketRef) {
  const user = getCurrentUser();
  if (!user.email) {
    alert('Sign in to view your support chats.');
    return;
  }
  let ticket;
  try {
    if (ticketRef && typeof ticketRef === 'object') {
      ticket = ticketRef;
    } else if (/^KM-/i.test(String(ticketRef))) {
      const lookup = await fetchJson('/support/ticket/' + encodeURIComponent(String(ticketRef).trim()));
      if (!lookup || !lookup.success) throw new Error((lookup && lookup.error) || 'That support ticket could not be found.');
      ticket = lookup.ticket;
    } else {
      const tickets = await loadMySupportTickets(user.email);
      ticket = tickets.find(item => String(item.id) === String(ticketRef));
    }
  } catch (error) {
    alert(error.message);
    return;
  }
  if (!ticket) {
    alert('That support chat could not be found.');
    return;
  }
  const latestAgentReply = (ticket.replies || [])
    .filter(reply => reply.senderRole === 'agent')
    .reduce((latest, reply) => Math.max(latest, new Date(reply.createdAt || 0).getTime() || 0), 0);
  localStorage.setItem(getSupportReadStorageKey(ticket.id), String(latestAgentReply));
  const transcript = renderConversationTranscript(getTicketTranscript(ticket));
  const replies = (ticket.replies || []).map(reply => `
    <article class="chat-message ${reply.senderRole === 'user' ? 'chat-message-own' : ''}">
      <strong>${escapeHtml(reply.senderName || (reply.senderRole === 'agent' ? 'Support Agent' : 'You'))}</strong>
      <p class="chat-prewrap">${escapeHtml(reply.message)}</p>
      <small>${escapeHtml(formatActivityTime(reply.createdAt))}</small>
    </article>`).join('');
  showCustomModal('🧑‍💼 Support chat · ' + escapeHtml(ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6))), `
    <div class="support-chat-dialog">
      <div class="support-chat-meta">
        <span class="support-status-chip">${escapeHtml(ticket.status || 'open')}</span>
        <span>${ticket.assignedAgent ? 'Assigned to ' + escapeHtml(ticket.assignedAgent) : 'Waiting for an agent'} · ${escapeHtml(ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6)))}</span>
      </div>
      <div class="chat-messages support-chat-messages">
        ${transcript || '<p class="tool-copy">No chat transcript was saved for this ticket.</p>'}
        ${replies || '<p class="tool-copy">A human agent has been notified. Replies will appear here.</p>'}
      </div>
      <form class="chat-compose" id="supportTicketReplyForm">
        <textarea id="supportTicketReplyInput" maxlength="5000" aria-label="Reply to support" placeholder="Reply to your support agent..." required></textarea>
        <button class="primary-btn" id="sendSupportTicketReplyBtn" type="submit">Send reply</button>
      </form>
    </div>
  `);
  const form = document.getElementById('supportTicketReplyForm');
  if (form) form.addEventListener('submit', async event => {
    event.preventDefault();
    const input = document.getElementById('supportTicketReplyInput');
    const message = input ? input.value.trim() : '';
    if (!message) return;
    const submitButton = document.getElementById('sendSupportTicketReplyBtn');
    if (submitButton) submitButton.disabled = true;
    const result = await fetchJson('/support/requests/' + encodeURIComponent(ticket.id) + '/reply', {
      method: 'POST',
      body: JSON.stringify({ email: user.email, name: user.name || 'Member', message })
    });
    if (!result || !result.success) {
      if (submitButton) submitButton.disabled = false;
      alert((result && result.error) || 'Your reply could not be sent.');
      return;
    }
    await openSupportTicketChat(ticket.id);
  });
  setupNotifications();
}

async function loadHelpHistoryData(email) {
  const [ticketData, helpData] = await Promise.all([
    fetchJson('/support/my-requests?email=' + encodeURIComponent(email)),
    fetchJson('/help/my-logs?email=' + encodeURIComponent(email))
  ]);
  if (!ticketData || !ticketData.success || !helpData || !helpData.success) {
    throw new Error((ticketData && ticketData.error) || (helpData && helpData.error) || 'Help history could not be loaded.');
  }
  const tickets = ticketData.requests || [];
  const helpGroups = new Map();
  (helpData.logs || []).forEach(log => {
    const key = log.chatId || 'legacy-' + log.id;
    const group = helpGroups.get(key) || { type: 'help', chatId: log.chatId || '', logs: [], timestamp: 0 };
    group.logs.push(log);
    group.timestamp = Math.max(group.timestamp, new Date(log.createdAt || 0).getTime() || 0);
    helpGroups.set(key, group);
  });
  const helpChats = Array.from(helpGroups.values()).map(group => ({
    ...group,
    logs: group.logs.sort((left, right) => new Date(left.createdAt || 0) - new Date(right.createdAt || 0))
  }));
  return [
    ...tickets.map(ticket => ({
      type: 'ticket',
      ticket,
      timestamp: new Date(ticket.updatedAt || ticket.createdAt || 0).getTime() || 0
    })),
    ...helpChats
  ].sort((left, right) => right.timestamp - left.timestamp);
}

function renderHelpHistoryEntry(entry, index) {
  if (entry.type === 'ticket') {
    const ticket = entry.ticket;
    const ticketNumber = ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6));
    const latestReply = (ticket.replies || []).slice(-1)[0];
    const unreadAgentReply = (ticket.replies || []).some(reply => {
      if (reply.senderRole !== 'agent') return false;
      const lastReadAt = Number(localStorage.getItem(getSupportReadStorageKey(ticket.id)) || 0);
      return (new Date(reply.createdAt || 0).getTime() || 0) > lastReadAt;
    });
    const previewText = latestReply ? latestReply.message : ((getTicketTranscript(ticket)[0] || {}).text || ticket.issue || 'Support conversation');
    return `<button type="button" class="recent-help-entry ${unreadAgentReply ? 'is-unread' : ''}" data-history-type="ticket" data-ticket-number="${escapeHtml(ticketNumber)}">
      <span class="recent-help-entry-heading"><strong>${escapeHtml(ticketNumber)}</strong><span class="recent-help-status">${escapeHtml(ticket.status || 'open')}</span></span>
      <span class="recent-help-entry-preview">${escapeHtml(String(previewText).slice(0, 140))}</span>
      <small>${ticket.assignedAgent ? 'Agent: ' + escapeHtml(ticket.assignedAgent) : 'Waiting for an agent'} · ${escapeHtml(formatActivityTime(entry.timestamp))}</small>
    </button>`;
  }
  const lastLog = entry.logs[entry.logs.length - 1];
  return `<button type="button" class="recent-help-entry" data-history-type="help" data-history-index="${index}" data-chat-id="${escapeHtml(entry.chatId)}">
    <span class="recent-help-entry-heading"><strong>AI Help Chat</strong><small>${escapeHtml(formatActivityTime(entry.timestamp))}</small></span>
    <span class="recent-help-entry-preview">${escapeHtml(entry.logs[0].question || '')}</span>
    <small>${entry.logs.length} question${entry.logs.length === 1 ? '' : 's'} · ${escapeHtml(String(lastLog.answer || '').slice(0, 100))}</small>
  </button>`;
}

async function openAllHelpChats() {
  const user = getCurrentUser();
  if (!user.email) {
    alert('Sign in to view your help history.');
    return;
  }
  let entries;
  try {
    entries = await loadHelpHistoryData(user.email);
  } catch (error) {
    alert(error.message);
    return;
  }
  const historyList = entries.length
    ? entries.map((entry, index) => renderHelpHistoryEntry(entry, index)).join('')
    : '<p class="tool-copy">No AI help chats or support tickets yet.</p>';
  showCustomModal('💬 All Help Chats', `<div class="past-support-chat-list">${historyList}</div>`);
  document.querySelectorAll('.recent-help-entry').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.historyType === 'ticket') {
      openSupportTicketChat(button.dataset.ticketNumber);
      return;
    }
    const entry = entries[Number(button.dataset.historyIndex)];
    if (entry) openHelpLogChat(entry.logs);
  }));
}

async function openHelpLogChat(logs) {
  const conversation = [...logs].sort((left, right) => new Date(left.createdAt || 0) - new Date(right.createdAt || 0)).flatMap(log => [
    { role: 'user', text: log.question },
    { role: 'assistant', text: log.answer, createdAt: log.createdAt }
  ]);
  showCustomModal('💬 AI Help Chat', `<div class="chat-messages">${renderConversationTranscript(conversation)}</div>`);
}

async function loadRecentHelpHistory() {
  const user = getCurrentUser();
  const list = document.getElementById('recentHelpHistoryList');
  const status = document.getElementById('recentHelpHistoryStatus');
  if (!list) return;
  if (!user.email) {
    list.innerHTML = '<p class="tool-copy">Sign in to see your recent help chats and support tickets.</p>';
    return;
  }
  if (status) status.textContent = 'Loading...';
  let entries;
  try {
    entries = await loadHelpHistoryData(user.email);
  } catch (error) {
    if (status) status.textContent = 'Unable to refresh';
    list.innerHTML = '<p class="tool-copy">Recent help history could not be loaded. Please try again.</p>';
    return;
  }
  const recentEntry = entries[0];
  list.innerHTML = recentEntry
    ? renderHelpHistoryEntry(recentEntry, 0)
    : '<p class="tool-copy">No recent help chats or support tickets yet.</p>';
  if (status) status.textContent = recentEntry ? '' : 'No recent activity';
  list.querySelectorAll('.recent-help-entry').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.historyType === 'ticket') {
      openSupportTicketChat(button.dataset.ticketNumber);
      return;
    }
    const entry = entries[Number(button.dataset.historyIndex)];
    if (entry) openHelpLogChat(entry.logs);
  }));
}

function openHelpAssistantChat() {
  window.location.href = 'help.html';
}

async function initHelpPage() {
  const user = getCurrentUser();
  if (!user.email) {
    window.location.replace('index.html');
    return;
  }
  const messages = document.getElementById('helpPageChatMessages');
  const form = document.getElementById('helpPageChatForm');
  const input = document.getElementById('helpPageInput');
  const sendButton = document.getElementById('helpPageSendBtn');
  const escalateButton = document.getElementById('helpPageEscalateBtn');
  const ticketPanel = document.getElementById('helpTicketPanel');
  const ticketMessages = document.getElementById('helpTicketMessages');
  const ticketReplyForm = document.getElementById('helpTicketReplyForm');
  const ticketReplyInput = document.getElementById('helpTicketReplyInput');
  const ticketCopyButton = document.getElementById('helpTicketCopyBtn');
  const ticketNumberLabel = document.getElementById('helpTicketNumber');
  const ticketNotice = document.getElementById('helpTicketNotice');
  const conversation = [];
  let chatId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  let supportTicket = null;
  let ticketRefreshTimer = null;

  const renderConversation = () => {
    if (!messages) return;
    messages.innerHTML = conversation.length
      ? renderConversationTranscript(conversation.filter(entry => !entry.ticketNumber))
      : '<p class="help-empty-state">Ask a question to start a new conversation with the KaryaMitra Assistant.</p>';
    messages.scrollTop = messages.scrollHeight;
    const hasAnswer = conversation.some(entry => entry.role === 'assistant' && !entry.pending && !entry.ticketNumber);
    if (escalateButton) escalateButton.hidden = !hasAnswer || Boolean(supportTicket);
  };

  const renderTicket = ticket => {
    supportTicket = ticket;
    if (!ticketPanel) return;
    ticketPanel.hidden = false;
    if (ticketNumberLabel) ticketNumberLabel.textContent = ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6));
    if (ticketCopyButton) ticketCopyButton.hidden = false;
    if (ticketNotice) {
      ticketNotice.textContent = 'A human agent has been notified. Reply here to add details or continue the conversation.';
    }
    const transcript = getTicketTranscript(ticket).map(entry => ({
      ...entry,
      senderName: entry.role === 'assistant' ? 'KaryaMitra Assistant' : (user.name || 'You')
    }));
    const transcriptMarkup = transcript.map(entry => `
      <article class="chat-message ${entry.role === 'user' ? 'chat-message-own' : ''}">
        <strong>${escapeHtml(entry.senderName)}</strong>
        <p class="chat-prewrap">${escapeHtml(entry.text)}</p>
        ${entry.createdAt ? `<small>${escapeHtml(formatActivityTime(entry.createdAt))}</small>` : ''}
      </article>`).join('');
    const repliesMarkup = (ticket.replies || []).map(reply => `
      <article class="chat-message ${reply.senderRole === 'user' ? 'chat-message-own' : ''}">
        <strong>${escapeHtml(reply.senderName || (reply.senderRole === 'agent' ? 'Support Agent' : user.name || 'You'))}</strong>
        <p class="chat-prewrap">${escapeHtml(reply.message)}</p>
        <small>${escapeHtml(formatActivityTime(reply.createdAt))}</small>
      </article>`).join('');
    if (ticketMessages) {
      ticketMessages.innerHTML = `
        <div class="support-chat-meta"><span class="support-status-chip">${escapeHtml(ticket.status || 'open')}</span><span>${ticket.assignedAgent ? 'Assigned to ' + escapeHtml(ticket.assignedAgent) : 'Waiting for an agent'}</span></div>
        ${transcriptMarkup || '<p class="tool-copy">No chat transcript was saved.</p>'}
        ${repliesMarkup || '<p class="tool-copy">There are no human-agent replies yet.</p>'}`;
      ticketMessages.scrollTop = ticketMessages.scrollHeight;
    }
    if (form) form.hidden = true;
    if (escalateButton) escalateButton.hidden = true;
  };

  const refreshTicket = async () => {
    if (!supportTicket || !supportTicket.ticketNumber) return;
    const result = await fetchJson('/support/ticket/' + encodeURIComponent(supportTicket.ticketNumber));
    if (result && result.success) renderTicket(result.ticket);
  };

  const openTicket = async ticketNumber => {
    const result = await fetchJson('/support/ticket/' + encodeURIComponent(ticketNumber));
    if (!result || !result.success) {
      const status = document.getElementById('helpPageStatus');
      if (status) status.textContent = (result && result.error) || 'Ticket lookup failed.';
      return;
    }
    renderTicket(result.ticket);
    if (ticketRefreshTimer) clearInterval(ticketRefreshTimer);
    ticketRefreshTimer = setInterval(refreshTicket, 10000);
  };

  const escalateConversation = async () => {
    const transcriptEntries = conversation.filter(entry => !entry.pending && !entry.ticketNumber);
    if (!transcriptEntries.length) return;
    const transcript = transcriptEntries.map(entry => (entry.role === 'user' ? 'You' : 'Assistant') + ':\n' + entry.text).join('\n\n');
    if (transcript.length > 5000) {
      alert('This conversation is too long to escalate as one ticket. Please start a new chat and share the key details.');
      return;
    }
    if (escalateButton) {
      escalateButton.disabled = true;
      escalateButton.textContent = 'Notifying a human agent...';
    }
    const result = await fetchJson('/support/request', {
      method: 'POST',
      body: JSON.stringify({
        issue: transcript,
        chatHistory: transcriptEntries.map(entry => ({ role: entry.role, text: entry.text })),
        email: user.email,
        name: user.name || 'Member',
        language: getAppLanguage()
      })
    });
    if (!result || !result.success) {
      if (escalateButton) {
        escalateButton.disabled = false;
        escalateButton.textContent = '🙋 Not satisfied? Talk to Human Agent';
      }
      alert((result && result.error) || 'Your support request could not be sent.');
      return;
    }
    const ticketNumber = result.ticketNumber || ('KM-' + String(result.requestId).slice(-6));
    if (ticketNotice) ticketNotice.textContent = 'A human agent has been notified. Your ticket number is ' + ticketNumber + '.';
    if (ticketCopyButton) ticketCopyButton.hidden = false;
    await openTicket(ticketNumber);
    announceVoiceAction('A human support agent has been notified.');
    setupNotifications();
    loadRecentHelpHistory();
  };

  if (form) form.addEventListener('submit', async event => {
    event.preventDefault();
    const question = input ? input.value.trim() : '';
    if (!question) return;
    conversation.push({ role: 'user', text: question });
    conversation.push({ role: 'assistant', text: 'Thinking...', pending: true });
    if (input) {
      input.value = '';
      input.disabled = true;
    }
    if (sendButton) sendButton.disabled = true;
    renderConversation();
    let response;
    try {
      const data = await fetchJson('/help', {
        method: 'POST',
        body: JSON.stringify({ question, email: user.email, name: user.name || '', chatId })
      });
      response = data && data.answer
        ? await translateText(data.answer)
        : (data && data.error) || 'I could not answer that just now. You can still talk to a human agent.';
    } catch (error) {
      console.error('Help assistant response failed:', error);
      response = 'I could not answer that just now. You can still talk to a human agent.';
    }
    conversation[conversation.length - 1].text = response;
    conversation[conversation.length - 1].pending = false;
    if (input) {
      input.disabled = false;
      input.focus();
    }
    if (sendButton) sendButton.disabled = false;
    renderConversation();
    announceVoiceAction(response);
    loadRecentHelpHistory();
  });

  if (escalateButton) escalateButton.addEventListener('click', escalateConversation);
  if (ticketCopyButton) ticketCopyButton.addEventListener('click', async () => {
    const value = ticketNumberLabel ? ticketNumberLabel.textContent : '';
    try {
      await navigator.clipboard.writeText(value);
      ticketCopyButton.textContent = 'Copied';
    } catch (error) {
      window.prompt('Copy your ticket number:', value);
    }
  });
  if (ticketReplyForm) ticketReplyForm.addEventListener('submit', async event => {
    event.preventDefault();
    const message = ticketReplyInput ? ticketReplyInput.value.trim() : '';
    if (!supportTicket || !message) return;
    const submitButton = ticketReplyForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    const result = await fetchJson('/support/requests/' + encodeURIComponent(supportTicket.id) + '/reply', {
      method: 'POST',
      body: JSON.stringify({ email: user.email, name: user.name || 'Member', message })
    });
    if (!result || !result.success) {
      if (submitButton) submitButton.disabled = false;
      alert((result && result.error) || 'Your reply could not be sent.');
      return;
    }
    if (ticketReplyInput) ticketReplyInput.value = '';
    if (submitButton) submitButton.disabled = false;
    await refreshTicket();
    loadRecentHelpHistory();
  });

  const ticketNumberInput = document.getElementById('helpTrackTicketInput');
  const trackButton = document.getElementById('helpTrackTicketBtn');
  const trackTicket = () => {
    const value = ticketNumberInput ? ticketNumberInput.value.trim().toUpperCase() : '';
    if (!/^KM-\d{6}$/.test(value)) {
      const status = document.getElementById('helpPageStatus');
      if (status) status.textContent = 'Enter a ticket number like KM-123456.';
      return;
    }
    openTicket(value);
  };
  if (trackButton) trackButton.addEventListener('click', trackTicket);
  if (ticketNumberInput) ticketNumberInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') trackTicket();
  });
  const allChatsButton = document.getElementById('openAllHelpChatsBtn');
  if (allChatsButton) allChatsButton.addEventListener('click', openAllHelpChats);

  const params = new URLSearchParams(window.location.search);
  const ticketParam = params.get('ticket');
  const helpId = params.get('helpId');
  renderConversation();
  if (ticketParam) {
    if (ticketNumberInput) ticketNumberInput.value = ticketParam.toUpperCase();
    await openTicket(ticketParam);
  } else if (helpId) {
    try {
      const history = await loadHelpHistoryData(user.email);
      const entry = history.find(item => item.type === 'help' && (item.chatId === helpId || item.logs.some(log => String(log.id) === helpId)));
      if (entry) {
        chatId = entry.chatId || chatId;
        entry.logs.forEach(log => conversation.push({ role: 'user', text: log.question }, { role: 'assistant', text: log.answer }));
        renderConversation();
      } else {
        const status = document.getElementById('helpPageStatus');
        if (status) status.textContent = 'That help conversation could not be found.';
      }
    } catch (error) {
      const status = document.getElementById('helpPageStatus');
      if (status) status.textContent = error.message;
    }
  }
  window.addEventListener('beforeunload', () => {
    if (ticketRefreshTimer) clearInterval(ticketRefreshTimer);
  });
}

function notificationPreviewText(thread, email) {
  const otherName = thread.otherPartyName || thread.otherPartyEmail || 'a member';
  const title = thread.listingTitle || 'your listing';
  const lastMessage = thread.lastMessage || {};
  if (lastMessage.senderEmail === email) return '💬 You messaged ' + otherName + ' about ' + title;
  const action = lastMessage.senderEmail === thread.ownerEmail ? ' replied to you about ' : ' asked about ';
  return '💬 ' + (lastMessage.senderName || otherName) + action + title;
}

async function loadNotificationItems() {
  const user = getCurrentUser();
  if (!user.email) return { items: [], unread: 0 };
  const [messageData, tickets] = await Promise.all([
    fetchJson('/messages/threads?email=' + encodeURIComponent(user.email)),
    loadMySupportTickets(user.email).catch(() => [])
  ]);
  const email = user.email.toLowerCase();
  const items = (messageData && messageData.success ? messageData.threads : []).map(thread => ({
    type: 'message',
    thread,
    timestamp: new Date(thread.lastMessage && thread.lastMessage.createdAt || 0).getTime() || 0,
    unread: Number(thread.unreadCount) > 0,
    text: notificationPreviewText(thread, email)
  }));
  tickets.forEach(ticket => {
    const replies = ticket.replies || [];
    if (!replies.length) return;
    const latestReply = replies[replies.length - 1];
    const latestAgentTime = replies.filter(reply => reply.senderRole === 'agent')
      .reduce((latest, reply) => Math.max(latest, new Date(reply.createdAt || 0).getTime() || 0), 0);
    const lastReadAt = Number(localStorage.getItem(getSupportReadStorageKey(ticket.id)) || 0);
    const ticketNumber = ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6));
    items.push({
      type: 'support',
      ticket,
      timestamp: new Date(latestReply.createdAt || ticket.updatedAt || 0).getTime() || 0,
      unread: latestAgentTime > lastReadAt,
      ticketNumber,
      text: (latestReply.senderRole === 'agent' ? '🧑‍💼 ' : '💬 ')
        + (latestReply.senderName || 'Support Agent') + ' replied on #' + ticketNumber
    });
  });
  items.sort((left, right) => right.timestamp - left.timestamp);
  const supportUnread = items.filter(item => item.type === 'support' && item.unread).length;
  const messageUnread = messageData && messageData.success
    ? Number(messageData.totalUnread) || 0
    : items.filter(item => item.type === 'message' && item.unread).length;
  return { items, unread: messageUnread + supportUnread };
}

async function openNotificationsModal() {
  const user = getCurrentUser();
  if (!user.email) {
    alert('Sign in to view notifications.');
    return;
  }
  let result;
  try {
    result = await loadNotificationItems();
  } catch (error) {
    alert(error.message);
    return;
  }
  const rows = result.items.length ? result.items.map(item => {
    const targetName = item.type === 'message'
      ? item.thread.listingTitle || 'Direct message'
      : item.ticketNumber;
    return `<button type="button" class="notification-item ${item.unread ? 'is-unread' : ''}"
      data-type="${item.type}" ${item.type === 'message'
        ? 'data-thread-id="' + escapeHtml(item.thread.threadId) + '"'
        : 'data-ticket-id="' + escapeHtml(item.ticket.id) + '"'}>
      <span class="notification-item-dot" aria-hidden="true"></span>
      <span class="notification-item-content"><strong>${escapeHtml(targetName)}</strong><span>${escapeHtml(item.text)}</span><small>${escapeHtml(formatActivityTime(item.timestamp))}</small></span>
    </button>`;
  }).join('') : '<p class="tool-copy">You are all caught up. New messages and support replies will show here.</p>';
  showCustomModal('🔔 Notifications', `<div class="notification-list">${rows}</div>`);
  document.querySelectorAll('.notification-item').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.type === 'message') {
      const thread = result.items.find(item => item.type === 'message' && item.thread.threadId === button.dataset.threadId);
      if (thread) openListingChat({
        threadId: thread.thread.threadId,
        listingType: thread.thread.listingType,
        listingId: thread.thread.listingId,
        listingTitle: thread.thread.listingTitle,
        ownerName: thread.thread.otherPartyName,
        otherPartyName: thread.thread.otherPartyName
      });
    } else {
      openSupportTicketChat(button.dataset.ticketId);
    }
  }));
  updateNotificationBadge(result.unread);
}

function updateNotificationBadge(count) {
  const badge = document.getElementById('notifBadge');
  if (!badge) return;
  const unread = Number(count) || 0;
  badge.textContent = unread > 99 ? '99+' : String(unread);
  badge.hidden = unread === 0;
}

let notificationsRefreshTimer = null;
let notificationsFocusBound = false;
function setupNotifications() {
  const button = document.getElementById('openNotificationsBtn');
  if (!button) return;
  if (!button.dataset.notificationsBound) {
    button.dataset.notificationsBound = 'true';
    button.addEventListener('click', openNotificationsModal);
  }
  const refresh = async () => {
    try {
      const data = await loadNotificationItems();
      updateNotificationBadge(data.unread);
    } catch (error) {
      console.warn('Notifications could not be refreshed:', error);
    }
  };
  refresh();
  if (!notificationsFocusBound) {
    window.addEventListener('focus', refresh);
    notificationsFocusBound = true;
  }
  if (!notificationsRefreshTimer) notificationsRefreshTimer = window.setInterval(refresh, 30000);
}

async function saveProfileUpdates(updates) {
  const user = getCurrentUser();
  if (!user.email) return { success: false, error: 'Sign in to sync profile preferences.' };
  const result = await fetchJson('/user/profile', {
    method: 'PATCH',
    body: JSON.stringify({ email: user.email, ...updates })
  });
  if (result && result.success) {
    localStorage.setItem('karyamitraUser', JSON.stringify(result.user));
    if (Object.prototype.hasOwnProperty.call(updates, 'voiceEnabled')) {
      localStorage.setItem('karyamitraVoiceResponses', result.user.voiceEnabled === true ? 'on' : 'off');
    }
  }
  return result || { success: false, error: 'Profile update could not be saved.' };
}

function getSelectedCity() {
  const location = localStorage.getItem('karyamitraLocation') || '';
  const parts = location.split(',').map(part => part.trim()).filter(Boolean);
  return parts[0] || 'Hyderabad';
}

function withCity(endpoint) {
  const separator = endpoint.includes('?') ? '&' : '?';
  return endpoint + separator + 'city=' + encodeURIComponent(getSelectedCity());
}

// Check if an item belongs to the current user
function isItemOwned(item) {
  const user = getCurrentUser();
  if (!item) return false;
  const normalizePhone = phone => String(phone || '').replace(/[\s()-]/g, '');
  if (item.ownerEmail && user.email && item.ownerEmail.toLowerCase() === user.email.toLowerCase()) return true;
  if (user.phone && [item.ownerPhone, item.phone].some(phone => normalizePhone(phone) === normalizePhone(user.phone))) return true;
  return false;
}

function getCategoryIconSvg(label) {
  const value = String(label || '').toLowerCase();
  if (/lost|found/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="13" cy="13" r="8" fill="#38bdf8"/><path d="m19 19 8 8" stroke="#1e3a8a" stroke-width="4" stroke-linecap="round"/><circle cx="13" cy="13" r="4" fill="none" stroke="#fff" stroke-width="2"/></svg>`;
  }
  if (/notice|community/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path fill="#fb923c" d="M4 13h6l14-7v20l-14-7H4v-6Z"/><path d="m11 20 3 8h5l-4-10M27 11l3-3m-3 13 3 3" fill="none" stroke="#c2410c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (/event/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="7" width="24" height="22" rx="4" fill="#8b5cf6"/><path d="M4 13h24M10 4v6m12-6v6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><path d="M10 18h4m4 0h4m-12 5h4" stroke="#ddd6fe" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  }
  if (/emergency|safety|security/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path fill="#14b8a6" d="M16 3 27 7v8c0 7-4.5 11-11 14C9.5 26 5 22 5 15V7l11-4Z"/><path fill="#fff" d="M14 9h4v5h5v4h-5v5h-4v-5H9v-4h5V9Z"/></svg>`;
  }
  if (/blood/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path fill="#ef4444" d="M16 3C12 9 7 14 7 20a9 9 0 0 0 18 0c0-6-5-11-9-17Z"/><path d="M12 20c0-2 1-4 3-6-1 4 0 6 3 8-2 2-6 1-6-2Z" fill="#fecaca"/></svg>`;
  }
  if (/plumb|water/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path fill="#0ea5e9" d="M16 3C12 9 7 14 7 20a9 9 0 0 0 18 0c0-6-5-11-9-17Z"/><path d="M12 20c0-2 1-4 3-6-1 4 0 6 3 8-2 2-6 1-6-2Z" fill="#e0f2fe"/></svg>`;
  }
  if (/clean/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="m16 2 3.2 9.8L29 15l-9.8 3.2L16 28l-3.2-9.8L3 15l9.8-3.2L16 2Z" fill="#f59e0b"/><path d="m26 20 1.5 4.5L32 26l-4.5 1.5L26 32l-1.5-4.5L20 26l4.5-1.5L26 20Z" fill="#fb7185"/></svg>`;
  }
  if (/pest/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="18" rx="6" ry="9" fill="#84cc16"/><circle cx="16" cy="8" r="4" fill="#65a30d"/><path d="m10 14-5-3m17 3 5-3M10 20l-5 3m17-3 5 3M13 6l-3-3m9 3 3-3" stroke="#3f6212" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (/electric|appliance/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path fill="#facc15" d="M18 2 6 18h8l-1 12 13-18h-9l1-10Z"/><path d="m17 9-5 7h5l-1 7 6-9h-5l1-5Z" fill="#fff" opacity=".8"/></svg>`;
  }
  if (/delivery|driver/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path fill="#38bdf8" d="M3 8h16v15H3zM19 13h6l4 5v5h-10z"/><circle cx="9" cy="24" r="3" fill="#1e293b"/><circle cx="24" cy="24" r="3" fill="#1e293b"/><path d="M21 15h3l3 4h-6z" fill="#e0f2fe"/></svg>`;
  }
  if (/pack|box|packaging/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path fill="#f97316" d="m16 3 13 7v13l-13 7-13-7V10l13-7Z"/><path d="m4 10 12 7 12-7M16 17v12M11 6l13 7" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  }
  if (/restaurant/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 19a11 11 0 0 1 22 0H5Z" fill="#fb923c"/><path d="M4 22h24v4H4z" fill="#ea580c"/><path d="M16 5v5m-6-4v4m12-4v4" stroke="#fef3c7" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (/paint/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M6 4h20v10H6z" rx="2" fill="#a78bfa"/><path d="M16 14v5a4 4 0 0 1-4 4h-2v5" fill="none" stroke="#7c3aed" stroke-width="3" stroke-linecap="round"/><path d="M9 7h4m3 0h3m-6 4h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (/garden/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M27 5C13 5 6 11 6 20c0 4 3 7 7 7 9 0 14-8 14-22Z" fill="#22c55e"/><path d="M5 28 21 11" stroke="#166534" stroke-width="2.5" stroke-linecap="round"/><path d="M15 17c0 3 2 5 5 5" fill="none" stroke="#bbf7d0" stroke-width="2"/></svg>`;
  }
  if (/carpent|repair/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="m20 4 8 8-4 4-8-8 4-4ZM5 22l13-13 5 5L10 27H5v-5Z" fill="#f97316"/><path d="m19 5 6 6M7 23l3 3" stroke="#fff7ed" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (/helper|job|work|part-time/.test(value)) {
    return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="9" width="26" height="19" rx="4" fill="#6366f1"/><path d="M11 9V6a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v3m-18 7h26m-16-2v5h6v-5" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  return `<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#8b5cf6"/><path d="M9 17c0-3 2-5 5-5s5 2 5 5M21 13c2 0 3 2 3 4M8 23c1-3 3-4 6-4s5 1 6 4m1-5c2 0 3 1 4 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function hydrateCategoryIcons(root) {
  (root || document).querySelectorAll('[data-category-icon]').forEach(element => {
    element.innerHTML = getCategoryIconSvg(element.dataset.categoryIcon);
  });
}

function setupCompactSuggestionChips() {
  const container = document.querySelector('.search-suggestions');
  if (!container) return;
  const chips = Array.from(container.querySelectorAll('.suggestion-chip'));
  const toggle = document.getElementById('toggleSuggestionChipsBtn');
  if (!toggle) return;
  let expanded = false;
  const update = () => {
    chips.forEach((chip, index) => {
      chip.hidden = !expanded && index >= 3;
    });
    toggle.hidden = chips.length <= 3;
    toggle.textContent = expanded ? 'Show Less ↑' : 'View All →';
    toggle.setAttribute('aria-expanded', String(expanded));
  };
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    update();
  });
  update();
}

function setupCategoryFilterBar(containerId, toggleId, inputId, search) {
  const container = document.getElementById(containerId);
  const toggle = document.getElementById(toggleId);
  const input = document.getElementById(inputId);
  if (!container || !toggle) return;
  const chips = Array.from(container.querySelectorAll('[data-filter-value]'));
  const clearButton = document.getElementById(containerId === 'workCategoryFilters' ? 'clearWorkSearchBtn' : 'clearCommunitySearchBtn');
  const clearSelection = () => chips.forEach(chip => {
    chip.classList.remove('is-active');
    chip.setAttribute('aria-pressed', 'false');
  });
  let expanded = false;
  const update = () => {
    chips.forEach((chip, index) => {
      chip.hidden = !expanded && index >= 3;
    });
    container.classList.toggle('is-expanded', expanded);
    toggle.hidden = chips.length <= 3;
    toggle.textContent = expanded ? 'Show Less ↑' : 'View All →';
    toggle.setAttribute('aria-expanded', String(expanded));
  };
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    update();
  });
  chips.forEach(chip => chip.addEventListener('click', () => {
    const wasActive = chip.classList.contains('is-active');
    chips.forEach(item => {
      item.classList.remove('is-active');
      item.setAttribute('aria-pressed', 'false');
    });
    if (wasActive) {
      if (input) input.value = '';
      search('');
      return;
    }
    chip.classList.add('is-active');
    chip.setAttribute('aria-pressed', 'true');
    const value = chip.dataset.filterValue || '';
    if (input) input.value = value;
    search(value);
  }));
  if (input) input.addEventListener('input', () => {
    clearSelection();
  });
  if (clearButton) clearButton.addEventListener('click', clearSelection);
  update();
}

let showAllCategories = false;

// API Fetch helper
async function fetchJson(endpoint, options = {}) {
  try {
    const res = await fetch(API_BASE + endpoint, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      cache: 'no-store'
    });
    return await res.json();
  } catch (err) {
    console.error('API Error (' + endpoint + '):', err);
    return null;
  }
}

// ========================================================
// INITIALIZATION
// ========================================================
document.addEventListener('DOMContentLoaded', () => {
  if (redirectStoredUserToHome) return;
  if (!isCapacitorNative && 'serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Offline app shell unavailable:', error));
  }
  setupLanguageSupport();
  setupActionVoiceFeedback();
  setupUserHeader();
  setupLocationManager();
  setupInteractivePostModal();
  setupLiveSearch();
  hydrateCategoryIcons();
  setupCompactSuggestionChips();
  setupCategoryFilterBar('workCategoryFilters', 'toggleWorkFiltersBtn', 'workSearchInput', triggerWorkSearch);
  setupCategoryFilterBar('communityCategoryFilters', 'toggleCommunityFiltersBtn', 'communitySearchInput', triggerCommunitySearch);
  setupNotifications();
  const pendingVoiceAnnouncement = sessionStorage.getItem('karyamitraPendingVoiceAnnouncement');
  if (pendingVoiceAnnouncement) {
    sessionStorage.removeItem('karyamitraPendingVoiceAnnouncement');
    announceVoiceAction(pendingVoiceAnnouncement);
  } else {
    const voiceNotice = sessionStorage.getItem('karyamitraVoiceNotice');
    if (voiceNotice) {
      sessionStorage.removeItem('karyamitraVoiceNotice');
    }
  }
  setupHelpSupport();

  // Page-specific initialization
  if (document.getElementById('authForm')) initAuthPage();
  if (document.getElementById('homeJobsGrid')) initHomePage();
  if (document.getElementById('categoriesGrid') || document.getElementById('servicesListGrid')) initServicesPage();
  if (document.getElementById('workJobsGrid')) initWorkPage();
  if (document.getElementById('communityFeedList')) initCommunityPage();
  if (document.getElementById('profileName')) initProfilePage();
  if (document.getElementById('helpChatPage')) initHelpPage();
  if (document.getElementById('statsTotalUsers')) loadPlatformStats();
  startVisibleFeedRefresh();
});

async function loadPlatformStats() {
  const data = await fetchJson('/stats');
  if (!data || !data.success) return;
  document.getElementById('statsTotalUsers').textContent = data.totalUsers;
  document.getElementById('statsActiveJobs').textContent = data.activeJobs;
  document.getElementById('statsActiveServices').textContent = data.activeServices;
  document.getElementById('statsTotalPosts').textContent = data.totalPosts;
  document.getElementById('statsAverageRating').textContent = data.avgRating === null
    ? '—'
    : Number(data.avgRating).toFixed(1) + '★';
}

function startVisibleFeedRefresh() {
  const hasHomeFeed = Boolean(document.getElementById('homeJobsGrid'));
  const hasServicesFeed = Boolean(document.getElementById('servicesListGrid'));
  const hasWorkFeed = Boolean(document.getElementById('workJobsGrid'));
  const hasCommunityFeed = Boolean(document.getElementById('communityFeedList'));
  if (!hasHomeFeed && !hasServicesFeed && !hasWorkFeed && !hasCommunityFeed) return;

  const refresh = () => {
    if (document.hidden) return;
    if (hasHomeFeed) {
      const query = document.getElementById('globalSearchInput')?.value.trim();
      if (query) triggerHomeSearch(query);
      else initHomePage();
    }
    if (hasServicesFeed) {
      const query = document.getElementById('serviceSearchInput')?.value.trim();
      if (query) triggerServiceSearch(query);
      else initServicesPage();
    }
    if (hasWorkFeed) {
      const query = document.getElementById('workSearchInput')?.value.trim();
      if (query) triggerWorkSearch(query);
      else initWorkPage();
    }
    if (hasCommunityFeed) {
      const query = document.getElementById('communitySearchInput')?.value.trim();
      if (query) triggerCommunitySearch(query);
      else initCommunityPage();
    }
  };
  window.setInterval(refresh, 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
}

function setupActionVoiceFeedback() {
  const pageNames = {
    'home.html': 'homepage',
    'services.html': 'services',
    'work.html': 'work',
    'community.html': 'community',
    'profile.html': 'profile',
    'details.html': 'platform',
    'index.html': 'login'
  };

  function getPageActionFromHref(href) {
    const destination = new URL(href, window.location.href);
    if (destination.origin !== window.location.origin) return '';
    const filename = decodeURIComponent(destination.pathname.split('/').pop() || 'index.html').toLowerCase();
    return pageNames[filename] || filename.replace(/\.html$/, '').replace(/[-_]+/g, ' ').trim() || 'page';
  }

  function getControlAnnouncement(control) {
    if (control.id === 'openPostSheetBtn') return 'Opening the posting options.';
    if (control.id === 'openLocationModalBtn') return 'Opening location settings.';

    const postTypeMessages = {
      selectJobTypeBtn: 'Opening the job posting form.',
      selectServiceTypeBtn: 'Opening the service posting form.',
      selectCommunityTypeBtn: 'Opening the community posting form.'
    };
    if (postTypeMessages[control.id]) return postTypeMessages[control.id];

    const labelElement = control.querySelector('h3');
    const label = (control.getAttribute('aria-label') || control.title || (labelElement && labelElement.textContent) || control.textContent || '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!label) return '';
    if (control.id === 'toggleCategoriesBtn') return 'Showing all service categories.';
    if (/^(close|✕)$/i.test(label)) return 'Closing the dialog.';
    if (/^clear\b/i.test(label)) return 'Clearing the search.';
    if (control.matches('.category-card')) return 'Filtering services by ' + label + '.';
    if (control.matches('.action-card')) return 'Opening ' + label.toLowerCase() + '.';
    if (control.tagName === 'BUTTON' && control.type === 'submit') return 'Submitting ' + label.toLowerCase() + '.';
    return 'Selecting ' + label.toLowerCase() + '.';
  }

  document.addEventListener('click', event => {
    const clickedElement = event.target instanceof Element ? event.target : null;
    if (!clickedElement) return;
    const link = clickedElement.closest('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || /^(https?:|mailto:|tel:)/i.test(href)
      || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    let action;
    try {
      action = getPageActionFromHref(href);
    } catch (error) {
      console.warn('Could not determine navigation announcement:', error);
      return;
    }
    if (!action) return;
    event.preventDefault();
    announceAndNavigate(getPageActionMessage(action), href);
    return;

  }, true);

  document.addEventListener('click', event => {
    const clickedElement = event.target instanceof Element ? event.target : null;
    if (!clickedElement) return;
    const control = clickedElement.closest('button, [role="button"], .post-type-card, .category-card, .action-card, #openLocationModalBtn');
    if (!control || control.id === 'voiceResponseToggle') return;
    if (control.classList.contains('voice-btn')) return;
    const message = getControlAnnouncement(control);
    if (message) announceVoiceAction(message);
  }, true);
}

// Setup Topbar User Greeting & Avatar
function setupUserHeader() {
  const user = getCurrentUser();
  const avatarBtn = document.getElementById('userAvatarBtn');
  const greeting = document.getElementById('homeGreeting');
  
  const initial = user.name ? user.name.trim().charAt(0).toUpperCase() : 'M';
  const initialNode = avatarBtn && avatarBtn.querySelector('.avatar-initial');
  if (initialNode) initialNode.textContent = initial;
  else if (avatarBtn) avatarBtn.textContent = initial;
  if (greeting) {
    const hours = new Date().getHours();
    const timeOfDay = hours < 12 ? 'Good morning' : hours < 17 ? 'Good afternoon' : 'Good evening';
    greeting.textContent = timeOfDay + ', ' + user.name + '!';
  }
}

// ========================================================
// AUTH & LOGIN PAGE ENGINE (index.html)
// ========================================================
function initAuthPage() {
  const authForm = document.getElementById('authForm');
  const tabs = document.querySelectorAll('.tab');
  const authHeading = document.getElementById('authHeading');
  const authDesc = document.getElementById('authSectionDescription');
  const authExtraFields = document.getElementById('authExtraFields');
  const confirmPasswordGroup = document.getElementById('confirmPasswordGroup');
  const submitBtn = document.getElementById('submitAuthBtn');
  const togglePassBtn = document.getElementById('togglePasswordBtn');
  const toggleConfirmPassBtn = document.getElementById('toggleConfirmPasswordBtn');
  const passInput = document.getElementById('password');
  const confirmPassInput = document.getElementById('confirmPassword');
  const captchaCode = document.getElementById('captchaCode');
  const captchaInput = document.getElementById('captchaInput');
  const captchaChallengeId = document.getElementById('captchaChallengeId');
  const refreshCaptchaBtn = document.getElementById('refreshCaptchaBtn');
  const authStatus = document.getElementById('authStatus');
  const forgotPasswordControl = document.getElementById('forgotPasswordControl');
  const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');

  function showAuthStatus(message) {
    if (!authStatus) return;
    authStatus.textContent = 'KaryaMitra: ' + message;
    authStatus.classList.add('visible');
  }

  function clearAuthStatus() {
    if (!authStatus) return;
    authStatus.textContent = '';
    authStatus.classList.remove('visible');
  }

  async function loadCaptchaChallenge() {
    if (refreshCaptchaBtn) refreshCaptchaBtn.disabled = true;
    try {
      const data = await fetchJson('/login-challenge');
      if (!data || !data.success) {
        if (captchaCode) captchaCode.textContent = 'RETRY';
        if (captchaChallengeId) captchaChallengeId.value = '';
        if (captchaInput) captchaInput.value = '';
        showAuthStatus('The service is temporarily unavailable. Please try again later.');
        return;
      }
      clearAuthStatus();
      if (captchaCode) captchaCode.textContent = data.code;
      if (captchaChallengeId) captchaChallengeId.value = data.challengeId;
      if (captchaInput) {
        captchaInput.value = '';
        captchaInput.focus();
      }
    } finally {
      if (refreshCaptchaBtn) refreshCaptchaBtn.disabled = false;
    }
  }

  loadCaptchaChallenge();
  if (refreshCaptchaBtn) refreshCaptchaBtn.addEventListener('click', loadCaptchaChallenge);

  let currentTab = 'login';

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentTab = tab.getAttribute('data-tab');

      if (currentTab === 'login') {
        if (authHeading) authHeading.textContent = 'Welcome Back! 👋';
        if (authDesc) authDesc.textContent = 'Sign in to explore services, work opportunities, and your local community.';
        if (authExtraFields) authExtraFields.classList.add('hidden');
        if (confirmPasswordGroup) confirmPasswordGroup.classList.add('hidden');
        if (forgotPasswordControl) forgotPasswordControl.classList.remove('hidden');
        if (submitBtn) submitBtn.textContent = 'Login to KaryaMitra';
      } else {
        if (authHeading) authHeading.textContent = 'Create Account ✨';
        if (authDesc) authDesc.textContent = 'Join KaryaMitra to find verified services, flexible jobs, and neighborhood help.';
        if (authExtraFields) authExtraFields.classList.remove('hidden');
        if (confirmPasswordGroup) confirmPasswordGroup.classList.remove('hidden');
        if (forgotPasswordControl) forgotPasswordControl.classList.add('hidden');
        if (submitBtn) submitBtn.textContent = 'Create My Account';
      }
    });
  });

  if (forgotPasswordBtn) forgotPasswordBtn.addEventListener('click', () => {
    const emailInput = document.getElementById('email');
    openEmailOtpDialog({
      purpose: 'reset',
      title: 'Reset your password',
      email: emailInput ? emailInput.value.trim() : '',
      resetPassword: true,
      onSuccess: email => {
        if (emailInput) emailInput.value = email;
        if (passInput) passInput.value = '';
        showAuthStatus('Password reset. Sign in with your new password.');
      }
    });
  });

  if (togglePassBtn && passInput) {
    togglePassBtn.addEventListener('click', () => {
      const type = passInput.getAttribute('type') === 'password' ? 'text' : 'password';
      passInput.setAttribute('type', type);
      togglePassBtn.textContent = type === 'password' ? '👁️' : '🙈';
    });
  }

  if (toggleConfirmPassBtn && confirmPassInput) {
    toggleConfirmPassBtn.addEventListener('click', () => {
      const type = confirmPassInput.getAttribute('type') === 'password' ? 'text' : 'password';
      confirmPassInput.setAttribute('type', type);
      toggleConfirmPassBtn.textContent = type === 'password' ? '👁️' : '🙈';
    });
  }

  ['googleLoginBtn', 'appleLoginBtn', 'whatsappLoginBtn'].forEach(btnId => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.addEventListener('click', () => {
        alert('This sign-in method is not configured yet. Please use email and password.');
      });
    }
  });

  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthStatus();

      const challengeAnswer = captchaInput ? captchaInput.value.trim().toUpperCase() : '';
      if (!captchaChallengeId?.value || !challengeAnswer) {
        showAuthStatus('Please enter the security code shown above.');
        return;
      }

      const email = document.getElementById('email').value.trim();
      const password = passInput.value.trim();

      if (password.length < 6) {
        showAuthStatus('Password must be at least 6 characters.');
        return;
      }

      if (currentTab === 'create') {
        const fullName = document.getElementById('fullName').value.trim();
        const confirmPass = confirmPassInput ? confirmPassInput.value.trim() : '';

        if (!fullName) {
          showAuthStatus('Please enter your full name.');
          return;
        }

        if (password !== confirmPass) {
          showAuthStatus('Passwords do not match. Please re-enter.');
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Creating Account...';

        const res = await fetchJson('/register', {
          method: 'POST',
          body: JSON.stringify({ email, password, name: fullName, challengeId: captchaChallengeId.value, challengeAnswer })
        });

        submitBtn.disabled = false;
        submitBtn.textContent = 'Create My Account';

        if (res && res.success) {
          storeCurrentUser(res.user || {
            name: fullName,
            email: email,
            phone: '',
            location: '',
            language: 'en-US',
            voiceEnabled: false
          });
          window.location.href = 'details.html';
        } else {
          const errorMessage = (res && res.error) || 'Registration failed. Please try again.';
          if (/security code|captcha|challenge/i.test(errorMessage)) {
            await loadCaptchaChallenge();
            showAuthStatus('That security code expired. A new code is ready; please enter it and try again.');
          } else if (!res) {
            showAuthStatus('The service is temporarily unavailable. Please try again later.');
          } else {
            showAuthStatus(errorMessage);
          }
        }
      } else {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Logging In...';

        const res = await fetchJson('/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, challengeId: captchaChallengeId.value, challengeAnswer })
        });

        submitBtn.disabled = false;
        submitBtn.textContent = 'Login to KaryaMitra';

        if (res && res.success) {
          storeCurrentUser({
            name: (res.user && res.user.name) || '',
            email: (res.user && res.user.email) || email,
            phone: (res.user && res.user.phone) || '',
            location: (res.user && res.user.location) || '',
            language: (res.user && res.user.language) || 'en-US',
            voiceEnabled: Boolean(res.user && res.user.voiceEnabled === true)
          });
          window.location.href = 'details.html';
        } else {
          const errorMessage = (res && res.error) || 'Login failed. Please check your details and try again.';
          if (/security code|captcha|challenge/i.test(errorMessage)) {
            await loadCaptchaChallenge();
            showAuthStatus('That security code expired. A new code is ready; please enter it and try again.');
          } else if (!res) {
            showAuthStatus('The service is temporarily unavailable. Please try again later.');
          } else {
            showAuthStatus(errorMessage);
          }
        }
      }
    });
  }

}

// ========================================================
// LOCATION MANAGER (LIVE GPS + MANUAL SELECTOR)
// ========================================================
function setupLocationManager() {
  const openModalBtn = document.getElementById('openLocationModalBtn');
  const modal = document.getElementById('locationModal');
  const closeModalBtn = document.getElementById('closeLocationModalBtn');
  const useGpsBtn = document.getElementById('useGpsBtn');
  const customCityInput = document.getElementById('customCityInput');
  const saveCustomLocBtn = document.getElementById('saveCustomLocBtn');
  const subtext = document.getElementById('homeSubtext');
  const statusPill = document.getElementById('locStatusPill');

  const savedLoc = localStorage.getItem('karyamitraLocation') || 'Hyderabad, Telangana';
  if (subtext) subtext.textContent = savedLoc;
  if (statusPill) statusPill.textContent = localStorage.getItem('karyamitraLocType') || 'LIVE';

  if (!openModalBtn || !modal) return;

  openModalBtn.addEventListener('click', () => modal.classList.add('open'));
  if (closeModalBtn) closeModalBtn.addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  if (useGpsBtn) {
    useGpsBtn.addEventListener('click', () => {
      useGpsBtn.innerHTML = '🛰️ Detecting location...';
      useGpsBtn.disabled = true;

      if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser.');
        useGpsBtn.innerHTML = '🛰️ Detect My Live GPS Location';
        useGpsBtn.disabled = false;
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          
          try {
            const res = await fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lon + '&zoom=14&addressdetails=1');
            const data = await res.json();
            
            const area = data.address.suburb || data.address.neighbourhood || data.address.residential || data.address.city_district || data.address.city || 'Local Area';
            const city = data.address.city || data.address.state_district || data.address.state || 'Live Location';
            const locationStr = area + ', ' + city;

            setLocation(locationStr, 'GPS');
            modal.classList.remove('open');
          } catch (e) {
            setLocation('Live GPS (' + lat.toFixed(2) + ', ' + lon.toFixed(2) + ')', 'GPS');
            modal.classList.remove('open');
          } finally {
            useGpsBtn.innerHTML = '🛰️ Detect My Live GPS Location';
            useGpsBtn.disabled = false;
          }
        },
        (error) => {
          alert('Location permission denied or unavailable. Please pick a city from the list below.');
          useGpsBtn.innerHTML = '🛰️ Detect My Live GPS Location';
          useGpsBtn.disabled = false;
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }

  document.querySelectorAll('.city-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const city = chip.getAttribute('data-city');
      setLocation(city, 'CITY');
      modal.classList.remove('open');
    });
  });

  if (saveCustomLocBtn && customCityInput) {
    saveCustomLocBtn.addEventListener('click', () => {
      const val = customCityInput.value.trim();
      if (val) {
        setLocation(val, 'MANUAL');
        modal.classList.remove('open');
        customCityInput.value = '';
      }
    });
  }

  function setLocation(loc, type) {
    localStorage.setItem('karyamitraLocation', loc);
    localStorage.setItem('karyamitraLocType', type);
    if (subtext) subtext.textContent = loc;
    if (statusPill) statusPill.textContent = type;
    
    const profLoc = document.getElementById('profileLoc');
    if (profLoc) profLoc.textContent = '📍 ' + loc;

    const user = getCurrentUser();
    if (user.email) {
      fetchJson('/user/profile', {
        method: 'PATCH',
        body: JSON.stringify({ email: user.email, location: loc })
      }).then(res => {
        if (res && res.success) localStorage.setItem('karyamitraUser', JSON.stringify(res.user));
      });
    }
    if (document.getElementById('homeJobsGrid') || document.getElementById('servicesListGrid') || document.getElementById('workJobsGrid') || document.getElementById('communityFeedList')) {
      window.location.reload();
    }
  }
}

// ========================================================
// LIVE SEARCH ENGINE (ACROSS ALL PAGES)
// ========================================================
function setupLiveSearch() {
  document.querySelectorAll('.suggestion-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const query = chip.getAttribute('data-search');
      if (window.location.pathname.includes('services')) {
        const input = document.getElementById('serviceSearchInput');
        if (input) { input.value = query; triggerServiceSearch(query); }
      } else if (window.location.pathname.includes('work')) {
        const input = document.getElementById('workSearchInput');
        if (input) { input.value = query; triggerWorkSearch(query); }
      } else {
        window.location.href = 'services.html?q=' + encodeURIComponent(query);
      }
    });
  });

  const urlParams = new URLSearchParams(window.location.search);
  const qParam = urlParams.get('q');
  if (qParam) {
    if (document.getElementById('serviceSearchInput')) {
      document.getElementById('serviceSearchInput').value = qParam;
      triggerServiceSearch(qParam);
    }
    if (document.getElementById('workSearchInput')) {
      document.getElementById('workSearchInput').value = qParam;
      triggerWorkSearch(qParam);
    }
    if (document.getElementById('communitySearchInput')) {
      document.getElementById('communitySearchInput').value = qParam;
      triggerCommunitySearch(qParam);
    }
  }

  const globalInput = document.getElementById('globalSearchInput');
  if (globalInput) {
    globalInput.addEventListener('input', (e) => triggerHomeSearch(e.target.value.trim()));
    globalInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = globalInput.value.trim();
        if (q) window.location.href = 'services.html?q=' + encodeURIComponent(q);
      }
    });
  }

  const serviceInput = document.getElementById('serviceSearchInput');
  if (serviceInput) serviceInput.addEventListener('input', (e) => triggerServiceSearch(e.target.value.trim()));

  const workInput = document.getElementById('workSearchInput');
  if (workInput) workInput.addEventListener('input', (e) => triggerWorkSearch(e.target.value.trim()));

  const communityInput = document.getElementById('communitySearchInput');
  if (communityInput) communityInput.addEventListener('input', (e) => triggerCommunitySearch(e.target.value.trim()));

  const clearHomeBtn = document.getElementById('clearSearchBtn');
  if (clearHomeBtn) clearHomeBtn.addEventListener('click', () => { if (globalInput) globalInput.value = ''; triggerHomeSearch(''); });

  const clearServiceBtn = document.getElementById('clearServiceSearchBtn');
  if (clearServiceBtn) clearServiceBtn.addEventListener('click', () => { if (serviceInput) serviceInput.value = ''; triggerServiceSearch(''); });

  const clearWorkBtn = document.getElementById('clearWorkSearchBtn');
  if (clearWorkBtn) clearWorkBtn.addEventListener('click', () => { if (workInput) workInput.value = ''; triggerWorkSearch(''); });

  const clearCommunityBtn = document.getElementById('clearCommunitySearchBtn');
  if (clearCommunityBtn) clearCommunityBtn.addEventListener('click', () => { if (communityInput) communityInput.value = ''; triggerCommunitySearch(''); });

  const voiceBtns = document.querySelectorAll('.voice-btn');
  voiceBtns.forEach(btn => {
    btn.addEventListener('click', () => startVoiceRecognition(btn));
  });
}

// ========================================================
// VOICE ASSISTANT
// Uses the browser Speech Recognition API and existing UI actions.
// ========================================================
let activeVoiceRecognition = null;
let speechQueue = Promise.resolve();

function getSpeechRecognitionConstructor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition;
}

function waitForSpeechVoices() {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const voices = window.speechSynthesis.getVoices();
  if (voices.length) return Promise.resolve(voices);
  return new Promise(resolve => {
    let settled = false;
    const finishWithVoices = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', finishWithVoices);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', finishWithVoices);
    setTimeout(finishWithVoices, 2500);
  });
}

function normalizeVoiceLanguage(language) {
  return String(language || '').toLowerCase().replace('_', '-');
}

function voiceMatchesLanguage(voice, language, languagePrefix) {
  const voiceLanguage = normalizeVoiceLanguage(voice.lang);
  return voiceLanguage === normalizeVoiceLanguage(language) || voiceLanguage.startsWith(languagePrefix + '-');
}

function getFemaleVoice(voices, language, languagePrefix) {
  const femaleName = /female|samantha|ava|victoria|karen|susan|zira|hazel|google uk english|microsoft.*female/i;
  return voices.find(voice => voiceMatchesLanguage(voice, language, languagePrefix) && femaleName.test(voice.name))
    || voices.find(voice => voiceMatchesLanguage(voice, language, languagePrefix));
}

async function speakVoiceAssistant(message, translatedMessage = '') {
  if (!getVoiceResponsesEnabled()) return;
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance !== 'function') {
    console.warn('Voice announcements are unavailable in this browser.');
    return;
  }
  const spokenMessage = translatedMessage || getLocalizedVoiceMessage(message);
  const language = getAppLanguage();
  const languagePrefix = getTranslationLanguage(language);
  speechQueue = speechQueue.then(async () => {
    const voices = await waitForSpeechVoices();
    return new Promise(resolve => {
      const finishSpeech = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      let settled = false;
      const femaleVoice = getFemaleVoice(voices, language, languagePrefix);
      if (languagePrefix === 'te' && !femaleVoice) {
        console.warn('No Telugu speech voice is installed; trying the browser default voice.');
      }
      const utterance = new SpeechSynthesisUtterance(spokenMessage);
      utterance.lang = language;
      if (femaleVoice) utterance.voice = femaleVoice;
      utterance.rate = 0.9;
      utterance.pitch = 1.12;
      utterance.volume = 1;
      utterance.onend = finishSpeech;
      utterance.onerror = () => {
        const notice = getLocalizedVoiceMessage('Speech could not be played. Check that voice responses are enabled and that your browser supports this language.');
        console.error(notice);
        finishSpeech();
      };
      try {
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.error('Unable to play voice announcement:', error);
        finishSpeech();
      }
      setTimeout(finishSpeech, Math.max(5000, spokenMessage.length * 95));
    });
  }).catch(error => {
    console.error('Voice announcement failed:', error);
  });
  return speechQueue;
}

async function announceVoiceAction(message) {
  let localizedMessage = getLocalizedVoiceMessage(message);
  if (localizedMessage === message && getTranslationLanguage() !== 'en') {
    localizedMessage = await translateText(message);
  }
  return speakVoiceAssistant(message, localizedMessage);
}

function announceAndNavigate(message, href) {
  if (!getVoiceResponsesEnabled()) {
    window.location.href = href;
    return;
  }
  announceVoiceAction(message).then(() => { window.location.href = href; });
}

function startVoiceRecognition(button) {
  const Recognition = getSpeechRecognitionConstructor();
  if (!Recognition) {
    announceVoiceAction('Voice recognition is not supported in this browser.');
    return;
  }
  if (activeVoiceRecognition) {
    activeVoiceRecognition.stop();
    return;
  }

  const recognition = new Recognition();
  activeVoiceRecognition = recognition;
  recognition.lang = getAppLanguage();
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  button.classList.add('is-listening');

  recognition.onresult = async event => {
    const transcript = event.results[0][0].transcript.trim();
    if (!transcript) {
      announceVoiceAction('I did not hear anything. Please say that again.');
      return;
    }
    const command = await Promise.race([
      translateText(transcript, 'en', getTranslationLanguage()),
      new Promise(resolve => setTimeout(() => resolve(transcript), 1000))
    ]);
    handleVoiceCommand(command);
  };
  recognition.onerror = event => {
    const message = event.error === 'not-allowed'
      ? 'Microphone permission was denied. Allow access and try again.'
      : event.error === 'no-speech'
        ? 'I did not hear anything. Please say that again.'
        : 'Voice recognition failed. Please check microphone access and try again.';
    announceVoiceAction(message);
  };
  recognition.onend = () => {
    activeVoiceRecognition = null;
    button.classList.remove('is-listening');
  };
  try {
    recognition.start();
  } catch (error) {
    activeVoiceRecognition = null;
    button.classList.remove('is-listening');
    const message = error.name === 'InvalidStateError'
      ? 'Voice recognition is already starting. Please try again.'
      : 'I could not start the microphone. Please allow microphone access and try again.';
    announceVoiceAction(message);
  }
}

function findVoiceTarget(text) {
  const normalized = text.toLowerCase();
  const targetMap = [
    { terms: ['home', 'dashboard'], href: 'home.html' },
    { terms: ['service', 'services', 'surveys', 'plumber', 'electrician', 'cleaner', 'carpenter'], href: 'services.html' },
    { terms: ['work', 'job', 'jobs', 'employment'], href: 'work.html' },
    { terms: ['community', 'neighbourhood', 'neighborhood', 'notice'], href: 'community.html' },
    { terms: ['profile', 'account', 'my details'], href: 'profile.html' },
    { terms: ['platform', 'details', 'about'], href: 'details.html' },
    { terms: ['login', 'log in', 'sign in'], href: 'index.html' }
  ];
  return targetMap.find(target => target.terms.some(term => normalized.includes(term)));
}

function setVoiceInputValue(value) {
  const input = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)
    ? document.activeElement
    : document.querySelector('#globalSearchInput, #serviceSearchInput, #workSearchInput, #communitySearchInput');
  if (!input) return false;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

function handleVoiceCommand(command) {
  const text = command.toLowerCase()
    .replace(/[.!?]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const fillMatch = text.match(/(?:fill|enter|type|write)\s+(.+?)\s+(?:as|with)\s+(.+)/i);
  if (fillMatch) {
    const fieldName = fillMatch[1].trim();
    const fieldValue = fillMatch[2].trim();
    const field = Array.from(document.querySelectorAll('input, textarea, select')).find(element => {
      const label = element.id ? document.querySelector('label[for="' + element.id + '"]') : null;
      const description = (label ? label.textContent : '') + ' ' + element.id + ' ' + element.name + ' ' + element.placeholder;
      return description.toLowerCase().includes(fieldName);
    });
    if (field) {
      field.value = fieldValue;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      announceVoiceAction('Filled ' + fieldName + '.');
    } else {
      announceVoiceAction('I could not find a field named ' + fieldName + '.');
    }
    return;
  }

  const actionSelectors = [
    { terms: ['detect gps', 'use gps', 'find my location'], selector: '#useGpsBtn', message: 'Using your current location.' },
    { terms: ['save', 'submit', 'publish', 'post it'], selector: 'button[type="submit"], #saveCustomLocBtn', message: 'Submitting your information.' },
    { terms: ['apply', 'apply now'], selector: '.apply-btn', message: 'Applying now.' },
    { terms: ['call', 'contact'], selector: '.call-pro-btn, .call-employer-btn, .call-btn', message: 'Opening contact options.' },
    { terms: ['book', 'book service'], selector: '.book-pro-btn', message: 'Opening booking options.' },
    { terms: ['reply'], selector: '.reply-btn', message: 'Opening the reply form.' },
    { terms: ['helpful'], selector: '.helpful-btn', message: 'Marking this as helpful.' },
    { terms: ['view all categories', 'show all'], selector: '#toggleCategoriesBtn', message: 'Showing all categories.' },
    { terms: ['toggle availability', 'go available', 'go unavailable'], selector: '#workerToggleBtn', message: 'Updating your availability.' },
    { terms: ['logout', 'log out', 'sign out'], selector: '#logoutBtn', message: 'Signing you out.' },
    { terms: ['show password'], selector: '#togglePasswordBtn', message: 'Showing the password.' },
    { terms: ['create account', 'sign up'], selector: '.tab[data-tab="create"]', message: 'Opening account creation.' }
  ];
  const action = actionSelectors.find(candidate => candidate.terms.some(term => text.includes(term)));
  if (action) {
    const target = document.querySelector(action.selector);
    if (target) {
      target.click();
      announceVoiceAction(action.message);
    } else {
      announceVoiceAction('That action is not available on this page.');
    }
    return;
  }

  if (text.includes('open search') || text.includes('show search') || text === 'search bar') {
    const input = document.querySelector('#globalSearchInput, #serviceSearchInput, #workSearchInput, #communitySearchInput');
    if (input) {
      input.focus();
      announceVoiceAction('Opening the search bar.');
    } else {
      announceVoiceAction('There is no search bar on this page.');
    }
    return;
  }

  const searchMatch = text.match(/(?:search|find|look for|show me)\s+(?:a|an|the)?\s*(.+)/i);
  if (searchMatch) {
    const query = searchMatch[1].trim();
    const input = document.querySelector('#globalSearchInput, #serviceSearchInput, #workSearchInput, #communitySearchInput');
    if (input && input.id === 'globalSearchInput') {
      input.value = query;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      announceAndNavigate('Opening search results for ' + query + '.', 'services.html?q=' + encodeURIComponent(query));
    } else if (input) {
      setVoiceInputValue(query);
      announceVoiceAction('Searching for ' + query + '.');
    } else {
      announceAndNavigate('Opening search results for ' + query + '.', 'services.html?q=' + encodeURIComponent(query));
    }
    return;
  }

  if (text.includes('post') || text.includes('create listing') || text.includes('add a listing')) {
    const postButton = document.getElementById('openPostSheetBtn');
    if (postButton) {
      postButton.click();
      if (text.includes('job')) setTimeout(() => document.getElementById('selectJobTypeBtn')?.click(), 100);
      else if (text.includes('service')) setTimeout(() => document.getElementById('selectServiceTypeBtn')?.click(), 100);
      else if (text.includes('community') || text.includes('notice')) setTimeout(() => document.getElementById('selectCommunityTypeBtn')?.click(), 100);
      announceVoiceAction('Opening the posting options.');
    } else announceVoiceAction('Open a page with the Post button to create a listing.');
    return;
  }

  if (text.includes('change location') || text.includes('select location') || text.includes('my location')) {
    document.getElementById('openLocationModalBtn')?.click();
    announceVoiceAction('Opening location settings.');
    return;
  }

  if (text.includes('go back') || text === 'back') {
    announceVoiceAction('Going back.').then(() => window.history.back());
    return;
  }

  const target = findVoiceTarget(text.replace(/^(please\s+)?(open|go to|navigate to|show me)\s+/i, ''));
  if (target) {
    const pageName = target.href.replace('.html', '').replace('home', 'homepage');
    announceAndNavigate('Opening ' + pageName + '.', target.href);
    return;
  }

  if (setVoiceInputValue(command)) {
    announceVoiceAction('Added your words to the current field.');
  } else {
    announceVoiceAction('I did not understand. Please say that again.');
  }
}

// ========================================================
// HOME PAGE ENGINE
// ========================================================
async function initHomePage() {
  const grid = document.getElementById('homeJobsGrid');
  if (!grid) return;

  grid.innerHTML = '<div class="data-state">Loading fresh nearby opportunities...</div>';

  const serviceGrid = document.getElementById('homeServicesGrid');
  const communityList = document.getElementById('homeCommunityFeedList');
  if (serviceGrid) serviceGrid.innerHTML = '<div class="data-state">Loading nearby services...</div>';
  if (communityList) communityList.innerHTML = '<div class="data-state">Loading community updates...</div>';

  const [data, serviceData, communityData] = await Promise.all([
    fetchJson(withCity('/jobs')),
    fetchJson(withCity('/services')),
    fetchJson(withCity('/posts'))
  ]);
  if (!data || !data.jobs || data.jobs.length === 0) {
    grid.innerHTML = '<div class="data-state">No jobs found nearby. Post one with the ➕ button!</div>';
  } else {
    grid.innerHTML = '';
    data.jobs.slice(0, 4).forEach(job => {
      grid.appendChild(createJobCard(job));
    });
  }

  if (serviceGrid) {
    if (serviceData && serviceData.services && serviceData.services.length > 0) {
      serviceGrid.innerHTML = '';
      serviceData.services.slice(0, 3).forEach(service => serviceGrid.appendChild(createServiceProviderCard(service)));
    } else {
      serviceGrid.innerHTML = '<div class="data-state">No nearby services listed yet.</div>';
    }
  }

  if (communityList) {
    if (communityData && communityData.posts && communityData.posts.length > 0) {
      communityList.innerHTML = '';
      communityData.posts.slice(0, 3).forEach(post => communityList.appendChild(createCommunityCard(post)));
    } else {
      communityList.innerHTML = '<div class="data-state">No community updates nearby yet.</div>';
    }
  }
}

async function triggerHomeSearch(query) {
  const grid = document.getElementById('homeJobsGrid');
  const banner = document.getElementById('searchFeedbackBanner');
  const bannerText = document.getElementById('searchFeedbackText');
  if (!grid) return;

  if (!query) {
    if (banner) banner.classList.add('hidden');
    initHomePage();
    return;
  }

  if (banner && bannerText) {
    banner.classList.remove('hidden');
    bannerText.textContent = 'Showing results for "' + query + '"';
  }

  const data = await fetchJson(withCity('/jobs?q=' + encodeURIComponent(query)));
  grid.innerHTML = '';

  if (!data || !data.jobs || data.jobs.length === 0) {
    grid.innerHTML = '<div class="data-state" style="grid-column: 1/-1;">No jobs matching "' + query + '". <a href="services.html?q=' + encodeURIComponent(query) + '" style="color: var(--primary); text-decoration: underline;">Search in Services →</a></div>';
    return;
  }

  data.jobs.forEach(job => grid.appendChild(createJobCard(job)));
}

// ========================================================
// SERVICES PAGE ENGINE (WITH WORK PROFILE DELETION)
// ========================================================
async function initServicesPage() {
  const catGrid = document.getElementById('categoriesGrid');
  const listGrid = document.getElementById('servicesListGrid');
  const toggleBtn = document.getElementById('toggleCategoriesBtn');
  const countBadge = document.getElementById('servicesCountBadge');

  const categories = [
    { title: 'Plumbing' },
    { title: 'Cleaning' },
    { title: 'Electrical' },
    { title: 'Carpentry' },
    { title: 'Home Repairs' },
    { title: 'Painting' },
    { title: 'Appliance Repair' },
    { title: 'Pest Control' },
    { title: 'Packers & Movers' },
    { title: 'Gardening' }
  ];

  function renderCategories() {
    if (!catGrid) return;
    catGrid.innerHTML = '';
    const visibleList = showAllCategories ? categories : categories.slice(0, 3);
    
    visibleList.forEach(s => {
      const card = document.createElement('div');
      card.className = 'category-card';
      card.innerHTML = `
        <span class="cat-icon">${getCategoryIconSvg(s.title)}</span>
        <h3 class="cat-title">${s.title}</h3>
      `;
      card.addEventListener('click', () => {
        const input = document.getElementById('serviceSearchInput');
        if (input) {
          input.value = s.title;
          triggerServiceSearch(s.title);
        }
      });
      catGrid.appendChild(card);
    });

    if (toggleBtn) {
      toggleBtn.textContent = showAllCategories 
        ? 'Show Less ↑'
        : 'View All (' + categories.length + ') →';
      toggleBtn.setAttribute('aria-expanded', String(showAllCategories));
    }
  }

  if (toggleBtn && !toggleBtn.dataset.listenerAttached) {
    toggleBtn.addEventListener('click', () => {
      showAllCategories = !showAllCategories;
      renderCategories();
    });
    toggleBtn.dataset.listenerAttached = 'true';
  }

  renderCategories();

  if (listGrid) {
    listGrid.innerHTML = '<div class="data-state">Loading verified local service providers...</div>';
    const data = await fetchJson(withCity('/services'));
    
    if (data && data.services && data.services.length > 0) {
      if (countBadge) countBadge.textContent = data.services.length + ' Available';
      listGrid.innerHTML = '';
      data.services.forEach(serv => listGrid.appendChild(createServiceProviderCard(serv)));
    } else {
      listGrid.innerHTML = '<div class="data-state">No service providers listed yet. Be the first to list!</div>';
    }
  }
}

async function triggerServiceSearch(query) {
  const listGrid = document.getElementById('servicesListGrid');
  const banner = document.getElementById('serviceSearchBanner');
  const bannerText = document.getElementById('serviceSearchText');
  const countBadge = document.getElementById('servicesCountBadge');
  if (!listGrid) return;

  if (!query) {
    if (banner) banner.classList.add('hidden');
    initServicesPage();
    return;
  }

  if (banner && bannerText) {
    banner.classList.remove('hidden');
    bannerText.textContent = 'Showing matching providers for "' + query + '"';
  }

  listGrid.innerHTML = '<div class="data-state">Searching matching services...</div>';
  const data = await fetchJson(withCity('/services?q=' + encodeURIComponent(query)));

  if (!data || !data.services || data.services.length === 0) {
    if (countBadge) countBadge.textContent = '0 Matches';
    listGrid.innerHTML = '<div class="data-state" style="grid-column: 1/-1;">No service providers found matching "' + query + '". <button class="primary-btn sm-btn" id="postNewServiceDirectBtn" style="margin-top: 0.5rem;">Offer this service as a Pro</button></div>';
    
    const postDirectBtn = document.getElementById('postNewServiceDirectBtn');
    if (postDirectBtn) postDirectBtn.addEventListener('click', () => openPostForm('service'));
    return;
  }

  if (countBadge) countBadge.textContent = data.services.length + ' Matches';
  listGrid.innerHTML = '';
  data.services.forEach(serv => listGrid.appendChild(createServiceProviderCard(serv)));
}

function createServiceProviderCard(serv) {
  const card = document.createElement('div');
  card.className = 'provider-card';
  const owned = isItemOwned(serv);
  const ratingLabel = typeof serv.rating === 'number' ? serv.rating.toFixed(1) : 'Not rated';
  
  card.innerHTML = `
    <div>
      <div class="provider-top">
        <span class="provider-category-badge">${getCategoryIconSvg(serv.category || 'Service')} ${escapeHtml(serv.category || 'Service')}</span>
        ${owned ? '<span class="owner-pill">👑 YOUR WORK PROFILE</span>' : ''}
        <span class="provider-price">${escapeHtml(serv.price || 'Price not specified')}</span>
      </div>
      <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin: 0.5rem 0 0.25rem;">${escapeHtml(serv.title)}</h3>
      <p style="font-size: 0.88rem; color: var(--text-muted); line-height: 1.45; margin: 0 0 0.5rem;">${escapeHtml(serv.description)}</p>
      <p style="font-size: 0.76rem; color: var(--text-light); margin: 0 0 0.5rem;">Posted ${escapeHtml(formatActivityTime(serv.createdAt))}</p>
      <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 0.25rem;">
        ${serv.phone ? `<span class="contact-phone-chip">📞 ${escapeHtml(serv.phone)}</span>` : ''}
        <span style="font-size: 0.82rem; font-weight: 700; color: var(--text-main);">👤 ${escapeHtml(serv.providerName || 'Service provider')}</span>
        ${serv.ownerPhoneVerified ? '<span class="owner-phone-verified">✔ Phone Verified</span>' : ''}
        <span style="font-size: 0.82rem; color: #d97706; font-weight: 700;">⭐ ${ratingLabel}</span>
      </div>
    </div>
    <div style="display: flex; gap: 0.6rem; margin-top: 0.4rem; flex-wrap: wrap;">
      ${owned ? `
        <button class="outline-btn sm-btn delete-profile-btn" type="button" style="color: #dc2626; border-color: #fecaca; background: #fef2f2;">
          🗑️ Delete Work Profile
        </button>
      ` : `
        <button class="primary-btn sm-btn call-pro-btn" type="button">📞 Call Now</button>
        <button class="outline-btn sm-btn message-listing-btn" type="button">💬 Message</button>
        <button class="outline-btn sm-btn book-pro-btn" type="button">⚡ Book Service</button>
      `}
    </div>
  `;

  if (owned) {
    const deleteBtn = card.querySelector('.delete-profile-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        if (confirm('Are you sure you want to remove your "' + serv.title + '" work profile from KaryaMitra?')) {
          const res = await fetchJson('/services/' + serv.id, { method: 'DELETE' });
          if (res && res.success) {
            announceVoiceAction('Your service work profile has been removed.');
            alert('🗑️ Your service work profile has been removed.');
            initServicesPage();
          }
        }
      });
    }
  } else {
    card.querySelector('.call-pro-btn').addEventListener('click', () => {
      announceVoiceAction('Opening contact options.');
      dialPhoneNumber(serv.phone, serv.providerName || 'Pro');
    });
    card.querySelector('.message-listing-btn').addEventListener('click', () => {
      openListingChat({
        listingType: 'service',
        listingId: String(serv.id),
        listingTitle: serv.title,
        ownerName: serv.providerName
      });
    });
    card.querySelector('.book-pro-btn').addEventListener('click', async () => {
      const user = getCurrentUser();
      if (!user.email) return alert('Sign in before booking a service.');
      const result = await fetchJson('/bookings', {
        method: 'POST',
        body: JSON.stringify({ serviceId: serv.id, email: user.email })
      });
      if (!result || !result.success) return alert((result && result.error) || 'Your booking request could not be saved.');
      announceVoiceAction('Booking request sent.');
      alert('⚡ Booking request sent to ' + (serv.providerName || 'Pro') + ' for "' + serv.title + '".');
      openFeedbackDialog(serv, 'service', serv.title);
    });
  }

  return card;
}

// ========================================================
// WORK PAGE ENGINE (WITH "FOUND HELPER" & DELETION)
// ========================================================
async function initWorkPage() {
  const grid = document.getElementById('workJobsGrid');
  const countBadge = document.getElementById('jobsCountBadge');
  const toggle = document.getElementById('workerToggleBtn');

  if (toggle && !toggle.dataset.listenerAttached) {
    toggle.addEventListener('click', () => {
      toggle.classList.toggle('active');
      const isActive = toggle.classList.contains('active');
      alert(isActive 
        ? '🟢 Worker availability turned ON! Local employers can reach you directly.' 
        : '⚪ Worker availability turned OFF.');
    });
    toggle.dataset.listenerAttached = 'true';
  }

  if (!grid) return;

  grid.innerHTML = '<div class="data-state">Loading nearby job listings...</div>';
  const data = await fetchJson(withCity('/jobs'));

  if (!data || !data.jobs || data.jobs.length === 0) {
    grid.innerHTML = '<div class="data-state">No open positions right now. Post a job to hire!</div>';
    return;
  }

  if (countBadge) countBadge.textContent = data.jobs.length + ' Active Jobs';
  grid.innerHTML = '';
  data.jobs.forEach(job => grid.appendChild(createJobCard(job)));
  translatePage();
}

async function triggerWorkSearch(query) {
  const grid = document.getElementById('workJobsGrid');
  const banner = document.getElementById('workSearchBanner');
  const bannerText = document.getElementById('workSearchText');
  const countBadge = document.getElementById('jobsCountBadge');
  if (!grid) return;

  if (!query) {
    if (banner) banner.classList.add('hidden');
    initWorkPage();
    return;
  }

  if (banner && bannerText) {
    banner.classList.remove('hidden');
    bannerText.textContent = 'Showing matching jobs for "' + query + '"';
  }

  grid.innerHTML = '<div class="data-state">Searching jobs...</div>';
  const data = await fetchJson(withCity('/jobs?q=' + encodeURIComponent(query)));

  if (!data || !data.jobs || data.jobs.length === 0) {
    if (countBadge) countBadge.textContent = '0 Matches';
    grid.innerHTML = '<div class="data-state" style="grid-column: 1/-1;">No jobs found matching "' + query + '". <button class="primary-btn sm-btn" id="postJobSearchBtn" style="margin-top: 0.5rem;">Post this Job Opening</button></div>';
    
    const postJobBtn = document.getElementById('postJobSearchBtn');
    if (postJobBtn) postJobBtn.addEventListener('click', () => openPostForm('job'));
    return;
  }

  if (countBadge) countBadge.textContent = data.jobs.length + ' Matches';
  grid.innerHTML = '';
  data.jobs.forEach(job => grid.appendChild(createJobCard(job)));
}

function createJobCard(job) {
  const card = document.createElement('div');
  card.className = 'job-card';
  const owned = isItemOwned(job);
  
  card.innerHTML = `
    <div>
      <div class="job-card-header">
        <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
          <span class="job-category-icon">${getCategoryIconSvg(job.title || 'Work')}</span>
          <h3>${escapeHtml(job.title)}</h3>
          ${owned ? '<span class="owner-pill">👑 POSTED BY YOU</span>' : ''}
        </div>
        <span class="job-salary-tag">${escapeHtml(job.salary || 'Pay not specified')}</span>
      </div>
      <p class="job-card-sub" style="margin-top: 0.35rem;">
        📍 ${escapeHtml(job.location || 'Location not specified')} • ⏱️ ${escapeHtml(job.timing || 'Timing not specified')}
      </p>
      <p style="font-size: 0.88rem; color: var(--text-muted); line-height: 1.45; margin: 0.4rem 0;">
        ${escapeHtml(job.description)}
      </p>
      <p style="font-size: 0.76rem; color: var(--text-light); margin: 0 0 0.5rem;">Posted ${escapeHtml(formatActivityTime(job.createdAt))}</p>
      <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 0.25rem;">
        ${job.phone ? `<span class="contact-phone-chip">📞 ${escapeHtml(job.phone)}</span>` : ''}
        <span style="font-size: 0.82rem; font-weight: 700; color: var(--text-main);">👤 ${escapeHtml(job.contactName || 'Employer')}</span>
        ${job.ownerPhoneVerified ? '<span class="owner-phone-verified">✔ Phone Verified</span>' : ''}
      </div>
    </div>
    <div class="job-card-actions" style="flex-wrap: wrap;">
      ${owned ? `
        <button class="primary-btn sm-btn helper-found-btn" type="button" style="background: #059669; box-shadow: 0 4px 14px rgba(5, 150, 105, 0.28);">
          ✅ Found Helper (Close Job)
        </button>
        <button class="outline-btn sm-btn delete-job-btn" type="button" style="color: #dc2626; border-color: #fecaca; background: #fef2f2;">
          🗑️ Remove
        </button>
      ` : `
        <button class="primary-btn sm-btn apply-btn" type="button">⚡ Apply Now</button>
        <button class="outline-btn sm-btn call-employer-btn" type="button">📞 Contact</button>
        <button class="outline-btn sm-btn message-listing-btn" type="button">💬 Message</button>
      `}
    </div>
  `;

  if (owned) {
    // Fulfill Job (Helper Found)
    const fulfillBtn = card.querySelector('.helper-found-btn');
    if (fulfillBtn) {
      fulfillBtn.addEventListener('click', async () => {
        if (confirm('🎉 Congratulations! Did you find a helper for "' + job.title + '"?\n\nThis will remove the job from the public board and move it to your Completed History.')) {
          const res = await fetchJson('/jobs/' + job.id + '/fulfill', { method: 'POST' });
          if (res && res.success) {
            announceVoiceAction('Your job was marked as fulfilled and archived.');
            alert('🎉 Job marked as fulfilled! It has been removed from the public board and archived in your Profile History.');
            if (window.location.pathname.includes('work')) initWorkPage();
            else if (window.location.pathname.includes('home')) initHomePage();
          } else {
            alert((res && res.error) || 'The job could not be updated. Please try again.');
          }
        }
      });
    }

    // Delete Job
    const deleteBtn = card.querySelector('.delete-job-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        if (confirm('Are you sure you want to delete this job listing?')) {
          const res = await fetchJson('/jobs/' + job.id, { method: 'DELETE' });
          if (res && res.success) {
            announceVoiceAction('Your job listing was deleted.');
            alert('🗑️ Job listing removed.');
            if (window.location.pathname.includes('work')) initWorkPage();
            else if (window.location.pathname.includes('home')) initHomePage();
          }
        }
      });
    }
  } else {
    card.querySelector('.apply-btn').addEventListener('click', async () => {
      const user = getCurrentUser();
      if (!user.email) return alert('Sign in before applying for a job.');
      const result = await fetchJson('/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId: job.id, email: user.email })
      });
      if (!result || !result.success) return alert((result && result.error) || 'Your application could not be saved.');
      announceVoiceAction('Your application was submitted.');
      alert('🎉 Application submitted for "' + job.title + '".');
      openFeedbackDialog(job, 'job', job.title);
    });
    card.querySelector('.call-employer-btn').addEventListener('click', () => {
      announceVoiceAction('Opening contact options.');
      dialPhoneNumber(job.phone, job.contactName || 'Employer');
    });
    card.querySelector('.message-listing-btn').addEventListener('click', () => {
      openListingChat({
        listingType: 'job',
        listingId: String(job.id),
        listingTitle: job.title,
        ownerName: job.contactName
      });
    });
  }

  return card;
}

// ========================================================
// COMMUNITY PAGE ENGINE
// ========================================================
async function initCommunityPage() {
  const list = document.getElementById('communityFeedList');
  const countBadge = document.getElementById('communityCountBadge');
  if (!list) return;

  list.innerHTML = '<div class="data-state">Loading community feed...</div>';
  const data = await fetchJson(withCity('/posts'));

  if (!data || !data.posts || data.posts.length === 0) {
    list.innerHTML = '<div class="data-state">No posts in your neighborhood yet. Share the first update!</div>';
    return;
  }

  if (countBadge) countBadge.textContent = data.posts.length + ' Updates';
  list.innerHTML = '';
  data.posts.forEach(p => list.appendChild(createCommunityCard(p)));
}

async function triggerCommunitySearch(query) {
  const list = document.getElementById('communityFeedList');
  const banner = document.getElementById('communitySearchBanner');
  const bannerText = document.getElementById('communitySearchText');
  const countBadge = document.getElementById('communityCountBadge');
  if (!list) return;

  if (!query) {
    if (banner) banner.classList.add('hidden');
    initCommunityPage();
    return;
  }

  if (banner && bannerText) {
    banner.classList.remove('hidden');
    bannerText.textContent = 'Showing community notices for "' + query + '"';
  }

  list.innerHTML = '<div class="data-state">Searching posts...</div>';
  const data = await fetchJson(withCity('/posts?q=' + encodeURIComponent(query)));

  if (!data || !data.posts || data.posts.length === 0) {
    if (countBadge) countBadge.textContent = '0 Matches';
    list.innerHTML = '<div class="data-state">No community posts matching "' + query + '". <button class="primary-btn sm-btn" id="postCommunitySearchBtn" style="margin-top: 0.5rem;">Post to Community</button></div>';
    
    const postCommBtn = document.getElementById('postCommunitySearchBtn');
    if (postCommBtn) postCommBtn.addEventListener('click', () => openPostForm('community'));
    return;
  }

  if (countBadge) countBadge.textContent = data.posts.length + ' Matches';
  list.innerHTML = '';
  data.posts.forEach(p => list.appendChild(createCommunityCard(p)));
}

function createCommunityCard(p) {
  const card = document.createElement('div');
  card.className = 'post-card';
  const owned = isItemOwned(p);
  const category = String(p.category || '');
  const isEmergency = category.includes('Emergency') || category.includes('Blood');
  const user = getCurrentUser();
  const helpfulBy = Array.isArray(p.helpfulBy) ? p.helpfulBy : [];
  const alreadyHelpful = Boolean(user.email && helpfulBy.includes(user.email.toLowerCase()));
  const helpfulCount = Math.max(0, Number(p.helpfulCount) || 0);
  
  card.innerHTML = `
    <div class="post-header-row">
      <div style="display: flex; gap: 0.4rem; align-items: center;">
        <span class="community-category-icon">${getCategoryIconSvg(category || 'Community')}</span>
        <span class="post-label ${isEmergency ? 'work-tag' : ''}">${escapeHtml(category || 'COMMUNITY')}</span>
        ${owned ? '<span class="owner-pill">👑 YOUR POST</span>' : ''}
      </div>
      <span class="post-time">📍 ${escapeHtml(p.location || 'Nearby')}</span>
    </div>
    <h3 style="margin: 0.4rem 0 0.25rem;">${escapeHtml(p.title)}</h3>
    <p>${escapeHtml(p.detail || p.content || '')}</p>
    <p style="font-size: 0.76rem; color: var(--text-light); margin: 0.35rem 0;">Posted ${escapeHtml(formatActivityTime(p.createdAt))}</p>
    <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.4rem 0;">
      ${p.phone ? `<span class="contact-phone-chip">📞 ${escapeHtml(p.phone)}</span>` : ''}
      <span style="font-size: 0.82rem; font-weight: 700; color: var(--text-main);">👤 ${escapeHtml(p.contactName || 'Neighbor')}</span>
      ${p.ownerPhoneVerified ? '<span class="owner-phone-verified">✔ Phone Verified</span>' : ''}
    </div>
    <div class="post-footer-actions">
      ${owned ? `
        <button class="post-reply-btn delete-post-btn" type="button" style="color: #dc2626; border-color: #fecaca; background: #fef2f2;">🗑️ Delete Post</button>
      ` : `
        <button class="post-reply-btn helpful-btn" type="button" aria-pressed="${alreadyHelpful}">👍 Helpful (${helpfulCount})</button>
        <button class="post-reply-btn reply-btn" type="button">💬 Reply</button>
        <button class="post-reply-btn call-btn" type="button" style="background: #ecfdf5; color: #059669; border-color: #a7f3d0;">📞 Call</button>
        <button class="post-reply-btn message-listing-btn" type="button">💬 Message</button>
      `}
    </div>
    <div class="post-replies" aria-live="polite"></div>
  `;

  const repliesContainer = card.querySelector('.post-replies');
  const renderReplies = () => {
    const replies = Array.isArray(p.replies) ? p.replies : [];
    if (repliesContainer) {
      repliesContainer.innerHTML = replies.length
        ? `<strong>Replies (${replies.length})</strong>${replies.map(reply => `
            <div class="post-reply">
              <strong>${escapeHtml(reply.authorName)}</strong>
              <span>${escapeHtml(reply.message)}</span>
              <small>${escapeHtml(formatActivityTime(reply.createdAt))}</small>
            </div>`).join('')}`
        : '';
    }
  };
  renderReplies();

  if (owned) {
    const delBtn = card.querySelector('.delete-post-btn');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        if (confirm('Delete this community notice?')) {
          const res = await fetchJson('/posts/' + p.id, { method: 'DELETE' });
          if (res && res.success) {
            announceVoiceAction('Your community post was deleted.');
            alert('Notice deleted.');
            initCommunityPage();
          }
        }
      });
    }
  } else {
    const helpfulBtn = card.querySelector('.helpful-btn');
    helpfulBtn.addEventListener('click', async () => {
      if (!user.email) return alert('Sign in to mark this post as helpful.');
      const result = await fetchJson('/posts/' + p.id + '/helpful', {
        method: 'POST',
        body: JSON.stringify({ email: user.email })
      });
      if (!result || !result.success) return alert((result && result.error) || 'Helpful vote could not be saved.');
      p.helpfulCount = result.helpfulCount;
      p.helpfulBy = result.helpful
        ? [...helpfulBy.filter(email => email !== user.email.toLowerCase()), user.email.toLowerCase()]
        : helpfulBy.filter(email => email !== user.email.toLowerCase());
      helpfulBtn.textContent = '👍 Helpful (' + result.helpfulCount + ')';
      helpfulBtn.setAttribute('aria-pressed', String(result.helpful));
      helpfulBtn.style.color = result.helpful ? 'var(--primary)' : '';
    });

    card.querySelector('.reply-btn').addEventListener('click', async () => {
      if (!user.email) return alert('Sign in to reply to this post.');
      const message = prompt('Reply to "' + p.title + '":');
      if (!message || !message.trim()) return;
      const result = await fetchJson('/posts/' + p.id + '/reply', {
        method: 'POST',
        body: JSON.stringify({ email: user.email, message: message.trim() })
      });
      if (!result || !result.success) return alert((result && result.error) || 'Your reply could not be saved.');
      p.replies = [...(Array.isArray(p.replies) ? p.replies : []), result.reply];
      renderReplies();
      announceVoiceAction('Your reply was posted.');
    });

    card.querySelector('.call-btn').addEventListener('click', () => {
      announceVoiceAction('Opening contact options.');
      dialPhoneNumber(p.phone, p.contactName || 'Neighbor');
    });
    card.querySelector('.message-listing-btn').addEventListener('click', () => {
      openListingChat({
        listingType: 'community',
        listingId: String(p.id),
        listingTitle: p.title,
        ownerName: p.contactName
      });
    });
  }

  return card;
}

// ========================================================
// PROFILE & USER HISTORY ENGINE
// ========================================================
function formatActivityTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return 'Date unavailable';

  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (elapsedSeconds < 60) return 'just now';
  if (elapsedSeconds < 3600) return Math.floor(elapsedSeconds / 60) + ' min ago';
  if (elapsedSeconds < 86400) return Math.floor(elapsedSeconds / 3600) + ' hrs ago';

  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase().replace(' ', '');
  const day = date.getDate();
  const month = date.getMonth() + 1;
  return time + ' (' + day + '/' + month + '/' + date.getFullYear() + ')';
}

function formatLastSeen(value) {
  if (!value) return 'Last seen unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Last seen unavailable';
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (elapsedSeconds < 60) return 'Last seen just now';
  if (elapsedSeconds < 3600) return 'Last seen ' + Math.floor(elapsedSeconds / 60) + ' min ago';
  if (elapsedSeconds < 86400) return 'Last seen ' + Math.floor(elapsedSeconds / 3600) + ' hrs ago';
  return 'Last seen ' + date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase().replace(' ', '') + ' (' + date.getDate() + '/' + (date.getMonth() + 1) + '/' + date.getFullYear() + ')';
}

function openFeedbackDialog(record, type, title) {
  const user = getCurrentUser();
  if (!user.email || !record.ownerEmail) {
    alert('Feedback is unavailable until the listing owner has an account email.');
    return;
  }
  showCustomModal('⭐ Share your feedback', `
    <div class="feedback-dialog">
      <p>How was your experience with ${title || 'this listing'}?</p>
      <div class="feedback-stars" role="radiogroup" aria-label="Rating from one to five stars">
        ${[1, 2, 3, 4, 5].map(value => `<button type="button" class="feedback-star" data-rating="${value}" aria-label="${value} stars">★</button>`).join('')}
      </div>
      <textarea id="feedbackCommentInput" placeholder="Tell the community about your experience (optional)"></textarea>
      <button type="button" class="primary-btn" id="submitFeedbackBtn" disabled>Submit feedback</button>
    </div>
  `);

  let rating = 0;
  const stars = document.querySelectorAll('.feedback-star');
  stars.forEach(star => star.addEventListener('click', () => {
    rating = Number(star.dataset.rating);
    stars.forEach(item => item.classList.toggle('selected', Number(item.dataset.rating) <= rating));
    document.getElementById('submitFeedbackBtn').disabled = false;
  }));
  document.getElementById('submitFeedbackBtn').addEventListener('click', async () => {
    const response = await fetchJson('/feedback', {
      method: 'POST',
      body: JSON.stringify({
        authorEmail: user.email,
        targetEmail: record.ownerEmail,
        type,
        recordId: record.id,
        rating,
        comment: document.getElementById('feedbackCommentInput').value
      })
    });
    if (response && response.success) {
      document.getElementById('customHistoryModal').classList.remove('open');
      alert('Thank you. Your feedback updated the member trust score.');
    } else alert((response && response.error) || 'Feedback could not be saved.');
  });
}

function setupHelpSupport() {
  const askButton = document.getElementById('openHelpAssistantBtn');
  const viewAllButton = document.getElementById('viewAllHelpChatsBtn');
  const ticketNumberInput = document.getElementById('trackTicketNumberInput');
  const trackTicketButton = document.getElementById('trackTicketBtn');
  const ticketLookupStatus = document.getElementById('ticketLookupStatus');
  if (askButton) askButton.addEventListener('click', openHelpAssistantChat);
  if (viewAllButton) viewAllButton.addEventListener('click', openAllHelpChats);
  const trackTicket = async () => {
    const ticketNumber = ticketNumberInput ? ticketNumberInput.value.trim().toUpperCase() : '';
    if (!/^KM-\d{6}$/.test(ticketNumber)) {
      if (ticketLookupStatus) ticketLookupStatus.textContent = 'Enter a ticket number like KM-123456.';
      return;
    }
    if (trackTicketButton) trackTicketButton.disabled = true;
    if (ticketLookupStatus) ticketLookupStatus.textContent = 'Looking up ticket...';
    const result = await fetchJson('/support/ticket/' + encodeURIComponent(ticketNumber));
    if (trackTicketButton) trackTicketButton.disabled = false;
    if (!result || !result.success) {
      if (ticketLookupStatus) ticketLookupStatus.textContent = (result && result.error) || 'Ticket lookup failed.';
      return;
    }
    if (ticketLookupStatus) ticketLookupStatus.textContent = '';
    openSupportTicketChat(result.ticket);
  };
  if (trackTicketButton) trackTicketButton.addEventListener('click', trackTicket);
  if (ticketNumberInput) ticketNumberInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') trackTicket();
  });
  loadRecentHelpHistory();
}

function initProfilePage() {
  const user = getCurrentUser();
  const nameEl = document.getElementById('profileName');
  const emailEl = document.getElementById('profileEmail');
  const phoneEl = document.getElementById('profilePhone');
  const locEl = document.getElementById('profileLoc');
  const avatarEl = document.getElementById('profileAvatar');
  const logoutBtn = document.getElementById('logoutBtn');
  const verificationBadge = document.getElementById('profileVerificationBadge');
  const statusEl = document.getElementById('profileStatus');
  const statusSummaryEl = document.getElementById('profileStatusSummary');
  const lastSeenEl = document.getElementById('profileLastSeen');
  const phoneVerificationEl = document.getElementById('profilePhoneVerification');
  const trustScoreEl = document.getElementById('profileTrustScore');
  const serviceCountBadge = document.getElementById('serviceCountBadge');
  const jobCountBadge = document.getElementById('jobCountBadge');
  const postCountBadge = document.getElementById('postCountBadge');
  const phoneInput = document.getElementById('phoneNumberInput');
  const savePhoneBtn = document.getElementById('saveProfilePhoneBtn');
  const phoneSaveStatus = document.getElementById('profilePhoneSaveStatus');
  const preferencesStatus = document.getElementById('profilePreferencesStatus');
  const languageSelect = document.getElementById('appLanguageSelect');
  const voiceResponseToggle = document.getElementById('voiceResponseToggle');
  const emailVerificationPanel = document.getElementById('emailVerificationPanel');
  const verifyEmailBtn = document.getElementById('verifyEmailBtn');
  const emailVerificationStatus = document.getElementById('emailVerificationStatus');

  function normalizePhone(phone) {
    return String(phone || '').replace(/[\s()-]/g, '');
  }

  function updateVoiceResponseToggle() {
    const enabled = getVoiceResponsesEnabled();
    if (!voiceResponseToggle) return;
    voiceResponseToggle.textContent = enabled ? 'Voice: On' : 'Voice: Off';
    voiceResponseToggle.setAttribute('aria-pressed', String(enabled));
  }

  updateVoiceResponseToggle();
  if (voiceResponseToggle) {
    voiceResponseToggle.addEventListener('click', async () => {
      const wasEnabled = getVoiceResponsesEnabled();
      const enabled = !wasEnabled;
      if (wasEnabled) speakVoiceAssistant('Voice responses are now off.');
      localStorage.setItem('karyamitraVoiceResponses', enabled ? 'on' : 'off');
      user.voiceEnabled = enabled;
      localStorage.setItem('karyamitraUser', JSON.stringify(user));
      updateVoiceResponseToggle();
      if (preferencesStatus) preferencesStatus.textContent = 'Saving voice preference...';
      const result = await saveProfileUpdates({ voiceEnabled: enabled });
      if (result && result.success) {
        Object.assign(user, result.user);
        if (preferencesStatus) preferencesStatus.textContent = 'Voice preference saved.';
      } else if (preferencesStatus) {
        preferencesStatus.textContent = (result && result.error) || 'Voice preference could not be synced to your profile.';
      }
      if (enabled) speakVoiceAssistant('Voice responses are now on.');
    });
  }

  function historyUrl() {
    return '/user/history?phone=' + encodeURIComponent(user.phone || '') + '&email=' + encodeURIComponent(user.email || '');
  }

  async function syncLatestProfile() {
    if (!user.email) return null;
    const data = await fetchJson('/user/profile?email=' + encodeURIComponent(user.email));
    if (!data || !data.success) return null;

    Object.assign(user, data.user);
    user.email = String(data.user.email || user.email).trim().toLowerCase();
    user.phone = data.user.phone || '';
    user.phoneVerified = Boolean(data.user.phoneVerified);
    if (nameEl) nameEl.textContent = user.name || '';
    if (emailEl) emailEl.textContent = user.email;
    if (locEl) locEl.textContent = user.location || '';
    if (avatarEl) avatarEl.textContent = user.name ? user.name.trim().charAt(0).toUpperCase() : 'M';
    if (phoneInput && document.activeElement !== phoneInput) phoneInput.value = user.phone;
    localStorage.setItem('karyamitraLanguage', user.language || 'en-US');
    localStorage.setItem('karyamitraVoiceResponses', user.voiceEnabled === true ? 'on' : 'off');
    if (languageSelect) languageSelect.value = user.language || 'en-US';
    updateVoiceResponseToggle();
    applyProfileVerification(user);
    localStorage.setItem('karyamitraUser', JSON.stringify(user));
    return user;
  }

  async function loadProfileCounts() {
    await syncLatestProfile();
    const data = await fetchJson(historyUrl());
    if (!data || !data.success) return null;
    if (serviceCountBadge) {
      serviceCountBadge.textContent = (data.bookingCount || 0) + ' BOOKINGS · ' + (data.serviceCount || 0) + ' POSTED';
    }
    if (jobCountBadge) {
      jobCountBadge.textContent = (data.applicationCount || 0) + ' APPLICATIONS · ' + (data.jobCount || 0) + ' POSTED' +
        (data.fulfilledJobCount ? ' · ' + data.fulfilledJobCount + ' FOUND' : '');
    }
    if (postCountBadge) postCountBadge.textContent = (data.postCount || 0) + ' POSTS';
    return data;
  }

  loadProfileCounts();
  window.addEventListener('focus', loadProfileCounts);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadProfileCounts();
  });

  if (nameEl) nameEl.textContent = user.name;
  if (emailEl) emailEl.textContent = user.email;
  if (phoneEl) phoneEl.textContent = user.phone || 'Not provided';
  if (avatarEl) avatarEl.textContent = user.name ? user.name.trim().charAt(0).toUpperCase() : 'M';

  function applyProfileVerification(profile) {
    const emailIsVerified = profile.emailVerified === undefined
      ? Boolean(profile.verified)
      : Boolean(profile.emailVerified);
    const isVerified = Boolean(profile.verified || profile.phoneVerified);
    const phoneIsVerified = Boolean(profile.phoneVerified);
    if (verificationBadge) {
      verificationBadge.textContent = isVerified ? '✔ Verified Member' : 'Not Verified yet';
      verificationBadge.classList.toggle('is-unverified', !isVerified);
    }
    if (emailVerificationPanel) emailVerificationPanel.classList.toggle('hidden', emailIsVerified);
    if (statusEl) statusEl.textContent = profile.active ? 'Active member' : 'Account inactive';
    if (statusSummaryEl) statusSummaryEl.textContent = formatLastSeen(profile.lastLoginAt);
    if (lastSeenEl) lastSeenEl.textContent = formatLastSeen(profile.lastLoginAt);
    if (phoneVerificationEl) phoneVerificationEl.textContent = phoneIsVerified
      ? '✔ Phone Verified'
      : (profile.phone ? '✔ Phone saved (not OTP verified yet)' : 'No phone saved');
    if (phoneEl) phoneEl.textContent = profile.phone || 'Not provided';
    user.phone = profile.phone || '';
    user.phoneVerified = phoneIsVerified;
    user.voiceEnabled = profile.voiceEnabled === true;
    if (savePhoneBtn) savePhoneBtn.disabled = false;
    if (trustScoreEl) trustScoreEl.textContent = typeof profile.trustScore === 'number'
      ? '⭐ ' + profile.trustScore.toFixed(1) + ' / 5.0 (' + (profile.ratingCount || 0) + ' ratings)'
      : 'Not available yet';
  }

  if (phoneInput) phoneInput.value = user.phone || '';
  applyProfileVerification(user);
  if (verifyEmailBtn) verifyEmailBtn.addEventListener('click', () => {
    if (!user.email) {
      if (emailVerificationStatus) emailVerificationStatus.textContent = 'Sign in to verify your email address.';
      return;
    }
    openEmailOtpDialog({
      purpose: 'verify',
      title: 'Verify your email address',
      email: user.email,
      onSuccess: (_email, result) => {
        if (result.user) Object.assign(user, result.user);
        else user.verified = true;
        localStorage.setItem('karyamitraUser', JSON.stringify(user));
        applyProfileVerification(user);
        if (emailVerificationStatus) emailVerificationStatus.textContent = 'Email verified successfully.';
      }
    });
  });
  if (savePhoneBtn) savePhoneBtn.addEventListener('click', async () => {
    const phone = phoneInput ? phoneInput.value.trim() : '';
    if (phone && !/^\+?[0-9][0-9\s()-]{4,19}$/.test(phone)) {
      if (phoneSaveStatus) phoneSaveStatus.textContent = 'Enter a valid phone number.';
      phoneInput.focus();
      return;
    }
    savePhoneBtn.disabled = true;
    if (phoneSaveStatus) phoneSaveStatus.textContent = 'Saving phone number...';
    const result = await saveProfileUpdates({ phone });
    savePhoneBtn.disabled = false;
    if (result && result.success) {
      Object.assign(user, result.user);
      applyProfileVerification(result.user);
      if (phoneSaveStatus) phoneSaveStatus.textContent = user.phoneVerified
        ? '✔ Phone saved and verified'
        : '✔ Phone saved (not OTP verified yet)';
    } else if (phoneSaveStatus) {
      phoneSaveStatus.textContent = (result && result.error) || 'Phone number could not be saved.';
    }
  });

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      if (confirm('Are you sure you want to log out?')) {
        localStorage.removeItem('karyamitraUser');
        localStorage.removeItem('karyamitraVoiceResponses');
        window.location.href = 'index.html';
      }
    });
  }

  // Interactive Saved History Modals
  const myReqs = document.getElementById('myRequestsCard');
  const myJobs = document.getElementById('myJobsCard');
  const myPosts = document.getElementById('myPostsCard');
  const settings = document.getElementById('accountSettingsCard');

  if (myJobs) {
    myJobs.addEventListener('click', async () => {
      const data = await loadProfileCounts();
      const list = (data && data.myJobs) ? data.myJobs : [];
      const applications = (data && data.myApplications) ? data.myApplications : [];
      
      let modalContent = '<div style="display: grid; gap: 0.85rem;">';
      if (list.length === 0 && applications.length === 0) {
        modalContent += '<p style="color: var(--text-muted);">No job listings posted yet. Post a job to hire helpers!</p>';
      }
      list.forEach(j => {
        const isFulfilled = j.status === 'fulfilled';
        modalContent += `
          <div style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <strong style="font-size: 1rem; color: var(--text-main);">${escapeHtml(j.title)}</strong>
              <span style="font-size: 0.76rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 999px; ${isFulfilled ? 'background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0;' : 'background: #eef2ff; color: #4f46e5; border: 1px solid #c7d2fe;'}">
                ${isFulfilled ? '✅ HELPER FOUND (CLOSED)' : '🟢 ACTIVE LISTING'}
              </span>
            </div>
            <p style="font-size: 0.84rem; color: var(--text-muted); margin: 0;">${escapeHtml(j.salary || '')} • ${escapeHtml(j.location || '')} • ${escapeHtml(formatActivityTime(j.createdAt))} ${j.closedAt ? '• Closed on ' + escapeHtml(j.closedAt) : ''}</p>
          </div>
        `;
      });
      applications.forEach(application => {
        modalContent += `
          <div style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
            <strong>${escapeHtml(application.jobTitle)}</strong>
            <span>Application ${escapeHtml(application.status)} · ${escapeHtml(formatActivityTime(application.createdAt))}</span>
          </div>
        `;
      });
      modalContent += '</div>';

      showCustomModal('💼 My Jobs & Applications', modalContent);
    });
  }

  if (myReqs) {
    myReqs.addEventListener('click', async () => {
      const data = await loadProfileCounts();
      const list = (data && data.myServices) ? data.myServices : [];
      const bookings = (data && data.myBookings) ? data.myBookings : [];
      
      let modalContent = '<div style="display: grid; gap: 0.85rem;">';
      if (list.length === 0 && bookings.length === 0) {
        modalContent += '<p style="color: var(--text-muted);">No bookings or service profiles yet.</p>';
      }
      bookings.forEach(booking => {
        modalContent += `
          <div style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
            <strong>${escapeHtml(booking.serviceTitle)}</strong>
            <span>Booking ${escapeHtml(booking.status)} · ${escapeHtml(formatActivityTime(booking.createdAt))}</span>
          </div>
        `;
      });
      list.forEach(s => {
        modalContent += `
          <div style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <strong style="font-size: 1rem; color: var(--text-main);">${escapeHtml(s.icon || '🛠️')} ${escapeHtml(s.title)}</strong>
              <span class="owner-pill">ACTIVE WORK PROFILE</span>
            </div>
            <p style="font-size: 0.84rem; color: var(--text-muted); margin: 0;">${escapeHtml(s.category)} • ${escapeHtml(s.price || 'Standard')} • ${escapeHtml(s.phone || 'Phone not provided')} • ${escapeHtml(formatActivityTime(s.createdAt))}</p>
            <div style="margin-top: 0.4rem;">
              <button class="outline-btn sm-btn" onclick="deleteServiceDirect(${Number(s.id)})" style="color: #dc2626; border-color: #fecaca; background: #fef2f2;">🗑️ Delete Work Profile</button>
            </div>
          </div>
        `;
      });
      modalContent += '</div>';

      showCustomModal('📋 My Service Requests & Profiles', modalContent);
    });
  }

  if (myPosts) {
    myPosts.addEventListener('click', async () => {
      const data = await loadProfileCounts();
      const list = (data && data.myPosts) ? data.myPosts : [];
      
      let modalContent = '<div style="display: grid; gap: 0.85rem;">';
      if (list.length === 0) {
        modalContent += '<p style="color: var(--text-muted);">No community notices posted yet.</p>';
      } else {
        list.forEach(p => {
          modalContent += `
            <div style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
              <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                <strong style="font-size: 1rem; color: var(--text-main);">${escapeHtml(p.title)}</strong>
                <span class="post-label">${escapeHtml(p.category || 'COMMUNITY')}</span>
              </div>
              <p style="font-size: 0.84rem; color: var(--text-muted); margin: 0;">${escapeHtml(p.detail || '')}</p>
              <span style="font-size: 0.76rem; color: var(--text-light);">Posted ${escapeHtml(formatActivityTime(p.createdAt))}</span>
            </div>
          `;
        });
      }
      modalContent += '</div>';

      showCustomModal('💬 My Community Posts', modalContent);
    });
  }

  if (settings) {
    settings.addEventListener('click', async () => {
      const historyData = await loadProfileCounts();
      const profile = user;
      const history = historyData && historyData.success ? historyData : {
        myJobs: [], activeJobs: [], fulfilledJobs: [], myServices: [], myPosts: [],
        jobCount: 0, activeJobCount: 0, fulfilledJobCount: 0, serviceCount: 0,
        postCount: 0, bookingCount: 0, applicationCount: 0
      };
      const activityRows = [
        ['Active Jobs', history.activeJobCount || 0],
        ['Fulfilled / Helper Found Jobs', history.fulfilledJobCount || 0],
        ['Services', history.serviceCount],
        ['Community posts', history.postCount],
        ['Service bookings', history.bookingCount || 0],
        ['Job applications', history.applicationCount || 0]
      ].map(([label, count]) => '<div class="account-summary-row"><span>' + label + '</span><strong>' + count + '</strong></div>').join('');
      const fulfilledJobs = Array.isArray(history.fulfilledJobs)
        ? history.fulfilledJobs.filter(job => job.status === 'fulfilled')
        : [];
      const fulfilledJobRows = fulfilledJobs.length
        ? fulfilledJobs.map(job => '<div class="account-summary-row" style="display:grid;gap:0.3rem;">' +
          '<strong>' + escapeHtml(job.title) + '</strong>' +
          '<span>Salary: ' + escapeHtml(job.salary || 'Not listed') + '</span>' +
          '<span>Location: ' + escapeHtml(job.location || 'Not listed') + '</span>' +
          '<span>Closed: ' + escapeHtml(job.closedAt || 'Date unavailable') + '</span>' +
          '</div>').join('')
        : '<p>No helper found / fulfilled jobs yet.</p>';
      const modalContent = '<div class="account-summary">' +
        '<p class="account-summary-status">' + (profile.phoneVerified ? '✔ Phone / OTP verified' : 'Phone not verified') + '</p>' +
        '<div class="account-summary-contact"><span>Email</span><strong>' + (profile.email || 'Not available') + '</strong><span>Phone</span><strong>' + (profile.phone || 'Not provided') + '</strong></div>' +
        '<h3>Activity totals</h3>' + activityRows +
        '<h3>Helper Found / Fulfilled Jobs</h3>' + fulfilledJobRows +
        '</div>';
      showCustomModal('⚙️ Account & Privacy', modalContent);
      announceVoiceAction('Opening account and privacy settings.');
    });
  }
}

// Global helper for profile modal direct actions
window.deleteServiceDirect = async function(id) {
  if (confirm('Are you sure you want to delete this service work profile?')) {
    const res = await fetchJson('/services/' + id, { method: 'DELETE' });
    if (res && res.success) {
      alert('Service work profile deleted successfully.');
      window.location.reload();
    }
  }
};

function showCustomModal(title, htmlContent) {
  if (activeChatRefreshTimer) {
    clearInterval(activeChatRefreshTimer);
    activeChatRefreshTimer = null;
  }
  let modal = document.getElementById('customHistoryModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'customHistoryModal';
    modal.className = 'modal-overlay';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-card" style="max-height: 80vh; overflow-y: auto;">
      <div class="modal-header">
        <h2>${title}</h2>
        <button class="icon-btn" onclick="document.getElementById('customHistoryModal').classList.remove('open')">✕</button>
      </div>
      <div style="margin-top: 0.85rem;">
        ${htmlContent}
      </div>
    </div>
  `;

  modal.classList.add('open');
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
}

function openEmailOtpDialog({ purpose, title, email, resetPassword, onSuccess }) {
  showCustomModal(title, `
    <div class="otp-dialog">
      <label for="emailOtpAddress">Email address</label>
      <input id="emailOtpAddress" type="email" autocomplete="email" required value="${escapeHtml(email || '')}" />
      <button class="outline-btn" id="sendEmailOtpBtn" type="button">Send 6-digit code</button>
      ${resetPassword ? '<button class="text-btn" id="useExistingResetCodeBtn" type="button">I already have a reset code</button>' : ''}
      <div class="email-otp-verify hidden" id="emailOtpVerifyFields">
        <label for="emailOtpCode">${resetPassword ? '6-digit code from Email or Support/Admin' : '6-digit code'}</label>
        <input id="emailOtpCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required />
        ${resetPassword ? `
          <label for="emailOtpNewPassword">New password</label>
          <input id="emailOtpNewPassword" type="password" minlength="6" maxlength="40" autocomplete="new-password" required />
        ` : ''}
        <button class="primary-btn" id="verifyEmailOtpBtn" type="button">${resetPassword ? 'Reset password' : 'Verify email'}</button>
      </div>
      <p class="otp-verification-status" id="emailOtpStatus" role="status" aria-live="polite"></p>
    </div>
  `);
  const addressInput = document.getElementById('emailOtpAddress');
  const status = document.getElementById('emailOtpStatus');
  document.getElementById('useExistingResetCodeBtn')?.addEventListener('click', () => {
    document.getElementById('emailOtpVerifyFields')?.classList.remove('hidden');
    if (status) status.textContent = 'Enter your email, 6-digit one-time reset code, and new password.';
    document.getElementById('emailOtpCode')?.focus();
  });
  document.getElementById('sendEmailOtpBtn')?.addEventListener('click', async event => {
    const address = addressInput ? addressInput.value.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      if (status) status.textContent = 'Enter a valid email address.';
      return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    if (status) status.textContent = 'Sending code...';
    const result = await fetchJson('/auth/send-email-otp', {
      method: 'POST',
      body: JSON.stringify({ email: address, purpose })
    });
    button.disabled = false;
    if (!result || !result.success) {
      if (status) status.textContent = (result && result.error) || 'The email code could not be sent.';
      return;
    }
    document.getElementById('emailOtpVerifyFields')?.classList.remove('hidden');
    if (status) status.textContent = result.message;
  });
  document.getElementById('verifyEmailOtpBtn')?.addEventListener('click', async event => {
    const address = addressInput ? addressInput.value.trim() : '';
    const otp = document.getElementById('emailOtpCode')?.value.trim() || '';
    const newPassword = document.getElementById('emailOtpNewPassword')?.value || '';
    if (!/^\d{6}$/.test(otp)) {
      if (status) status.textContent = 'Enter the 6-digit code from your email.';
      return;
    }
    if (resetPassword && newPassword.length < 6) {
      if (status) status.textContent = 'New password must be at least 6 characters.';
      return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    if (status) status.textContent = 'Verifying code...';
    const result = await fetchJson('/auth/verify-email-otp', {
      method: 'POST',
      body: JSON.stringify({ email: address, purpose, otp, ...(resetPassword ? { newPassword } : {}) })
    });
    button.disabled = false;
    if (!result || !result.success) {
      if (status) status.textContent = (result && result.error) || 'The code could not be verified.';
      return;
    }
    document.getElementById('customHistoryModal')?.classList.remove('open');
    if (onSuccess) onSuccess(address, result);
  });
}

// ========================================================
// INTERACTIVE MULTI-STEP POST MODAL ENGINE
// ========================================================
function setupInteractivePostModal() {
  const openBtn = document.getElementById('openPostSheetBtn');
  const modal = document.getElementById('createPostModal');
  const closeBtn = document.getElementById('closePostModalBtn');

  const selectView = document.getElementById('postTypeSelectView');
  const jobForm = document.getElementById('jobFormView');
  const serviceForm = document.getElementById('serviceFormView');
  const communityForm = document.getElementById('communityFormView');

  if (!openBtn || !modal) return;

  openBtn.addEventListener('click', () => {
    resetPostModal();
    modal.classList.add('open');
  });

  if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('open'));
  document.querySelectorAll('.close-modal-step-btn').forEach(btn => {
    btn.addEventListener('click', () => modal.classList.remove('open'));
  });

  document.querySelectorAll('.back-to-type-btn').forEach(btn => {
    btn.addEventListener('click', () => resetPostModal());
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  const selectJobBtn = document.getElementById('selectJobTypeBtn');
  const selectServiceBtn = document.getElementById('selectServiceTypeBtn');
  const selectCommunityBtn = document.getElementById('selectCommunityTypeBtn');

  if (selectJobBtn) selectJobBtn.addEventListener('click', () => openPostForm('job'));
  if (selectServiceBtn) selectServiceBtn.addEventListener('click', () => openPostForm('service'));
  if (selectCommunityBtn) selectCommunityBtn.addEventListener('click', () => openPostForm('community'));

  const user = getCurrentUser();
  const curLoc = localStorage.getItem('karyamitraLocation') || 'Hyderabad, Telangana';

  if (document.getElementById('jobPosterNameInput')) document.getElementById('jobPosterNameInput').value = user.name || '';
  if (document.getElementById('jobPhoneInput')) document.getElementById('jobPhoneInput').value = user.phone || '';
  if (document.getElementById('jobLocationInput')) document.getElementById('jobLocationInput').value = curLoc;

  if (document.getElementById('serviceProviderNameInput')) document.getElementById('serviceProviderNameInput').value = user.name || '';
  if (document.getElementById('servicePhoneInput')) document.getElementById('servicePhoneInput').value = user.phone || '';
  if (document.getElementById('serviceLocationInput')) document.getElementById('serviceLocationInput').value = curLoc;

  if (document.getElementById('communityNameInput')) document.getElementById('communityNameInput').value = user.name || '';
  if (document.getElementById('communityPhoneInput')) document.getElementById('communityPhoneInput').value = user.phone || '';
  if (document.getElementById('communityLocationInput')) document.getElementById('communityLocationInput').value = curLoc;

  if (jobForm) {
    jobForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        type: 'job',
        title: document.getElementById('jobTitleInput').value.trim(),
        salary: document.getElementById('jobSalaryInput').value.trim(),
        timing: document.getElementById('jobTimingInput').value.trim(),
        contactName: document.getElementById('jobPosterNameInput').value.trim(),
        phone: document.getElementById('jobPhoneInput').value.trim(),
        email: user.email || '',
        location: document.getElementById('jobLocationInput').value.trim(),
        description: document.getElementById('jobDescInput').value.trim()
      };

      const res = await fetchJson('/post', { method: 'POST', body: JSON.stringify(payload) });

      if (res && res.success) {
        modal.classList.remove('open');
        announceVoiceAction('Your job post was accepted and published.');
        alert('🎉 Job Opening published live! It is now visible on the Work and Home pages.');
        if (window.location.pathname.includes('work')) initWorkPage();
        else if (window.location.pathname.includes('home')) initHomePage();
        else window.location.href = 'work.html';
      } else {
        alert((res && res.error) || 'Your job could not be published. Please try again.');
      }
    });
  }

  if (serviceForm) {
    serviceForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        type: 'service',
        category: document.getElementById('serviceCategorySelect').value,
        title: document.getElementById('serviceTitleInput').value.trim(),
        price: document.getElementById('servicePriceInput').value.trim(),
        contactName: document.getElementById('serviceProviderNameInput').value.trim(),
        phone: document.getElementById('servicePhoneInput').value.trim(),
        email: user.email || '',
        location: document.getElementById('serviceLocationInput').value.trim(),
        description: document.getElementById('serviceDescInput').value.trim()
      };

      const res = await fetchJson('/post', { method: 'POST', body: JSON.stringify(payload) });

      if (res && res.success) {
        modal.classList.remove('open');
        announceVoiceAction('Your service post was accepted and published.');
        alert('🎉 Your Service has been listed live! Neighbors can now call and book you.');
        if (window.location.pathname.includes('services')) initServicesPage();
        else window.location.href = 'services.html';
      } else {
        alert((res && res.error) || 'Your service could not be published. Please try again.');
      }
    });
  }

  if (communityForm) {
    communityForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        type: 'community',
        category: document.getElementById('communityCategorySelect').value,
        title: document.getElementById('communityTitleInput').value.trim(),
        contactName: document.getElementById('communityNameInput').value.trim(),
        phone: document.getElementById('communityPhoneInput').value.trim(),
        email: user.email || '',
        location: document.getElementById('communityLocationInput').value.trim(),
        description: document.getElementById('communityDescInput').value.trim()
      };

      const res = await fetchJson('/post', { method: 'POST', body: JSON.stringify(payload) });

      if (res && res.success) {
        modal.classList.remove('open');
        announceVoiceAction('Your community post was accepted and published.');
        alert('🎉 Community Notice published live to the neighborhood feed!');
        if (window.location.pathname.includes('community')) initCommunityPage();
        else window.location.href = 'community.html';
      } else {
        alert((res && res.error) || 'Your community post could not be published. Please try again.');
      }
    });
  }
}

function resetPostModal() {
  const selectView = document.getElementById('postTypeSelectView');
  const jobForm = document.getElementById('jobFormView');
  const serviceForm = document.getElementById('serviceFormView');
  const communityForm = document.getElementById('communityFormView');

  if (selectView) selectView.classList.remove('hidden');
  if (jobForm) jobForm.classList.add('hidden');
  if (serviceForm) serviceForm.classList.add('hidden');
  if (communityForm) communityForm.classList.add('hidden');
}

function openPostForm(type) {
  const modal = document.getElementById('createPostModal');
  const selectView = document.getElementById('postTypeSelectView');
  const jobForm = document.getElementById('jobFormView');
  const serviceForm = document.getElementById('serviceFormView');
  const communityForm = document.getElementById('communityFormView');

  if (modal) modal.classList.add('open');
  if (selectView) selectView.classList.add('hidden');
  if (jobForm) jobForm.classList.add('hidden');
  if (serviceForm) serviceForm.classList.add('hidden');
  if (communityForm) communityForm.classList.add('hidden');

  if (type === 'job' && jobForm) jobForm.classList.remove('hidden');
  if (type === 'service' && serviceForm) serviceForm.classList.remove('hidden');
  if (type === 'community' && communityForm) communityForm.classList.remove('hidden');
}
