"""SMS wording for pensioners, in 8 languages.

Kept short on purpose: messages in Indian scripts are sent as Unicode SMS (70 characters per part),
so every extra sentence costs another part. Never include anything a fraudster could reuse.
"""
from __future__ import annotations

from datetime import date

LANGS = ("en", "hi", "ta", "te", "kn", "ml", "mr", "bn")

OTP = {
    "en": "Pension Zinda Hai: {otp} is your login code. Valid 5 minutes. Never share it. We never ask for it on a call.",
    "hi": "पेंशन ज़िंदा है: आपका लॉगिन कोड {otp} है। 5 मिनट तक मान्य। किसी को न बताएँ, हम कॉल पर कभी नहीं माँगते।",
    "ta": "பென்ஷன் ஜிந்தா ஹை: உங்கள் உள்நுழைவு குறியீடு {otp}. 5 நிமிடம் செல்லும். யாரிடமும் பகிர வேண்டாம்; அழைப்பில் நாங்கள் கேட்பதில்லை.",
    "te": "పెన్షన్ జిందా హై: మీ లాగిన్ కోడ్ {otp}. 5 నిమిషాలు చెల్లుతుంది. ఎవరికీ చెప్పకండి; కాల్‌లో మేము ఎప్పుడూ అడగము.",
    "kn": "ಪೆನ್ಷನ್ ಜಿಂದಾ ಹೈ: ನಿಮ್ಮ ಲಾಗಿನ್ ಕೋಡ್ {otp}. 5 ನಿಮಿಷ ಮಾನ್ಯ. ಯಾರಿಗೂ ಹೇಳಬೇಡಿ; ಕರೆಯಲ್ಲಿ ನಾವು ಎಂದಿಗೂ ಕೇಳುವುದಿಲ್ಲ.",
    "ml": "പെൻഷൻ സിന്ദാ ഹൈ: നിങ്ങളുടെ ലോഗിൻ കോഡ് {otp}. 5 മിനിറ്റ് സാധു. ആരോടും പറയരുത്; വിളിയിൽ ഞങ്ങൾ ഒരിക്കലും ചോദിക്കില്ല.",
    "mr": "पेन्शन ज़िंदा है: तुमचा लॉगिन कोड {otp} आहे. 5 मिनिटे वैध. कोणालाही सांगू नका; आम्ही कॉलवर कधीच विचारत नाही.",
    "bn": "পেনশন জিন্দা হ্যায়: আপনার লগইন কোড {otp}। ৫ মিনিট বৈধ। কাউকে বলবেন না; আমরা কলে কখনও চাই না।",
}

