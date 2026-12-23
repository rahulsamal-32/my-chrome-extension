// Shared utilities for title cleaning, LRC parsing, script detection, and lyrics matching
(function (globalScope) {
  const NOISE_PATTERNS = [
    /\(\s*(official|full|lyrical|lyric|audio|video|hd|4k|8k|hq|uhd|hdr|60fps|dolby|atmos|remaster(ed)?|bonus|track|music|song|remix|reprise|unplugged|lofi|lo-fi|slowed|reverb|cover|live|acoustic|extended|version|ost|with\s+lyrics|from\s+[^)]*|feat\.?[^)]*|ft\.?[^)]*)[^)]*\)/gi,
    /\[\s*(official|full|lyrical|lyric|audio|video|hd|4k|8k|hq|uhd|hdr|60fps|dolby|atmos|remaster(ed)?|bonus|track|music|song|remix|reprise|unplugged|lofi|lo-fi|slowed|reverb|cover|live|acoustic|extended|version|ost|with\s+lyrics|from\s+[^\]]*|feat\.?[^\]]*|ft\.?[^\]]*)[^\]]*\]/gi,
    /\b(official\s+(music\s+)?video|official\s+audio|full\s+(video\s+|audio\s+|hd\s+|4k\s+|8k\s+)?song|full\s+video|full\s+audio|lyrical\s+video|lyric\s+video|lyrics\s+video|with\s+lyrics|music\s+video|video\s+song|audio\s+song|bonus\s+track|hd\s+video|4k\s+video|8k\s+video|4k\s+ultra\s+hd|8k\s+ultra\s+hd|ultra\s+hd|dolby\s+atmos|slowed\s*\+?\s*reverb|reverb\s*\+?\s*slowed|lofi\s+mix|lo-fi\s+mix|remastered\s*\d*|new\s+hindi\s+song\s*\d*|latest\s+hindi\s+song\s*\d*|hindi\s+song\s*\d*|tamil\s+song\s*\d*|telugu\s+song\s*\d*|malayalam\s+song\s*\d*)\b/gi,
    // Standalone resolution/quality tags like "8K/4K", "4K/8K", "8K", "4K", "HD", "HQ", "UHD", "HDR", "60FPS", "1080P", "2160P"
    /\b(8k\s*[/\\]\s*4k|4k\s*[/\\]\s*8k|4k\s*[/\\]\s*hd|hd\s*[/\\]\s*4k|8k|4k|2k|uhd|hdr10\+?|hdr|hq|hd|fhd|60\s*fps|120\s*fps|1080p|2160p|4320p)\b/gi,
    /\|\s*(t-series|sony\s*music|zee\s*music|yrf|saregama|tips|venus|speed\s*records|jio\s*studios|dharma|maddock|tseries|official|lyrical|4k|8k|hd).*$/gi,
    /\b(t-series|zee\s*music\s*company|sony\s*music\s*india|yrf|saregama\s*music|tips\s*official)\b/gi,
    /\s*#\S+/g
  ];

  const CHANNEL_NOISE = [
    /\s*-\s*topic$/i,
    /\s*official$/i,
    /\s*music$/i,
    /\s*vevo$/i,
    /\s*records$/i
  ];

  const GENERIC_LABELS = /^(t-series|tseries|zee music( company)?|sony music( india)?|yrf|yash raj films|saregama( music)?|tips official|tips music|venus|jio studios|shemaroo|dharma productions|eros now|universal music india|speed records|desi melodies|white hill music|times music|aditya music|junglee music|lahari music|think music|sun tv|sony music south|saregama telugu|saregama tamil|saregama malayalam)$/i;

  // Descriptors that appear after "-" on YouTube and must NEVER be treated as artist names
  const DESCRIPTOR_NOISE = /\b(bonus\s+track|full\s+(video|audio|song)|official(\s+video|\s+audio)?|music\s+video|video\s+song|audio\s+song|lyrical|lyrics?|with\s+lyrics|remaster(ed)?|unplugged|reprise|acoustic|version|extended|remix|lofi|lo-fi|slowed|reverb|sad\s+version|happy\s+version|female\s+version|male\s+version|promo|teaser|status|whatsapp|edit|8k|4k|hd|hq|uhd|hdr|60fps|dolby|atmos|song)\b/i;

  function cleanTrackText(str) {
    if (!str) return "";
    let s = String(str)
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .trim();

    for (const pat of NOISE_PATTERNS) {
      s = s.replace(pat, " ");
    }

    // Remove dangling pipes, slashes, or separators
    s = s.replace(/\|.*$/, " ");
    s = s.replace(/\s*\(from\s+.*$/i, " ");
    s = s.replace(/\s+(feat|ft)\.?\s+.+$/i, " ");
    s = s.replace(/^\s*[/\\\-–—|:]+\s*|\s*[/\\\-–—|:]+\s*$/g, "");
    s = s.replace(/\s{2,}/g, " ");
    return s.trim();
  }

  function cleanArtistText(artist) {
    if (!artist) return "";
    let a = String(artist).trim();
    for (const pat of CHANNEL_NOISE) {
      a = a.replace(pat, "");
    }
    a = a.replace(/\s*,\s*.+$/, ""); // primary artist improves LRCLIB matching
    a = a.trim();
    if (GENERIC_LABELS.test(a) || DESCRIPTOR_NOISE.test(a)) return "";
    return a;
  }

  /**
   * Parse noisy YouTube/Spotify title + artist into clean candidates.
   */
  function parseSongQuery(rawTitle, rawArtist, source) {
    const originalTitle = (rawTitle || "").trim();
    const originalArtist = (rawArtist || "").trim();

    let title = cleanTrackText(originalTitle);
    let artist = cleanArtistText(originalArtist);

    // Handle YouTube "Song Name 8K - BONUS TRACK | ..." or "Song Name - Movie/Artist | ..."
    if (source === "youtube") {
      const pipeParts = originalTitle.split("|").map((p) => p.trim()).filter(Boolean);
      const firstPipe = pipeParts[0] || originalTitle;
      const cleanedFirst = cleanTrackText(firstPipe);
      const dashParts = cleanedFirst.split(/\s+[-–—:]\s+/).map((p) => p.trim()).filter(Boolean);

      if (dashParts.length >= 2) {
        const left = cleanTrackText(dashParts[0]);
        const rightRaw = dashParts[1];
        const right = cleanTrackText(rightRaw);
        // Strip leading "Full Song:" / "Audio:" labels
        if (/^(full|audio|video|lyrical|song|promo|teaser)$/i.test(left) || DESCRIPTOR_NOISE.test(left)) {
          title = right || left;
        } else {
          title = left;
          // Only treat right side as artist/movie if it is NOT a descriptor like "BONUS TRACK"
          if (!artist && right && !GENERIC_LABELS.test(right) && !DESCRIPTOR_NOISE.test(rightRaw) && right.length < 40) {
            artist = right.split(",")[0].trim();
          }
        }
      } else {
        title = cleanedFirst;
      }

      // If title still contains quotes around the song name e.g. 'Kesariya'
      const quoted = title.match(/^["']([^"']{2,50})["']/);
      if (quoted) {
        title = quoted[1].trim();
      }

      // Final sweep against any leftover descriptor phrase
      if (DESCRIPTOR_NOISE.test(artist)) artist = "";
    }

    // Remove trailing "Full Song" / quality / version remnants
    title = title
      .replace(/\b(full\s+song|audio\s+song|video\s+song|bonus\s+track|lyric(s|al)?|video|audio|8k|4k|hd|hq|uhd|hdr)\b/gi, "")
      .replace(/\s*[/\\]\s*/g, " ")
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s\-–—|:]+|[\s\-–—|:]+$/g, "")
      .trim();

    return {
      title: title || cleanTrackText(originalTitle) || originalTitle,
      artist: artist || "",
      rawTitle: originalTitle,
      rawArtist: originalArtist
    };
  }

  /**
   * Detect if text contains Devanagari characters (Hindi script).
   */
  function hasDevanagari(text) {
    return /[\u0900-\u097F]/.test(text || "");
  }

  function hasTamil(text) {
    return /[\u0B80-\u0BFF]/.test(text || "");
  }

  function hasMalayalam(text) {
    return /[\u0D00-\u0D7F]/.test(text || "");
  }

  function hasTelugu(text) {
    return /[\u0C00-\u0C7F]/.test(text || "");
  }

  function hasNativeIndicScript(text) {
    return hasDevanagari(text) || hasTamil(text) || hasMalayalam(text) || hasTelugu(text);
  }

  const TAMIL_MARKERS = new Set([
    "naan", "nan", "nee", "neeye", "ennai", "unnai", "enathu", "unathu", "enaku", "enakku", "unaku", "unakku",
    "kadhal", "kaadhal", "kaathal", "uyir", "uyire", "nenjam", "nenjil", "nenjukkul", "kanavu", "kanave",
    "mazhai", "vaanam", "nilavu", "nila", "nilave", "iravu", "azhagi", "azhagu", "azhage", "azhaga",
    "anbe", "anbu", "kaatru", "kaathu", "poove", "poovil", "poo", "kangal", "kannil", "kannae", "kanne",
    "mutham", "thedum", "thedi", "vidai", "pirivu", "malar", "thaen", "puyal", "alai", "kadal",
    "penne", "pennae", "thamizh", "tamil", "thozhi", "thozha", "vaazhkkai", "vaazha", "solladi", "sollu",
    "vaada", "irukku", "irukkiren", "illai", "aasai", "sirippu", "manam", "manasu", "idhayam", "etho",
    "unnal", "ennal", "unodu", "ennodu", "poogum", "pogum", "varum", "vara", "kodu", "pothum", "podhum",
    "vendum", "venum", "thanimai", "mayakkam", "paarvai", "parvai", "oru", "endru", "endra", "ellam",
    "kanna", "machan", "chellam", "ammu", "snegithiye", "munbe", "vaseegara", "ennai"
  ]);

  const TELUGU_MARKERS = new Set([
    "nenu", "nuvvu", "nuvve", "nannu", "ninnu", "naaku", "neeku", "naa", "nee", "manam", "manamu",
    "prema", "premaku", "premincha", "hrudayam", "manasu", "manase", "kalalu", "kala", "kanulu",
    "kallu", "kalle", "varsham", "vaana", "chandamama", "vennela", "raatri", "gunde", "gundello",
    "navvu", "navvulu", "bangaram", "bujji", "chinni", "cheli", "cheliya", "sakhi", "priya",
    "oo", "yento", "ento", "ela", "edhi", "edi", "idi", "adhi", "adi", "kadu", "kaadu",
    "ledu", "ledhu", "undi", "undhi", "naku", "niku", "neetho", "naatho", "lokam", "prapancham",
    "aakasam", "aakaasam", "sagam", "katha", "paata", "maata", "maatalu", "oohalu", "ooha",
    "tholi", "modhati", "vellipomaake", "vacche", "cheppu", "cheppave", "raave", "telusa", "thelusaa",
    "kannula", "pedavula", "choopu", "choopulu", "veechi", "gaali", "puvvu", "puvvulu", "nesthama",
    "pranam", "praanam", "pranaama", "jeevitham", "neeve", "nenemo", "vinthe", "andam", "andham",
    "kshanam", "nidura", "nidra", "swapnam", "viraham", "gurtu", "gurthu", "gurtulu"
  ]);

  const MALAYALAM_MARKERS = new Set([
    "njan", "njanum", "ente", "ninte", "enikku", "ninakku", "enikkum", "ninakkum", "pranayam", "sneham",
    "hridayam", "hridhayam", "manassu", "manassil", "mazha", "mazhaye", "nilaavu", "nilaav", "swapnam",
    "kannukal", "mizhi", "mizhikal", "mizhikalil", "poovu", "poove", "kaattu", "kattu", "raavu", "ravu",
    "pakal", "veyil", "orma", "ormakal", "kaalam", "kalam", "vazhi", "paattu", "koottu", "thooval",
    "aakasham", "aakaasham", "puzha", "kadal", "chirichu", "chiri", "kannuneer", "athra", "entho",
    "ellaam", "undu", "und", "illa", "pole", "malayala", "mayile", "sakhi", "sandhya", "neela",
    "raathri", "pookkal", "chirikkum", "pranayini", "priye", "priya", "kanmani", "muthe", "muthu",
    "koode", "koodeyum", "marannu", "marakkilla", "thannu", "paranju", "ariyathe", "ariyam", "veruthe",
    "chandanam", "theeram", "alakal", "veendum", "ennilum", "ninnilum", "athilum", "ente", "kanda"
  ]);

  const HINDI_MARKERS = new Set([
    "mein", "main", "mai", "hai", "hain", "hoon", "hun", "ho", "tha", "thi", "the",
    "tera", "tere", "teri", "mera", "mere", "meri", "tum", "tumhe", "tumhein", "tujhe", "tujhse", "tujhko",
    "hum", "hume", "humein", "mujhe", "mujhse", "mujhko", "apna", "apni", "apne",
    "nahi", "nahin", "na", "kya", "kyun", "kyu", "kyon", "yeh", "ye", "woh", "wo",
    "dil", "ishq", "pyaar", "pyar", "mohabbat", "yaad", "jaan", "saath", "bina", "bin",
    "bhi", "toh", "ki", "ke", "ka", "ko", "se", "pe", "par", "aur", "jab", "kab", "ab",
    "phir", "fir", "koi", "kuch", "sab", "bas", "sirf", "bana", "bane", "bani", "ban",
    "hua", "hui", "huye", "gaya", "gayi", "gaye", "raha", "rahi", "rahe", "karna", "hona",
    "aaja", "jaana", "jana", "arz", "kiya", "kiye", "faiz", "khwaab", "khwab", "sapna",
    "zindagi", "duniya", "raat", "subah", "shaam", "aankhein", "nazar", "dard", "gham",
    "sukoon", "junoon", "ehsaas", "safar", "manzil", "sanam", "mehboob", "yaara", "yaar",
    "chahat", "wafaa", "wafa", "judai", "tanha", "tanhai", "saans", "dhadkan", "rooh",
    "khuda", "rab", "rabba", "dua", "kismat", "qismat", "mehfil", "chaand", "baarish",
    "kaisa", "kaisi", "kaise", "itna", "itni", "itne", "jitna", "kahan", "yahan", "wahan",
    "magar", "lekin", "agar", "ya", "woh", "unhe", "unse", "unka", "hota", "hoti"
  ]);

  const ENGLISH_MARKERS = new Set([
    "the", "and", "you", "your", "youre", "yours", "i", "im", "ive", "ill", "my", "me", "mine",
    "we", "our", "us", "is", "are", "was", "were", "be", "been", "being", "am",
    "have", "has", "had", "do", "does", "did", "dont", "didnt", "doesnt",
    "can", "cant", "could", "would", "should", "will", "wont", "just", "like",
    "love", "heart", "night", "know", "feel", "want", "need", "time", "life", "world",
    "never", "always", "away", "stay", "back", "down", "out", "all", "that", "this",
    "with", "for", "from", "about", "when", "what", "where", "how", "why", "its",
    "there", "here", "she", "he", "her", "him", "his", "they", "them", "their",
    "not", "but", "into", "over", "under", "through", "again", "before", "after",
    "every", "nothing", "everything", "someone", "something", "nothing", "baby", "yeah"
  ]);

  /**
   * Detect the primary language of a song from its lyric lines.
   * Returns: "hi" (Hindi/Urdu/Hinglish), "te" (Telugu), "ta" (Tamil/Tanglish), "ml" (Malayalam/Manglish), "en" (English), or "other".
   */
  function detectSongLanguage(lines) {
    if (!Array.isArray(lines) || !lines.length) return "hi";
    const sample = lines.slice(0, 28).map((l) => (typeof l === "string" ? l : l.text || "")).join(" ");
    if (hasDevanagari(sample)) return "hi";
    if (hasTelugu(sample)) return "te";
    if (hasTamil(sample)) return "ta";
    if (hasMalayalam(sample)) return "ml";
    // Other non-Latin scripts (Korean, Japanese, Arabic, Kannada, etc.)
    if (/[\u0600-\u06FF\u0980-\u0DFF\u3040-\u30FF\uAC00-\uD7AF\u4E00-\u9FFF]/.test(sample)) {
      return "other";
    }

    const tokens = sample
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);

    if (!tokens.length) return "hi";

    let hiHits = 0;
    let teHits = 0;
    let taHits = 0;
    let mlHits = 0;
    let enHits = 0;
    for (const tok of tokens) {
      if (HINDI_MARKERS.has(tok)) hiHits++;
      if (TELUGU_MARKERS.has(tok)) teHits++;
      if (TAMIL_MARKERS.has(tok)) taHits++;
      if (MALAYALAM_MARKERS.has(tok)) mlHits++;
      if (ENGLISH_MARKERS.has(tok)) enHits++;
    }

    if (teHits >= 3 && teHits >= taHits && teHits >= mlHits && teHits >= hiHits * 0.8 && teHits >= enHits * 0.45) return "te";
    if (taHits >= 3 && taHits >= mlHits && taHits >= hiHits * 0.8 && taHits >= enHits * 0.45) return "ta";
    if (mlHits >= 3 && mlHits > taHits && mlHits >= hiHits * 0.8 && mlHits >= enHits * 0.45) return "ml";
    if (hiHits >= 3 && hiHits >= enHits * 0.45) return "hi";
    if (enHits >= 6 && enHits > Math.max(hiHits, teHits, taHits, mlHits) * 2.5) return "en";

    const top = Math.max(hiHits, teHits, taHits, mlHits);
    if (top > 0 && top >= enHits * 0.7) {
      if (teHits === top) return "te";
      if (taHits === top) return "ta";
      if (mlHits === top) return "ml";
      return "hi";
    }
    if (enHits > top * 1.5) return "en";
    return "other";
  }

  /**
   * Parse LRC formatted synced lyrics string into sorted array of { time, text }.
   */
  function parseLRC(lrcText) {
    if (!lrcText || typeof lrcText !== "string") return [];
    const lines = lrcText.split(/\r?\n/);
    const result = [];
    const timeRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

    for (const rawLine of lines) {
      const matches = [...rawLine.matchAll(timeRegex)];
      if (matches.length === 0) continue;
      const text = rawLine.replace(timeRegex, "").trim();
      if (!text) continue;

      for (const m of matches) {
        const mins = parseInt(m[1], 10);
        const secs = parseInt(m[2], 10);
        const fracRaw = m[3] || "0";
        const frac = parseInt(fracRaw, 10) / Math.pow(10, fracRaw.length);
        const time = mins * 60 + secs + frac;
        result.push({ time, text });
      }
    }

    result.sort((a, b) => a.time - b.time);
    return result;
  }

  /**
   * Parse plain lyrics into array of { time: null, text }.
   */
  function parsePlainLyrics(plainText) {
    if (!plainText || typeof plainText !== "string") return [];
    return plainText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((text) => ({ time: null, text }));
  }

  function applyCaseMatch(source, replacement) {
    if (!source || !replacement) return replacement;
    if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
      return replacement[0].toUpperCase() + replacement.slice(1);
    }
    return replacement;
  }

  const SIMPLE_PHRASES = [
    [/\bI am unable to\b/gi, "I can't"],
    [/\byou are unable to\b/gi, "you can't"],
    [/\bwe are unable to\b/gi, "we can't"],
    [/\bthey are unable to\b/gi, "they can't"],
    [/\bhe is unable to\b/gi, "he can't"],
    [/\bshe is unable to\b/gi, "she can't"],
    [/\bam unable to\b/gi, "can't"],
    [/\bare unable to\b/gi, "can't"],
    [/\bis unable to\b/gi, "can't"],
    [/\bunable to\b/gi, "can't"],
    [/\bdo not\b/gi, "don't"],
    [/\bdoes not\b/gi, "doesn't"],
    [/\bdid not\b/gi, "didn't"],
    [/\bcannot\b/gi, "can't"],
    [/\bcan not\b/gi, "can't"],
    [/\bcould not\b/gi, "couldn't"],
    [/\bwould not\b/gi, "wouldn't"],
    [/\bshould not\b/gi, "shouldn't"],
    [/\bwill not\b/gi, "won't"],
    [/\bis not\b/gi, "isn't"],
    [/\bare not\b/gi, "aren't"],
    [/\bwas not\b/gi, "wasn't"],
    [/\bwere not\b/gi, "weren't"],
    [/\bhave not\b/gi, "haven't"],
    [/\bhas not\b/gi, "hasn't"],
    [/\bhad not\b/gi, "hadn't"],
    [/\bI am\b/g, "I'm"],
    [/\byou are\b/gi, "you're"],
    [/\bwe are\b/gi, "we're"],
    [/\bthey are\b/gi, "they're"],
    [/\bI have\b/g, "I've"],
    [/\bI will\b/g, "I'll"],
    [/\byou will\b/gi, "you'll"],
    [/\bwithout cessation\b/gi, "without stopping"],
    [/\bfor eternity\b/gi, "forever"],
    [/\bever since\b/gi, "since"],
    [/\bmy beloved\b/gi, "the one I love"],
    [/\byour beloved\b/gi, "the one you love"],
    [/\bpassionate love\b/gi, "deep love"],
    [/\bin separation\b/gi, "being apart"],
    [/\bfell in slumber\b/gi, "fell asleep"],
    [/\bon the verge of\b/gi, "about to"],
    [/\bin order to\b/gi, "to"],
    [/\bdue to the fact that\b/gi, "because"],
    [/\bat this moment\b/gi, "right now"],
    [/\bat present\b/gi, "right now"],
    [/\bprior to\b/gi, "before"],
    [/\bsubsequently\b/gi, "after that"]
  ];

  const SIMPLE_WORDS = [
    [/\bbeloved\b/gi, "loved one"],
    [/\bsolace\b/gi, "peace"],
    [/\btranquil\b/gi, "calm"],
    [/\bserene\b/gi, "peaceful"],
    [/\baffection\b/gi, "love"],
    [/\bdevotion\b/gi, "true love"],
    [/\byearning\b/gi, "missing you"],
    [/\blonging\b/gi, "deeply wanting"],
    [/\bsorrow\b/gi, "sadness"],
    [/\bgrief\b/gi, "deep pain"],
    [/\bmelancholy\b/gi, "sad"],
    [/\banguish\b/gi, "pain"],
    [/\bslumber\b/gi, "sleep"],
    [/\bweeping\b/gi, "crying"],
    [/\bweep\b/gi, "cry"],
    [/\bwept\b/gi, "cried"],
    [/\bdepart\b/gi, "leave"],
    [/\bdeparted\b/gi, "left"],
    [/\breside\b/gi, "live"],
    [/\bresides\b/gi, "lives"],
    [/\bobtain\b/gi, "get"],
    [/\bpossess\b/gi, "have"],
    [/\bbehold\b/gi, "see"],
    [/\bgaze\b/gi, "look"],
    [/\bgazing\b/gi, "looking"],
    [/\bglance\b/gi, "quick look"],
    [/\bcountenance\b/gi, "face"],
    [/\bfragrance\b/gi, "sweet smell"],
    [/\bscent\b/gi, "smell"],
    [/\bradiance\b/gi, "bright glow"],
    [/\billuminates\b/gi, "lights up"],
    [/\billuminate\b/gi, "light up"],
    [/\bintoxicated\b/gi, "lost in the feeling"],
    [/\bintoxication\b/gi, "strong feeling"],
    [/\benchanted\b/gi, "in awe"],
    [/\bunfaithful\b/gi, "broke trust"],
    [/\bseparation\b/gi, "being apart"],
    [/\bdestination\b/gi, "final goal"],
    [/\beternity\b/gi, "forever"],
    [/\beternal\b/gi, "endless"],
    [/\bcompelled\b/gi, "forced"],
    [/\bremembrance\b/gi, "memory"],
    [/\bmerely\b/gi, "just"],
    [/\btherefore\b/gi, "so"],
    [/\bhowever\b/gi, "but"],
    [/\bnevertheless\b/gi, "still"],
    [/\bnonetheless\b/gi, "still"],
    [/\bshall\b/gi, "will"],
    [/\bthou\b/gi, "you"],
    [/\bthee\b/gi, "you"],
    [/\bthy\b/gi, "your"],
    [/\balas\b/gi, "oh no"],
    [/\bfarewell\b/gi, "goodbye"],
    [/\bdesire\b/gi, "want"],
    [/\bdesires\b/gi, "wishes"],
    [/\bcompanion\b/gi, "partner"],
    [/\bfragile\b/gi, "easy to break"],
    [/\bvast\b/gi, "huge"],
    [/\binfinite\b/gi, "endless"],
    [/\bconsume\b/gi, "take over"],
    [/\bperish\b/gi, "fade away"],
    [/\bvanish\b/gi, "disappear"],
    [/\bvanished\b/gi, "disappeared"],
    [/\bremain\b/gi, "stay"],
    [/\bremains\b/gi, "stays"],
    [/\bcease\b/gi, "stop"],
    [/\bceased\b/gi, "stopped"],
    [/\bfortune\b/gi, "luck"],
    [/\bdestiny\b/gi, "fate"],
    [/\bwound\b/gi, "hurt"],
    [/\bwounds\b/gi, "hurts"],
    [/\bmorning dawn\b/gi, "early morning"],
    [/\bdawn\b/gi, "early morning"],
    [/\bdusk\b/gi, "evening"]
  ];

  /**
   * Simplify formal or poetic English translation into easy, everyday English.
   */
  function simplifyEnglishMeaning(text) {
    if (!text || typeof text !== "string") return "";
    let out = text.trim();
    for (const [pat, rep] of SIMPLE_PHRASES) {
      out = out.replace(pat, (match) => applyCaseMatch(match, rep));
    }
    for (const [pat, rep] of SIMPLE_WORDS) {
      out = out.replace(pat, (match) => applyCaseMatch(match, rep));
    }
    out = out.replace(/\s{2,}/g, " ").replace(/\s+([.,!?;:])/g, "$1").trim();
    return out;
  }

  /**
   * Format seconds to mm:ss
   */
  function formatTime(sec) {
    if (typeof sec !== "number" || !isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? "0" : ""}${rem}`;
  }

  /**
   * Score how well a lyrics search candidate matches the playing track.
   */
  function scoreCandidate(candidate, queryTitle, queryArtist, durationSec) {
    let score = 0;
    const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F\s]/g, "").trim();
    const ct = norm(candidate.trackName || candidate.name);
    const ca = norm(candidate.artistName);
    const qt = norm(queryTitle);
    const qa = norm(queryArtist);

    if (!candidate.syncedLyrics && !candidate.plainLyrics) return -100;

    if (ct === qt) score += 50;
    else if (ct && qt && (ct.includes(qt) || qt.includes(ct))) score += 28;
    else {
      // word overlap
      const qWords = qt.split(/\s+/).filter((w) => w.length > 2);
      const hits = qWords.filter((w) => ct.includes(w)).length;
      if (qWords.length) score += (hits / qWords.length) * 20;
    }

    if (qa && ca) {
      if (ca === qa) score += 25;
      else if (ca.includes(qa) || qa.includes(ca)) score += 15;
    }

    if (durationSec && candidate.duration) {
      const diff = Math.abs(candidate.duration - durationSec);
      if (diff <= 3) score += 32;
      else if (diff <= 8) score += 18;
      else if (diff <= 15) score += 4;
      else if (diff <= 30) score -= 12;
      else score -= 32;
    }

    if (candidate.syncedLyrics) score += 45;
    if (candidate.instrumental) score -= 40;

    return score;
  }

  /**
   * Binary search / linear lookup for current synced line index.
   */
  function findActiveLineIndex(lines, currentTime) {
    if (!lines || !lines.length || typeof currentTime !== "number") return -1;
    let lo = 0;
    let hi = lines.length - 1;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].time !== null && lines[mid].time <= currentTime) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  const exported = {
    cleanTrackText,
    cleanArtistText,
    parseSongQuery,
    hasDevanagari,
    hasTamil,
    hasMalayalam,
    hasTelugu,
    hasNativeIndicScript,
    detectSongLanguage,
    parseLRC,
    parsePlainLyrics,
    simplifyEnglishMeaning,
    formatTime,
    scoreCandidate,
    findActiveLineIndex
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  globalScope.SurUtils = exported;
})(typeof self !== "undefined" ? self : globalThis);
