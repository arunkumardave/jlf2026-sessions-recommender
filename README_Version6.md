# JLF Sessions Recommender — On‑Prem Static Web App

This is a small, mobile-first, on‑prem sessions recommender you can host on GitHub Pages or run locally.

What it does
- Auto-fetches the Jaipur Literature Festival programme JSON for 2026 (Jan 15–19) from the official API (or accept pasted/uploaded JSON).
- Choose Interests (major categories + sub-interests) — multi-select.
- Choose Days you will attend (the app extracts available dates from the JSON).
- Choose number of sessions per day (slider, default 4).
- Submit and get recommended sessions per day (client-side algorithm).
- Export simplified JSON of recommended sessions.

How to use
1. Create a repository (or use your existing repo) and add the files below at the repository root.
2. Open `index.html` locally in a browser, or enable GitHub Pages (branch: main, folder: root) to host it.
3. Click "Fetch programme from JLF API (Jan 15–19)" to auto-fetch & merge the five days (note: if the API blocks browser CORS, paste/upload the JSON manually).
4. Follow the 4-slide wizard to get recommendations.
5. Export recommended sessions as JSON.

Notes
- All computation runs in the browser (no backend required).
- The recommendation is a simple, explainable rule-based scorer (tag matching, speaker & importance boosts). You can replace the scoring function in `app.js` with a TF-IDF or embedding-based model if needed.
- If you encounter CORS errors while fetching the API, use the paste/upload flow or run a small server-side proxy. Ask me and I’ll provide a tiny Node proxy example.