RESULT = {
    "verified": {
        "en": "Pension Zinda Hai: {name}, your life certificate {cert} is issued, valid till {until}. Your pension continues. View: {url}",
        "hi": "पेंशन ज़िंदा है: {name}, आपका जीवन प्रमाण पत्र {cert} जारी हो गया, {until} तक मान्य। पेंशन जारी रहेगी। देखें: {url}",
        "ta": "பென்ஷன் ஜிந்தா ஹை: {name}, உங்கள் உயிர்வாழ் சான்றிதழ் {cert} வழங்கப்பட்டது, {until} வரை செல்லும். ஓய்வூதியம் தொடரும். பார்க்க: {url}",
        "te": "పెన్షన్ జిందా హై: {name}, మీ జీవన ధృవీకరణ పత్రం {cert} జారీ అయింది, {until} వరకు చెల్లుతుంది. పెన్షన్ కొనసాగుతుంది. చూడండి: {url}",
        "kn": "ಪೆನ್ಷನ್ ಜಿಂದಾ ಹೈ: {name}, ನಿಮ್ಮ ಜೀವನ ಪ್ರಮಾಣಪತ್ರ {cert} ನೀಡಲಾಗಿದೆ, {until} ವರೆಗೆ ಮಾನ್ಯ. ಪಿಂಚಣಿ ಮುಂದುವರಿಯುತ್ತದೆ. ನೋಡಿ: {url}",
        "ml": "പെൻഷൻ സിന്ദാ ഹൈ: {name}, നിങ്ങളുടെ ലൈഫ് സർട്ടിഫിക്കറ്റ് {cert} നൽകി, {until} വരെ സാധു. പെൻഷൻ തുടരും. കാണാൻ: {url}",
        "mr": "पेन्शन ज़िंदा है: {name}, तुमचे हयात प्रमाणपत्र {cert} जारी झाले, {until} पर्यंत वैध. पेन्शन सुरू राहील. पाहा: {url}",
        "bn": "পেনশন জিন্দা হ্যায়: {name}, আপনার জীবন শংসাপত্র {cert} জারি হয়েছে, {until} পর্যন্ত বৈধ। পেনশন চালু থাকবে। দেখুন: {url}",
    },
    "review": {
        "en": "Pension Zinda Hai: {name}, thank you. An officer will check your call within 24 hours. Your pension will not stop.",
        "hi": "पेंशन ज़िंदा है: {name}, धन्यवाद। एक अधिकारी 24 घंटे में आपकी कॉल जाँचेंगे। आपकी पेंशन नहीं रुकेगी।",
        "ta": "பென்ஷன் ஜிந்தா ஹை: {name}, நன்றி. 24 மணி நேரத்தில் ஒரு அலுவலர் உங்கள் அழைப்பைச் சரிபார்ப்பார். உங்கள் ஓய்வூதியம் நிற்காது.",
        "te": "పెన్షన్ జిందా హై: {name}, ధన్యవాదాలు. 24 గంటల్లో ఒక అధికారి మీ కాల్‌ను పరిశీలిస్తారు. మీ పెన్షన్ ఆగదు.",
        "kn": "ಪೆನ್ಷನ್ ಜಿಂದಾ ಹೈ: {name}, ಧನ್ಯವಾದಗಳು. 24 ಗಂಟೆಗಳಲ್ಲಿ ಒಬ್ಬ ಅಧಿಕಾರಿ ನಿಮ್ಮ ಕರೆ ಪರಿಶೀಲಿಸುತ್ತಾರೆ. ನಿಮ್ಮ ಪಿಂಚಣಿ ನಿಲ್ಲುವುದಿಲ್ಲ.",
        "ml": "പെൻഷൻ സിന്ദാ ഹൈ: {name}, നന്ദി. 24 മണിക്കൂറിനുള്ളിൽ ഒരു ഉദ്യോഗസ്ഥൻ നിങ്ങളുടെ വിളി പരിശോധിക്കും. പെൻഷൻ നിൽക്കില്ല.",
        "mr": "पेन्शन ज़िंदा है: {name}, धन्यवाद. 24 तासांत एक अधिकारी तुमचा कॉल तपासतील. तुमची पेन्शन थांबणार नाही.",
        "bn": "পেনশন জিন্দা হ্যায়: {name}, ধন্যবাদ। ২৪ ঘণ্টার মধ্যে একজন আধিকারিক আপনার কল দেখবেন। আপনার পেনশন বন্ধ হবে না।",
    },
    "retry": {
        "en": "Pension Zinda Hai: {name}, we couldn't complete your check today. We'll call again within 2 days. Your pension is safe. We never ask for OTP or bank details.",
        "hi": "पेंशन ज़िंदा है: {name}, आज जाँच पूरी नहीं हो सकी। 2 दिन में फिर कॉल करेंगे। पेंशन सुरक्षित है। हम कभी OTP या बैंक विवरण नहीं माँगते।",
        "ta": "பென்ஷன் ஜிந்தா ஹை: {name}, இன்று சரிபார்ப்பு முடியவில்லை. 2 நாட்களில் மீண்டும் அழைப்போம். ஓய்வூதியம் பாதுகாப்பானது. OTP அல்லது வங்கி விவரம் கேட்க மாட்டோம்.",
        "te": "పెన్షన్ జిందా హై: {name}, ఈరోజు పరిశీలన పూర్తి కాలేదు. 2 రోజుల్లో మళ్ళీ కాల్ చేస్తాం. పెన్షన్ సురక్షితం. OTP లేదా బ్యాంక్ వివరాలు అడగము.",
        "kn": "ಪೆನ್ಷನ್ ಜಿಂದಾ ಹೈ: {name}, ಇಂದು ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಳ್ಳಲಿಲ್ಲ. 2 ದಿನಗಳಲ್ಲಿ ಮತ್ತೆ ಕರೆ ಮಾಡುತ್ತೇವೆ. ಪಿಂಚಣಿ ಸುರಕ್ಷಿತ. OTP ಅಥವಾ ಬ್ಯಾಂಕ್ ವಿವರ ಕೇಳುವುದಿಲ್ಲ.",
        "ml": "പെൻഷൻ സിന്ദാ ഹൈ: {name}, ഇന്ന് പരിശോധന പൂർത്തിയായില്ല. 2 ദിവസത്തിനുള്ളിൽ വീണ്ടും വിളിക്കും. പെൻഷൻ സുരക്ഷിതം. OTP-യോ ബാങ്ക് വിവരങ്ങളോ ചോദിക്കില്ല.",
        "mr": "पेन्शन ज़िंदा है: {name}, आज तपासणी पूर्ण झाली नाही. 2 दिवसांत पुन्हा कॉल करू. पेन्शन सुरक्षित आहे. आम्ही OTP किंवा बँक तपशील विचारत नाही.",
        "bn": "পেনশন জিন্দা হ্যায়: {name}, আজ যাচাই সম্পূর্ণ হয়নি। ২ দিনের মধ্যে আবার কল করব। পেনশন সুরক্ষিত। আমরা OTP বা ব্যাংকের তথ্য চাই না।",
    },
}

_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def _lang(lang: str | None) -> str:
    return lang if lang in LANGS else "en"


def fmt_date(d: date | None, lang: str) -> str:
    if not d:
        return ""
    return f"{d.day} {_MONTHS[d.month - 1]} {d.year}" if lang == "en" else d.strftime("%d-%m-%Y")


def otp_text(code: str, lang: str | None) -> str:
    return OTP[_lang(lang)].format(otp=code)


def result_text(decision: str, lang: str | None, *, name: str, cert: str = "", until: date | None = None, url: str = "") -> str:
    lg = _lang(lang)
    tmpl = RESULT.get(decision, RESULT["retry"])[lg]
    return tmpl.format(name=name, cert=cert, until=fmt_date(until, lg), url=url)
