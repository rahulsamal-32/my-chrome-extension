// Background Service Worker: Lyrics Fetching, Translation, Transliteration, AI Meaning & Caching
importScripts("shared/utils.js");

const DEFAULT_SETTINGS = {
  targetLang: "en",
  englishTargetLang: "en_explain",
  showTransliteration: true,
  showGlossary: true,
  autoShow: true,
  fontSize: "md",
  geminiApiKey: "",
  geminiModel: "gemini-2.0-flash",
  syncOffset: 0,
  enabled: true
};

const CACHE_PREFIX = "sur_cache_v5_";
const MAX_CACHE_ITEMS = 40;
const inFlightRequests = new Map();

// Ensure default settings exist on install
chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get("sur_settings");
  if (!current.sur_settings) {
    await chrome.storage.local.set({ sur_settings: DEFAULT_SETTINGS });
  }
});

async function getSettings() {
  const data = await chrome.storage.local.get("sur_settings");
  return { ...DEFAULT_SETTINGS, ...(data.sur_settings || {}) };
}

function makeCacheKey(title, artist, targetLang) {
  const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]+/g, "_").replace(/^_|_$/g, "");
  return `${CACHE_PREFIX}${targetLang}_${norm(title)}_${norm(artist)}`;
}

async function getCachedResult(key) {
  const data = await chrome.storage.local.get(key);
  return data[key] || null;
}

async function setCachedResult(key, value) {
  try {
    const payload = { ...value, cachedAt: Date.now() };
    await chrome.storage.local.set({ [key]: payload });

    // Prune oldest cache entries if exceeding limit
    const all = await chrome.storage.local.get(null);
    const cacheKeys = Object.keys(all)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .map((k) => ({ key: k, cachedAt: all[k]?.cachedAt || 0 }))
      .sort((a, b) => b.cachedAt - a.cachedAt);

    if (cacheKeys.length > MAX_CACHE_ITEMS) {
      const toRemove = cacheKeys.slice(MAX_CACHE_ITEMS).map((c) => c.key);
      await chrome.storage.local.remove(toRemove);
    }
  } catch (err) {
    console.warn("SurMeaning cache write error:", err);
  }
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ---------- LYRICS FETCHING ----------

async function fetchFromLrclib(title, artist, durationSec) {
  const headers = { "Lrclib-Client": "SurMeaning Lyrics Extension v1.4" };
  const requests = [];

  // Fire exact + targeted + title-only searches ALL IN PARALLEL (3x–4x faster!)
  if (title && artist) {
    const exactParams = new URLSearchParams({ track_name: title, artist_name: artist });
    if (durationSec && durationSec > 30) exactParams.set("duration", String(Math.round(durationSec)));
    requests.push(fetchJsonWithTimeout(`https://lrclib.net/api/get?${exactParams}`, { headers }, 5000));
    requests.push(fetchJsonWithTimeout(`https://lrclib.net/api/search?${new URLSearchParams({ track_name: title, artist_name: artist })}`, { headers }, 6000));
    requests.push(fetchJsonWithTimeout(`https://lrclib.net/api/search?${new URLSearchParams({ q: `${title} ${artist}` })}`, { headers }, 6000));
  }
  if (title) {
    requests.push(fetchJsonWithTimeout(`https://lrclib.net/api/search?${new URLSearchParams({ q: title })}`, { headers }, 6000));
  }

  const settled = await Promise.allSettled(requests);
  let best = null;
  let bestScore = -999;

  for (const res of settled) {
    if (res.status !== "fulfilled" || !res.value) continue;
    const list = Array.isArray(res.value) ? res.value : [res.value];
    for (const candidate of list) {
      if (!candidate || (!candidate.syncedLyrics && !candidate.plainLyrics)) continue;
      const s = SurUtils.scoreCandidate(candidate, title, artist, durationSec);
      if (s > bestScore) {
        bestScore = s;
        best = candidate;
      }
    }
  }

  return bestScore >= 10 ? best : null;
}

async function fetchFromLyricsOvh(title, artist) {
  if (!title || !artist) return null;
  try {
    const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
    const data = await fetchJsonWithTimeout(url, {}, 6000);
    if (data && data.lyrics && data.lyrics.trim().length > 20) {
      return {
        trackName: title,
        artistName: artist,
        plainLyrics: data.lyrics.trim(),
        syncedLyrics: null,
        source: "lyrics.ovh"
      };
    }
  } catch (_) {
    return null;
  }
  return null;
}

async function fetchLyrics(title, artist, durationSec) {
  // Try primary cleaned query
  let match = await fetchFromLrclib(title, artist, durationSec);

  // If title has parenthetical text or extra words, try shorter first 3 words
  if (!match && title.split(/\s+/).length > 3) {
    const shortTitle = title.split(/\s+/).slice(0, 3).join(" ");
    match = await fetchFromLrclib(shortTitle, artist, durationSec);
  }

  // Fallback to lyrics.ovh
  if (!match && artist) {
    match = await fetchFromLyricsOvh(title, artist);
  }

  if (!match) return null;

  const isSynced = Boolean(match.syncedLyrics);
  const parsedLines = isSynced
    ? SurUtils.parseLRC(match.syncedLyrics)
    : SurUtils.parsePlainLyrics(match.plainLyrics);

  if (!parsedLines.length) return null;

  return {
    trackName: match.trackName || title,
    artistName: match.artistName || artist,
    albumName: match.albumName || "",
    duration: match.duration || durationSec || 0,
    isSynced,
    source: match.source || "lrclib",
    lines: parsedLines
  };
}

// ---------- TRANSLATION ----------

function looksUntranslated(src, dst) {
  const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, "");
  const a = norm(src);
  const b = norm(dst);
  if (!a || !b) return true;
  if (a === b) return true;
  // Also check if >= 60% of words are identical (catches partially untranslated Hinglish lines)
  const aw = src.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  if (aw.length >= 2) {
    const dl = dst.toLowerCase();
    const same = aw.filter((w) => dl.includes(w.replace(/[^a-z0-9\u0900-\u097F]/g, ""))).length;
    if (same / aw.length >= 0.6) return true;
  }
  return false;
}

