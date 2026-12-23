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

  if (redirectStoredUserToHome && !(entryPageName === 'index.html' && window.__karyamitraSplashPending)) {
    window.location.replace('home.html');
  }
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
  const userLanguage = getCurrentUser().language;
  if (userLanguage) localStorage.setItem('karyamitraLanguage', userLanguage);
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
  if (user.area || user.city || user.state) {
    localStorage.setItem('karyamitraLocationMeta', JSON.stringify({
      location: user.location || '',
      area: user.area || '',
      city: user.city || '',
      state: user.state || ''
    }));
  }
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
  let latestReportTarget = null;
  const loadThread = async () => {
    const data = await fetchJson('/messages/thread?' + threadQuery + '&viewerEmail=' + encodeURIComponent(user.email));
    const container = document.getElementById('chatMessages');
    if (!data || !data.success) {
      if (container) container.textContent = (data && data.error) || 'The conversation could not be loaded.';
      return data;
    }
    if (!container) return data;
    latestReportTarget = data.messages.slice().reverse().find(message =>
      String(message.senderEmail || '').toLowerCase() !== user.email.toLowerCase()) || null;
    const reportButton = document.getElementById('reportChatBtn');
    if (reportButton) reportButton.hidden = !latestReportTarget;
    container.innerHTML = data.messages.length
      ? data.messages.map(message => `
          <article class="chat-message ${message.senderEmail === user.email.toLowerCase() ? 'chat-message-own' : ''}">
            <strong>${escapeHtml(message.senderName || 'Member')}</strong>
            <p>${escapeHtml(message.text)}</p>
            <small>${escapeHtml(formatActivityTime(message.createdAt))}</small>
            ${message.senderEmail === user.email.toLowerCase()
              ? `<button type="button" class="outline-btn sm-btn chat-delete-btn" data-message-id="${escapeHtml(message.id)}">🗑️ Unsend</button>`
              : ''}
          </article>`).join('')
      : '<p class="tool-copy">Start the conversation with a message.</p>';
    container.scrollTop = container.scrollHeight;
    return data;
  };
  showCustomModal('💬 ' + escapeHtml(conversation.listingTitle || 'Direct message'), `
    <div class="chat-dialog">
      <p class="tool-copy">Conversation with ${escapeHtml(conversation.otherPartyName || conversation.ownerName || 'listing owner')}</p>
      <button type="button" class="outline-btn sm-btn chat-report-btn" id="reportChatBtn" hidden>🚨 Report</button>
      <div class="chat-messages" id="chatMessages" aria-live="polite"></div>
      <form class="chat-compose" id="chatComposeForm">
        <textarea id="chatMessageInput" maxlength="5000" aria-label="Message" placeholder="Write a message..." required></textarea>
        <button class="primary-btn" id="sendChatMessageBtn" type="submit">Send</button>
      </form>
    </div>
  `);
  await loadThread();
  const reportChatBtn = document.getElementById('reportChatBtn');
  if (reportChatBtn) reportChatBtn.addEventListener('click', () => {
    if (latestReportTarget) {
      reportListing({
        targetType: 'message',
        targetId: latestReportTarget.id,
        targetEmail: latestReportTarget.senderEmail
      });
    }
  });
  const chatMessages = document.getElementById('chatMessages');
  if (chatMessages) chatMessages.addEventListener('click', async event => {
    const button = event.target.closest('.chat-delete-btn');
    if (!button) return;
    button.disabled = true;
    const result = await fetchJson('/messages/' + encodeURIComponent(button.dataset.messageId), {
      method: 'DELETE',
      body: JSON.stringify({ senderEmail: user.email })
    });
    if (!result || !result.success) {
      button.disabled = false;
      alert((result && result.error) || 'Your message could not be deleted.');
      return;
    }
    await loadThread();
  });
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

function isSupportTicketClosed(ticket) {
  if (ticket.status === 'resolved') return true;
  const latestAgentReplyAt = (ticket.replies || [])
    .filter(reply => reply.senderRole === 'agent')
    .reduce((latest, reply) => Math.max(latest, new Date(reply.createdAt || 0).getTime() || 0), 0);
  return Boolean(latestAgentReplyAt && Date.now() - latestAgentReplyAt >= 24 * 60 * 60 * 1000);
}

function showClosedSupportChatNotice() {
  showCustomModal('Support chat closed', `
    <div class="support-closed-notice">
      <p>This support chat is closed. Please start a fresh Help chat for new issues.</p>
      <a class="primary-btn" href="help.html">Start a fresh Help chat</a>
    </div>
  `);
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
    } else if (!serviceData) {
      serviceGrid.innerHTML = '<div class="data-state">Services are unavailable right now.</div>';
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
  const ticketClosed = isSupportTicketClosed(ticket);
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
      ${ticketClosed ? '<div class="support-closed-notice"><p>This support chat is closed. Please start a fresh Help chat for new issues.</p><a class="primary-btn" href="help.html">Start a fresh Help chat</a></div>' : ''}
      <form class="chat-compose" id="supportTicketReplyForm" ${ticketClosed ? 'hidden' : ''}>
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
      if (result && result.error === 'This support chat is closed. Please start a fresh Help chat for new issues.') {
        showClosedSupportChatNotice();
        return;
      }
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

async function openMessageArchive() {
  const user = getCurrentUser();
  if (!user.email) {
    alert('Sign in to view your message archive.');
    return;
  }
  const data = await fetchJson('/messages/threads?email=' + encodeURIComponent(user.email));
  if (!data || !data.success) {
    alert((data && data.error) || 'Your message archive could not be loaded.');
    return;
  }
  const rows = (data.threads || []).map(thread => {
    const lastMessage = thread.lastMessage || {};
    const sentByUser = lastMessage.senderEmail === user.email.toLowerCase();
    const otherParty = thread.otherPartyName || thread.otherPartyEmail || 'Member';
    const senderLabel = sentByUser ? (user.name || 'You') + ' (' + user.email + ')' : otherParty;
    const recipientLabel = sentByUser ? otherParty : (user.name || 'You') + ' (' + user.email + ')';
    return `<button type="button" class="archive-thread-entry" data-thread-id="${escapeHtml(thread.threadId)}">
      <strong>${escapeHtml(thread.listingTitle || 'Direct message')}</strong>
      <span>From ${escapeHtml(senderLabel)} to ${escapeHtml(recipientLabel)}</span>
      <small>${escapeHtml(formatFullDateTime(lastMessage.createdAt))}</small>
      <p>${escapeHtml(String(lastMessage.text || '').slice(0, 120))}</p>
    </button>`;
  }).join('');
  showCustomModal('Message Archive', `<div class="message-archive-list">${rows || '<p class="tool-copy">No messages yet.</p>'}</div>`);
  document.querySelectorAll('.archive-thread-entry').forEach(button => button.addEventListener('click', () => {
    const thread = data.threads.find(item => item.threadId === button.dataset.threadId);
    if (thread) openListingChat({
      threadId: thread.threadId,
      listingType: thread.listingType,
      listingId: thread.listingId,
      listingTitle: thread.listingTitle,
      otherPartyName: thread.otherPartyName
    });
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
  const summary = document.getElementById('recentHelpSummary');
  if (!list) return;
  if (!user.email) {
    list.innerHTML = '<p class="tool-copy">Sign in to see your recent help chats and support tickets.</p>';
    if (summary) summary.textContent = 'Sign in to track';
    return;
  }
  if (status) status.textContent = 'Loading...';
  if (summary) summary.textContent = 'Loading…';
  let entries;
  try {
    entries = await loadHelpHistoryData(user.email);
  } catch (error) {
    if (status) status.textContent = 'Unable to refresh';
    list.innerHTML = '<p class="tool-copy">Recent help history could not be loaded. Please try again.</p>';
    if (summary) summary.textContent = 'Unavailable';
    return;
  }
  const recentEntry = entries[0];
  list.innerHTML = recentEntry
    ? renderHelpHistoryEntry(recentEntry, 0)
    : '<p class="tool-copy">No recent help chats or support tickets yet.</p>';
  if (status) status.textContent = recentEntry ? '' : 'No recent activity';
  if (summary) {
    if (!recentEntry) summary.textContent = 'No recent chats';
    else if (recentEntry.type === 'ticket') {
      const ticket = recentEntry.ticket;
      const number = ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6));
      summary.textContent = number + ' · ' + (ticket.status || 'Open');
    } else summary.textContent = 'AI chat available';
  }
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
    const ticketClosed = isSupportTicketClosed(ticket);
    if (ticketNumberLabel) ticketNumberLabel.textContent = ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6));
    if (ticketCopyButton) ticketCopyButton.hidden = false;
    if (ticketNotice) {
      ticketNotice.textContent = ticketClosed
        ? 'This support chat is closed. Please start a fresh Help chat for new issues.'
        : 'A human agent has been notified. Reply here to add details or continue the conversation.';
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
        ${repliesMarkup || '<p class="tool-copy">There are no human-agent replies yet.</p>'}
        ${ticketClosed ? '<a class="primary-btn" href="help.html">Start a fresh Help chat</a>' : ''}`;
      ticketMessages.scrollTop = ticketMessages.scrollHeight;
    }
    if (ticketReplyForm) ticketReplyForm.hidden = ticketClosed;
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
      if (result && result.error === 'This support chat is closed. Please start a fresh Help chat for new issues.') {
        renderTicket({ ...supportTicket, status: 'resolved' });
        return;
      }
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
      } else if (!communityData) {
        communityList.innerHTML = '<div class="data-state">Community updates are unavailable right now.</div>';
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

function notificationClearStorageKey(email) {
  return 'karyamitraNotificationsClearedAt:' + String(email || '').trim().toLowerCase();
}

async function clearNotificationsForUser(email, nowIso = new Date().toISOString()) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  localStorage.setItem('karyamitraNotifClearedAt', nowIso);
  const localKey = notificationClearStorageKey(normalizedEmail);
  localStorage.setItem(localKey, nowIso);
  const currentUser = getCurrentUser();
  if (currentUser.email && currentUser.email.trim().toLowerCase() === normalizedEmail) {
    storeCurrentUser({ ...currentUser, notificationsClearedAt: nowIso });
  }
  const result = await fetchJson('/notifications/clear', {
    method: 'POST',
    body: JSON.stringify({ email: normalizedEmail })
  });
  if (!result || !result.success) {
    console.warn('Notifications were cleared on this device but could not sync:', (result && result.error) || 'Request failed.');
    return null;
  }
  const serverTimestamp = new Date(result.notificationsClearedAt || (result.user && result.user.notificationsClearedAt) || 0).getTime();
  if (serverTimestamp > 0) {
    const savedTimestamp = new Date(serverTimestamp).toISOString();
    localStorage.setItem(localKey, savedTimestamp);
    localStorage.setItem('karyamitraNotifClearedAt', savedTimestamp);
  }
  if (currentUser.email && currentUser.email.trim().toLowerCase() === normalizedEmail && result.user) {
    storeCurrentUser({ ...currentUser, ...result.user });
  }
  return serverTimestamp;
}

async function loadNotificationItems() {
  const user = getCurrentUser();
  if (!user.email) return { items: [], unread: 0 };
  const [messageData, tickets] = await Promise.all([
    fetchJson('/messages/threads?email=' + encodeURIComponent(user.email)),
    loadMySupportTickets(user.email).catch(() => [])
  ]);
  const email = user.email.toLowerCase();
  const clearedAtMs = Math.max(
    Date.parse(user.notificationsClearedAt || '') || 0,
    Date.parse(localStorage.getItem('karyamitraNotifClearedAt') || '') || 0,
    Date.parse(localStorage.getItem(notificationClearStorageKey(email)) || '') || 0,
    Date.parse(messageData && messageData.notificationsClearedAt || '') || 0
  );
  const items = [];
  (messageData && messageData.success ? messageData.threads : []).forEach(thread => {
    const lastMessage = thread.lastMessage || {};
    const item = { ...thread, createdAt: thread.createdAt || lastMessage.createdAt };
    const rawTimestamp = item.updatedAt || item.lastMessageAt || item.createdAt;
    const itemMs = Date.parse(rawTimestamp) || 0;
    items.push({
      type: 'message',
      thread,
      rawTimestamp,
      itemMs,
      timestamp: itemMs,
      senderEmail: lastMessage.senderEmail,
      unread: Number(thread.unreadCount) > 0,
      text: notificationPreviewText(thread, email)
    });
  });
  tickets.forEach(ticket => {
    const replies = (ticket.replies || []).filter(reply => reply.senderRole === 'agent');
    if (!replies.length) return;
    const latestReply = replies[replies.length - 1];
    const item = { ...ticket, updatedAt: latestReply.createdAt || ticket.updatedAt };
    const rawTimestamp = item.updatedAt || item.lastMessageAt || item.createdAt;
    const itemMs = Date.parse(rawTimestamp) || 0;
    const lastReadAt = Number(localStorage.getItem(getSupportReadStorageKey(ticket.id)) || 0);
    const ticketNumber = ticket.ticketNumber || ('KM-' + String(ticket.id).slice(-6));
    items.push({
      type: 'support',
      ticket,
      rawTimestamp,
      itemMs,
      timestamp: itemMs,
      senderEmail: latestReply.senderEmail || '',
      unread: itemMs > lastReadAt,
      ticketNumber,
      text: (latestReply.senderRole === 'agent' ? '🧑‍💼 ' : '💬 ')
        + (latestReply.senderName || 'Support Agent') + ' replied on #' + ticketNumber
    });
  });
  const visibleItems = items.filter(item => item.itemMs > clearedAtMs
    && (!item.senderEmail || String(item.senderEmail).trim().toLowerCase() !== email));
  visibleItems.sort((left, right) => right.timestamp - left.timestamp);
  const unread = visibleItems.filter(item => item.unread).length;
  return { items: visibleItems.slice(0, 10), unread };
}

async function openNotificationsModal() {
  const clearRevision = notificationClearRevision;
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
      <span class="notification-item-content"><strong>${escapeHtml(targetName)}</strong><span>${escapeHtml(item.text)}</span><small>${escapeHtml(formatFullDateTime(item.timestamp))}</small></span>
    </button>`;
  }).join('') : '<p class="tool-copy">All caught up!</p>';
  showCustomModal('🔔 Notifications', `
    <div id="notificationsModal">
      <div class="notification-modal-actions">
        <button class="outline-btn" id="clearNotificationsBtn" type="button">Clear</button>
      </div>
      <div class="notification-list">${rows}</div>
    </div>
  `);
  const clearButton = document.getElementById('clearNotificationsBtn');
  if (clearButton) clearButton.addEventListener('click', async () => {
    clearButton.disabled = true;
    notificationClearRevision += 1;
    const nowIso = new Date().toISOString();
    localStorage.setItem('karyamitraNotifClearedAt', nowIso);
    const currentUser = getCurrentUser();
    storeCurrentUser({ ...currentUser, notificationsClearedAt: nowIso });
    document.getElementById('notificationsModal').querySelector('.notification-list').innerHTML = '<p class="tool-copy">All caught up!</p>';
    document.querySelectorAll('.notification-item.is-unread').forEach(item => item.classList.remove('is-unread'));
    updateNotificationBadge(0);
    try {
      await clearNotificationsForUser(user.email, nowIso);
    } catch (error) {
      console.warn('Notifications could not be cleared:', error);
    } finally {
      clearButton.disabled = false;
    }
  });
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
  if (clearRevision === notificationClearRevision) updateNotificationBadge(result.unread);
}

function updateNotificationBadge(count) {
  const badge = document.getElementById('notifBadge');
  if (!badge) return;
  const unread = Number(count) || 0;
  badge.textContent = unread > 99 ? '99+' : String(unread);
  badge.hidden = unread === 0;
}

let notificationClearRevision = 0;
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
    const clearRevision = notificationClearRevision;
    try {
      const data = await loadNotificationItems();
      if (clearRevision === notificationClearRevision) updateNotificationBadge(data.unread);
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
    if (result.user.language) localStorage.setItem('karyamitraLanguage', result.user.language);
    if (Object.prototype.hasOwnProperty.call(updates, 'voiceEnabled')) {
      localStorage.setItem('karyamitraVoiceResponses', result.user.voiceEnabled === true ? 'on' : 'off');
    }
  }
  return result || { success: false, error: 'Profile update could not be saved.' };
}

function parseLocationMeta(location) {
  const parts = String(location || '').split(',').map(part => part.trim()).filter(Boolean);
  if (parts.length >= 3) return { area: parts[0], city: parts[1], state: parts[2] };
  if (parts.length === 2) return { area: '', city: parts[0], state: parts[1] };
  return { area: '', city: parts[0] || '', state: '' };
}

function getSelectedLocationMeta() {
  const savedMeta = localStorage.getItem('karyamitraLocationMeta');
  if (savedMeta) {
    try {
      const meta = JSON.parse(savedMeta);
      if (meta && typeof meta === 'object') {
        return {
          area: String(meta.area || '').trim(),
          city: String(meta.city || '').trim(),
          state: String(meta.state || '').trim()
        };
      }
    } catch (error) {
      console.warn('Saved location details could not be read:', error);
    }
  }
  const user = getCurrentUser();
  if (user.area || user.city || user.state) {
    return {
      area: String(user.area || '').trim(),
      city: String(user.city || '').trim(),
      state: String(user.state || '').trim()
    };
  }
  return parseLocationMeta(localStorage.getItem('karyamitraLocation') || user.location || '');
}

