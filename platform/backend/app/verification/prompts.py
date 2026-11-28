"""Voice prompts in every supported language. Add a language by adding one dict entry."""
from __future__ import annotations

TTS_LANG = {"hi": "hi-IN", "ta": "ta-IN", "te": "te-IN", "en": "en-IN"}

IVR: dict[str, dict[str, str]] = {
    "en": {
        "greet": "Namaste {name}. This is your pension life certificate call from the Directorate of Pensions. Please tell us your full name and the name of your village or town.",
        "greet_retry": "Sorry, we could not hear you clearly. Please say your full name once more, a little louder.",
        "challenge": "Thank you. Now please repeat these numbers after me: {digits}.",
        "challenge_retry": "Let us try once more. Please repeat: {digits}.",
        "kba": "One last question. What is the name of the village where you were born?",
        "verified": "Thank you {name}. Your life certificate has been issued. Your pension will continue. Goodbye.",
        "review": "Thank you. An officer will review your call within one day. Your pension is safe.",
        "retry": "We could not complete the verification today. We will call you again soon. Your pension is safe.",
    },
    "hi": {
        "greet": "नमस्ते {name} जी। यह पेंशन निदेशालय की ओर से आपके जीवन प्रमाण पत्र के लिए कॉल है। कृपया अपना पूरा नाम और अपने गाँव या शहर का नाम बताइए।",
        "greet_retry": "माफ़ कीजिए, आपकी आवाज़ साफ़ नहीं आई। कृपया अपना पूरा नाम एक बार फिर थोड़ा ज़ोर से बताइए।",
        "challenge": "धन्यवाद। अब कृपया मेरे बाद ये अंक दोहराइए: {digits}।",
        "challenge_retry": "एक बार और कोशिश करते हैं। कृपया दोहराइए: {digits}।",
        "kba": "एक आख़िरी सवाल। आपका जन्म किस गाँव में हुआ था?",
        "verified": "धन्यवाद {name} जी। आपका जीवन प्रमाण पत्र जारी कर दिया गया है। आपकी पेंशन जारी रहेगी। नमस्कार।",
        "review": "धन्यवाद। एक अधिकारी एक दिन के भीतर आपकी कॉल की जाँच करेंगे। आपकी पेंशन सुरक्षित है।",
        "retry": "आज सत्यापन पूरा नहीं हो सका। हम जल्द ही आपको फिर से कॉल करेंगे। आपकी पेंशन सुरक्षित है।",
    },
    "ta": {
        "greet": "வணக்கம் {name}. இது ஓய்வூதிய இயக்ககத்திலிருந்து உங்கள் உயிர்வாழ் சான்றிதழுக்கான அழைப்பு. தயவுசெய்து உங்கள் முழுப் பெயரையும் உங்கள் ஊரின் பெயரையும் சொல்லுங்கள்.",
        "greet_retry": "மன்னிக்கவும், உங்கள் குரல் தெளிவாகக் கேட்கவில்லை. தயவுசெய்து உங்கள் முழுப் பெயரை மீண்டும் சற்று சத்தமாகச் சொல்லுங்கள்.",
        "challenge": "நன்றி. இப்போது இந்த எண்களை என்னைத் தொடர்ந்து சொல்லுங்கள்: {digits}.",
        "challenge_retry": "மீண்டும் ஒருமுறை முயற்சிப்போம். தயவுசெய்து சொல்லுங்கள்: {digits}.",
        "kba": "கடைசியாக ஒரு கேள்வி. நீங்கள் பிறந்த ஊரின் பெயர் என்ன?",
        "verified": "நன்றி {name}. உங்கள் உயிர்வாழ் சான்றிதழ் வழங்கப்பட்டது. உங்கள் ஓய்வூதியம் தொடரும். வணக்கம்.",
        "review": "நன்றி. ஒரு அலுவலர் ஒரு நாளுக்குள் உங்கள் அழைப்பைப் பரிசீலிப்பார். உங்கள் ஓய்வூதியம் பாதுகாப்பாக உள்ளது.",
        "retry": "இன்று சரிபார்ப்பை முடிக்க முடியவில்லை. விரைவில் மீண்டும் அழைப்போம். உங்கள் ஓய்வூதியம் பாதுகாப்பாக உள்ளது.",
    },
    "te": {
        "greet": "నమస్కారం {name} గారు. ఇది పెన్షన్ డైరెక్టరేట్ నుండి మీ జీవన ధృవీకరణ పత్రం కోసం కాల్. దయచేసి మీ పూర్తి పేరు మరియు మీ ఊరి పేరు చెప్పండి.",
        "greet_retry": "క్షమించండి, మీ గొంతు స్పష్టంగా వినిపించలేదు. దయచేసి మీ పూర్తి పేరును మళ్ళీ కొంచెం గట్టిగా చెప్పండి.",
        "challenge": "ధన్యవాదాలు. ఇప్పుడు దయచేసి నా తర్వాత ఈ అంకెలను చెప్పండి: {digits}.",
        "challenge_retry": "మరొక్కసారి ప్రయత్నిద్దాం. దయచేసి చెప్పండి: {digits}.",
        "kba": "చివరి ప్రశ్న. మీరు పుట్టిన ఊరి పేరు ఏమిటి?",
        "verified": "ధన్యవాదాలు {name} గారు. మీ జీవన ధృవీకరణ పత్రం జారీ చేయబడింది. మీ పెన్షన్ కొనసాగుతుంది. నమస్కారం.",
        "review": "ధన్యవాదాలు. ఒక అధికారి ఒక రోజులోపు మీ కాల్‌ను పరిశీలిస్తారు. మీ పెన్షన్ సురక్షితంగా ఉంది.",
        "retry": "ఈ రోజు ధృవీకరణ పూర్తి కాలేదు. త్వరలో మేము మళ్ళీ కాల్ చేస్తాము. మీ పెన్షన్ సురక్షితంగా ఉంది.",
    },
}