const INPUT_TOOLS_ITC = {
  hi: "hi-t-i0-und",
  te: "te-t-i0-und",
  ta: "ta-t-i0-und",
  ml: "ml-t-i0-und"
};

/**
 * Convert Romanized Hinglish / Tanglish / Manglish / Tenglish line to native script
 * (or English/Romanized text to Telugu script when forceLang === "te").
 */
async function transliterateToNativeScript(text, langCode = "hi", force = false) {
  if (!text) return "";
  if (!force && SurUtils.hasNativeIndicScript(text)) return text;
  if (force && langCode === "te" && SurUtils.hasTelugu(text)) return text;
  const itc = INPUT_TOOLS_ITC[langCode];
  if (!itc) return "";
  try {
    const params = new URLSearchParams({
      text,
      itc,
      num: "1",
      cp: "0",
      cs: "1",
      ie: "utf-8",
      oe: "utf-8"
    });
    const url = `https://inputtools.google.com/request?${params.toString()}`;
    const data = await fetchJsonWithTimeout(url, {}, 5000);
    if (Array.isArray(data) && data[0] === "SUCCESS" && Array.isArray(data[1])) {
      const converted = data[1]
        .map((part) => {
          if (Array.isArray(part) && Array.isArray(part[1]) && part[1][0]) {
            return part[1][0];
          }
          return Array.isArray(part) ? part[0] : "";
        })
        .join(" ")
        .replace(/\s+([.,!?;:])/g, "$1")
        .trim();
      if (converted && (force ? SurUtils.hasTelugu(converted) : SurUtils.hasNativeIndicScript(converted))) {
        return converted;
      }
    }
  } catch (_) {
    // non-fatal; fall back to other strategies
  }
  return "";
}

/**
 * Build accurate Telugu-script reading of lyric lines (for friends who read Telugu script).
 * Deduplicates repeated chorus lines for fast loading.
 */
