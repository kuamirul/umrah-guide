# My Umrah Guide

A simple, offline step-by-step Umrah guide for first-timers (Shafi'i school), built as an installable web app (PWA). In **English and Bahasa Melayu**: tap **BM / EN** at the top to switch.

**Features**
- **Steps:** the 4 steps of Umrah, one action at a time
- **Counter:** Tawaf and Sa'i counters (Sa'i shows which way to walk next). Saved if the screen locks.
- **Du'as:** in Arabic, with how to say each one and what it means
- **Checklist:** preparation and packing lists, with ticks saved on the phone
- **My Trip:** type in or load your own itinerary (dates, hotels, flights, day-by-day plan). It's stored only on the phone, never uploaded. Today's plan shows at the top of the Steps screen. You can save and load a backup `.json` file.
- **More:** gate guides for Masjidil Haram and Masjid Nabawi (tick the places you visit), a typical 2-week trip, Ihram rules, Miqat (including transit flights), women & elderly, Madinah, common mistakes, glossary search, private notes, dark mode, text size

Works fully offline after the first visit. No tracking. Everything you type stays on your phone.

## Publish on GitHub Pages
1. Create a new **public** repository on GitHub, e.g. `umrah-guide`.
2. Push this folder to it.
3. In the repository, go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute, the site is live at `https://<your-username>.github.io/umrah-guide/`.

## Install on your phone
- **Android (Chrome):** open the site, tap **⋮** then **Install app**.
- **iPhone (Safari):** open the site, tap **Share** then **Add to Home Screen**.

Open the app once while you have internet. After that it works without signal.

## Updating the content
Edit `index.html` (most text), `app.js` (counter messages, checklists, glossary, My Trip) or `gates.js` (gate guides).

**Two languages:** in `index.html`, each piece of text comes as a pair: `data-l="en"` (English) followed by `data-l="ms"` (Bahasa Melayu). Change both. In `app.js` the pairs look like `L('English', 'Melayu')`; in `gates.js` the Malay fields end in `_ms`. Then **change `VERSION` in `sw.js`** (e.g. `v1` → `v2`) so phones download the new version.

## Run locally
```
python -m http.server 8765
```
Then open http://localhost:8765

## Disclaimer
Visa, permit and health rules change often: check with your agent, the Nusuk app or the Saudi Ministry of Health before you travel. For religious rulings, ask a qualified ustaz/ustazah. Please have the Arabic text checked by someone fluent.