ENROLLMENT: dict[str, list[dict]] = {
    "en": [
        {"id": "name_place", "text": "Please tell us your full name and where you live.", "min_seconds": 5},
        {"id": "family", "text": "Tell us a little about your family, or what you did this morning.", "min_seconds": 8},
        {"id": "count", "text": "Please count slowly from one to ten.", "min_seconds": 6},
        {"id": "day_weather", "text": "Please say what day it is today and describe the weather.", "min_seconds": 5},
    ],
    "hi": [
        {"id": "name_place", "text": "कृपया अपना पूरा नाम और आप कहाँ रहते हैं, बताइए।", "min_seconds": 5},
        {"id": "family", "text": "अपने परिवार के बारे में, या आज सुबह आपने क्या किया, थोड़ा बताइए।", "min_seconds": 8},
        {"id": "count", "text": "कृपया धीरे-धीरे एक से दस तक गिनती बोलिए।", "min_seconds": 6},
        {"id": "day_weather", "text": "आज कौन सा दिन है और मौसम कैसा है, बताइए।", "min_seconds": 5},
    ],
    "ta": [
        {"id": "name_place", "text": "உங்கள் முழுப் பெயரையும், நீங்கள் எங்கே வசிக்கிறீர்கள் என்பதையும் சொல்லுங்கள்.", "min_seconds": 5},
        {"id": "family", "text": "உங்கள் குடும்பத்தைப் பற்றி, அல்லது இன்று காலை என்ன செய்தீர்கள் என்று கொஞ்சம் சொல்லுங்கள்.", "min_seconds": 8},
        {"id": "count", "text": "தயவுசெய்து ஒன்று முதல் பத்து வரை மெதுவாக எண்ணுங்கள்.", "min_seconds": 6},
        {"id": "day_weather", "text": "இன்று என்ன கிழமை, வானிலை எப்படி இருக்கிறது என்று சொல்லுங்கள்.", "min_seconds": 5},
    ],
    "te": [
        {"id": "name_place", "text": "దయచేసి మీ పూర్తి పేరు, మీరు ఎక్కడ నివసిస్తున్నారో చెప్పండి.", "min_seconds": 5},
        {"id": "family", "text": "మీ కుటుంబం గురించి, లేదా ఈ రోజు ఉదయం మీరు ఏమి చేశారో కొంచెం చెప్పండి.", "min_seconds": 8},
        {"id": "count", "text": "దయచేసి ఒకటి నుండి పది వరకు నెమ్మదిగా లెక్కించండి.", "min_seconds": 6},
        {"id": "day_weather", "text": "ఈ రోజు ఏ వారం, వాతావరణం ఎలా ఉందో చెప్పండి.", "min_seconds": 5},
    ],
}

REQUIRED_ENROLLMENT_SAMPLES = 3


def ivr_text(lang: str, key: str, **kw: str) -> tuple[str, str]:
    native = IVR.get(lang, IVR["en"])[key].format(**kw)
    en = IVR["en"][key].format(**kw)
    return native, en


def enrollment_prompts(lang: str) -> list[dict]:
    native = ENROLLMENT.get(lang, ENROLLMENT["en"])
    en = {p["id"]: p["text"] for p in ENROLLMENT["en"]}
    return [{**p, "text_en": en[p["id"]]} for p in native]