async function buildTeluguLyricScript(lines, baseResults, songLang) {
  const output = new Array(lines.length).fill("");
  const uniqueMap = new Map();

  for (let i = 0; i < lines.length; i++) {
    const orig = lines[i].text || "";
    if (!orig.trim()) continue;
    if (SurUtils.hasTelugu(orig)) {
      output[i] = orig;
      continue;
    }
    // Use Romanized version if original is Devanagari/Tamil/Malayalam script
    const romanSrc = (baseResults[i]?.roman || (!SurUtils.hasNativeIndicScript(orig) ? orig : "")).trim();
    if (!romanSrc) continue;
    const key = romanSrc.toLowerCase();
    if (!uniqueMap.has(key)) uniqueMap.set(key, { text: romanSrc, indices: [] });
    uniqueMap.get(key).indices.push(i);
  }

  const entries = [...uniqueMap.values()];
  const BATCH = 10;
  for (let b = 0; b < entries.length; b += BATCH) {
    await Promise.all(
      entries.slice(b, b + BATCH).map(async (item) => {
        const teScript = await transliterateToNativeScript(item.text, "te", true);
        if (teScript) {
          for (const idx of item.indices) output[idx] = teScript;
        }
      })
    );
  }

  return output;
}

async function googleTranslateText(text, sourceLang, targetLang) {
  const params = new URLSearchParams({
    client: "gtx",
    sl: sourceLang,
    tl: targetLang,
    dt: "t",
    q: text
  });
  // Request romanization too for Devanagari input
  const url = `https://translate.googleapis.com/translate_a/single?${params.toString()}&dt=rm`;
  const data = await fetchJsonWithTimeout(url, {}, 9000);

  let translated = "";
  let romanized = "";

  if (Array.isArray(data) && Array.isArray(data[0])) {
    for (const seg of data[0]) {
      if (Array.isArray(seg)) {
        if (typeof seg[0] === "string") translated += seg[0];
        // romanization segment has [null, null, null, "romanized text"]
        if (seg.length >= 4 && seg[0] === null && typeof seg[3] === "string") {
          romanized += seg[3];
        }
      }
    }
  }

  return {
    translated: translated.trim(),
    romanized: romanized.trim()
  };
}

