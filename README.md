# SurMeaning — Hindi Lyrics Meaning Extension

A lightweight Chrome / Edge / Brave browser extension (Manifest V3) that automatically detects Hindi songs playing on **Spotify Web Player**, **YouTube**, and **YouTube Music**, fetches **synced lyrics**, and shows their **real-time meaning** in English (or Tamil, Telugu, Malayalam, Kannada, Bengali, Marathi, Spanish, French, German).

---

## Features

- **Works out of the box (no API key required)** — uses free synced lyrics from [LRCLIB](https://lrclib.net/) (with `lyrics.ovh` fallback) and instant built-in translation.
- **Real-time synced floating overlay** — draggable glassmorphic widget isolated in a Shadow DOM so it never breaks Spotify or YouTube layouts.
- **Romanized Hindi (Hinglish) transliteration** — shown automatically under Devanagari lyrics (toggleable).
- **Poetic Hindi/Urdu Word Meanings** — built-in offline glossary highlights key words like *ishq*, *khwaab*, *sukoon*, *mehboob*, *nazar*, *safar*, etc.
- **Full Song View + Click to Seek** — view all paired lyrics & meanings; click any line on YouTube / YouTube Music to jump straight to that moment.
- **Manual Song Search & Sync Offset (`−0.5s` / `+0.5s`)** — fix noisy YouTube titles or fine-tune lyric timing easily.
- **Optional AI Poetic Mode (Gemini API Key)** — paste a free Gemini API key in Settings for deep poetic explanations, song summaries, and much sharper Hinglish translation.

---

## How to Install (Chrome / Edge / Brave)

1. Open your browser and go to:
   - **Chrome**: `chrome://extensions`
   - **Edge**: `edge://extensions`
   - **Brave**: `brave://extensions`
2. Turn on **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select this folder:
   ```
   C:\Users\Rahul\.gemini\antigravity\scratch\hindi-lyrics-meaning-ext
   ```
5. Pin **SurMeaning** from the extensions puzzle icon for quick access.
6. Open [Spotify Web Player](https://open.spotify.com/), [YouTube](https://www.youtube.com/), or [YouTube Music](https://music.youtube.com/), refresh the tab once, and play any Hindi song!

---

## Tips

- **YouTube noisy titles**: If a video title contains extra words like movie names or singers and auto-match misses, click the **🔍 Search** button inside the overlay header and type just the song name (e.g., `Kesariya Arijit`).
- **Timing slightly early/late**: Use the `−0.5s` / `+0.5s` Sync buttons at the bottom of the overlay.
- **Deeper poetic meaning**: Open **Settings** (inside the overlay or the toolbar popup) and optionally add a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
- **Spotify seeking**: Click-to-seek works directly on YouTube & YouTube Music. On Spotify Web Player, use Spotify's progress bar (the overlay follows automatically).

---

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | Chrome Manifest V3 extension configuration |
| `background.js` | Service worker: lyrics fetching, translation, AI mode & caching |
| `content.js` | Spotify / YouTube / YT Music track detector & floating overlay |
| `overlay.css` | Dark glassmorphic styles (loaded inside Shadow DOM) |
| `shared/utils.js` | Title cleaner, LRC parser, script detector, matching scorer |
| `shared/glossary.js` | Offline poetic Hindi/Urdu vocabulary glossary |
| `popup.html/css/js` | Toolbar popup with now-playing status & settings |
| `icons/` | Extension icons (16, 48, 128px PNG) |
