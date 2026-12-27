# Qorli tun: ishga tushirish

## Qanday ishlaydi
Telegram guruhi → bot tugmasi → Mini App (public/index.html) ↔ server.js ↔ Supabase (baza)
- server.js: sahifani beradi, botni yuritadi, 2×2 o‘yin fizikasini hisoblaydi, coin va xaridlarni saqlaydi.
- Baza: coin, buyumlar, nikneym, tabriklar, ovoz. O‘yinning o‘zi server xotirasida turadi.

## 1. Kompyuterda sinash
1. nodejs.org dan Node.js (LTS) o‘rnating.
2. Papkada terminal oching: `npm install`, keyin `npm start`.
3. Brauzerda http://localhost:3000 ni ikki-to‘rtta tabda oching, bayroq tugmasini bosing.
Tokensiz bu sinov rejimi: hamma "Mehmon", coin tekin qo‘shiladi.

## 2. Baza (supabase.com)
1. New project oching.
2. SQL Editor ga baza.sql ichidagini qo‘yib, Run bosing.
3. Project Settings dan Project URL va secret (service_role) kalitni oling. Bu kalitni hech kimga bermang.

## 3. Bot
Telegramda @BotFather → /newbot → tokenni saqlang.

## 4. Server (render.com)
1. Papkani GitHub’da yangi private repo’ga yuklang (node_modules va data.json siz).
2. Render → New → Web Service → shu repo. Build: `npm install`, Start: `npm start`.
3. Environment bo‘limiga yozing:
   - BOT_TOKEN = BotFather bergan token
   - SUPABASE_URL = Project URL
   - SUPABASE_KEY = secret kalit
   - APP_LINK = hozircha bo‘sh
4. Deploy qiling. https://...onrender.com manzili chiqadi.

## 5. Mini App
1. @BotFather → /newapp → botingizni tanlang → nom, tavsif, 640×360 rasm.
2. Web App URL: Render manzili. Short name: masalan `oyin`.
3. Render’da APP_LINK = https://t.me/BOT_USERNAME/oyin qilib, qayta deploy qiling.

## 6. Guruh
Botni guruhga qo‘shing va `/oyin` yozing. Chiqqan tugma orqali hamma kiradi.
4 kishi kirsa o‘yin o‘zi boshlanadi. Kamroq bo‘lsa "Boshlash" bosiladi, bo‘sh joylarni botlar to‘ldiradi.
Bir guruhda bir vaqtda bitta 4 kishilik o‘yin bo‘ladi.

## Bilib qo‘ying
- Netlify bu server uchun to‘g‘ri kelmaydi (doimiy ulanish kerak).
- Render’ning bepul tarifi bo‘sh turganda uxlaydi: bot javob bermay qoladi. Ommaga chiqarishda pullik tarif oling (shartlarini saytdan tekshiring).
- Serverni faqat bitta nusxada ishlating. Qayta ishga tushsa, davom etayotgan o‘yin yo‘qoladi.
- Stars: haqiqiy to‘lovni avval 5 Stars bilan sinang. /paysupport matnini o‘zingizniki qiling.
- Hali yo‘q: pulni qaytarish buyrug‘i, so‘kinish filtri, shikoyat tugmasi, admin panel. Ommaga chiqarishdan oldin qo‘shish kerak.