async function myMemoryTranslate(text, targetLang, sourceLang = "hi") {
  const langPair = `${sourceLang}|${targetLang}`;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(langPair)}`;
  const data = await fetchJsonWithTimeout(url, {}, 7000);
  const t = data?.responseData?.translatedText;
  if (t && !/MYMEMORY WARNING/i.test(t)) return t.trim();
  return "";
}

/**
 * Robust per-line retry translator for stubborn Hinglish/Urdu/Tanglish/Manglish/Tenglish lines.
 * When translating to Telugu (or any target lang), uses native script conversion AND
 * English pivot fallback for much higher accuracy!
 */
async function translateSingleLineRetry(lineText, songLang, targetLang) {
  const isNative = SurUtils.hasNativeIndicScript(lineText);
  const isIndicSong = songLang === "hi" || songLang === "ta" || songLang === "ml" || songLang === "te";

  if (isIndicSong && !isNative) {
    // Attempt 1: Transliterate Romanized lyric -> Native script first (most accurate for Telugu/English!)
    const nativeText = await transliterateToNativeScript(lineText, songLang);
    if (nativeText) {
      try {
        const rNative = await googleTranslateText(nativeText, songLang, targetLang);
        if (rNative.translated && !looksUntranslated(lineText, rNative.translated) && !looksUntranslated(nativeText, rNative.translated)) {
          return { meaning: rNative.translated, roman: "" };
        }
      } catch (_) {}
    }

    // Attempt 2: Google Translate directly with detected source lang
    try {
      const r1 = await googleTranslateText(lineText, songLang, targetLang);
      if (r1.translated && !looksUntranslated(lineText, r1.translated)) {
        return { meaning: r1.translated, roman: "" };
      }
    } catch (_) {}

    // Attempt 3: For non-English targets (like Telugu!), pivot cleanly via English
    if (targetLang !== "en") {
      try {
        const src = nativeText || lineText;
        const enRes = await googleTranslateText(src, songLang, "en");
        if (enRes.translated && !looksUntranslated(lineText, enRes.translated)) {
          const simpleEn = SurUtils.simplifyEnglishMeaning ? SurUtils.simplifyEnglishMeaning(enRes.translated) : enRes.translated;
          const pivoted = await googleTranslateText(simpleEn, "en", targetLang);
          if (pivoted.translated && !looksUntranslated(lineText, pivoted.translated)) {
            return { meaning: pivoted.translated, roman: "" };
          }
        }
      } catch (_) {}
    }

    // Attempt 4: For Hindi songs, also retry Urdu (handles poetic Urdu words like Faiz, Arz, Mehfil)
    if (songLang === "hi") {
      try {
        const r3 = await googleTranslateText(lineText, "ur", targetLang);
        if (r3.translated && !looksUntranslated(lineText, r3.translated)) {
          return { meaning: r3.translated, roman: "" };
        }
      } catch (_) {}
    }

    // Attempt 5: MyMemory fallback
    const srcList = songLang === "hi" ? ["hi", "ur"] : [songLang];
    for (const src of srcList) {
      try {
        const payload = nativeText && src === songLang ? nativeText : lineText;
        const mm = await myMemoryTranslate(payload, targetLang, src);
        if (mm && !looksUntranslated(lineText, mm)) {
          return { meaning: mm, roman: "" };
        }
      } catch (_) {}
    }
    return null;
  }

  // Non-Indic / English fallback
  const sl = songLang === "en" ? "en" : isNative ? songLang : "auto";
  try {
    const r = await googleTranslateText(lineText, sl, targetLang);
    if (r.translated) return { meaning: r.translated, roman: r.romanized };
  } catch (_) {}

  try {
    const mm = await myMemoryTranslate(lineText, targetLang, sl === "auto" ? "en" : sl);
    if (mm) return { meaning: mm, roman: "" };
  } catch (_) {}

  return null;
}

/**
 * Translate lyric lines in chunks using free translation APIs.
 * Verifies EVERY individual line and retries stubborn untranslated lines
 * via Roman -> native script transliteration & English pivot (accurate Telugu!).
 */
async function translateLinesFree(lines, targetLang, songLang = "hi") {
  const texts = lines.map((l) => l.text);
  const joinedSample = texts.slice(0, 10).join(" ");
  const hasNative = SurUtils.hasNativeIndicScript(joinedSample);
  const nativeLang = SurUtils.hasTelugu(joinedSample)
    ? "te"
    : SurUtils.hasTamil(joinedSample)
      ? "ta"
      : SurUtils.hasMalayalam(joinedSample)
        ? "ml"
        : "hi";
  const isIndicSong = songLang === "hi" || songLang === "ta" || songLang === "ml" || songLang === "te";
  const primarySl = hasNative ? nativeLang : songLang === "en" ? "en" : isIndicSong ? songLang : "auto";

  // When translating Romanized Indic songs -> Telugu, pivot via English first when chunk looks messy
  const usePivotHint = targetLang === "te" && isIndicSong && !hasNative;

  const results = new Array(lines.length).fill(null).map(() => ({ meaning: "", roman: "" }));

  // Build chunks and translate ALL chunks in parallel for fast song switching!
  const CHUNK_SIZE = 16;
  const chunks = [];
  for (let i = 0; i < texts.length; i += CHUNK_SIZE) {
    chunks.push({ start: i, lines: texts.slice(i, i + CHUNK_SIZE) });
  }

  await Promise.all(
    chunks.map(async ({ start, lines: chunk }) => {
      const joined = chunk.join("\n");
      try {
        let { translated, romanized } = await googleTranslateText(joined, primarySl, targetLang);
        let transLines = translated.split(/\r?\n/);
        let romanLines = romanized ? romanized.split(/\r?\n/) : [];

        // For Romanized Indic -> Telugu, if direct translation looks poor/same, pivot chunk via simple English!
        if (usePivotHint && (transLines.length !== chunk.length || looksUntranslated(joined, translated))) {
          try {
            const enChunk = await googleTranslateText(joined, primarySl, "en");
            const enLines = enChunk.translated
              .split(/\r?\n/)
              .map((l) => (SurUtils.simplifyEnglishMeaning ? SurUtils.simplifyEnglishMeaning(l) : l));
            if (enLines.length === chunk.length && !looksUntranslated(joined, enChunk.translated)) {
              const teFromEn = await googleTranslateText(enLines.join("\n"), "en", "te");
              const teLines = teFromEn.translated.split(/\r?\n/);
              if (teLines.length === chunk.length) {
                transLines = teLines;
              }
            }
          } catch (_) {}
        }

        if (transLines.length === chunk.length) {
          for (let j = 0; j < chunk.length; j++) {
            results[start + j].meaning = (transLines[j] || "").trim();
            if (romanLines.length === chunk.length) {
              results[start + j].roman = (romanLines[j] || "").trim();
            }
          }
        } else {
          await Promise.all(
            chunk.map(async (lineText, j) => {
              try {
                const single = await googleTranslateText(lineText, primarySl, targetLang);
                results[start + j].meaning = single.translated;
                results[start + j].roman = single.romanized;
              } catch (_) {
                const mm = await myMemoryTranslate(lineText, targetLang, primarySl === "auto" ? "hi" : primarySl).catch(() => "");
                results[start + j].meaning = mm || "";
              }
            })
          );
        }
      } catch (_) {
        await Promise.all(
          chunk.map(async (lineText, j) => {
            try {
              const mm = await myMemoryTranslate(lineText, targetLang, primarySl === "auto" ? "hi" : primarySl);
              results[start + j].meaning = mm || "";
            } catch (__) {
              results[start + j].meaning = "";
            }
          })
        );
      }
    })
  );

  // Deduplicate stubborn untranslated lines across the WHOLE song and retry fast in parallel!
  const shouldRetryLine = (orig, meaning) => {
    if (!orig || orig.length < 4) return false;
    if (!meaning) return true;
    if (songLang === "en" && targetLang === "en") return false;
    return looksUntranslated(orig, meaning);
  };

  const uniqueLineMap = new Map();
  for (let idx = 0; idx < texts.length; idx++) {
    if (shouldRetryLine(texts[idx], results[idx].meaning)) {
      const key = texts[idx].trim().toLowerCase();
      if (!uniqueLineMap.has(key)) uniqueLineMap.set(key, []);
      uniqueLineMap.get(key).push(idx);
    }
  }

  const entries = [...uniqueLineMap.entries()];
  const BATCH = 6;
  for (let b = 0; b < entries.length; b += BATCH) {
    await Promise.all(
      entries.slice(b, b + BATCH).map(async ([, indices]) => {
        const sampleText = texts[indices[0]];
        const fixed = await translateSingleLineRetry(sampleText, songLang, targetLang);
        if (fixed && fixed.meaning) {
          for (const idx of indices) {
            results[idx].meaning = fixed.meaning;
            if (fixed.roman) results[idx].roman = fixed.roman;
          }
        }
      })
    );
  }

  return results;
}

// ---------- OPTIONAL GEMINI AI POETIC TRANSLATION ----------

const LANG_NAMES = {
  en: "English",
  en_explain: "Simple Plain English",
  hi: "Hindi",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  bn: "Bengali",
  mr: "Marathi",
  es: "Spanish",
  fr: "French",
  de: "German",
  ja: "Japanese",
  ko: "Korean"
};

async function translateLinesWithGemini(lines, title, artist, targetLang, apiKey, model, songLang = "hi") {
  const isExplainEnglish = songLang === "en" && targetLang === "en_explain";
  const langName = LANG_NAMES[targetLang] || targetLang;
  const indexedLines = lines.map((l, idx) => `${idx}: ${l.text}`).join("\n");

  const taskInstruction = isExplainEnglish
    ? `Explain every numbered English lyric line from the song "${title}" by "${artist}" in VERY SIMPLE, everyday English — like explaining the song to a friend. Use short, easy words. Avoid heavy, formal, or bookish English.`
    : effectiveSimpleInstruction(langName, title, artist);

  const isTeluguTarget = targetLang === "te";

  function effectiveSimpleInstruction(lName, t, a) {
    if (isTeluguTarget) {
      return `Translate every numbered lyric line from the song "${t}" by "${a}" into VERY SIMPLE, natural, spoken everyday TELUGU (సరళమైన, రోజువారీ మాట్లాడే తెలుగు) — like explaining the song clearly to a Telugu friend who does not know English.