function getListingLocationMeta(location) {
  const currentLocation = localStorage.getItem('karyamitraLocation') || '';
  const profileLocation = getCurrentUser().location || '';
  const normalizedLocation = String(location || '').trim().toLowerCase();
  if ([currentLocation, profileLocation].some(saved =>
    saved && normalizedLocation === saved.trim().toLowerCase())) {
    return getSelectedLocationMeta();
  }
  return parseLocationMeta(location);
}

function withCity(endpoint) {
  const location = getSelectedLocationMeta();
  if (!location.area && !location.city && !location.state) return endpoint;
  const separatorIndex = endpoint.indexOf('?');
  const path = separatorIndex < 0 ? endpoint : endpoint.slice(0, separatorIndex);
  const params = new URLSearchParams(separatorIndex < 0 ? '' : endpoint.slice(separatorIndex + 1));
  ['area', 'city', 'state'].forEach(field => {
    if (location[field]) params.set(field, location[field]);
  });
  return path + '?' + params.toString();
}

function renderLocationMatchPill(listing) {
  const tiers = {
    area: { label: '📍 Your Area', className: 'area' },
    city: { label: '🏙️ In City', className: 'city' },
    state: { label: '🗺️ In State', className: 'state' }
  };
  const tier = tiers[listing && listing.matchTier];
  return tier
    ? `<span class="location-match-pill location-match-${tier.className}">${tier.label}</span>`
    : '';
}

function formatHyperlocalCountLabel(data, fallback) {
  const location = getSelectedLocationMeta();
  if (!location.area && !location.city && !location.state) return fallback;
  const count = (field, defaultValue) => {
    const value = Number(data && data[field]);
    return Number.isFinite(value) ? value : defaultValue;
  };
  const labels = [];
  if (location.city) labels.push(`${count('cityCount', count('total', 0))} in ${location.city}`);
  else if (location.state) labels.push(`${count('stateCount', count('total', 0))} in ${location.state}`);
  else if (location.area) labels.push(`${count('areaCount', count('total', 0))} near ${location.area}`);
  if (location.area && location.city) labels.push(`${count('areaCount', 0)} near ${location.area}`);
  return labels.join(' · ') || fallback;
}

function setHyperlocalCountBadge(badge, data, fallback) {
  if (!badge) return;
  const location = getSelectedLocationMeta();
  badge.classList.toggle('hyperlocal-count', Boolean(location.area || location.city || location.state));
  badge.textContent = formatHyperlocalCountLabel(data, fallback);
}

// Check if an item belongs to the current user
function isItemOwned(item) {
  const user = getCurrentUser();
  return Boolean(item && item.ownerEmail && user.email
    && item.ownerEmail.trim().toLowerCase() === user.email.trim().toLowerCase());
}

function getListingTrustBadges(listing) {
  const badges = [];
  const joined = listing.ownerJoinedAt ? new Date(listing.ownerJoinedAt) : null;
  if (joined && !Number.isNaN(joined.getTime())) {
    badges.push(`<span class="listing-trust-badge">Joined ${escapeHtml(joined.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</span>`);
  }
  if (listing.ownerPhoneVerified) badges.push('<span class="listing-trust-badge">✔ Phone Verified</span>');
  if (listing.ownerVerificationStatus === 'verified') {
    badges.push('<span class="listing-trust-badge listing-trust-badge-verified">🏪 Shop/Work Verified</span>');
  } else if (listing.ownerVerificationStatus === 'pending' && Number(listing.ownerProofCount) > 0) {
    badges.push('<span class="listing-trust-badge listing-trust-badge-pending">📸 Photo Added</span>');
  }
  return badges.join('');
}

function formatRupeeAmount(value) {
  const amount = value == null ? '' : String(value).trim();
  if (!amount || !/\d/.test(amount)) return amount || 'Price not specified';
  if (/^₹\s*/.test(amount)) return '₹' + amount.replace(/^₹\s*/, '');
  if (/^(?:rs\.?|inr)\s*/i.test(amount)) return '₹' + amount.replace(/^(?:rs\.?|inr)\s*/i, '');
  return '₹' + amount;
}

function formatWorkNeededDate(value) {
  const dateValue = String(value || '').trim();
  if (!dateValue) return 'Not specified';
  const dateParts = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = dateParts
    ? new Date(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3]))
    : new Date(dateValue);
  return Number.isNaN(date.getTime())
    ? 'Not specified'
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatWorkTime(value) {
  const timeValue = String(value || '').trim();
  if (!timeValue || timeValue === '00:00') return 'Flexible / Anytime';
  const timeParts = timeValue.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!timeParts) return timeValue;
  const date = new Date(2000, 0, 1, Number(timeParts[1]), Number(timeParts[2]));
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function openListingDetailsModal(card, listing, type) {
  let modal = document.getElementById('listingDetailsModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'listingDetailsModal';
    modal.className = 'listing-details-overlay';
    modal.setAttribute('aria-hidden', 'true');
    document.body.appendChild(modal);
  }

  const owned = isItemOwned(listing);
  const posterName = type === 'job' ? listing.contactName
    : type === 'service' ? listing.providerName : listing.contactName;
  const description = type === 'community' ? (listing.detail || listing.content || '')
    : (listing.description || '');
  const amount = type === 'job' ? formatRupeeAmount(listing.salary)
    : type === 'service' ? formatRupeeAmount(listing.price) : '';
  const workTime = formatWorkTime(listing.time || listing.timing);
  const actions = type === 'job'
    ? owned ? [['helper-found-btn', '✅ Found Helper'], ['delete-job-btn', 'Delete']]
      : [['apply-btn', 'Apply'], ['call-employer-btn', 'Call'], ['message-listing-btn', 'Message'], ['report-listing-btn', 'Report']]
    : type === 'service'
      ? owned ? [['delete-profile-btn', 'Delete']]
        : [['call-pro-btn', 'Call'], ['message-listing-btn', 'Message'], ['book-pro-btn', 'Book'], ['report-listing-btn', 'Report']]
      : owned ? [['delete-post-btn', 'Delete']]
        : [['helpful-btn', 'Helpful'], ['reply-btn', 'Reply'], ['call-btn', 'Call'], ['message-listing-btn', 'Message'], ['report-listing-btn', 'Report']];
  const actionButtons = actions.map(([className, label]) => card.querySelector('.' + className)
    ? `<button type="button" class="outline-btn sm-btn listing-detail-action" data-proxy-action="${className}">${label}</button>`
    : '').join('');
  const introButton = card.querySelector('.owner-intro-btn');

  modal.innerHTML = `
    <section class="listing-details-card" role="dialog" aria-modal="true" aria-labelledby="listingDetailsTitle" tabindex="-1">
      <header class="listing-details-header">
        <div><p class="eyebrow">${escapeHtml(listing.category || 'Listing')}</p><h2 id="listingDetailsTitle">${escapeHtml(listing.title || 'Listing details')}</h2></div>
        <button type="button" class="icon-btn listing-details-close" aria-label="Close listing details">×</button>
      </header>
      ${amount ? `<p class="listing-details-price">${escapeHtml(amount)}</p>` : ''}
      <p class="listing-details-description">${escapeHtml(description || 'No description provided.')}</p>
      <div class="listing-details-meta">
        <span><strong>Posted by</strong> ${escapeHtml(posterName || 'Community member')}</span>
        <span><strong>Locality</strong> ${escapeHtml(listing.location || 'Not specified')}</span>
        <span><strong>Work Needed On</strong> ${escapeHtml(formatWorkNeededDate(listing.date))}</span>
        <span><strong>Work Time</strong> ${escapeHtml(workTime)}</span>
        <span><strong>Posted On:</strong> ${escapeHtml(formatActivityTime(listing.createdAt))}</span>
      </div>
      <div class="listing-details-trust">${getListingTrustBadges(listing) || '<span class="listing-trust-badge">No verification badges</span>'}</div>
      ${listing.ownerEmail ? '<button type="button" class="outline-btn sm-btn listing-details-photos">View Shop/Work Photos</button>' : ''}
      <div class="listing-details-actions">${actionButtons}</div>
    </section>`;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');

  const close = () => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  };
  modal.querySelector('.listing-details-close').addEventListener('click', close);
  modal.onclick = event => {
    if (event.target === modal) close();
  };
  modal.querySelectorAll('[data-proxy-action]').forEach(button => {
    button.addEventListener('click', () => {
      const source = card.querySelector('.' + button.dataset.proxyAction);
      close();
      if (source) source.click();
    });
  });
  const photosButton = modal.querySelector('.listing-details-photos');
  if (photosButton) {
    photosButton.addEventListener('click', () => {
      close();
      if (introButton) introButton.click();
      else openOwnerIntroduction(listing.ownerEmail);
    });
  }
  modal.querySelector('.listing-details-card').focus();
  modal.onkeydown = event => {
    if (event.key === 'Escape') close();
  };
}

