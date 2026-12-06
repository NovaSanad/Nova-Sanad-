# Nova Sanad — الموقع + المساعد الذكي

موقع وكالة نوفا سند (سيستم، منصات، ويب سايت، مونتاج فيديو، تصميم، سوشيال ميديا) ومعاه مساعد ذكي بيسأل الزائر عن خدمته وميزانيته وفكرته، يساعده يحدد المطلوب، ياخد رقم واتسابه، ويعرض عليه ملخص يأكده قبل ما الطلب يتسجل.

## المميزات

- موقع كامل (صفحة واحدة، GSAP animations) + ويدجت شات.
- مساعد ذكي بالعامية المصرية عبر OpenAI، بترتيب محادثة ثابت: الخدمة ← الميزانية ← الفكرة ← التفاصيل ← رقم الواتساب ← ملخص ← تأكيد.
- من غير مفتاح API المساعد بيشتغل بمحادثة جاهزة بنفس الترتيب (مفيد للتجربة).
- كل ليد بيتسجل في `data/leads.jsonl`، والزائر بيطلع له زرار واتساب جاهز بالبيانات.
- بدون أي dependencies — Node.js بس.

## التشغيل السريع

```bash
cp config.env.example config.env   # وحط مفتاح OpenAI جوه
npm start                          # أو: node server.js
```

الموقع على `http://localhost:3000`.

## الإعدادات (`config.env`)

| المتغير | الوصف |
| --- | --- |
| `AI_API_KEY` | مفتاح OpenAI. لو فاضي، المساعد بيشتغل بالمحادثة الجاهزة |
| `AI_MODEL` | الموديل، الافتراضي `gpt-4o-mini` |
| `AI_BASE_URL` | اختياري: أي API متوافق مع OpenAI |
| `PORT` | بورت السيرفر، الافتراضي `3000` |
| `OWNER_WA` | رقم واتساب المالك بالصيغة الدولية بدون `+` |
| `WA_PUSH_URL` | اختياري: رابط GET لإرسال الليد تلقائياً، فيه `{TEXT}` و `{PHONE}` |

المتغيرات الحقيقية في البيئة (Environment Variables) بتغلب قيم `config.env`، وده الأنسب على Render/Railway.

## هيكل المشروع

```
server.js              سيرفر Node (الموقع + /api/chat) بدون dependencies
public/index.html      الموقع كامل
public/ai-widget.js    ويدجت الشات
public/data.json       أرقام التواصل والأعمال
config.env.example     نموذج الإعدادات (انسخه لـ config.env)
SETUP.txt              دليل التشغيل والاستضافة بالعربي
data/leads.jsonl       الليدز (مش بيتعملها commit)
```

## النشر

- **VPS:** `npm i -g pm2 && pm2 start server.js --name novasanad && pm2 save`، وبعدين Nginx/Caddy على البورت 3000 مع HTTPS.
- **Hostinger / cPanel:** Setup Node.js App ← Application root = المجلد، Startup file = `server.js`.
- **Render / Railway / Fly:** Start command `node server.js`، وحط `AI_API_KEY` في Environment Variables.
- استضافة PHP بس مش هتشتغل معاه.

التفاصيل خطوة بخطوة في [SETUP.txt](SETUP.txt).

## الليدز

كل طلب مؤكد بيتضاف سطر JSON في `data/leads.jsonl` (الخدمة، الميزانية، الفكرة، المطلوب، الرقم). الملف ده فيه بيانات عملاء حقيقية، فمتضيفهوش للريبو ولا تشاركه.

## ملاحظات أمان

- `config.env` مستثنى في `.gitignore` — متحطش المفتاح في الكود ولا في الريبو.
- `/api/chat` فيه rate limit بسيط (25 رسالة/دقيقة لكل IP).
- لو المفتاح اتسرب، اعمله revoke من OpenAI واعمل واحد جديد.