Do NOT use stiff, heavy, textbook, or Sanskritized Telugu words. Keep the meaning accurate and easy to understand.
Also provide the accurate Telugu-script reading (pronunciation) of each lyric line in "tl" (e.g., "Ishq mein tere" -> "ఇష్క్ మే తెరే"). If the line is already in Telugu script, leave "tl" empty.
If the original is in Devanagari, Tamil, or Malayalam script, put its clean English/Romanized pronunciation in "r"; otherwise leave "r" empty.`;
    }
    return `Translate every numbered lyric line from the song "${t}" by "${a}" into VERY SIMPLE, everyday, easy-to-understand ${lName} — like explaining the song to a friend.
Keep each line short, natural, and clear. Do NOT use stiff, formal, archaic, or heavy literary words.
Understand Hindi/Hinglish/Urdu, Telugu/Tenglish, Tamil/Tanglish, Malayalam/Manglish, Punjabi words, and English slang accurately.`;
  }

  const prompt = `You are a friendly song lyrics translator who explains songs in simple, everyday language.
${taskInstruction}
Also write a short, easy-to-read 2-3 sentence summary of what the song is about and how it feels${isTeluguTarget ? " in simple spoken Telugu" : ""}.
For each line, if the original is in Devanagari, Telugu, Tamil, or Malayalam script, include its clean English/Romanized transliteration in "r"; otherwise leave "r" empty.