function attachListingDetails(card, listing, type) {
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-haspopup', 'dialog');
  card.setAttribute('aria-label', 'View details for ' + (listing.title || 'listing'));
  card.addEventListener('click', event => {
    if (event.target.closest('button, a, input, select, textarea')) return;
    openListingDetailsModal(card, listing, type);
  });
  card.addEventListener('keydown', event => {
    if (event.target !== card || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    openListingDetailsModal(card, listing, type);
  });
}

function hasOwnerIntroduction(listing) {
  return Boolean(listing.ownerEmail && (
    Number(listing.ownerProofCount) > 0
    || String(listing.ownerBio || '').trim()
    || String(listing.ownerExperience || '').trim()
    || String(listing.ownerSkills || '').trim()
  ));
}

function renderOwnerIntroductionButton(listing) {
  return hasOwnerIntroduction(listing)
    ? `<button type="button" class="outline-btn sm-btn owner-intro-btn" data-owner-email="${escapeHtml(listing.ownerEmail)}">🏪 View Shop/Work Photos</button>`
    : '';
}

async function openOwnerIntroduction(email) {
  const data = await fetchJson('/listings/owner-proofs?email=' + encodeURIComponent(email));
  if (!data || !data.success) {
    alert((data && data.error) || 'The Shop/Work introduction could not be loaded.');
    return;
  }
  const intro = data.intro || {};
  const proofs = Array.isArray(intro.proofs) ? intro.proofs : [];
  const proofCards = proofs.map(proof => `
    <figure class="owner-proof-card">
      <img src="${escapeHtml(proof.imageData)}" alt="${escapeHtml(proof.caption || proof.kind || 'Shop or work photo')}" />
      <figcaption>
        <strong>${escapeHtml(proof.caption || proof.kind || 'Shop/Work photo')}</strong>
        <span>${escapeHtml(proof.location || intro.location || 'Location not provided')}</span>
        <small>${escapeHtml(formatFullDateTime(proof.capturedAt))}</small>
      </figcaption>
    </figure>`).join('');
  const fields = [
    ['Experience', intro.experience],
    ['Skills', intro.skills],
    ['About', intro.bio]
  ].filter(([, value]) => String(value || '').trim())
    .map(([label, value]) => `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>`).join('');
  const joined = intro.joinedAt ? new Date(intro.joinedAt) : null;
  const status = intro.verificationStatus === 'verified' ? 'Shop/Work Verified'
    : intro.verificationStatus === 'pending' && proofs.length ? 'Photo Added · Review pending' : '';
  showCustomModal('🏪 ' + escapeHtml(intro.name || 'Shop / Work Introduction'), `
    <div class="owner-intro-dialog">
      <div class="owner-intro-meta">
        ${intro.location ? `<span>📍 ${escapeHtml(intro.location)}</span>` : ''}
        ${joined && !Number.isNaN(joined.getTime()) ? `<span>Joined ${escapeHtml(joined.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</span>` : ''}
        ${intro.phoneVerified ? '<span>✔ Phone Verified</span>' : ''}
        ${status ? `<span>${escapeHtml(status)}</span>` : ''}
      </div>
      ${fields}
      <div class="owner-proof-gallery">${proofCards || '<p class="tool-copy">No Shop/Work photos have been added.</p>'}</div>
    </div>
  `);
}

async function reportListing({ targetType, targetId, targetEmail }) {
  const user = getCurrentUser();
  if (!user.email) {
    alert('Sign in to report a listing or message.');
    return;
  }
  const reason = prompt('Why are you reporting this?');
  if (!reason || !reason.trim()) return;
  const details = prompt('Add details (optional):') || '';
  const result = await fetchJson('/reports', {
    method: 'POST',
    body: JSON.stringify({
      targetType,
      targetId: String(targetId),
      targetEmail,
      reporterEmail: user.email,
      reason: reason.trim(),
      details: details.trim()
    })
  });
  if (!result || !result.success) {
    alert((result && result.error) || 'Your report could not be submitted.');
    return;
  }
  alert('Report sent to the KaryaMitra Admin Desk. Thank you for helping keep the community safe.');
}

function attachListingSafetyActions(card, listing, targetType) {
  const introButton = card.querySelector('.owner-intro-btn');
  if (introButton) introButton.addEventListener('click', () => openOwnerIntroduction(introButton.dataset.ownerEmail));
  const reportButton = card.querySelector('.report-listing-btn');
  if (reportButton) reportButton.addEventListener('click', () => reportListing({
    targetType,
    targetId: listing.id,
    targetEmail: listing.ownerEmail
  }));
}

async function deleteOwnedListingFromUi(type, id, ownerEmail) {
  const endpoints = { job: '/jobs/', service: '/services/', community: '/posts/' };
  const endpoint = endpoints[type];
  if (!endpoint) throw new Error('Unsupported listing type.');
  const result = await fetchJson(endpoint + encodeURIComponent(id), {
    method: 'DELETE',
    body: JSON.stringify({ ownerEmail: ownerEmail || getCurrentUser().email })
  });
  if (!result || !result.success) throw new Error((result && result.error) || 'The listing could not be deleted.');
  return result;
}

function getCategoryIconSvg(label) {
  const icons = {
    Plumbing: '<path d="M7 5v8a5 5 0 0 0 5 5h2v6m-7-18h4M9 5V3m12 14v5m-3-5h6" fill="none" stroke="#0b4ec4" stroke-width="3" stroke-linecap="round"/><path d="M22 23c-2-2-2-4 0-6 2 2 2 4 0 6Z" fill="#ff6b00"/>',
    Cleaning: '<path d="m9 4 8 4-8 17-4-2L9 4Z" fill="#0b4ec4"/><path d="m15 9 7-5m-4 9 8-2m-7 7 7 2" stroke="#ff6b00" stroke-width="2.4" stroke-linecap="round"/><path d="M4 27h10" stroke="#062a68" stroke-width="2" stroke-linecap="round"/>',
    Electrical: '<path d="M18 2 7 17h7l-1 13 12-18h-8l1-10Z" fill="#ff6b00" stroke="#062a68" stroke-width="1.5" stroke-linejoin="round"/>',
    Carpentry: '<path d="m7 24 12-12 5 5-12 12H7v-5Zm11-14 6-6 5 5-6 6" fill="#0b4ec4" stroke="#062a68" stroke-width="1.6" stroke-linejoin="round"/><path d="m6 7 4-4 8 8-4 4-8-8Z" fill="#ff6b00"/>',
    'Home Repairs': '<path d="m3 15 13-11 13 11v13H3V15Z" fill="#0b4ec4"/><path d="M12 28V17h8v11" fill="#fff"/><path d="m17 9 2 3 4-1-2 4 2 3-4-1-3 2v-4l-3-2 4-1Z" fill="#ff6b00"/>',
    Painting: '<path d="M5 4h22v10H5zM16 14v5a4 4 0 0 1-4 4h-2v5" fill="#0b4ec4" stroke="#062a68" stroke-width="2" stroke-linejoin="round"/><path d="M9 7h4m3 0h6m-12 4h5" stroke="#ff6b00" stroke-width="2" stroke-linecap="round"/>',
    'Appliance Repair': '<rect x="7" y="3" width="18" height="27" rx="3" fill="#0b4ec4"/><path d="M8 11h16M11 7h2m-2 8h10v11H11z" fill="none" stroke="#fff" stroke-width="1.8"/><path d="m20 16-4 5h3l-1 5 5-7h-3l1-3Z" fill="#ff6b00"/>',
    'Pest Control': '<ellipse cx="16" cy="18" rx="5" ry="7" fill="#ff6b00"/><circle cx="16" cy="8" r="4" fill="#0b4ec4"/><path d="m11 14-5-4m15 4 5-4M10 19H4m18 0h6M12 24l-4 4m12-4 4 4" stroke="#062a68" stroke-width="2" stroke-linecap="round"/>',
    'Packers & Movers': '<path d="m16 3 12 7-12 7-12-7 12-7Z" fill="#ff6b00" stroke="#062a68" stroke-width="1.5"/><path d="M4 10v13l12 7 12-7V10M16 17v13M10 6.5l12 7" fill="none" stroke="#0b4ec4" stroke-width="2"/>',
    Gardening: '<path d="M27 4C13 4 6 11 6 20c0 5 3 8 8 8 9 0 13-9 13-24Z" fill="#0b4ec4"/><path d="M4 29 21 11" stroke="#ff6b00" stroke-width="2.5" stroke-linecap="round"/><path d="M14 19c0 3 2 5 5 5" fill="none" stroke="#fff" stroke-width="2"/>',
    'Delivery & Rider': '<path d="M3 8h15v15H3zM18 13h7l4 5v5H18z" fill="#0b4ec4"/><circle cx="9" cy="25" r="3" fill="#ff6b00"/><circle cx="24" cy="25" r="3" fill="#062a68"/><path d="M21 15h3l3 4h-6" fill="none" stroke="#fff" stroke-width="1.8"/>',
    'Helper & Assistant': '<circle cx="12" cy="10" r="5" fill="#ff6b00"/><circle cx="23" cy="12" r="4" fill="#0b4ec4"/><path d="M3 28c0-6 3-10 9-10s9 4 9 10m-1-7c5-2 9 1 9 7" fill="none" stroke="#062a68" stroke-width="2.5" stroke-linecap="round"/>',
    'Cleaning & Housekeeping': '<path d="M4 27h24M7 27V12h18v15M11 12V7h10v5" fill="none" stroke="#0b4ec4" stroke-width="2.5" stroke-linejoin="round"/><path d="m16 16 1.5 3.5L21 21l-3.5 1.5L16 26l-1.5-3.5L11 21l3.5-1.5L16 16Z" fill="#ff6b00"/>',
    'Packaging & Warehouse': '<path d="m16 3 12 7-12 7-12-7 12-7Zm-12 7v13l12 7 12-7V10M16 17v13" fill="#0b4ec4" stroke="#062a68" stroke-width="1.6"/><path d="M11 6 23 13" stroke="#ff6b00" stroke-width="2"/>',
    'Driver & Transport': '<path d="M4 12h16l3 5h4v8H4v-13Z" fill="#0b4ec4"/><path d="M20 13v5h7" fill="none" stroke="#ff6b00" stroke-width="2"/><circle cx="10" cy="25" r="3" fill="#062a68"/><circle cx="23" cy="25" r="3" fill="#ff6b00"/>',
    'Restaurant & Kitchen': '<path d="M8 17a8 8 0 0 1 16 0v3H8v-3Z" fill="#ff6b00"/><path d="M4 22h24M16 8V3m-5 6-3-4m13 4 3-4M9 27h14" fill="none" stroke="#0b4ec4" stroke-width="2.4" stroke-linecap="round"/>',
    'Technician & Skilled Work': '<path d="M19 4a8 8 0 0 0-9 10L4 20l5 5 6-6a8 8 0 0 0 10-9l-5 5-5-5 4-6Z" fill="#0b4ec4"/><path d="m5 21 3 3m11-13 3 3" stroke="#ff6b00" stroke-width="2" stroke-linecap="round"/>',
    'Security & Part-Time': '<path d="M16 3 27 7v8c0 7-4.5 11-11 14C9.5 26 5 22 5 15V7l11-4Z" fill="#0b4ec4"/><path d="M16 10v12m-5-6h10" stroke="#ff6b00" stroke-width="2.5" stroke-linecap="round"/>',
    'Emergency Help': '<path d="M16 3a13 13 0 1 0 0 26 13 13 0 0 0 0-26Z" fill="#0b4ec4"/><path d="M16 8v16m-8-8h16" stroke="#ff6b00" stroke-width="4" stroke-linecap="round"/>',
    'Blood Donor': '<path d="M16 3C12 9 7 14 7 20a9 9 0 0 0 18 0c0-6-5-11-9-17Z" fill="#ff6b00"/><path d="M12 20c0-2 1-4 3-6-1 4 0 6 3 8-2 2-6 1-6-2Z" fill="#0b4ec4"/>',
    'Lost & Found': '<circle cx="13" cy="13" r="9" fill="#0b4ec4"/><path d="m20 20 8 8" stroke="#ff6b00" stroke-width="3.5" stroke-linecap="round"/><circle cx="13" cy="13" r="3.5" fill="#fff"/>',
    'Neighbourhood Notice': '<path d="M4 13h6l14-7v20l-14-7H4v-6Z" fill="#ff6b00"/><path d="m11 20 3 8h5l-4-10m12-7 3-3m-3 13 3 3" fill="none" stroke="#062a68" stroke-width="2" stroke-linecap="round"/>',
    'Local Event': '<rect x="4" y="7" width="24" height="22" rx="4" fill="#0b4ec4"/><path d="M4 13h24M10 4v6m12-6v6" stroke="#062a68" stroke-width="2.4" stroke-linecap="round"/><path d="M10 19h4m4 0h4m-12 5h4" stroke="#ff6b00" stroke-width="2.5" stroke-linecap="round"/>',
    'Safety Alert': '<path d="M16 3 28 25H4L16 3Z" fill="#ff6b00" stroke="#062a68" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 11v7m0 3v.1" stroke="#0b4ec4" stroke-width="2.5" stroke-linecap="round"/>'
  };
  const icon = icons[label] || '<circle cx="16" cy="16" r="12" fill="#0b4ec4"/><path d="M10 16h12m-6-6v12" stroke="#ff6b00" stroke-width="2.5" stroke-linecap="round"/>';
  return '<svg class="category-svg-icon" viewBox="0 0 32 32" aria-hidden="true">' + icon + '</svg>';
}

const CATEGORY_CATALOG = {
  services: [
    { name: 'Plumbing', description: 'Tap & pipe leaks, bathroom fittings, tank & sink repair' },
    { name: 'Cleaning', description: 'Full home deep clean, kitchen, bathroom & sofa wash' },
    { name: 'Electrical', description: 'Wiring, fan/light install, MCB, inverter & switch repair' },
    { name: 'Carpentry', description: 'Door locks, hinges, cupboard repair, furniture assembly' },
    { name: 'Home Repairs', description: 'Tile work, wall drilling, waterproofing, minor masonry' },
    { name: 'Painting', description: 'Interior/exterior walls, waterproof primer, touch-ups' },
    { name: 'Appliance Repair', description: 'AC gas/service, fridge, washing machine & geyser' },
    { name: 'Pest Control', description: 'Cockroach gel, termite, bed-bug & herbal spray' },
    { name: 'Packers & Movers', description: 'Local house shifting, packing, loading & transport' },
    { name: 'Gardening', description: 'Lawn trimming, balcony plants, pruning & soil care' }
  ],
  jobs: [
    { name: 'Delivery & Rider', description: 'Local deliveries, parcels, rides, and last-mile support' },
    { name: 'Helper & Assistant', description: 'General helper, office assistant, and household support' },
    { name: 'Cleaning & Housekeeping', description: 'Home cleaning, housekeeping, and room support' },
    { name: 'Packaging & Warehouse', description: 'Packing, sorting, loading, and stock handling' },
    { name: 'Driver & Transport', description: 'Local driving, pickup, and transport support' },
    { name: 'Restaurant & Kitchen', description: 'Kitchen prep, serving, dishwashing, and counter support' },
    { name: 'Technician & Skilled Work', description: 'Electrical, plumbing, appliance, and repair trade work' },
    { name: 'Security & Part-Time', description: 'Security shifts and part-time local roles' }
  ],
  posts: [
    { name: 'Emergency Help', description: 'Urgent neighbourhood requests and immediate assistance' },
    { name: 'Blood Donor', description: 'Blood group requests and donor coordination' },
    { name: 'Lost & Found', description: 'Report or locate missing people, pets, and belongings' },
    { name: 'Neighbourhood Notice', description: 'Local notices and community updates' },
    { name: 'Local Event', description: 'Neighbourhood meetups, drives, and local gatherings' },
    { name: 'Safety Alert', description: 'Share area safety information and precautions' }
  ]
};

const CATEGORY_PAGE_CONFIG = {
  services: { page: 'services.html', label: 'Pros', singular: 'Pro', formType: 'service', inputId: 'serviceSearchInput', search: query => triggerServiceSearch(query) },
  jobs: { page: 'work.html', label: 'Jobs', singular: 'Job', formType: 'job', inputId: 'workSearchInput', search: query => triggerWorkSearch(query) },
  posts: { page: 'community.html', label: 'Posts', singular: 'Post', formType: 'community', inputId: 'communitySearchInput', search: query => triggerCommunitySearch(query) }
};
function readSessionCache(key, fallback) {
  try {
    const cached = sessionStorage.getItem(key);
    return cached ? JSON.parse(cached) : fallback;
  } catch (error) {
    console.warn('Session cache could not be read (' + key + '):', error);
    return fallback;
  }
}

const cachedCatalogCounts = readSessionCache('karyamitraCatalogCountsCache', {});
const categorySnapshots = {
  services: cachedCatalogCounts.services || null,
  jobs: cachedCatalogCounts.jobs || null,
  posts: cachedCatalogCounts.posts || null
};
const activeCatalogCategories = {};

function saveCatalogCountSnapshot(type, response) {
  const recordsKey = type === 'services' ? 'services' : type === 'jobs' ? 'jobs' : 'posts';
  if (!response || response.success !== true || !Array.isArray(response[recordsKey])) return;
  categorySnapshots[type] = response;
  const snapshots = {};
  Object.keys(categorySnapshots).forEach(snapshotType => {
    const categories = categorySnapshots[snapshotType] && categorySnapshots[snapshotType].categories;
    if (Array.isArray(categories)) snapshots[snapshotType] = { categories };
  });
  try {
    sessionStorage.setItem('karyamitraCatalogCountsCache', JSON.stringify(snapshots));
  } catch (error) {
    console.warn('Catalog counts could not be cached:', error);
  }
}

function getCatalogRecords(type, response) {
  if (!response) return null;
  const key = type === 'services' ? 'services' : type === 'jobs' ? 'jobs' : 'posts';
  return Array.isArray(response[key]) ? response[key] : null;
}

function getLiveCatalogCount(type, category, response) {
  const records = getCatalogRecords(type, response);
  const normalizedCategory = normalizeCatalogCategory(category);
  if (!records) {
    const categoryCounts = response && Array.isArray(response.categories) ? response.categories : null;
    if (!categoryCounts) return null;
    const match = categoryCounts.find(item => normalizeCatalogCategory(item.name) === normalizedCategory);
    return match ? Number(match.count) || 0 : 0;
  }
  return records.filter(record => normalizeCatalogCategory(record.category) === normalizedCategory).length;
}

function normalizeCatalogCategory(category) {
  return String(category || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function getCatalogCountLabel(type, category, response) {
  const count = getLiveCatalogCount(type, category, response);
  const labels = CATEGORY_PAGE_CONFIG[type];
  const label = count === 1 ? labels.singular : labels.label;
  return (count === null ? '—' : count) + ' ' + label;
}

function getCatalogHref(type, category) {
  return CATEGORY_PAGE_CONFIG[type].page + '?category=' + encodeURIComponent(category);
}

function makeCatalogTile(type, category, response, asLink) {
  const tagName = asLink ? 'a' : 'button';
  const tile = document.createElement(tagName);
  tile.className = 'catalog-tile';
  if (asLink) {
    tile.href = getCatalogHref(type, category.name);
  } else {
    tile.type = 'button';
    tile.dataset.catalogType = type;
    tile.dataset.category = category.name;
    tile.setAttribute('aria-pressed', String(activeCatalogCategories[type] === category.name));
    if (activeCatalogCategories[type] === category.name) tile.classList.add('is-active');
  }
  const icon = document.createElement('span');
  icon.className = 'catalog-tile-icon';
  icon.innerHTML = getCategoryIconSvg(category.name);
  const name = document.createElement('span');
  name.className = 'catalog-tile-name';
  name.textContent = category.name;
  const count = document.createElement('span');
  count.className = 'catalog-tile-count';
  count.textContent = getCatalogCountLabel(type, category.name, response);
  tile.append(icon, name, count);
  return tile;
}

function renderCatalogStrip(containerId, types, responses, asLinks) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.replaceChildren();
  types.forEach(type => {
    const response = responses[type] || categorySnapshots[type];
    CATEGORY_CATALOG[type].forEach(category => {
      container.appendChild(makeCatalogTile(type, category, response, asLinks));
    });
  });
}

function renderFullCatalogModal(scope) {
  const types = scope === 'all' ? Object.keys(CATEGORY_CATALOG) : [scope];
  const title = scope === 'all'
    ? 'KaryaMitra Category Catalog'
    : scope === 'services' ? 'Service Catalog' : scope === 'jobs' ? 'Work Catalog' : 'Community Catalog';
  const groups = types.map(type => `
    <section class="catalog-modal-group">
      ${scope === 'all' ? `<h3>${type === 'services' ? 'Services' : type === 'jobs' ? 'Work' : 'Community'}</h3>` : ''}
      <div class="catalog-modal-grid">
        ${CATEGORY_CATALOG[type].map(category => {
          const count = getCatalogCountLabel(type, category.name, categorySnapshots[type]);
          return `<button type="button" class="catalog-modal-item" data-catalog-type="${type}" data-category="${escapeHtml(category.name)}">
            <span class="catalog-tile-icon">${getCategoryIconSvg(category.name)}</span>
            <span class="catalog-modal-copy"><strong>${escapeHtml(category.name)}</strong><small>${escapeHtml(category.description)}</small></span>
            <span class="catalog-tile-count">${escapeHtml(count)}</span>
          </button>`;
        }).join('')}
      </div>
    </section>`).join('');
  showCustomModal(title, `<div class="catalog-modal-content">${groups}</div>`);
  const modal = document.getElementById('customHistoryModal');
  if (!modal) return;
  modal.querySelectorAll('.catalog-modal-item').forEach(button => {
    button.addEventListener('click', () => {
      const type = button.dataset.catalogType;
      const category = button.dataset.category;
      if (scope === 'all') {
        window.location.href = getCatalogHref(type, category);
      } else {
        modal.classList.remove('open');
        selectCatalogCategory(type, category);
      }
    });
  });
}

function selectCatalogCategory(type, categoryName) {
  const category = CATEGORY_CATALOG[type] && CATEGORY_CATALOG[type].find(item => item.name === categoryName);
  if (!category) return;
  const config = CATEGORY_PAGE_CONFIG[type];
  const wasSelected = activeCatalogCategories[type] === category.name;
  const selectedName = wasSelected ? '' : category.name;
  activeCatalogCategories[type] = selectedName;
  const params = new URLSearchParams(window.location.search);
  if (selectedName) params.set('category', selectedName);
  else params.delete('category');
  const query = params.toString();
  window.history.replaceState({}, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
  const containerId = type === 'services' ? 'categoriesGrid' : type === 'jobs' ? 'workCategoryFilters' : 'communityCategoryFilters';
  const container = document.getElementById(containerId);
  if (container) {
    container.querySelectorAll('[data-catalog-type]').forEach(tile => {
      const selected = tile.dataset.category === selectedName;
      tile.classList.toggle('is-active', selected);
      tile.setAttribute('aria-pressed', String(selected));
    });
  }
  const prefix = type === 'services' ? 'service' : type === 'jobs' ? 'work' : 'community';
  const banner = document.getElementById(prefix + 'CategoryInfoBanner');
  const title = document.getElementById(prefix + 'CategoryInfoTitle');
  const text = document.getElementById(prefix + 'CategoryInfoText');
  const postButton = document.getElementById(type === 'services' ? 'postServiceCategoryBtn' : type === 'jobs' ? 'postWorkCategoryBtn' : 'postCommunityCategoryBtn');
  const input = document.getElementById(config.inputId);
  const filterPill = document.getElementById('catalogFilterPill');
  const filterName = document.getElementById('catalogFilterName');
  if (filterPill) filterPill.classList.toggle('hidden', !selectedName);
  if (filterName) filterName.textContent = selectedName;
  if (banner) banner.classList.toggle('hidden', !selectedName);
  if (title) title.textContent = selectedName ? `What's included in ${category.name}` : '';
  if (text) text.textContent = selectedName ? category.description : '';
  if (postButton) {
    postButton.onclick = () => openPostForm(config.formType, selectedName || category.name);
  }
  if (input) input.value = selectedName;
  config.search(selectedName);
}

function clearCatalogSelection(type) {
  activeCatalogCategories[type] = '';
  const containerId = type === 'services' ? 'categoriesGrid' : type === 'jobs' ? 'workCategoryFilters' : 'communityCategoryFilters';
  const container = document.getElementById(containerId);
  if (container) {
    container.querySelectorAll('[data-catalog-type]').forEach(tile => {
      tile.classList.remove('is-active');
      tile.setAttribute('aria-pressed', 'false');
    });
  }
  const prefix = type === 'services' ? 'service' : type === 'jobs' ? 'work' : 'community';
  const banner = document.getElementById(prefix + 'CategoryInfoBanner');
  if (banner) banner.classList.add('hidden');
  const filterPill = document.getElementById('catalogFilterPill');
  if (filterPill) filterPill.classList.add('hidden');
  const filterName = document.getElementById('catalogFilterName');
  if (filterName) filterName.textContent = '';
  const input = document.getElementById(CATEGORY_PAGE_CONFIG[type].inputId);
  if (input) input.value = '';
  const params = new URLSearchParams(window.location.search);
  if (params.has('category')) {
    params.delete('category');
    const query = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
  }
}

function setupCategoryCatalogControls() {
  const listingContainers = [
    ['categoriesGrid', 'services'],
    ['workCategoryFilters', 'jobs'],
    ['communityCategoryFilters', 'posts']
  ];
  listingContainers.forEach(([containerId, type]) => {
    const container = document.getElementById(containerId);
    if (!container || container.dataset.catalogBound) return;
    container.dataset.catalogBound = 'true';
    container.addEventListener('click', event => {
      const tile = event.target.closest('[data-catalog-type]');
      if (tile) selectCatalogCategory(type, tile.dataset.category);
    });
  });

  [
    ['browseServiceCatalogBtn', 'services'],
    ['browseWorkCatalogBtn', 'jobs'],
    ['browseCommunityCatalogBtn', 'posts']
  ].forEach(([buttonId, type]) => {
    const button = document.getElementById(buttonId);
    if (button) button.addEventListener('click', () => renderFullCatalogModal(type));
  });

  [
    'browseHomeCatalogBtn',
    'browseDetailsCatalogBtn',
    'browseProfileCatalogBtn'
  ].forEach(buttonId => {
    const button = document.getElementById(buttonId);
    if (button) button.addEventListener('click', () => renderFullCatalogModal('all'));
  });

  const modal = document.getElementById('catalogModal');
  const openButton = document.getElementById('openCatalogBtn');
  const bottomOpenButton = document.getElementById('bottomOpenCatalogBtn');
  const closeButton = document.getElementById('closeCatalogModalBtn');
  const cardsGrid = document.getElementById('catalogCardsGrid');
  const currentPageType = window.location.pathname.includes('services')
    ? 'services'
    : window.location.pathname.includes('work') ? 'jobs'
      : window.location.pathname.includes('community') ? 'posts' : '';
  const typeForTab = tab => tab === 'jobs' ? 'jobs' : tab === 'posts' ? 'posts' : 'services';

  function closeCatalog() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }

  function renderCatalogCards(type) {
    if (!cardsGrid) return;
    const response = categorySnapshots[type];
    cardsGrid.replaceChildren();
    CATEGORY_CATALOG[type].forEach(category => {
      const card = document.createElement('article');
      card.className = 'catalog-modal-item';
      const details = document.createElement('button');
      details.type = 'button';
      details.className = 'catalog-modal-select';
      details.dataset.catalogAction = 'filter';
      details.dataset.catalogType = type;
      details.dataset.category = category.name;
      details.innerHTML = `<span class="catalog-tile-icon">${getCategoryIconSvg(category.name)}</span>
        <span class="catalog-modal-copy"><strong>${escapeHtml(category.name)}</strong><small>${escapeHtml(category.description)}</small></span>
        <span class="catalog-tile-count">${escapeHtml(getCatalogCountLabel(type, category.name, response))}</span>`;
      const postButton = document.createElement('button');
      postButton.type = 'button';
      postButton.className = 'catalog-post-btn';
      postButton.dataset.catalogAction = 'post';
      postButton.dataset.catalogType = type;
      postButton.dataset.category = category.name;
      postButton.textContent = '+ Post in ' + category.name;
      card.append(details, postButton);
      cardsGrid.appendChild(card);
    });
  }

  function updateActiveCatalogCardCounts() {
    if (!cardsGrid) return;
    const activeTab = modal && modal.querySelector('[data-catalog-tab][aria-selected="true"]');
    const type = typeForTab(activeTab ? activeTab.dataset.catalogTab : 'services');
    cardsGrid.querySelectorAll('.catalog-modal-select[data-catalog-type="' + type + '"]').forEach(button => {
      const count = button.querySelector('.catalog-tile-count');
      if (count) count.textContent = getCatalogCountLabel(type, button.dataset.category, categorySnapshots[type]);
    });
  }

  async function refreshCatalogCounts() {
    const [services, jobs, posts] = await Promise.all([
      fetchJson(withCity('/services')),
      fetchJson(withCity('/jobs')),
      fetchJson(withCity('/posts'))
    ]);
    saveCatalogCountSnapshot('services', services);
    saveCatalogCountSnapshot('jobs', jobs);
    saveCatalogCountSnapshot('posts', posts);
    updateActiveCatalogCardCounts();
  }

  function openCatalog() {
    if (!modal) return;
    const defaultTab = currentPageType || 'services';
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    modal.querySelectorAll('[data-catalog-tab]').forEach(tab => {
      const selected = tab.dataset.catalogTab === defaultTab;
      tab.setAttribute('aria-selected', String(selected));
      tab.classList.toggle('active', selected);
    });
    renderCatalogCards(defaultTab);
    refreshCatalogCounts();
  }

  if (openButton) openButton.addEventListener('click', openCatalog);
  if (bottomOpenButton) bottomOpenButton.addEventListener('click', openCatalog);
  if (closeButton) closeButton.addEventListener('click', closeCatalog);
  if (modal) {
    modal.addEventListener('click', event => {
      if (event.target === modal) closeCatalog();
      const tab = event.target.closest('[data-catalog-tab]');
      if (tab) {
        modal.querySelectorAll('[data-catalog-tab]').forEach(item => {
          const selected = item === tab;
          item.setAttribute('aria-selected', String(selected));
          item.classList.toggle('active', selected);
        });
        renderCatalogCards(typeForTab(tab.dataset.catalogTab));
      }
      const action = event.target.closest('[data-catalog-action]');
      if (!action) return;
      const type = action.dataset.catalogType;
      const category = action.dataset.category;
      if (action.dataset.catalogAction === 'post') {
        closeCatalog();
        openPostForm(CATEGORY_PAGE_CONFIG[type].formType, category);
        return;
      }
      closeCatalog();
      if (currentPageType === type) {
        selectCatalogCategory(type, category);
      } else {
        window.location.href = getCatalogHref(type, category);
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && modal.classList.contains('open')) closeCatalog();
    });
  }

  const clearFilterButton = document.getElementById('clearCatalogFilterBtn');
  if (clearFilterButton && currentPageType) {
    clearFilterButton.addEventListener('click', () => {
      clearCatalogSelection(currentPageType);
      CATEGORY_PAGE_CONFIG[currentPageType].search('');
    });
  }
}

async function loadStaticPageCatalogs() {
  const detailCatalog = document.getElementById('detailsCategoryCatalog');
  const profileCatalog = document.getElementById('profileCategoryCatalog');
  if (!detailCatalog && !profileCatalog) return;
  const emptyResponses = { services: null, jobs: null, posts: null };
  if (detailCatalog) renderCatalogStrip('detailsCategoryCatalog', Object.keys(CATEGORY_CATALOG), emptyResponses, true);
  if (profileCatalog) renderCatalogStrip('profileCategoryCatalog', Object.keys(CATEGORY_CATALOG), emptyResponses, true);
  const [services, jobs, posts] = await Promise.all([
    fetchJson(withCity('/services')),
    fetchJson(withCity('/jobs')),
    fetchJson(withCity('/posts'))
  ]);
  saveCatalogCountSnapshot('services', services);
  saveCatalogCountSnapshot('jobs', jobs);
  saveCatalogCountSnapshot('posts', posts);
  const responses = { services, jobs, posts };
  if (detailCatalog) renderCatalogStrip('detailsCategoryCatalog', Object.keys(CATEGORY_CATALOG), responses, true);
  if (profileCatalog) renderCatalogStrip('profileCategoryCatalog', Object.keys(CATEGORY_CATALOG), responses, true);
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
      chip.hidden = false;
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

function setupFirstTimeUserTutorial() {
  const replayButton = document.querySelector('[data-replay-onboarding]');
  if (replayButton) {
    replayButton.addEventListener('click', () => {
      window.location.href = 'home.html?tutorial=1';
    });
  }

  const overlay = document.getElementById('onboardingTourOverlay');
  if (!overlay) return;

  const user = getCurrentUser();
  if (!user.email) return;
  const storageKey = 'karyamitraTourDone_' + user.email;
  const query = new URLSearchParams(window.location.search);
  const forceReplay = query.get('tutorial') === '1';
  if (forceReplay) {
    query.delete('tutorial');
    const remainingQuery = query.toString();
    window.history.replaceState({}, '', window.location.pathname + (remainingQuery ? '?' + remainingQuery : '') + window.location.hash);
  }
  if (!forceReplay && (user.tourCompleted === true || localStorage.getItem(storageKey))) return;

  const steps = [
    {
      selector: '#homePurposeGrid',
      title: 'Home Cards & Search',
      description: 'Find nearby services, daily jobs, or neighbourhood updates — tap any card or search.'
    },
    {
      selector: '#bottomOpenCatalogBtn',
      title: 'Catalog',
      description: 'Tap Catalog in the bottom bar anytime to explore all Service, Work, and Community categories.'
    },
    {
      selector: '#openPostSheetBtn',
      title: '+ Post',
      description: 'Tap the orange + Post button to hire workers, offer a service, or post a community notice with separate Date & Time.'
    },
    {
      selector: '#openLocationModalBtn',
      title: 'Location',
      description: 'Tap your city pill to use GPS or choose your locality so local posts appear first.'
    },
    {
      selector: '.home-header-controls .top-actions',
      title: 'Bell & Profile',
      description: 'Check replies and support updates under the Bell, and manage history, phone, language, or Help in Profile.'
    }
  ];
  const stepLabel = document.getElementById('onboardingTourStep');
  const title = document.getElementById('onboardingTourTitle');
  const description = document.getElementById('onboardingTourDescription');
  const continueButton = document.getElementById('onboardingTourContinue');
  const skipButton = document.getElementById('onboardingTourSkip');
  let currentStep = 0;
  let activeTarget = null;

  function closeTour() {
    if (activeTarget) activeTarget.classList.remove('onboarding-tour-spotlit');
    activeTarget = null;
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('onboarding-tour-active');
  }

  function completeTour() {
    localStorage.setItem(storageKey, '1');
    closeTour();
    saveProfileUpdates({ tourCompleted: true }).then(result => {
      if (!result || !result.success) console.warn('Tutorial completion could not be synced:', result && result.error);
    });
  }

  function showStep() {
    const step = steps[currentStep];
    if (activeTarget) activeTarget.classList.remove('onboarding-tour-spotlit');
    activeTarget = document.querySelector(step.selector);
    if (!activeTarget) {
      console.error('Tutorial target is missing:', step.selector);
      completeTour();
      return;
    }
    activeTarget.classList.add('onboarding-tour-spotlit');
    const rect = activeTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    overlay.style.setProperty('--tour-x', centerX + 'px');
    overlay.style.setProperty('--tour-y', centerY + 'px');
    overlay.style.setProperty('--tour-radius-x', Math.max(100, rect.width / 2 + 28) + 'px');
    overlay.style.setProperty('--tour-radius-y', Math.max(72, rect.height / 2 + 24) + 'px');
    overlay.classList.toggle('tour-card-at-top', centerY > window.innerHeight * 0.58);
    stepLabel.textContent = 'Step ' + (currentStep + 1) + ' of ' + steps.length;
    title.textContent = step.title;
    description.textContent = step.description;
    continueButton.textContent = currentStep === steps.length - 1 ? 'Start Using App' : 'Continue';
  }

  function startTour() {
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('onboarding-tour-active');
    currentStep = 0;
    showStep();
    continueButton.focus();
  }

  continueButton.addEventListener('click', () => {
    if (currentStep === steps.length - 1) {
      completeTour();
      return;
    }
    currentStep += 1;
    showStep();
  });
  skipButton.addEventListener('click', completeTour);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !overlay.hidden) completeTour();
  });

  if (document.documentElement.classList.contains('app-launch-splash-pending')) {
    document.addEventListener('karyamitra:splash-finished', startTour, { once: true });
  } else {
    window.requestAnimationFrame(startTour);
  }
}

// ========================================================
// INITIALIZATION
// ========================================================
document.addEventListener('DOMContentLoaded', () => {
  setupNativeBackButton();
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
  setupCategoryCatalogControls();
  hydrateCategoryIcons();
  setupCompactSuggestionChips();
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
  setupLegalModals();

  // Page-specific initialization
  if (document.getElementById('authForm')) initAuthPage();
  if (document.getElementById('homeJobsGrid')) initHomePage();
  if (document.getElementById('categoriesGrid') || document.getElementById('servicesListGrid')) initServicesPage();
  if (document.getElementById('workJobsGrid')) initWorkPage();
  if (document.getElementById('communityFeedList')) initCommunityPage();
  if (document.getElementById('profileName')) initProfilePage();
  setupFirstTimeUserTutorial();
  loadStaticPageCatalogs();
  if (document.getElementById('helpChatPage')) initHelpPage();
  if (document.getElementById('statsTotalUsers')) loadPlatformStats();
});

async function loadPlatformStats() {
  const data = await fetchJson('/stats');
  const summary = document.getElementById('profileLiveStatsSummary');
  if (!data || !data.success) {
    if (summary) summary.textContent = '— members';
    return;
  }
  document.getElementById('statsTotalUsers').textContent = Number(data.activeMembers) || 0;
  document.getElementById('statsActiveJobs').textContent = data.activeJobs;
  document.getElementById('statsActiveServices').textContent = data.activeServices;
  document.getElementById('statsTotalPosts').textContent = data.totalPosts;
  document.getElementById('statsAverageRating').textContent = data.avgRating === null
    ? '—'
    : Number(data.avgRating).toFixed(1) + '★';
  if (summary) {
    summary.textContent = (Number(data.totalUsers) || 0) + ' members';
  }
}

function setupLegalModals() {
  const legalContent = {
    terms: {
      title: 'Terms of Service',
      content: `<div class="legal-modal-copy">
        <p>KaryaMitra helps people discover local jobs, services, and community notices. By using the platform, you agree to provide accurate account and listing information and to use the service lawfully and respectfully.</p>
        <h3>Listings and interactions</h3>
        <p>You are responsible for your listings, messages, applications, bookings, and replies. Do not post unlawful, misleading, discriminatory, harassing, or unsafe content. You may report content that concerns you.</p>
        <h3>Safety and platform limits</h3>
        <p>KaryaMitra does not guarantee a job, booking, identity, quality of work, or outcome, and is not a party to arrangements between members. Verify people and terms independently. Never pay a fee or deposit to apply for a job.</p>
        <h3>Account and access</h3>
        <p>Keep your account details secure. We may restrict access to protect members or enforce these terms. You can contact support through the in-app Help &amp; Support page.</p>
        <p>These terms apply from the date you accept them and may be updated when platform features or legal requirements change.</p>
      </div>`
    },
    privacy: {
      title: 'Privacy Policy',
      content: `<div class="legal-modal-copy">
        <p>KaryaMitra collects the information you provide, such as your name, email, phone number, location, listings, messages, support requests, and optional shop/work photos.</p>
        <h3>How information is used</h3>
        <p>We use this information to create and secure accounts, show relevant local listings, connect members, operate support and moderation, prevent abuse, and improve the service. Listing details you submit are visible to other members as needed to provide the service.</p>
        <h3>Sharing and retention</h3>
        <p>We do not sell account information. We share information only as needed to operate the service, respond to lawful requests, or protect members and the platform. Records are retained while needed for these purposes and applicable legal obligations.</p>
        <h3>Your choices and security</h3>
        <p>You can manage profile information and optional photos in Profile, and contact support about privacy requests. We use reasonable safeguards, but no online service can promise absolute security.</p>
        <p>We will update this policy when our data practices or legal obligations change.</p>
      </div>`
    }
  };
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-legal-open]');
    if (!trigger) return;
    event.preventDefault();
    const legal = legalContent[trigger.dataset.legalOpen];
    if (legal) showCustomModal(legal.title, legal.content);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') document.getElementById('customHistoryModal')?.classList.remove('open');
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

    const labelElement = control.querySelector('h3, .catalog-tile-name');
    const label = (control.getAttribute('aria-label') || control.title || (labelElement && labelElement.textContent) || control.textContent || '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!label) return '';
    if (control.id === 'toggleCategoriesBtn') return 'Showing all service categories.';
    if (/^(close|✕)$/i.test(label)) return 'Closing the dialog.';
    if (/^clear\b/i.test(label)) return 'Clearing the search.';
    if (control.matches('.category-card, .catalog-tile')) return 'Filtering by ' + label + '.';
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
    const name = String(user.name || '').trim();
    greeting.textContent = name ? timeOfDay + ', ' + name : 'Welcome to KaryaMitra';
  }
  const lastHeartbeat = Number(localStorage.getItem('karyamitraLastHeartbeat') || 0);
  if (user.email && Date.now() - lastHeartbeat > 60 * 1000) {
    localStorage.setItem('karyamitraLastHeartbeat', String(Date.now()));
    fetchJson('/user/heartbeat', {
      method: 'POST',
      body: JSON.stringify({ email: user.email })
    }).then(result => {
      if (!result || !result.success) {
        console.warn('Last-seen heartbeat could not be saved:', (result && result.error) || 'Request failed.');
        return;
      }
      const currentUser = getCurrentUser();
      if (String(currentUser.email || '').trim().toLowerCase() === String(user.email).trim().toLowerCase()) {
        storeCurrentUser({ ...currentUser, ...result.user });
      }
    });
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
  const termsAgreement = document.getElementById('acceptTermsCheckbox');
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
  if (termsAgreement) {
    termsAgreement.required = true;
    termsAgreement.addEventListener('invalid', () => {
      showAuthStatus('Please agree to the Terms of Service and Privacy Policy.');
    });
  }
  const authStatus = document.getElementById('authStatus');
  const forgotPasswordControl = document.getElementById('forgotPasswordControl');
  const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');

  function showAuthStatus(message) {
    if (!authStatus) return;
    authStatus.textContent = 'KaryaMitra: ' + message;
    authStatus.classList.add('visible');
  }

  [
    ['googleLoginBtn', 'Google sign-in is coming soon and is not configured yet.'],
    ['appleLoginBtn', 'Apple sign-in is coming soon and is not configured yet.'],
    ['whatsappLoginBtn', 'WhatsApp sign-in is coming soon and is not configured yet.']
  ].forEach(([id, message]) => {
    const button = document.getElementById(id);
    if (button) button.addEventListener('click', () => showAuthStatus(message));
  });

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
        if (authDesc) authDesc.textContent = 'Join KaryaMitra to find verified services, flexible jobs, and neighbourhood help.';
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

  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthStatus();

      if (!termsAgreement || !termsAgreement.checked) {
        showAuthStatus('Please agree to the Terms of Service and Privacy Policy.');
        return;
      }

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
          body: JSON.stringify({
            email,
            password,
            name: fullName,
            termsAccepted: true,
            challengeId: captchaChallengeId.value,
            challengeAnswer
          })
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
          window.location.replace('home.html');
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
          body: JSON.stringify({
            email,
            password,
            termsAccepted: true,
            challengeId: captchaChallengeId.value,
            challengeAnswer
          })
        });

        submitBtn.disabled = false;
        submitBtn.textContent = 'Login to KaryaMitra';

        if (res && res.success) {
          storeCurrentUser({
            name: (res.user && res.user.name) || '',
            email: (res.user && res.user.email) || email,
            phone: (res.user && res.user.phone) || '',
            location: (res.user && res.user.location) || '',
            area: (res.user && res.user.area) || '',
            city: (res.user && res.user.city) || '',
            state: (res.user && res.user.state) || '',
            language: (res.user && res.user.language) || 'en-US',
            voiceEnabled: Boolean(res.user && res.user.voiceEnabled === true)
          });
          window.location.replace('home.html');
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

function setupNativeBackButton() {
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const App = window.Capacitor?.Plugins?.App;
  if (!App || typeof App.addListener !== 'function' || typeof App.exitApp !== 'function') return;

  let exitDialog;
  const closeOpenModal = () => {
    const modal = document.querySelector(
      '[class*="modal"].open'
    );
    if (!modal) return false;

    const closeButton = modal.querySelector(
      '[data-modal-dismiss], button[class*="close"], .modal-header .icon-btn, .modal-step-header .icon-btn, .catalog-modal-header .icon-btn, .profile-feature-modal-header button'
    );
    if (closeButton) closeButton.click();
    else {
      modal.classList.remove('open');
      if (modal.hasAttribute('aria-hidden')) modal.setAttribute('aria-hidden', 'true');
      if (modal.classList.contains('profile-feature-modal')) modal.hidden = true;
    }
    return true;
  };

  const showExitConfirmation = () => {
    if (!exitDialog) {
      exitDialog = document.createElement('div');
      exitDialog.className = 'modal-overlay native-exit-confirmation';
      exitDialog.setAttribute('aria-hidden', 'true');
      exitDialog.innerHTML = `
        <section class="modal-card native-exit-card" role="dialog" aria-modal="true" aria-labelledby="nativeExitTitle">
          <h2 id="nativeExitTitle">Exit KaryaMitra?</h2>
          <p>Do you really want to exit?</p>
          <div class="native-exit-actions">
            <button type="button" class="outline-btn" data-native-exit-cancel>Cancel</button>
            <button type="button" class="primary-btn" data-native-exit-confirm>Exit</button>
          </div>
        </section>`;
      document.body.appendChild(exitDialog);
      exitDialog.querySelector('[data-native-exit-cancel]').addEventListener('click', () => {
        exitDialog.classList.remove('open');
        exitDialog.setAttribute('aria-hidden', 'true');
      });
      exitDialog.querySelector('[data-native-exit-confirm]').addEventListener('click', () => {
        const result = App.exitApp();
        if (result && typeof result.catch === 'function') {
          result.catch(error => console.error('Could not exit the native app:', error));
        }
      });
    }
    exitDialog.classList.add('open');
    exitDialog.setAttribute('aria-hidden', 'false');
    exitDialog.querySelector('[data-native-exit-cancel]').focus();
  };

  const handleBackButton = () => {
    if (closeOpenModal()) return;

    const page = window.location.pathname.split('/').pop().toLowerCase();
    const user = getCurrentUser();
    const isLoggedIn = Boolean(user.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(user.email)));
    if (isLoggedIn) {
      if (page === 'help.html') {
        window.location.replace('profile.html');
      } else if (['services.html', 'work.html', 'community.html', 'profile.html'].includes(page)) {
        window.location.replace('home.html');
      } else if (page === 'home.html') {
        showExitConfirmation();
      } else {
        window.location.replace('home.html');
      }
      return;
    }

    if (!page || page === 'index.html' || page === 'home.html') {
      showExitConfirmation();
    } else {
      window.location.replace('index.html');
    }
  };

  const listener = App.addListener('backButton', handleBackButton);
  if (listener && typeof listener.catch === 'function') {
    listener.catch(error => console.error('Could not register the native back button:', error));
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
  const activeLocations = document.getElementById('activeLocationOptions');
  const renderLocation = (location, locationMeta) => {
    if (!subtext) return;
    const meta = locationMeta || getSelectedLocationMeta();
    const parts = [meta.area, meta.city, meta.state].map(part => String(part || '').trim()).filter(Boolean);
    if (!parts.length) parts.push(...String(location || '').split(',').map(part => part.trim()).filter(Boolean));
    let activePart = 0;
    const showPart = () => {
      const displayedLocation = parts.length ? parts[activePart] : 'Set your location';
      subtext.textContent = displayedLocation;
      subtext.classList.toggle('location-name-long', displayedLocation.length > 14);
      subtext.title = parts.join(' · ') || 'Set your location';
      if (subtext.locationRollAnimation) subtext.locationRollAnimation.cancel();
      if (typeof subtext.animate === 'function') {
        subtext.locationRollAnimation = subtext.animate([
          { opacity: 0.9, transform: 'translateY(2px)' },
          { opacity: 0.96, transform: 'translateY(1px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 420, easing: 'ease-in-out' });
      }
    };
    showPart();
    if (subtext.locationTimer) clearInterval(subtext.locationTimer);
    if (parts.length > 1) {
      subtext.locationTimer = setInterval(() => {
        activePart = (activePart + 1) % parts.length;
        showPart();
      }, 2600);
    }
  };

  const savedLoc = localStorage.getItem('karyamitraLocation') || getCurrentUser().location || '';
  renderLocation(savedLoc);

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
            
            const address = data.address || {};
            const meta = {
              area: address.suburb || address.neighbourhood || address.residential || address.city_district || address.quarter || address.hamlet || '',
              city: address.city || address.town || address.village || address.municipality || address.state_district || '',
              state: address.state || ''
            };
            const locationStr = [meta.area, meta.city, meta.state].filter(Boolean).join(', ');
            setLocation(locationStr || 'Live GPS (' + lat.toFixed(2) + ', ' + lon.toFixed(2) + ')', 'GPS', meta);
            modal.classList.remove('open');
          } catch (e) {
            setLocation('Live GPS (' + lat.toFixed(2) + ', ' + lon.toFixed(2) + ')', 'GPS', { area: '', city: '', state: '' });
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

  if (activeLocations) {
    const cachedLocations = readSessionCache('karyamitraActiveLocationsCache', null);
    if (Array.isArray(cachedLocations)) {
      renderActiveLocationOptions(cachedLocations);
    }
    activeLocations.addEventListener('click', event => {
      const chip = event.target.closest('[data-city]');
      if (!chip) return;
      setLocation(chip.dataset.city, 'LISTINGS');
      modal.classList.remove('open');
    });
    fetchJson('/stats').then(data => {
      if (!data || !data.success) {
        if (!Array.isArray(cachedLocations)) activeLocations.textContent = 'Active locations are unavailable right now.';
        return;
      }
      const locations = Array.isArray(data.locations) ? data.locations : [];
      try {
        sessionStorage.setItem('karyamitraActiveLocationsCache', JSON.stringify(locations));
      } catch (error) {
        console.warn('Active locations could not be cached:', error);
      }
      renderActiveLocationOptions(locations);
    });

    function renderActiveLocationOptions(locations) {
      activeLocations.replaceChildren();
      if (!locations.length) {
        const empty = document.createElement('p');
        empty.className = 'category-empty-state';
        empty.textContent = 'No active listing locations yet.';
        activeLocations.appendChild(empty);
        return;
      }
      locations.forEach(location => {
        const button = document.createElement('button');
        button.className = 'city-chip';
        button.type = 'button';
        button.dataset.city = location;
        button.textContent = location;
        activeLocations.appendChild(button);
      });
    }
  }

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

  function setLocation(loc, type, locationMeta) {
    const meta = locationMeta || parseLocationMeta(loc);
    localStorage.setItem('karyamitraLocation', loc);
    localStorage.setItem('karyamitraLocationMeta', JSON.stringify({ location: loc, ...meta }));
    localStorage.setItem('karyamitraLocType', type);
    renderLocation(loc, meta);
    
    const profLoc = document.getElementById('profileLoc');
    if (profLoc) profLoc.textContent = '📍 ' + loc;

    const user = getCurrentUser();
    if (user.email) {
      fetchJson('/user/profile', {
        method: 'PATCH',
        body: JSON.stringify({ email: user.email, location: loc, ...meta })
      }).then(res => {
        if (res && res.success) storeCurrentUser({ ...user, ...res.user });
        else console.warn('Location was saved on this device but could not sync to the profile:', (res && res.error) || 'Request failed.');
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
  if (serviceInput) serviceInput.addEventListener('input', (e) => {
    if (activeCatalogCategories.services && e.target.value.trim() !== activeCatalogCategories.services) clearCatalogSelection('services');
    triggerServiceSearch(e.target.value.trim());
  });

  const workInput = document.getElementById('workSearchInput');
  if (workInput) workInput.addEventListener('input', (e) => {
    if (activeCatalogCategories.jobs && e.target.value.trim() !== activeCatalogCategories.jobs) clearCatalogSelection('jobs');
    triggerWorkSearch(e.target.value.trim());
  });

  const communityInput = document.getElementById('communitySearchInput');
  if (communityInput) communityInput.addEventListener('input', (e) => {
    if (activeCatalogCategories.posts && e.target.value.trim() !== activeCatalogCategories.posts) clearCatalogSelection('posts');
    triggerCommunitySearch(e.target.value.trim());
  });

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
    { terms: ['community', 'neighbourhood', 'notice'], href: 'community.html' },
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
    { terms: ['view all categories', 'show all'], selector: '#browseServiceCatalogBtn, #browseWorkCatalogBtn, #browseCommunityCatalogBtn, #browseHomeCatalogBtn, #browseDetailsCatalogBtn, #browseProfileCatalogBtn', message: 'Opening the category catalog.' },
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

  renderCatalogStrip('homeCategoryStrip', Object.keys(CATEGORY_CATALOG), categorySnapshots, true);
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
  saveCatalogCountSnapshot('services', serviceData);
  saveCatalogCountSnapshot('jobs', data);
  saveCatalogCountSnapshot('posts', communityData);
  renderCatalogStrip('homeCategoryStrip', Object.keys(CATEGORY_CATALOG), {
    services: serviceData,
    jobs: data,
    posts: communityData
  }, true);
  if (!data) {
    grid.innerHTML = '<div class="data-state">Job listings are unavailable right now.</div>';
  } else if (!data.jobs || data.jobs.length === 0) {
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
    } else if (!serviceData) {
      serviceGrid.innerHTML = '<div class="data-state">Services are unavailable right now.</div>';
    } else {
      serviceGrid.innerHTML = '<div class="data-state">No nearby services listed yet.</div>';
    }
  }

  if (communityList) {
    if (communityData && communityData.posts && communityData.posts.length > 0) {
      communityList.innerHTML = '';
      communityData.posts.slice(0, 3).forEach(post => communityList.appendChild(createCommunityCard(post)));
    } else if (!communityData) {
      communityList.innerHTML = '<div class="data-state">Community updates are unavailable right now.</div>';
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

  const serviceGrid = document.getElementById('homeServicesGrid');
  const communityList = document.getElementById('homeCommunityFeedList');
  const encodedQuery = encodeURIComponent(query);
  const [jobs, services, posts] = await Promise.all([
    fetchJson(withCity('/jobs?q=' + encodedQuery)),
    fetchJson(withCity('/services?q=' + encodedQuery)),
    fetchJson(withCity('/posts?q=' + encodedQuery))
  ]);
  const renderResults = (container, data, records, createCard, unavailableText, emptyText, limit) => {
    if (!container) return;
    container.replaceChildren();
    if (!data) {
      container.innerHTML = `<div class="data-state">${unavailableText}</div>`;
    } else if (!Array.isArray(data[records]) || data[records].length === 0) {
      container.innerHTML = `<div class="data-state">${emptyText}</div>`;
    } else {
      data[records].slice(0, limit || data[records].length).forEach(item => {
        container.appendChild(createCard(item));
      });
    }
  };
  renderResults(grid, jobs, 'jobs', createJobCard, 'Job listings are unavailable right now.', 'No matching jobs found.');
  renderResults(serviceGrid, services, 'services', createServiceProviderCard, 'Services are unavailable right now.', 'No matching services found.', 3);
  renderResults(communityList, posts, 'posts', createCommunityCard, 'Community updates are unavailable right now.', 'No matching community posts found.', 3);
}

// ========================================================
// SERVICES PAGE ENGINE (WITH WORK PROFILE DELETION)
// ========================================================
async function initServicesPage() {
  const catGrid = document.getElementById('categoriesGrid');
  const listGrid = document.getElementById('servicesListGrid');
  const countBadge = document.getElementById('servicesCountBadge');
  if (listGrid) {
    if (catGrid) renderCatalogStrip('categoriesGrid', ['services'], { services: categorySnapshots.services }, false);
    listGrid.innerHTML = '<div class="data-state">Loading verified local service providers...</div>';
    const data = await fetchJson(withCity('/services'));
    saveCatalogCountSnapshot('services', data);
    if (catGrid) renderCatalogStrip('categoriesGrid', ['services'], { services: data }, false);

    if (data && data.services && data.services.length > 0) {
      setHyperlocalCountBadge(countBadge, data, data.total + ' Available');
      listGrid.innerHTML = '';
      data.services.forEach(serv => listGrid.appendChild(createServiceProviderCard(serv)));
    } else if (!data) {
      if (countBadge) countBadge.textContent = 'Unavailable';
      listGrid.innerHTML = '<div class="data-state">Service listings are unavailable right now.</div>';
    } else {
      setHyperlocalCountBadge(countBadge, data, '0 Available');
      listGrid.innerHTML = '<div class="data-state">No service providers listed yet. Be the first to list!</div>';
    }
    const requestedCategory = new URLSearchParams(window.location.search).get('category');
    if (requestedCategory && CATEGORY_CATALOG.services.some(category => category.name === requestedCategory)) {
      selectCatalogCategory('services', requestedCategory);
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
    clearCatalogSelection('services');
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
  card.innerHTML = `
    <div class="listing-card-summary">
      <div class="listing-card-heading">
        <span class="listing-category-pill">${escapeHtml(serv.category || 'Service')}</span>
        <span class="provider-price">${escapeHtml(formatRupeeAmount(serv.price))}</span>
      </div>
      <h3>${escapeHtml(serv.title || serv.providerName || 'Local service')}</h3>
      <p class="listing-card-meta">Posted ${escapeHtml(formatActivityTime(serv.createdAt))}<span>Tap for details</span></p>
    </div>
    <div class="listing-card-actions-hidden">
      ${renderOwnerIntroductionButton(serv)}
      ${owned ? `
        <button class="outline-btn sm-btn delete-profile-btn" type="button" style="color: #ff6b00; border-color: #fed7aa; background: #fff7ed;">
          🗑️ Delete
        </button>
      ` : `
        <button class="primary-btn sm-btn call-pro-btn" type="button">📞 Call Now</button>
        <button class="outline-btn sm-btn message-listing-btn" type="button">💬 Message</button>
        <button class="outline-btn sm-btn book-pro-btn" type="button">⚡ Book Service</button>
        <button class="outline-btn sm-btn report-listing-btn" type="button">🚨 Report</button>
      `}
    </div>
  `;
  attachListingDetails(card, serv, 'service');
  attachListingSafetyActions(card, serv, 'service');

  if (owned) {
    const deleteBtn = card.querySelector('.delete-profile-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        if (confirm('Are you sure you want to remove your "' + serv.title + '" work profile from KaryaMitra?')) {
          try {
            await deleteOwnedListingFromUi('service', serv.id, getCurrentUser().email);
            announceVoiceAction('Your service work profile has been removed.');
            alert('🗑️ Your service work profile has been removed.');
            initServicesPage();
          } catch (error) {
            alert(error.message);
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
  if (!grid) return;

  renderCatalogStrip('workCategoryFilters', ['jobs'], { jobs: categorySnapshots.jobs }, false);
  grid.innerHTML = '<div class="data-state">Loading nearby job listings...</div>';
  const data = await fetchJson(withCity('/jobs'));
  saveCatalogCountSnapshot('jobs', data);
  renderCatalogStrip('workCategoryFilters', ['jobs'], { jobs: data }, false);

  if (!data) {
    if (countBadge) countBadge.textContent = 'Unavailable';
    grid.innerHTML = '<div class="data-state">Job listings are unavailable right now.</div>';
    const requestedCategory = new URLSearchParams(window.location.search).get('category');
    if (requestedCategory && CATEGORY_CATALOG.jobs.some(category => category.name === requestedCategory)) {
      selectCatalogCategory('jobs', requestedCategory);
    }
    return;
  }
  if (!data.jobs || data.jobs.length === 0) {
    setHyperlocalCountBadge(countBadge, data, '0 Active Jobs');
    grid.innerHTML = '<div class="data-state">No open positions right now. Post a job to hire!</div>';
    const requestedCategory = new URLSearchParams(window.location.search).get('category');
    if (requestedCategory && CATEGORY_CATALOG.jobs.some(category => category.name === requestedCategory)) {
      selectCatalogCategory('jobs', requestedCategory);
    }
    return;
  }

  setHyperlocalCountBadge(countBadge, data, data.jobs.length + ' Active Jobs');
  grid.innerHTML = '';
  data.jobs.forEach(job => grid.appendChild(createJobCard(job)));
  const requestedCategory = new URLSearchParams(window.location.search).get('category');
  if (requestedCategory && CATEGORY_CATALOG.jobs.some(category => category.name === requestedCategory)) {
    selectCatalogCategory('jobs', requestedCategory);
  }
  translatePage();
}

async function triggerWorkSearch(query) {
  const grid = document.getElementById('workJobsGrid');
  const banner = document.getElementById('workSearchBanner');
  const bannerText = document.getElementById('workSearchText');
  const countBadge = document.getElementById('jobsCountBadge');
  if (!grid) return;

  if (!query) {
    clearCatalogSelection('jobs');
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
    <div class="listing-card-summary">
      <div class="listing-card-heading">
        <span class="listing-category-pill">${escapeHtml(job.category || 'Work')}</span>
        <span class="job-salary-tag">${escapeHtml(formatRupeeAmount(job.salary))}</span>
      </div>
      <h3>${escapeHtml(job.title || 'Local opportunity')}</h3>
      <p class="listing-card-meta">Posted ${escapeHtml(formatActivityTime(job.createdAt))}<span>Tap for details</span></p>
    </div>
    <div class="listing-card-actions-hidden">
      ${renderOwnerIntroductionButton(job)}
      ${owned ? `
        <button class="primary-btn sm-btn helper-found-btn" type="button" style="background: #0b4ec4; box-shadow: 0 4px 14px rgba(6, 42, 104, 0.28);">
          ✅ Found Helper (Close Job)
        </button>
        <button class="outline-btn sm-btn delete-job-btn" type="button" style="color: #ff6b00; border-color: #fed7aa; background: #fff7ed;">
          🗑️ Delete
        </button>
      ` : `
        <button class="primary-btn sm-btn apply-btn" type="button">⚡ Apply Now</button>
        <button class="outline-btn sm-btn call-employer-btn" type="button">📞 Contact</button>
        <button class="outline-btn sm-btn message-listing-btn" type="button">💬 Message</button>
        <button class="outline-btn sm-btn report-listing-btn" type="button">🚨 Report</button>
      `}
    </div>
  `;
  attachListingDetails(card, job, 'job');
  attachListingSafetyActions(card, job, 'job');

  if (owned) {
    // Fulfill Job (Helper Found)
    const fulfillBtn = card.querySelector('.helper-found-btn');
    if (fulfillBtn) {
      fulfillBtn.addEventListener('click', async () => {
        if (confirm('🎉 Congratulations! Did you find a helper for "' + job.title + '"?\n\nThis will remove the job from the public board and move it to your Completed History.')) {
          const res = await fetchJson('/jobs/' + job.id + '/fulfill', {
            method: 'POST',
            body: JSON.stringify({ ownerEmail: getCurrentUser().email })
          });
          if (res && res.success) {
            announceVoiceAction('Your job was marked as fulfilled and archived.');
            alert('🎉 Job marked as fulfilled! It has been removed from the public board and archived in your Profile History.');
            openJobApplicantFeedback(job);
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
          try {
            await deleteOwnedListingFromUi('job', job.id, getCurrentUser().email);
            announceVoiceAction('Your job listing was deleted.');
            alert('🗑️ Job listing removed.');
            if (window.location.pathname.includes('work')) initWorkPage();
            else if (window.location.pathname.includes('home')) initHomePage();
          } catch (error) {
            alert(error.message);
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
      alert('🎉 Application submitted for "' + job.title + '".\n\nKaryaMitra is free for seekers. Never pay money or deposits for a job.');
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

  renderCatalogStrip('communityCategoryFilters', ['posts'], { posts: categorySnapshots.posts }, false);
  list.innerHTML = '<div class="data-state">Loading community feed...</div>';
  const data = await fetchJson(withCity('/posts'));
  saveCatalogCountSnapshot('posts', data);
  renderCatalogStrip('communityCategoryFilters', ['posts'], { posts: data }, false);

  if (!data) {
    if (countBadge) countBadge.textContent = 'Unavailable';
    list.innerHTML = '<div class="data-state">Community posts are unavailable right now.</div>';
    const requestedCategory = new URLSearchParams(window.location.search).get('category');
    if (requestedCategory && CATEGORY_CATALOG.posts.some(category => category.name === requestedCategory)) {
      selectCatalogCategory('posts', requestedCategory);
    }
    return;
  }
  if (!data.posts || data.posts.length === 0) {
    setHyperlocalCountBadge(countBadge, data, '0 Updates');
    list.innerHTML = '<div class="data-state">No posts in your neighbourhood yet. Share the first update!</div>';
    const requestedCategory = new URLSearchParams(window.location.search).get('category');
    if (requestedCategory && CATEGORY_CATALOG.posts.some(category => category.name === requestedCategory)) {
      selectCatalogCategory('posts', requestedCategory);
    }
    return;
  }

  setHyperlocalCountBadge(countBadge, data, data.posts.length + ' Updates');
  list.innerHTML = '';
  data.posts.forEach(p => list.appendChild(createCommunityCard(p)));
  const requestedCategory = new URLSearchParams(window.location.search).get('category');
  if (requestedCategory && CATEGORY_CATALOG.posts.some(category => category.name === requestedCategory)) {
    selectCatalogCategory('posts', requestedCategory);
  }
}

function setupDynamicPostCategoryOptions() {
  const fillOptions = (id, optionListId, categories, placeholder) => {
    const control = document.getElementById(id);
    if (!control) return;
    const target = control.tagName === 'SELECT'
      ? control
      : document.getElementById(optionListId);
    if (!target) return;
    target.replaceChildren();
    if (control.tagName === 'SELECT') target.appendChild(new Option(placeholder, ''));
    (categories || []).forEach(category => {
      const option = document.createElement('option');
      option.value = category.name;
      if (control.tagName === 'SELECT') option.textContent = category.name;
      target.appendChild(option);
    });
  };
  fillOptions('serviceCategorySelect', 'serviceCategoryOptions', CATEGORY_CATALOG.services, 'Choose a service category');
  fillOptions('jobCategoryInput', 'jobCategoryOptions', CATEGORY_CATALOG.jobs, 'Choose a job category (optional)');
  fillOptions('communityCategorySelect', 'communityCategoryOptions', CATEGORY_CATALOG.posts, 'Choose a community category');
}

async function triggerCommunitySearch(query) {
  const list = document.getElementById('communityFeedList');
  const banner = document.getElementById('communitySearchBanner');
  const bannerText = document.getElementById('communitySearchText');
  const countBadge = document.getElementById('communityCountBadge');
  if (!list) return;

  if (!query) {
    clearCatalogSelection('posts');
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
  const user = getCurrentUser();
  const helpfulBy = Array.isArray(p.helpfulBy) ? p.helpfulBy : [];
  const alreadyHelpful = Boolean(user.email && helpfulBy.includes(user.email.toLowerCase()));
  const helpfulCount = Math.max(0, Number(p.helpfulCount) || 0);
  
  card.innerHTML = `
    <div class="listing-card-summary">
      <div class="listing-card-heading"><span class="listing-category-pill">${escapeHtml(category || 'Community')}</span></div>
      <h3>${escapeHtml(p.title || 'Community update')}</h3>
      <p class="listing-card-snippet">${escapeHtml(String(p.detail || p.content || 'Open to read this community update.').slice(0, 100))}</p>
      <p class="listing-card-meta">Posted ${escapeHtml(formatActivityTime(p.createdAt))}<span>Tap for details</span></p>
    </div>
    <div class="listing-card-actions-hidden">
      ${renderOwnerIntroductionButton(p)}
      ${owned ? `
        <button class="post-reply-btn delete-post-btn" type="button" style="color: #ff6b00; border-color: #fed7aa; background: #fff7ed;">🗑️ Delete</button>
      ` : `
        <button class="post-reply-btn helpful-btn" type="button" aria-pressed="${alreadyHelpful}">👍 Helpful (${helpfulCount})</button>
        <button class="post-reply-btn reply-btn" type="button">💬 Reply</button>
        <button class="post-reply-btn call-btn" type="button" style="background: #eff6ff; color: #0b4ec4; border-color: #bfdbfe;">📞 Call</button>
        <button class="post-reply-btn message-listing-btn" type="button">💬 Message</button>
        <button class="post-reply-btn report-listing-btn" type="button">🚨 Report</button>
      `}
    </div>
    <div class="listing-card-actions-hidden post-replies" aria-live="polite"></div>
  `;
  attachListingDetails(card, p, 'community');
  attachListingSafetyActions(card, p, 'community');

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
          try {
            await deleteOwnedListingFromUi('community', p.id, user.email);
            announceVoiceAction('Your community post was deleted.');
            alert('Notice deleted.');
            initCommunityPage();
          } catch (error) {
            alert(error.message);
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
      dialPhoneNumber(p.phone, p.contactName || 'Neighbour');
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

function formatFullDateTime(value) {
  const date = new Date(value);
  return !value || Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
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
  const targetEmail = record.targetApplicationId ? '' : (record.targetEmail || record.ownerEmail);
  if (!user.email || (!targetEmail && !record.targetApplicationId)) {
    alert('Feedback is unavailable until you sign in and a review target is available.');
    return;
  }
  showCustomModal('⭐ Share your feedback', `
    <div class="feedback-dialog">
      <p>How was your experience with ${title || 'this listing'}?</p>
      <div class="feedback-stars" role="radiogroup" aria-label="Rating from one to five stars">
        ${[1, 2, 3, 4, 5].map(value => `<button type="button" class="feedback-star" role="radio" data-rating="${value}" aria-label="${value} stars" aria-checked="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.92 5.92 6.53.95-4.73 4.61 1.12 6.51L12 17.42l-5.84 3.07 1.12-6.51-4.73-4.61 6.53-.95Z"/></svg>
        </button>`).join('')}
      </div>
      <p class="feedback-rating-counter" id="feedbackRatingCounter" aria-live="polite">0 / 5</p>
      <textarea id="feedbackCommentInput" maxlength="2000" placeholder="Type your message..."></textarea>
      <button type="button" class="primary-btn" id="submitFeedbackBtn" disabled>Submit feedback</button>
    </div>
  `);

  let rating = 0;
  const stars = document.querySelectorAll('.feedback-star');
  stars.forEach(star => star.addEventListener('click', () => {
    rating = Number(star.dataset.rating);
    stars.forEach(item => {
      const selected = Number(item.dataset.rating) <= rating;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-checked', String(Number(item.dataset.rating) === rating));
    });
    document.getElementById('feedbackRatingCounter').textContent = rating + ' / 5';
    document.getElementById('submitFeedbackBtn').disabled = false;
  }));
  document.getElementById('submitFeedbackBtn').addEventListener('click', async () => {
    const response = await fetchJson('/feedback', {
      method: 'POST',
      body: JSON.stringify({
        authorEmail: user.email,
        ...(targetEmail ? { targetEmail } : {}),
        ...(record.targetApplicationId ? { applicationId: record.targetApplicationId } : {}),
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

async function openJobApplicantFeedback(job) {
  const user = getCurrentUser();
  const result = await fetchJson('/applications?jobId=' + encodeURIComponent(job.id) + '&email=' + encodeURIComponent(user.email));
  if (!result || !result.success) {
    alert((result && result.error) || 'Job applicants could not be loaded for feedback.');
    return;
  }
  const applicants = result.applications || [];
  if (!applicants.length) {
    alert('The job is closed. There are no applicants available to review.');
    return;
  }
  const options = applicants.map((applicant, index) => `
    <button type="button" class="archive-thread-entry feedback-applicant-option" data-applicant-index="${index}">
      <strong>${escapeHtml(applicant.applicantName || 'Applicant')}</strong>
      <span>${escapeHtml(applicant.status || 'submitted')} · ${escapeHtml(formatFullDateTime(applicant.createdAt))}</span>
    </button>`).join('');
  showCustomModal('⭐ Rate your helper', `
    <div class="message-archive-list">
      <p class="tool-copy">Choose the applicant who helped with "${escapeHtml(job.title)}".</p>
      ${options}
    </div>
  `);
  document.querySelectorAll('.feedback-applicant-option').forEach(button => button.addEventListener('click', () => {
    const applicant = applicants[Number(button.dataset.applicantIndex)];
    if (!applicant) return;
    document.getElementById('customHistoryModal').classList.remove('open');
    openFeedbackDialog({
      ...job,
      targetApplicationId: applicant.id
    }, 'job', (applicant.applicantName || 'your helper') + ' on "' + job.title + '"');
  }));
}

function setupHelpSupport() {
  const askButton = document.getElementById('openHelpAssistantBtn');
  const viewAllButton = document.getElementById('viewAllHelpChatsBtn');
  const messageArchiveButton = document.getElementById('openMessageArchiveBtn');
  const ticketNumberInput = document.getElementById('trackTicketNumberInput');
  const trackTicketButton = document.getElementById('trackTicketBtn');
  const ticketLookupStatus = document.getElementById('ticketLookupStatus');
  if (askButton) askButton.addEventListener('click', openHelpAssistantChat);
  if (viewAllButton) viewAllButton.addEventListener('click', openAllHelpChats);
  if (messageArchiveButton) messageArchiveButton.addEventListener('click', openMessageArchive);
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
  const avatarEl = document.getElementById('profileAvatar');
  const logoutBtn = document.getElementById('logoutBtn');
  const verificationBadge = document.getElementById('profileVerificationBadge');
  const statusEl = document.getElementById('profileStatus');
  const lastSeenEl = document.getElementById('profileLastSeen');
  const phoneVerificationEl = document.getElementById('profilePhoneVerification');
  const trustScoreEl = document.getElementById('profileTrustScore');
  const recentFeedbackEl = document.getElementById('profileRecentFeedbacks');
  const serviceCountBadge = document.getElementById('profileServiceCountSummary');
  const jobCountBadge = document.getElementById('profileJobCountSummary');
  const postCountBadge = document.getElementById('profilePostCountSummary');
  const phoneSummaryEl = document.getElementById('profilePhoneSummary');
  const voiceSummaryEl = document.getElementById('profileVoiceSummary');
  const proofSummaryEl = document.getElementById('profileProofSummary');
  const phoneInput = document.getElementById('phoneNumberInput');
  const savePhoneBtn = document.getElementById('saveProfilePhoneBtn');
  const phoneSaveStatus = document.getElementById('profilePhoneSaveStatus');
  const preferencesStatus = document.getElementById('profilePreferencesStatus');
  const languageSelect = document.getElementById('appLanguageSelect');
  const voiceResponseToggle = document.getElementById('voiceResponseToggle');
  const emailVerificationPanel = document.getElementById('emailVerificationPanel');
  const verifyEmailBtn = document.getElementById('verifyEmailBtn');
  const emailVerificationStatus = document.getElementById('emailVerificationStatus');
  const proofKindSelect = document.getElementById('proofKindSelect');
  const proofCaptionInput = document.getElementById('proofCaptionInput');
  const proofLocationInput = document.getElementById('proofLocationInput');
  const proofFileInput = document.getElementById('shopWorkPhotoInput');
  const cameraVideo = document.getElementById('shopWorkCameraPreview');
  const cameraCanvas = document.getElementById('shopWorkPhotoCanvas');
  const cameraPlaceholder = document.getElementById('proofCameraPlaceholder');
  const cameraFallback = document.getElementById('proofCameraFallback');
  const startCameraBtn = document.getElementById('startShopWorkCameraBtn');
  const captureCameraBtn = document.getElementById('captureShopWorkPhotoBtn');
  const proofStatus = document.getElementById('shopWorkPhotoStatus');
  const proofGallery = document.getElementById('profileProofGallery');
  const proofStatusBadge = document.getElementById('profileProofStatusBadge');
  const proofCount = document.getElementById('profileProofCount');
  let emailOtpEnabled = true;
  let cameraStream = null;
  function updateProfileProofVisibility(jobCount, serviceCount) {
    const loadedProofCount = proofCountEl ? Number.parseInt(proofCountEl.textContent, 10) || 0 : 0;
    const photoCount = Math.max(Number(user.proofCount) || 0, loadedProofCount);
    const hasListings = Number(jobCount) > 0 || Number(serviceCount) > 0;
    if (proofSummaryEl) {
      proofSummaryEl.textContent = photoCount
        ? photoCount + ' photo' + (photoCount === 1 ? '' : 's')
        : hasListings ? 'Add photo' : 'Add shop photo';
    }
  }

  const proofCountEl = document.getElementById('profileProofCount');
  updateProfileProofVisibility();

  function normalizePhone(phone) {
    return String(phone || '').replace(/[\s()-]/g, '');
  }

  function updateVoiceResponseToggle() {
    const enabled = getVoiceResponsesEnabled();
    if (voiceResponseToggle) {
      voiceResponseToggle.textContent = enabled ? 'Voice: On' : 'Voice: Off';
      voiceResponseToggle.setAttribute('aria-pressed', String(enabled));
    }
    if (voiceSummaryEl) {
      const selectedLanguage = languageSelect && languageSelect.options[languageSelect.selectedIndex];
      voiceSummaryEl.textContent = (selectedLanguage ? selectedLanguage.textContent : 'English') + ' · Voice: ' + (enabled ? 'On' : 'Off');
    }
  }

  updateVoiceResponseToggle();
  if (languageSelect) languageSelect.addEventListener('change', updateVoiceResponseToggle);
  if (voiceResponseToggle) {
    voiceResponseToggle.addEventListener('click', async () => {
      const wasEnabled = getVoiceResponsesEnabled();
      const enabled = !wasEnabled;
      if (wasEnabled) speakVoiceAssistant('Voice responses are now off.');
      localStorage.setItem('karyamitraVoiceResponses', enabled ? 'on' : 'off');
      user.voiceEnabled = enabled;
      storeCurrentUser(user);
      updateVoiceResponseToggle();
      if (enabled) speakVoiceAssistant('Voice responses are now on.');
      if (preferencesStatus) preferencesStatus.textContent = 'Saving voice preference...';
      voiceResponseToggle.disabled = true;
      const result = await saveProfileUpdates({ voiceEnabled: enabled });
      if (result && result.success) {
        Object.assign(user, result.user);
        if (preferencesStatus) preferencesStatus.textContent = 'Voice preference saved.';
      } else if (preferencesStatus) {
        preferencesStatus.textContent = (result && result.error) || 'Voice preference could not be synced to your profile.';
      }
      voiceResponseToggle.disabled = false;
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
    if (avatarEl) avatarEl.textContent = user.name ? user.name.trim().charAt(0).toUpperCase() : 'M';
    if (phoneSummaryEl) phoneSummaryEl.textContent = user.phone || 'Add number';
    if (phoneInput && document.activeElement !== phoneInput) phoneInput.value = user.phone;
    localStorage.setItem('karyamitraLanguage', user.language || 'en-US');
    localStorage.setItem('karyamitraVoiceResponses', user.voiceEnabled === true ? 'on' : 'off');
    if (languageSelect) languageSelect.value = user.language || 'en-US';
    updateVoiceResponseToggle();
    applyProfileVerification(user);
    renderRecentFeedbacks(data.recentFeedbacks || []);
    localStorage.setItem('karyamitraUser', JSON.stringify(user));
    updateProfileProofVisibility();
    return user;
  }

  async function loadProfileCounts() {
    await syncLatestProfile();
    const data = await fetchJson(historyUrl());
    if (!data || !data.success) return null;
    updateProfileProofVisibility(data.jobCount, data.serviceCount);
    if (serviceCountBadge) {
      serviceCountBadge.textContent = (data.bookingCount || 0) + ' Bookings · ' + (data.serviceCount || 0) + ' Posted';
      serviceCountBadge.title = (data.bookingCount || 0) + ' bookings · ' + (data.serviceCount || 0) + ' posted';
    }
    if (jobCountBadge) {
      jobCountBadge.textContent = (data.applicationCount || 0) + ' Applied · ' + (data.jobCount || 0) + ' Posted';
      jobCountBadge.title = (data.applicationCount || 0) + ' applications · ' + (data.jobCount || 0) + ' posted' +
        (data.fulfilledJobCount ? ' · ' + data.fulfilledJobCount + ' found helpers' : '');
    }
    if (postCountBadge) {
      postCountBadge.textContent = (data.postCount || 0) + ' Posts';
      postCountBadge.title = (data.postCount || 0) + ' community posts';
    }
    return data;
  }

  function bindProfileHistoryDeleteButtons() {
    document.querySelectorAll('.profile-history-delete-btn').forEach(button => {
      button.addEventListener('click', async () => {
        if (!confirm('Delete this listing permanently?')) return;
        button.disabled = true;
        try {
          await deleteOwnedListingFromUi(button.dataset.type, button.dataset.id, user.email);
          const row = button.closest('.profile-history-listing');
          if (row) row.remove();
          await loadProfileCounts();
        } catch (error) {
          button.disabled = false;
          alert(error.message);
        }
      });
    });
  }

  loadProfileCounts();
  window.addEventListener('focus', loadProfileCounts);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadProfileCounts();
  });

  const featureModal = document.getElementById('profileFeatureModal');
  const featureModalTitle = document.getElementById('profileFeatureModalTitle');
  const featureModalBody = document.getElementById('profileFeatureModalBody');
  const featureModalClose = featureModal && featureModal.querySelector('[data-profile-modal-close]');
  const profileModalOptions = {
    phone: { title: 'Phone Number', content: document.querySelector('.phone-verification-panel') },
    voice: { title: 'Voice & Language', content: document.querySelector('.voice-preferences-panel') },
    proofs: { title: 'Shop / Workplace Live Photos', content: document.getElementById('profileProofsCard') },
    help: { title: 'Recent Chats & Track Ticket', content: document.getElementById('helpSupportCard') },
    reviews: { title: 'Received Reviews', content: document.getElementById('profileRecentFeedbacks') },
    stats: { title: 'Live Activity', content: document.getElementById('profilePlatformStatsSource') }
  };
  function closeProfileFeatureModal() {
    if (!featureModal) return;
    featureModal.classList.remove('open');
    featureModal.hidden = true;
    if (cameraStream) stopShopWorkCamera();
  }
  function openProfileFeatureModal(key) {
    if (key === 'legal') {
      showCustomModal('Terms & Privacy', `
        <div class="profile-legal-options">
          <p>Review the terms for using KaryaMitra and how account information is handled.</p>
          <button type="button" class="outline-btn" data-legal-open="terms">Terms of Service <span>›</span></button>
          <button type="button" class="outline-btn" data-legal-open="privacy">Privacy Policy <span>›</span></button>
        </div>`);
      return;
    }
    const option = profileModalOptions[key];
    const content = option && option.content;
    if (!featureModal || !featureModalTitle || !featureModalBody || !option || !content) return;
    featureModalTitle.textContent = option.title;
    featureModalBody.innerHTML = '';
    featureModalBody.appendChild(content);
    featureModal.hidden = false;
    featureModal.classList.add('open');
    if (featureModalClose) featureModalClose.focus();
  }
  document.querySelectorAll('[data-profile-modal-open]').forEach(button => {
    button.addEventListener('click', () => openProfileFeatureModal(button.dataset.profileModalOpen));
  });
  if (featureModalClose) featureModalClose.addEventListener('click', closeProfileFeatureModal);
  if (featureModal) {
    featureModal.addEventListener('click', event => {
      if (event.target === featureModal) closeProfileFeatureModal();
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && featureModal && featureModal.classList.contains('open')) closeProfileFeatureModal();
  });
  const archiveRow = document.querySelector('[data-profile-open-archive]');
  const archiveButton = document.getElementById('openMessageArchiveBtn');
  if (archiveRow && archiveButton) archiveRow.addEventListener('click', () => archiveButton.click());

  if (nameEl) nameEl.textContent = user.name;
  if (emailEl) emailEl.textContent = user.email;
  if (phoneEl) phoneEl.textContent = user.phone || 'Add phone number';
  if (phoneSummaryEl) phoneSummaryEl.textContent = user.phone || 'Add number';
  if (avatarEl) avatarEl.textContent = user.name ? user.name.trim().charAt(0).toUpperCase() : 'M';
  if (proofLocationInput) proofLocationInput.value = localStorage.getItem('karyamitraLocation') || user.location || '';

  async function loadShopWorkProofs() {
    if (!proofGallery) return;
    if (!user.email) {
      proofGallery.innerHTML = '<p class="tool-copy">Sign in to manage your Shop/Work photos.</p>';
      return;
    }
    const data = await fetchJson('/listings/owner-proofs?email=' + encodeURIComponent(user.email));
    if (!data || !data.success) {
      proofGallery.innerHTML = `<p class="tool-copy">${escapeHtml((data && data.error) || 'Your photos could not be loaded.')}</p>`;
      return;
    }
    const intro = data.intro || {};
    const proofs = Array.isArray(intro.proofs) ? intro.proofs : [];
    if (proofCount) proofCount.textContent = proofs.length + ' / 4 photos';
    user.proofCount = proofs.length;
    updateProfileProofVisibility();
    const liveCameraVerified = proofs.some(proof => proof.captureSource === 'live_camera');
    if (proofStatusBadge) proofStatusBadge.textContent = intro.verificationStatus === 'verified'
      ? liveCameraVerified ? '✔ Live Camera Verified · Shop/Work Verified' : '✔ Shop/Work Verified'
      : intro.verificationStatus === 'pending' && proofs.length ? '📸 Photo Added · Pending review'
        : proofs.length ? 'Photos added · Not verified' : 'No photos added';
    proofGallery.innerHTML = proofs.length
      ? proofs.map(proof => `
          <article class="profile-proof-item">
            <img src="${escapeHtml(proof.imageData)}" alt="${escapeHtml(proof.caption || proof.kind || 'Shop or work photo')}" />
            <div class="profile-proof-copy">
              <strong>${escapeHtml(proof.caption || proof.kind || 'Shop/Work photo')}</strong>
              <span>${escapeHtml(proof.location || 'Location not provided')}</span>
              <small>${escapeHtml(formatFullDateTime(proof.capturedAt))}</small>
            </div>
            <button type="button" class="outline-btn sm-btn proof-delete-btn" data-proof-id="${escapeHtml(proof.id)}">🗑️ Delete</button>
          </article>`).join('')
      : '<p class="tool-copy">No Shop/Work photos yet. Add a real photo to start verification.</p>';
  }

  loadShopWorkProofs();

  function stopShopWorkCamera() {
    if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
    if (cameraVideo) {
      cameraVideo.srcObject = null;
      cameraVideo.hidden = true;
    }
    if (captureCameraBtn) captureCameraBtn.disabled = true;
    if (startCameraBtn) startCameraBtn.textContent = 'Start Live Camera';
    if (cameraPlaceholder) {
      cameraPlaceholder.hidden = false;
      cameraPlaceholder.textContent = 'Start your camera to capture a live photo.';
    }
  }

  function drawImageToProofCanvas(source, width, height) {
    const scale = Math.min(1, 800 / Math.max(width, height));
    cameraCanvas.width = Math.max(1, Math.round(width * scale));
    cameraCanvas.height = Math.max(1, Math.round(height * scale));
    const context = cameraCanvas.getContext('2d');
    if (!context) throw new Error('Photo compression is not available in this browser.');
    context.drawImage(source, 0, 0, cameraCanvas.width, cameraCanvas.height);
  }

  function canvasToJpegBlob() {
    return new Promise((resolve, reject) => {
      cameraCanvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The photo could not be compressed.')), 'image/jpeg', 0.72);
    });
  }

  async function uploadCapturedProof(blob, captureSource) {
    if (!user.email) throw new Error('Sign in before saving a Shop/Work photo.');
    if (blob.size > 400 * 1024) throw new Error('This photo is still over 400 KB. Move closer or capture a smaller image.');
    if (proofStatus) proofStatus.textContent = 'Saving captured photo...';
    const imageData = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The compressed photo could not be read.'));
      reader.readAsDataURL(blob);
    });
    const result = await fetchJson('/user/proofs', {
      method: 'POST',
      body: JSON.stringify({
        email: user.email,
        kind: proofKindSelect ? proofKindSelect.value : 'other',
        caption: proofCaptionInput ? proofCaptionInput.value.trim() : '',
        location: proofLocationInput ? proofLocationInput.value.trim() : '',
        capturedAt: new Date().toISOString(),
        captureSource,
        imageData
      })
    });
    if (!result || !result.success) throw new Error((result && result.error) || 'The photo could not be uploaded.');
    Object.assign(user, result.user || {});
    storeCurrentUser(user);
    if (proofCaptionInput) proofCaptionInput.value = '';
    if (proofStatus) proofStatus.textContent = captureSource === 'live_camera'
      ? 'Live photo saved and verified.'
      : 'Photo saved. Live camera capture is required for immediate verification.';
    await loadShopWorkProofs();
  }

  async function captureFallbackFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      if (proofStatus) proofStatus.textContent = 'Choose an image from your device camera.';
      return;
    }
    if (proofFileInput) proofFileInput.disabled = true;
    try {
      if (proofStatus) proofStatus.textContent = 'Compressing camera photo...';
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = objectUrl;
      try {
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = () => reject(new Error('The selected camera photo could not be opened.'));
        });
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
      drawImageToProofCanvas(image, image.naturalWidth, image.naturalHeight);
      await uploadCapturedProof(await canvasToJpegBlob(), 'fallback_camera');
      if (proofFileInput) proofFileInput.value = '';
    } catch (error) {
      if (proofStatus) proofStatus.textContent = error.message;
    } finally {
      if (proofFileInput) proofFileInput.disabled = false;
    }
  }

  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    if (cameraFallback) cameraFallback.classList.remove('hidden');
    if (startCameraBtn) startCameraBtn.disabled = true;
    if (cameraPlaceholder) cameraPlaceholder.textContent = 'In-app camera is not supported here. Use the device camera fallback.';
  }
  if (startCameraBtn) startCameraBtn.addEventListener('click', async () => {
    if (cameraStream) {
      stopShopWorkCamera();
      return;
    }
    startCameraBtn.disabled = true;
    if (proofStatus) proofStatus.textContent = 'Opening the rear camera...';
    try {
      const cameraRequest = navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      let timeoutId;
      try {
        cameraStream = await Promise.race([
          cameraRequest,
          new Promise((resolve, reject) => {
            timeoutId = window.setTimeout(() => reject(new Error('Camera permission timed out')), 7000);
          })
        ]);
      } catch (error) {
        cameraRequest.then(stream => stream.getTracks().forEach(track => track.stop())).catch(() => {});
        throw error;
      } finally {
        window.clearTimeout(timeoutId);
      }
      cameraVideo.srcObject = cameraStream;
      cameraVideo.hidden = false;
      await cameraVideo.play();
      if (cameraPlaceholder) cameraPlaceholder.hidden = true;
      if (captureCameraBtn) captureCameraBtn.disabled = false;
      startCameraBtn.textContent = 'Stop Camera';
      if (proofStatus) proofStatus.textContent = 'Camera ready. Capture a live photo to verify your profile.';
    } catch (error) {
      stopShopWorkCamera();
      if (cameraFallback) cameraFallback.classList.remove('hidden');
      if (proofStatus) proofStatus.textContent = 'Camera could not start: ' + (error.message || 'permission unavailable') + '. You can use device camera capture instead.';
    } finally {
      if (startCameraBtn) startCameraBtn.disabled = false;
    }
  });
  if (captureCameraBtn) captureCameraBtn.addEventListener('click', async () => {
    if (!cameraVideo || !cameraVideo.videoWidth || !cameraVideo.videoHeight || !cameraStream) {
      if (proofStatus) proofStatus.textContent = 'Wait for the camera preview before capturing.';
      return;
    }
    captureCameraBtn.disabled = true;
    try {
      drawImageToProofCanvas(cameraVideo, cameraVideo.videoWidth, cameraVideo.videoHeight);
      await uploadCapturedProof(await canvasToJpegBlob(), 'live_camera');
    } catch (error) {
      if (proofStatus) proofStatus.textContent = error.message;
    } finally {
      if (captureCameraBtn) captureCameraBtn.disabled = !cameraStream;
    }
  });
  if (proofFileInput) proofFileInput.addEventListener('change', () => {
    captureFallbackFile(proofFileInput.files && proofFileInput.files[0]);
  });
  window.addEventListener('pagehide', stopShopWorkCamera);
  if (proofGallery) proofGallery.addEventListener('click', async event => {
    const button = event.target.closest('.proof-delete-btn');
    if (!button) return;
    button.disabled = true;
    const result = await fetchJson('/user/proofs/' + encodeURIComponent(button.dataset.proofId), {
      method: 'DELETE',
      body: JSON.stringify({ email: user.email })
    });
    if (!result || !result.success) {
      button.disabled = false;
      if (proofStatus) proofStatus.textContent = (result && result.error) || 'The photo could not be deleted.';
      return;
    }
    if (proofStatus) proofStatus.textContent = 'Photo deleted.';
    await loadShopWorkProofs();
  });

  function applyProfileVerification(profile) {
    const emailIsVerified = profile.emailVerified === undefined
      ? Boolean(profile.verified)
      : Boolean(profile.emailVerified);
    const isVerified = Boolean(profile.verified || profile.phoneVerified);
    const phoneIsVerified = Boolean(profile.phoneVerified);
    if (verificationBadge) {
      verificationBadge.textContent = isVerified ? '✔ Verified' : 'Not Verified yet';
      verificationBadge.classList.toggle('is-unverified', !isVerified);
    }
    if (emailVerificationPanel) emailVerificationPanel.classList.toggle('hidden', !emailOtpEnabled || emailIsVerified);
    if (statusEl) statusEl.textContent = profile.active ? 'Active member' : 'Account inactive';
    if (lastSeenEl) lastSeenEl.textContent = formatLastSeen(profile.lastLoginAt);
    if (phoneVerificationEl) {
      phoneVerificationEl.textContent = profile.phone
        ? phoneIsVerified ? '✔ Phone Verified' : '✔ Phone saved (not OTP verified yet)'
        : '';
      phoneVerificationEl.hidden = !profile.phone;
    }
    if (phoneEl) phoneEl.textContent = profile.phone || 'Add phone number';
    if (phoneSummaryEl) phoneSummaryEl.textContent = profile.phone || 'Add number';
    user.phone = profile.phone || '';
    user.phoneVerified = phoneIsVerified;
    user.voiceEnabled = profile.voiceEnabled === true;
    if (savePhoneBtn) savePhoneBtn.disabled = false;
    const trustGauge = document.getElementById('profileTrustGaugeValue');
    const trustGaugeWrap = trustGauge && trustGauge.closest('.profile-trust-gauge');
    const hasTrustScore = typeof profile.trustScore === 'number' && Number.isFinite(profile.trustScore);
    if (trustScoreEl) trustScoreEl.textContent = hasTrustScore ? profile.trustScore.toFixed(1) + ' / 5' : '— / 5';
    if (trustGauge) {
      const score = hasTrustScore ? Math.min(5, Math.max(0, profile.trustScore)) : 0;
      trustGauge.style.strokeDashoffset = String(100 - score * 20);
    }
    if (trustGaugeWrap) {
      trustGaugeWrap.setAttribute('aria-label', hasTrustScore
        ? 'Trust score ' + profile.trustScore.toFixed(1) + ' out of 5'
        : 'Trust score not yet rated');
    }
  }

  function renderRecentFeedbacks(feedbacks) {
    if (!recentFeedbackEl) return;
    const recent = feedbacks.slice(0, 3);
    recentFeedbackEl.innerHTML = recent.length
      ? recent.map(feedback => `
          <article class="profile-review">
            <div><strong>${escapeHtml(feedback.authorName || 'Member')}</strong><span aria-label="${Number(feedback.rating)} out of 5 stars">${'★'.repeat(Math.max(0, Math.min(5, Number(feedback.rating) || 0)))}</span></div>
            ${feedback.comment ? `<p>${escapeHtml(String(feedback.comment).slice(0, 240))}</p>` : ''}
            <small>${escapeHtml(formatFullDateTime(feedback.createdAt))}</small>
          </article>`).join('')
      : '<p class="tool-copy">No written reviews yet.</p>';
  }

  if (phoneInput) phoneInput.value = user.phone || '';
  applyProfileVerification(user);
  fetchJson('/health').then(health => {
    if (!health || typeof health.emailOtpEnabled !== 'boolean') return;
    emailOtpEnabled = health.emailOtpEnabled;
    applyProfileVerification(user);
  });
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
  const myReqs = document.querySelector('[data-profile-action="requests"]');
  const myJobs = document.querySelector('[data-profile-action="jobs"]');
  const myPosts = document.querySelector('[data-profile-action="posts"]');
  const settings = document.querySelector('[data-profile-action="account"]');

  if (myJobs) {
    myJobs.addEventListener('click', async () => {
      const data = await loadProfileCounts();
      if (!data) return alert('Account history is unavailable right now. Please try again.');
      const list = (data && data.myJobs) ? data.myJobs : [];
      const applications = (data && data.myApplications) ? data.myApplications : [];
      
      let modalContent = '<div style="display: grid; gap: 0.85rem;">';
      if (list.length === 0 && applications.length === 0) {
        modalContent += '<p style="color: var(--text-muted);">No job listings posted yet. Post a job to hire helpers!</p>';
      }
      list.forEach(j => {
        const isFulfilled = j.status === 'fulfilled';
        modalContent += `
          <div class="profile-history-listing" style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <strong style="font-size: 1rem; color: var(--text-main);">${escapeHtml(j.title)}</strong>
              <span style="font-size: 0.76rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 999px; ${isFulfilled ? 'background: #eff6ff; color: #0b4ec4; border: 1px solid #bfdbfe;' : 'background: #eff6ff; color: #0b4ec4; border: 1px solid #bfdbfe;'}">
                ${isFulfilled ? '✅ HELPER FOUND (CLOSED)' : '🟢 ACTIVE LISTING'}
              </span>
            </div>
            <p style="font-size: 0.84rem; color: var(--text-muted); margin: 0;">${escapeHtml(j.salary || '')} • ${escapeHtml(j.location || '')} • ${escapeHtml(formatActivityTime(j.createdAt))} ${j.closedAt ? '• Closed on ' + escapeHtml(j.closedAt) : ''}</p>
            <button type="button" class="outline-btn sm-btn profile-history-delete-btn" data-type="job" data-id="${Number(j.id)}">🗑️ Delete</button>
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
      bindProfileHistoryDeleteButtons();
    });
  }

  if (myReqs) {
    myReqs.addEventListener('click', async () => {
      const data = await loadProfileCounts();
      if (!data) return alert('Account history is unavailable right now. Please try again.');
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
          <div class="profile-history-listing" style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <strong style="font-size: 1rem; color: var(--text-main);">${escapeHtml(s.icon || '🛠️')} ${escapeHtml(s.title)}</strong>
              <span class="owner-pill">ACTIVE WORK PROFILE</span>
            </div>
            <p style="font-size: 0.84rem; color: var(--text-muted); margin: 0;">${escapeHtml(s.category)} • ${escapeHtml(s.price || 'Standard')} • ${escapeHtml(s.phone || 'Phone not provided')} • ${escapeHtml(formatActivityTime(s.createdAt))}</p>
            <button type="button" class="outline-btn sm-btn profile-history-delete-btn" data-type="service" data-id="${Number(s.id)}">🗑️ Delete</button>
          </div>
        `;
      });
      modalContent += '</div>';

      showCustomModal('📋 My Service Requests & Profiles', modalContent);
      bindProfileHistoryDeleteButtons();
    });
  }

  if (myPosts) {
    myPosts.addEventListener('click', async () => {
      const data = await loadProfileCounts();
      if (!data) return alert('Account history is unavailable right now. Please try again.');
      const list = (data && data.myPosts) ? data.myPosts : [];
      
      let modalContent = '<div style="display: grid; gap: 0.85rem;">';
      if (list.length === 0) {
        modalContent += '<p style="color: var(--text-muted);">No community notices posted yet.</p>';
      } else {
        list.forEach(p => {
          modalContent += `
            <div class="profile-history-listing" style="background: var(--surface-subtle); border: 1.5px solid var(--surface-border); border-radius: 14px; padding: 1rem; display: grid; gap: 0.35rem;">
              <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                <strong style="font-size: 1rem; color: var(--text-main);">${escapeHtml(p.title)}</strong>
                <span class="post-label">${escapeHtml(p.category || 'COMMUNITY')}</span>
              </div>
              <p style="font-size: 0.84rem; color: var(--text-muted); margin: 0;">${escapeHtml(p.detail || '')}</p>
              <span style="font-size: 0.76rem; color: var(--text-light);">Posted ${escapeHtml(formatActivityTime(p.createdAt))}</span>
              <button type="button" class="outline-btn sm-btn profile-history-delete-btn" data-type="community" data-id="${Number(p.id)}">🗑️ Delete</button>
            </div>
          `;
        });
      }
      modalContent += '</div>';

      showCustomModal('💬 My Community Posts', modalContent);
      bindProfileHistoryDeleteButtons();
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
        '<div class="account-legal-links"><h3>Legal</h3><button type="button" class="outline-btn" data-legal-open="terms">Terms of Service</button><button type="button" class="outline-btn" data-legal-open="privacy">Privacy Policy</button></div>' +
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
  setupDynamicPostCategoryOptions();
  modal.querySelectorAll('input, textarea, select').forEach(field => field.setAttribute('autocomplete', 'off'));

  const listingProofStates = new WeakMap();
  const listingProofForms = [jobForm, serviceForm].filter(Boolean);

  function stopListingProofCamera(state) {
    if (state.stream) state.stream.getTracks().forEach(track => track.stop());
    state.stream = null;
    state.video.srcObject = null;
    state.video.hidden = true;
    state.captureButton.disabled = true;
    state.startButton.disabled = !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function';
  }

  function resetListingProofCapture(form) {
    const state = listingProofStates.get(form);
    if (!state) return;
    stopListingProofCamera(state);
    state.blob = null;
    state.captureSource = '';
    state.capturedAt = '';
    state.status.textContent = '';
    state.fallback.classList.add('hidden');
    state.fileInput.value = '';
    state.details.open = false;
  }

  function compressListingProofCanvas(canvas) {
    return new Promise((resolve, reject) => {
      const qualities = [0.72, 0.62, 0.52, 0.42];
      const encodeAt = index => {
        canvas.toBlob(blob => {
          if (!blob) {
            reject(new Error('The photo could not be processed.'));
            return;
          }
          if (blob.size <= 400 * 1024) {
            resolve(blob);
          } else if (index + 1 < qualities.length) {
            encodeAt(index + 1);
          } else {
            reject(new Error('The photo is too large to upload. Try a closer or simpler photo.'));
          }
        }, 'image/jpeg', qualities[index]);
      };
      encodeAt(0);
    });
  }

  function fitImageToCanvas(canvas, image) {
    const sourceWidth = image.naturalWidth || image.videoWidth || image.width;
    const sourceHeight = image.naturalHeight || image.videoHeight || image.height;
    if (!sourceWidth || !sourceHeight) throw new Error('The photo has no readable image dimensions.');
    const scale = Math.min(1, 800 / Math.max(sourceWidth, sourceHeight));
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Photo processing is unavailable in this browser.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  function rememberListingProof(form, state, blob, captureSource) {
    state.blob = blob;
    state.captureSource = captureSource;
    state.capturedAt = new Date().toISOString();
    state.status.textContent = 'Photo ready. It will upload when you publish this listing.';
  }

  function setupListingProofCapture(form) {
    const details = form.querySelector('[data-listing-proof-capture]');
    if (!details) return;
    const state = {
      details,
      video: details.querySelector('[data-proof-video]'),
      canvas: details.querySelector('[data-proof-canvas]'),
      startButton: details.querySelector('[data-proof-start]'),
      captureButton: details.querySelector('[data-proof-capture]'),
      fallback: details.querySelector('[data-proof-fallback]'),
      fileInput: details.querySelector('[data-proof-file]'),
      kind: details.querySelector('[data-proof-kind]'),
      caption: details.querySelector('[data-proof-caption]'),
      status: details.querySelector('[data-proof-status]'),
      stream: null,
      blob: null,
      captureSource: '',
      capturedAt: ''
    };
    listingProofStates.set(form, state);

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      state.startButton.disabled = true;
      state.fallback.classList.remove('hidden');
      state.status.textContent = 'Live camera is unsupported here. Use the device camera option.';
    }

    state.startButton.addEventListener('click', async () => {
      state.status.textContent = 'Opening the live camera...';
      state.startButton.disabled = true;
      try {
        state.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false
        });
        state.video.srcObject = state.stream;
        state.video.hidden = false;
        await state.video.play();
        state.captureButton.disabled = false;
        state.status.textContent = 'Camera ready. Capture a current workplace or tools photo.';
        state.fallback.classList.add('hidden');
      } catch (error) {
        stopListingProofCamera(state);
        state.fallback.classList.remove('hidden');
        state.status.textContent = 'Live camera could not start. Use the device camera option instead.';
      } finally {
        state.startButton.disabled = Boolean(state.stream) || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function';
      }
    });

    state.captureButton.addEventListener('click', async () => {
      if (!state.video.videoWidth || !state.video.videoHeight) {
        state.status.textContent = 'Wait for the camera preview, then capture again.';
        return;
      }
      try {
        fitImageToCanvas(state.canvas, state.video);
        const blob = await compressListingProofCanvas(state.canvas);
        rememberListingProof(form, state, blob, 'live_camera');
        stopListingProofCamera(state);
      } catch (error) {
        state.status.textContent = error.message;
      }
    });

    state.fileInput.addEventListener('change', async () => {
      const file = state.fileInput.files && state.fileInput.files[0];
      if (!file) return;
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = async () => {
        try {
          fitImageToCanvas(state.canvas, image);
          const blob = await compressListingProofCanvas(state.canvas);
          rememberListingProof(form, state, blob, 'fallback_camera');
        } catch (error) {
          state.status.textContent = error.message;
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        state.status.textContent = 'The selected camera photo could not be read.';
      };
      image.src = objectUrl;
    });
  }

  listingProofForms.forEach(setupListingProofCapture);

  async function uploadListingProof(form) {
    const state = listingProofStates.get(form);
    if (!state || !state.blob) return { success: true, skipped: true };
    const currentUser = getCurrentUser();
    if (!currentUser.email) return { success: false, error: 'Sign in again before uploading the verification photo.' };
    try {
      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('The captured photo could not be prepared for upload.'));
        reader.readAsDataURL(state.blob);
      });
      const locationInput = form.querySelector('#jobLocationInput, #serviceLocationInput');
      const result = await fetchJson('/user/proofs', {
        method: 'POST',
        body: JSON.stringify({
          email: currentUser.email,
          kind: state.kind.value,
          caption: state.caption.value.trim(),
          location: locationInput ? locationInput.value.trim() : '',
          capturedAt: state.capturedAt,
          captureSource: state.captureSource,
          imageData
        })
      });
      if (result && result.success) {
        storeCurrentUser({ ...getCurrentUser(), ...result.user });
        state.blob = null;
        return { success: true };
      }
      return { success: false, error: (result && result.error) || 'The listing was published, but its photo could not be uploaded.' };
    } catch (error) {
      return { success: false, error: error.message || 'The listing was published, but its photo could not be uploaded.' };
    }
  }

  function clearListingProofCaptures() {
    listingProofForms.forEach(resetListingProofCapture);
  }

  openBtn.addEventListener('click', () => {
    resetPostModal();
    modal.classList.add('open');
  });

  if (closeBtn) closeBtn.addEventListener('click', () => {
    clearListingProofCaptures();
    modal.classList.remove('open');
  });
  document.querySelectorAll('.close-modal-step-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      clearListingProofCaptures();
      modal.classList.remove('open');
    });
  });

  document.querySelectorAll('.back-to-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      clearListingProofCaptures();
      resetPostModal();
    });
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      clearListingProofCaptures();
      modal.classList.remove('open');
    }
  });

  const selectJobBtn = document.getElementById('selectJobTypeBtn');
  const selectServiceBtn = document.getElementById('selectServiceTypeBtn');
  const selectCommunityBtn = document.getElementById('selectCommunityTypeBtn');

  if (selectJobBtn) selectJobBtn.addEventListener('click', () => openPostForm('job'));
  if (selectServiceBtn) selectServiceBtn.addEventListener('click', () => openPostForm('service'));
  if (selectCommunityBtn) selectCommunityBtn.addEventListener('click', () => openPostForm('community'));

  const user = getCurrentUser();
  const curLoc = localStorage.getItem('karyamitraLocation') || user.location || '';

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
        category: document.getElementById('jobCategoryInput')?.value.trim() || '',
        title: document.getElementById('jobTitleInput').value.trim(),
        salary: document.getElementById('jobSalaryInput').value.trim(),
        date: document.getElementById('jobDateInput')?.value || '',
        time: document.getElementById('jobTimeInput')?.value || '',
        timing: document.getElementById('jobTimingInput')?.value.trim() || '',
        contactName: document.getElementById('jobPosterNameInput').value.trim(),
        phone: document.getElementById('jobPhoneInput').value.trim(),
        email: user.email || '',
        location: document.getElementById('jobLocationInput').value.trim(),
        description: document.getElementById('jobDescInput').value.trim()
      };
      Object.assign(payload, getListingLocationMeta(payload.location));

      const res = await fetchJson('/post', { method: 'POST', body: JSON.stringify(payload) });

      if (res && res.success) {
        const proofResult = await uploadListingProof(jobForm);
        modal.classList.remove('open');
        announceVoiceAction('Your job post was accepted and published.');
        alert(proofResult.success
          ? '🎉 Job Opening published live! It is now visible on the Work and Home pages.' +
            (proofResult.skipped ? '' : ' Your live workplace photo was uploaded for verification.')
          : 'Your job was published, but the verification photo could not be uploaded: ' + proofResult.error);
        clearListingProofCaptures();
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
        date: document.getElementById('serviceDateInput')?.value || '',
        time: document.getElementById('serviceTimeInput')?.value || '',
        contactName: document.getElementById('serviceProviderNameInput').value.trim(),
        phone: document.getElementById('servicePhoneInput').value.trim(),
        email: user.email || '',
        location: document.getElementById('serviceLocationInput').value.trim(),
        description: document.getElementById('serviceDescInput').value.trim()
      };
      Object.assign(payload, getListingLocationMeta(payload.location));

      const res = await fetchJson('/post', { method: 'POST', body: JSON.stringify(payload) });

      if (res && res.success) {
        const proofResult = await uploadListingProof(serviceForm);
        modal.classList.remove('open');
        announceVoiceAction('Your service post was accepted and published.');
        alert(proofResult.success
          ? '🎉 Your Service has been listed live! Neighbours can now call and book you.' +
            (proofResult.skipped ? '' : ' Your live shop/work photo was uploaded for verification.')
          : 'Your service was published, but the verification photo could not be uploaded: ' + proofResult.error);
        clearListingProofCaptures();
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
        date: document.getElementById('communityDateInput')?.value || '',
        time: document.getElementById('communityTimeInput')?.value || '',
        contactName: document.getElementById('communityNameInput').value.trim(),
        phone: document.getElementById('communityPhoneInput').value.trim(),
        email: user.email || '',
        location: document.getElementById('communityLocationInput').value.trim(),
        description: document.getElementById('communityDescInput').value.trim()
      };
      Object.assign(payload, getListingLocationMeta(payload.location));

      const res = await fetchJson('/post', { method: 'POST', body: JSON.stringify(payload) });

      if (res && res.success) {
        modal.classList.remove('open');
        announceVoiceAction('Your community post was accepted and published.');
        alert('🎉 Community Notice published live to the neighbourhood feed!');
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

function openPostForm(type, category) {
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
  if (category) {
    const categoryInputId = type === 'job'
      ? 'jobCategoryInput'
      : type === 'service' ? 'serviceCategorySelect' : 'communityCategorySelect';
    const categoryInput = document.getElementById(categoryInputId);
    if (categoryInput) categoryInput.value = category;
  }
}