Return ONLY valid JSON with this exact shape:
{
  "summary": "2-3 simple sentences about what the song means",
  "lines": [
    { "i": 0, "m": "${isExplainEnglish ? "very simple easy-English meaning of this line" : isTeluguTarget ? "సరళమైన రోజువారీ తెలుగు అర్థం" : `simple everyday meaning in ${langName}`}", "r": "english romanization if native script else empty string", "tl": "${isTeluguTarget ? "తెలుగు అక్షరాలలో పాట లైన్ (if not already Telugu)" : ""}" }
  ]
}

Lyrics:
${indexedLines}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || "gemini-2.0-flash")}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const data = await fetchJsonWithTimeout(
    endpoint,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json"
        }
      })
    },
    22000
  );

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error("Empty Gemini response");

  const parsed = JSON.parse(rawText);
  const mapped = new Array(lines.length).fill(null).map(() => ({ meaning: "", roman: "", lyricTe: "" }));

  if (Array.isArray(parsed.lines)) {
    for (const item of parsed.lines) {
      const idx = Number(item.i);
      if (Number.isInteger(idx) && idx >= 0 && idx < lines.length) {
        mapped[idx] = {
          meaning: String(item.m || "").trim(),
          roman: String(item.r || "").trim(),
          lyricTe: String(item.tl || "").trim()
        };
      }
    }
  }

  return {
    translations: mapped,
    summary: typeof parsed.summary === "string" ? parsed.summary.trim() : "",
    provider: "gemini"
  };
}

// ---------- MAIN ORCHESTRATOR ----------

async function getSongMeaning({ title, artist, duration, forceRefresh = false, customTargetLang = null }) {
  const settings = await getSettings();
  const baseLang = customTargetLang || settings.targetLang || "en";
  const englishPref = customTargetLang || settings.englishTargetLang || "en_explain";
  const cacheKey = makeCacheKey(title, artist, `${baseLang}_${englishPref}`);

  if (!forceRefresh) {
    const cached = await getCachedResult(cacheKey);
    if (cached && cached.lines && cached.lines.length > 0) {
      return { ...cached, fromCache: true };
    }
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const job = (async () => {
    const lyrics = await fetchLyrics(title, artist, duration);
    if (!lyrics) {
      return {
        ok: false,
        error: "NOT_FOUND",
        message: `Could not find lyrics for "${title}"${artist ? ` by ${artist}` : ""}. Try searching manually.`
      };
    }

    const songLang = SurUtils.detectSongLanguage(lyrics.lines);
    const effectiveTargetLang = songLang === "en" ? englishPref : baseLang;
    const isEnglishExplainMode = songLang === "en" && effectiveTargetLang === "en_explain";

    let translations = null;
    let summary = "";
    let translationProvider = "free";

    // Use Gemini AI poetic mode if API key is configured
    if (settings.geminiApiKey && settings.geminiApiKey.trim().length > 10 && lyrics.lines.length <= 160) {
      try {
        const aiRes = await translateLinesWithGemini(
          lyrics.lines,
          lyrics.trackName,
          lyrics.artistName,
          effectiveTargetLang,
          settings.geminiApiKey.trim(),
          settings.geminiModel,
          songLang
        );
        translations = aiRes.translations;
        summary = aiRes.summary;
        translationProvider = "gemini";
      } catch (err) {
        console.warn("SurMeaning Gemini failed, falling back to free translator:", err);
      }
    }

    if (!translations) {
      if (isEnglishExplainMode) {
        // Offline English song mode: show original lyric cleanly + poetic idioms + 1-click translate buttons
        translations = lyrics.lines.map(() => ({ meaning: "", roman: "" }));
        translationProvider = "en_explain";
      } else {
        translations = await translateLinesFree(lyrics.lines, effectiveTargetLang, songLang);
        translationProvider = "free";
      }
    }

    // When target language is Telugu, also build accurate Telugu-script lyric reading
    // so Telugu readers can read BOTH the Telugu-script lyrics & English/Romanized lyrics!
    let teluguScripts = null;
    if (effectiveTargetLang === "te") {
      const hasAnyFromAi = translations.some((t) => t.lyricTe);
      if (!hasAnyFromAi) {
        try {
          teluguScripts = await buildTeluguLyricScript(lyrics.lines, translations, songLang);
        } catch (_) {
          teluguScripts = null;
        }
      }
    }

    const useSimpleEnglish = effectiveTargetLang === "en" || effectiveTargetLang === "en_explain";
    const combinedLines = lyrics.lines.map((line, idx) => {
      let meaning = translations[idx]?.meaning || "";
      if (useSimpleEnglish && meaning && SurUtils.simplifyEnglishMeaning) {
        meaning = SurUtils.simplifyEnglishMeaning(meaning);
      }
      const lyricTe =
        translations[idx]?.lyricTe ||
        (teluguScripts ? teluguScripts[idx] : "") ||
        (SurUtils.hasTelugu(line.text) ? line.text : "");
      return {
        time: line.time,
        text: line.text,
        meaning,
        roman: translations[idx]?.roman || "",
        lyricTe
      };
    });

    const result = {
      ok: true,
      trackName: lyrics.trackName,
      artistName: lyrics.artistName,
      albumName: lyrics.albumName,
      duration: lyrics.duration,
      isSynced: lyrics.isSynced,
      source: lyrics.source,
      songLang,
      englishExplainMode: isEnglishExplainMode && translationProvider !== "gemini",
      translationProvider,
      targetLang: effectiveTargetLang,
      targetLangName: LANG_NAMES[effectiveTargetLang] || effectiveTargetLang,
      summary,
      lines: combinedLines,
      hasDevanagari: SurUtils.hasDevanagari(lyrics.lines.slice(0, 6).map((l) => l.text).join(" ")),
      hasNativeScript: SurUtils.hasNativeIndicScript(lyrics.lines.slice(0, 6).map((l) => l.text).join(" "))
    };

    await setCachedResult(cacheKey, result);
    return result;
  })();

  inFlightRequests.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

// Search multiple lyric candidates for manual song picker
async function searchSongs(query) {
  const url = `https://lrclib.net/api/search?${new URLSearchParams({ q: query })}`;
  const results = await fetchJsonWithTimeout(
    url,
    { headers: { "Lrclib-Client": "SurMeaning Hindi Lyrics Extension v1.0" } },
    8000
  );
  if (!Array.isArray(results)) return [];
  return results
    .filter((r) => r.syncedLyrics || r.plainLyrics)
    .slice(0, 12)
    .map((r) => ({
      trackName: r.trackName,
      artistName: r.artistName,
      albumName: r.albumName,
      duration: r.duration,
      isSynced: Boolean(r.syncedLyrics)
    }));
}

// ---------- MESSAGE ROUTER ----------

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  (async () => {
    try {
      switch (message.type) {
        case "GET_SONG_MEANING": {
          const res = await getSongMeaning(message.payload || {});
          sendResponse(res);
          break;
        }
        case "SEARCH_SONGS": {
          const items = await searchSongs(message.query || "");
          sendResponse({ ok: true, items });
          break;
        }
        case "GET_SETTINGS": {
          const settings = await getSettings();
          sendResponse({ ok: true, settings });
          break;
        }
        case "SAVE_SETTINGS": {
          const existing = await getSettings();
          const updated = { ...existing, ...(message.settings || {}) };
          await chrome.storage.local.set({ sur_settings: updated });
          sendResponse({ ok: true, settings: updated });
          break;
        }
        case "CLEAR_CACHE": {
          const all = await chrome.storage.local.get(null);
          const keys = Object.keys(all).filter((k) => k.startsWith(CACHE_PREFIX));
          if (keys.length) await chrome.storage.local.remove(keys);
          sendResponse({ ok: true, removed: keys.length });
          break;
        }
        default:
          sendResponse({ ok: false, error: "UNKNOWN_MESSAGE" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: "EXCEPTION", message: err?.message || String(err) });
    }
  })();

  return true; // keep channel open for async response
});
