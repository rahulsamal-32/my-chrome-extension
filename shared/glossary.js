// Built-in poetic Hindi & Urdu song vocabulary glossary
// Works offline with zero API key. Supports both Romanized Hinglish and Devanagari tokens.
(function (globalScope) {
  const GLOSSARY_ENTRIES = [
    // Love & Emotion
    { word: "ishq", dev: "इश्क़", meaning: "deep love", aliases: ["ishq", "ishk", "इश्क", "इश्क़"] },
    { word: "mohabbat", dev: "मोहब्बत", meaning: "love", aliases: ["mohabbat", "muhabbat", "mohabat", "मोहब्बत"] },
    { word: "pyaar", dev: "प्यार", meaning: "love", aliases: ["pyaar", "pyar", "प्यार"] },
    { word: "aashiqui", dev: "आशिक़ी", meaning: "being deeply in love", aliases: ["aashiqui", "ashiqui", "aashique", "aashiq", "आशिक", "आशिकी", "आशिक़ी"] },
    { word: "dil", dev: "दिल", meaning: "heart", aliases: ["dil", "dilon", "दिल", "दिलों"] },
    { word: "dhadkan", dev: "धड़कन", meaning: "heartbeat", aliases: ["dhadkan", "dhadkane", "dhadkanein", "धड़कन", "धड़कनें"] },
    { word: "jaan", dev: "जान", meaning: "my life / love", aliases: ["jaan", "jaanu", "jaanam", "जान", "जानम"] },
    { word: "rooh", dev: "रूह", meaning: "soul", aliases: ["rooh", "ruh", "रूह"] },
    { word: "saans", dev: "साँस", meaning: "breath", aliases: ["saans", "saansein", "saansen", "सांस", "साँस", "सांसें", "साँसें"] },
    { word: "jazbaat", dev: "जज़्बात", meaning: "feelings", aliases: ["jazbaat", "jazbat", "जज़्बात", "जज्बात"] },
    { word: "ehsaas", dev: "एहसास", meaning: "feeling", aliases: ["ehsaas", "ehsas", "एहसास"] },
    { word: "junoon", dev: "जुनून", meaning: "crazy love / passion", aliases: ["junoon", "junun", "जुनून"] },
    { word: "sukoon", dev: "सुकून", meaning: "peace / calm", aliases: ["sukoon", "sukun", "सुकून"] },
    { word: "chain", dev: "चैन", meaning: "peace of mind", aliases: ["chain", "चैन"] },
    { word: "chahat", dev: "चाहत", meaning: "wanting someone", aliases: ["chahat", "chahatein", "चाहत", "चाहतें"] },
    { word: "khushi", dev: "ख़ुशी", meaning: "happiness", aliases: ["khushi", "khushiyan", "ख़ुशी", "खुशी", "खुशियां"] },

    // Longing, Pain & Separation
    { word: "yaad", dev: "याद", meaning: "memory / missing someone", aliases: ["yaad", "yaadein", "yaaden", "याद", "यादें"] },
    { word: "khwaab", dev: "ख़्वाब", meaning: "dream", aliases: ["khwaab", "khwab", "khwaabon", "ख़्वाब", "ख्वाब", "ख्वाबों"] },
    { word: "sapna", dev: "सपना", meaning: "dream", aliases: ["sapna", "sapne", "sapno", "सपना", "सपने", "सपनों"] },
    { word: "dard", dev: "दर्द", meaning: "pain / ache", aliases: ["dard", "दर्द"] },
    { word: "zakhm", dev: "ज़ख़्म", meaning: "wound", aliases: ["zakhm", "zakhmon", "ज़ख़्म", "जख्म"] },
    { word: "tanha", dev: "तन्हा", meaning: "lonely / alone", aliases: ["tanha", "tanhaai", "tanhai", "तन्हा", "तन्हाई"] },
    { word: "judai", dev: "जुदाई", meaning: "being apart", aliases: ["judai", "judaai", "juda", "जुदाई", "जुदा"] },
    { word: "alvida", dev: "अलविदा", meaning: "goodbye", aliases: ["alvida", "अलविदा"] },
    { word: "gham", dev: "ग़म", meaning: "sadness", aliases: ["gham", "gam", "gum", "ग़म", "गम"] },
    { word: "aansu", dev: "आँसू", meaning: "tears", aliases: ["aansu", "ansu", "aansoon", "आंसू", "आँसू"] },
    { word: "intezaar", dev: "इंतज़ार", meaning: "waiting for someone", aliases: ["intezaar", "intezar", "intzaar", "इंतज़ार", "इंतजार"] },
    { word: "wafaa", dev: "वफ़ा", meaning: "being loyal / faithful", aliases: ["wafaa", "wafa", "वफ़ा", "वफा"] },
    { word: "bewafa", dev: "बेवफ़ा", meaning: "broke trust / cheated", aliases: ["bewafa", "bewafaa", "बेवफ़ा", "बेवफा"] },
    { word: "majboor", dev: "मजबूर", meaning: "helpless / forced", aliases: ["majboor", "majburi", "majboori", "मजबूर", "मजबूरी"] },
    { word: "adhoora", dev: "अधूरा", meaning: "incomplete", aliases: ["adhoora", "adhura", "adhoori", "adhuri", "अधूरा", "अधूरी"] },
    { word: "khaali", dev: "ख़ाली", meaning: "empty", aliases: ["khaali", "khali", "ख़ाली", "खाली"] },
    { word: "khamosh", dev: "ख़ामोश", meaning: "silent", aliases: ["khamosh", "khamoshi", "ख़ामोश", "खामोश", "खामोशी"] },

    // People & Beloved
    { word: "sanam", dev: "सनम", meaning: "sweetheart / love", aliases: ["sanam", "सनम"] },
    { word: "mehboob", dev: "महबूब", meaning: "the one I love", aliases: ["mehboob", "mehbooba", "महबूब", "महबूबा"] },
    { word: "humsafar", dev: "हमसफ़र", meaning: "life partner", aliases: ["humsafar", "हमसफ़र", "हमसफर"] },
    { word: "humdum", dev: "हमदम", meaning: "close partner / soulmate", aliases: ["humdum", "हमदम"] },
    { word: "yaar", dev: "यार", meaning: "friend / lover", aliases: ["yaar", "yaara", "yaari", "यार", "यारा", "यारी"] },
    { word: "dost", dev: "दोस्त", meaning: "friend", aliases: ["dost", "dosti", "दोस्त", "दोस्ती"] },
    { word: "maahi", dev: "माही", meaning: "beloved (Punjabi/Hindi poetic)", aliases: ["maahi", "mahi", "mahiya", "माही", "माहिया"] },
    { word: "dholna", dev: "ढोलना", meaning: "darling / sweetheart", aliases: ["dholna", "ढोलना"] },
    { word: "raanjha", dev: "राँझा", meaning: "iconic tragic lover", aliases: ["raanjha", "ranjha", "रांझा", "राँझा"] },
    { word: "ajnabi", dev: "अजनबी", meaning: "stranger", aliases: ["ajnabi", "ajnabee", "अजनबी"] },

    // Eyes, Beauty & Expression
    { word: "nazar", dev: "नज़र", meaning: "look / eyes on you", aliases: ["nazar", "nazrein", "nazren", "nazron", "नज़र", "नजर", "नज़रें", "नज़रों"] },
    { word: "aankhein", dev: "आँखें", meaning: "eyes", aliases: ["aankhein", "aankhen", "ankhein", "ankhen", "aankhon", "आंखें", "आँखें", "आंखों", "आँखों"] },
    { word: "naina", dev: "नैना", meaning: "eyes (poetic)", aliases: ["naina", "nain", "नैना", "नैन"] },
    { word: "chehra", dev: "चेहरा", meaning: "face", aliases: ["chehra", "chehre", "चेहरा", "चेहरे"] },
    { word: "muskaan", dev: "मुस्कान", meaning: "smile", aliases: ["muskaan", "muskan", "muskurahat", "मुस्कान", "मुस्कुराहट"] },
    { word: "adaa", dev: "अदा", meaning: "grace / charm", aliases: ["adaa", "ada", "adaayein", "अदा", "अदाएं"] },
    { word: "khubsurat", dev: "ख़ूबसूरत", meaning: "beautiful", aliases: ["khubsurat", "khoobsurat", "ख़ूबसूरत", "खूबसूरत"] },
    { word: "zulf", dev: "ज़ुल्फ़", meaning: "locks of hair", aliases: ["zulf", "zulfein", "zulfon", "ज़ुल्फ़", "जुल्फ", "जुल्फें"] },
    { word: "hoth", dev: "होंठ", meaning: "lips", aliases: ["hoth", "hothon", "honth", "होंठ", "होंठों"] },
    { word: "lab", dev: "लब", meaning: "lips (poetic)", aliases: ["lab", "labon", "लब", "लबों"] },
    { word: "baat", dev: "बात", meaning: "matter / words / conversation", aliases: ["baat", "baatein", "baaten", "बात", "बातें"] },
    { word: "alfaaz", dev: "अल्फ़ाज़", meaning: "words", aliases: ["alfaaz", "alfaz", "अल्फ़ाज़", "अल्फाज"] },
    { word: "awaaz", dev: "आवाज़", meaning: "voice / sound", aliases: ["awaaz", "awaz", "aawaz", "आवाज़", "आवाज"] },
    { word: "sadaa", dev: "सदा", meaning: "call / voice / always", aliases: ["sadaa", "सदा"] },

    // Nature, Sky & Poetic Imagery
    { word: "chaand", dev: "चाँद", meaning: "moon", aliases: ["chaand", "chand", "chandni", "chaandni", "चांद", "चाँद", "चांदनी"] },
    { word: "taara", dev: "तारा", meaning: "star", aliases: ["taara", "tara", "taare", "tare", "तारा", "तारे"] },
    { word: "sitara", dev: "सितारा", meaning: "star", aliases: ["sitara", "sitare", "sitaare", "सितारा", "सितारे"] },
    { word: "aasmaan", dev: "आसमान", meaning: "sky", aliases: ["aasmaan", "aasman", "asman", "आसमान"] },
    { word: "zameen", dev: "ज़मीन", meaning: "earth / ground", aliases: ["zameen", "zamin", "ज़मीन", "जमीन"] },
    { word: "baarish", dev: "बारिश", meaning: "rain", aliases: ["baarish", "barish", "barsaat", "बारिश", "बरसात"] },
    { word: "saawan", dev: "सावन", meaning: "monsoon season (romantic)", aliases: ["saawan", "sawan", "सावन"] },
    { word: "hawa", dev: "हवा", meaning: "wind / breeze", aliases: ["hawa", "hawayein", "hawayen", "हवा", "हवाएं", "हवाएँ"] },
    { word: "fiza", dev: "फ़िज़ा", meaning: "atmosphere / breeze", aliases: ["fiza", "fizaa", "fizayein", "फ़िज़ा", "फिजा"] },
    { word: "raat", dev: "रात", meaning: "night", aliases: ["raat", "raatein", "raaton", "रात", "रातें", "रातों"] },
    { word: "subah", dev: "सुबह", meaning: "morning / dawn", aliases: ["subah", "subha", "सुबह"] },
    { word: "shaam", dev: "शाम", meaning: "evening", aliases: ["shaam", "sham", "shaamein", "शाम", "शामें"] },
    { word: "savera", dev: "सवेरा", meaning: "morning / dawn", aliases: ["savera", "savere", "सवेरा", "सवेरे"] },
    { word: "roshni", dev: "रोशनी", meaning: "light / bright glow", aliases: ["roshni", "roshani", "रोशनी"] },
    { word: "andhera", dev: "अंधेरा", meaning: "darkness", aliases: ["andhera", "andhere", "andheron", "अंधेरा", "अंधेरे"] },
    { word: "sooraj", dev: "सूरज", meaning: "sun", aliases: ["sooraj", "suraj", "सूरज"] },
    { word: "dhoop", dev: "धूप", meaning: "sunlight", aliases: ["dhoop", "dhup", "धूप"] },
    { word: "chhaon", dev: "छाँव", meaning: "shade / shelter", aliases: ["chhaon", "chhaav", "छांव", "छाँव"] },
    { word: "samundar", dev: "समंदर", meaning: "ocean", aliases: ["samundar", "samandar", "समंदर", "समुंदर"] },
    { word: "dariya", dev: "दरिया", meaning: "river / sea", aliases: ["dariya", "दरिया"] },
    { word: "kinaara", dev: "किनारा", meaning: "shore / edge", aliases: ["kinaara", "kinara", "kinaare", "किनारा", "किनारे"] },
    { word: "toofan", dev: "तूफ़ान", meaning: "storm", aliases: ["toofan", "tufaan", "तूफ़ान", "तूफान"] },
    { word: "phool", dev: "फूल", meaning: "flower", aliases: ["phool", "phoolon", "फूल", "फूलों"] },
    { word: "khushboo", dev: "ख़ुशबू", meaning: "sweet smell", aliases: ["khushboo", "khushbu", "ख़ुशबू", "खुशबू"] },
    { word: "mausam", dev: "मौसम", meaning: "weather / season", aliases: ["mausam", "मौसम"] },
    { word: "bahaar", dev: "बहार", meaning: "spring / bloom", aliases: ["bahaar", "bahar", "बहार"] },
    { word: "rang", dev: "रंग", meaning: "color", aliases: ["rang", "rangon", "रंग", "रंगों"] },

    // Life, Journey, Time & Destiny
    { word: "zindagi", dev: "ज़िंदगी", meaning: "life", aliases: ["zindagi", "zindgi", "ज़िंदगी", "जिंदगी", "ज़िन्दगी"] },
    { word: "duniya", dev: "दुनिया", meaning: "world", aliases: ["duniya", "duniyaa", "दुनिया"] },
    { word: "safar", dev: "सफ़र", meaning: "journey", aliases: ["safar", "सफ़र", "सफर"] },
    { word: "raasta", dev: "रास्ता", meaning: "path / road", aliases: ["raasta", "rasta", "raaste", "raste", "raah", "raahein", "रास्ता", "रास्ते", "राह"] },
    { word: "manzil", dev: "मंज़िल", meaning: "destination / goal", aliases: ["manzil", "manzilein", "मंज़िल", "मंजिल"] },
    { word: "saath", dev: "साथ", meaning: "together / company", aliases: ["saath", "sath", "saathi", "साथ", "साथी"] },
    { word: "lamha", dev: "लम्हा", meaning: "moment", aliases: ["lamha", "lamhe", "lamhon", "लम्हा", "लम्हे", "लम्हों"] },
    { word: "pal", dev: "पल", meaning: "moment / instant", aliases: ["pal", "पल"] },
    { word: "waqt", dev: "वक़्त", meaning: "time", aliases: ["waqt", "waqt", "vakt", "वक़्त", "वक्त"] },
    { word: "kal", dev: "कल", meaning: "tomorrow / yesterday", aliases: ["kal", "कल"] },
    { word: "aaj", dev: "आज", meaning: "today", aliases: ["aaj", "आज"] },
    { word: "qismat", dev: "क़िस्मत", meaning: "destiny / fate", aliases: ["qismat", "kismat", "क़िस्मत", "किस्मत"] },
    { word: "taqdeer", dev: "तक़दीर", meaning: "fate / destiny", aliases: ["taqdeer", "taqdir", "takdeer", "तक़दीर", "तकदीर"] },
    { word: "naseeb", dev: "नसीब", meaning: "fortune / destiny", aliases: ["naseeb", "nasib", "नसीब"] },
    { word: "kahaani", dev: "कहानी", meaning: "story", aliases: ["kahaani", "kahani", "kahaniyan", "कहानी", "कहानियां"] },
    { word: "dastaan", dev: "दास्तान", meaning: "tale / epic story", aliases: ["dastaan", "daastan", "dastan", "दास्तान"] },
    { word: "saaya", dev: "साया", meaning: "shadow / shelter", aliases: ["saaya", "saya", "saaye", "साया", "साये"] },

    // Spiritual & Poetic
    { word: "khuda", dev: "ख़ुदा", meaning: "God", aliases: ["khuda", "ख़ुदा", "खुदा"] },
    { word: "rab", dev: "रब", meaning: "God / Lord", aliases: ["rab", "rabba", "रब", "रब्बा"] },
    { word: "dua", dev: "दुआ", meaning: "prayer / blessing", aliases: ["dua", "duaa", "duaayein", "दुआ", "दुआएं"] },
    { word: "ibadat", dev: "इबादत", meaning: "prayer / pure love", aliases: ["ibadat", "ibaadat", "इबादत"] },
    { word: "rehmat", dev: "रहमत", meaning: "blessing / kindness", aliases: ["rehmat", "rahmat", "रहमत"] },
    { word: "jannat", dev: "जन्नत", meaning: "heaven", aliases: ["jannat", "जन्नत"] },
    { word: "noor", dev: "नूर", meaning: "bright glow / light", aliases: ["noor", "nur", "नूर"] },
    { word: "sajda", dev: "सजदा", meaning: "bowing down to pray", aliases: ["sajda", "sajde", "सजदा", "सजदे"] },
    { word: "mehfil", dev: "महफ़िल", meaning: "party / gathering", aliases: ["mehfil", "महफ़िल", "महफिल"] },
    { word: "nasha", dev: "नशा", meaning: "crazy feeling / high", aliases: ["nasha", "nashe", "नशा", "नशे"] },
    { word: "sur", dev: "सुर", meaning: "musical note / melody", aliases: ["sur", "सुर"] },
    { word: "dhun", dev: "धुन", meaning: "tune / melody", aliases: ["dhun", "धुन"] },
    { word: "geet", dev: "गीत", meaning: "song", aliases: ["geet", "गीत"] },
    { word: "naghma", dev: "नग़्मा", meaning: "melody / song", aliases: ["naghma", "nagma", "नग़्मा", "नगमा"] },

    // Common Lyric Connectors & Verbs
    { word: "tere", dev: "तेरे", meaning: "your / yours", aliases: ["tere", "तेरे"] },
    { word: "mere", dev: "मेरे", meaning: "my / mine", aliases: ["mere", "मेरे"] },
    { word: "tum", dev: "तुम", meaning: "you", aliases: ["tum", "tumhe", "tumhein", "तुम", "तुम्हें"] },
    { word: "hum", dev: "हम", meaning: "we / us (poetic 'I')", aliases: ["hum", "humein", "hume", "हम", "हमें"] },
    { word: "bina", dev: "बिना", meaning: "without", aliases: ["bina", "bin", "बिना", "बिन"] },
    { word: "kuch", dev: "कुछ", meaning: "something / a little", aliases: ["kuch", "kuchh", "कुछ"] },
    { word: "sab", dev: "सब", meaning: "everything / all", aliases: ["sab", "सब"] },
    { word: "sirf", dev: "सिर्फ़", meaning: "only", aliases: ["sirf", "सिर्फ़", "सिर्फ"] },
    { word: "bas", dev: "बस", meaning: "just / enough / only", aliases: ["bas", "बस"] },
    { word: "phir", dev: "फिर", meaning: "again / then", aliases: ["phir", "fir", "फिर"] },
    { word: "abhi", dev: "अभी", meaning: "right now", aliases: ["abhi", "अभी"] },
    { word: "kabhi", dev: "कभी", meaning: "ever / sometimes", aliases: ["kabhi", "कभी"] },
    { word: "hamesha", dev: "हमेशा", meaning: "always / forever", aliases: ["hamesha", "हमेशा"] },
    { word: "kyun", dev: "क्यूँ", meaning: "why", aliases: ["kyun", "kyu", "kyon", "क्यूँ", "क्यों"] },
    { word: "kahan", dev: "कहाँ", meaning: "where", aliases: ["kahan", "kaha", "कहां", "कहाँ"] },
    { word: "naam", dev: "नाम", meaning: "name", aliases: ["naam", "नाम"] }
  ];

  // Build fast lookup map
  const GLOSSARY_MAP = new Map();
  for (const entry of GLOSSARY_ENTRIES) {
    for (const alias of entry.aliases) {
      GLOSSARY_MAP.set(alias.toLowerCase(), entry);
    }
  }

  /**
   * Find unique Hindi/Urdu poetic glossary words appearing in a lyric line.
   * @param {string} line
   * @param {number} maxItems
   * @returns {Array<{word: string, dev: string, meaning: string}>}
   */
  function findGlossaryMatches(line, maxItems = 4, uiLang = "en") {
    if (!line || typeof line !== "string") return [];
    const tokens = line
      .toLowerCase()
      .replace(/[.,!?;:"'()\[\]{}\-—–_/\\|]/g, " ")
      .split(/\s+/)
      .filter(Boolean);

    const seen = new Set();
    const matches = [];
    for (const token of tokens) {
      const entry = GLOSSARY_MAP.get(token);
      if (entry && !seen.has(entry.word)) {
        seen.add(entry.word);
        matches.push({ word: entry.word, dev: entry.dev, meaning: entry.meaning });
        if (matches.length >= maxItems) break;
      }
    }
    return localizeMatches(matches, uiLang);
  }

  // Poetic English lyric idioms & vocabulary for English songs (works offline too)
  const EN_GLOSSARY_ENTRIES = [
    { word: "nostalgia", meaning: "bittersweet longing for the past", patterns: ["nostalgia", "nostalgic"] },
    { word: "bittersweet", meaning: "happy and sad at the same time", patterns: ["bittersweet"] },
    { word: "silhouette", meaning: "dark outline/shadow of someone", patterns: ["silhouette", "silhouettes"] },
    { word: "euphoria", meaning: "intense wave of pure joy", patterns: ["euphoria", "euphoric"] },
    { word: "deja vu", meaning: "feeling like you've lived this moment before", patterns: ["deja vu", "déjà vu"] },
    { word: "mirage", meaning: "an illusion that isn't real", patterns: ["mirage"] },
    { word: "reckless", meaning: "acting wildly without caring about risk", patterns: ["reckless"] },
    { word: "numb", meaning: "unable to feel anything emotionally", patterns: ["numb"] },
    { word: "shatter", meaning: "break suddenly into tiny pieces", patterns: ["shatter", "shattered", "shattering"] },
    { word: "boulevard", meaning: "a wide city street / life's path", patterns: ["boulevard"] },
    { word: "fragile", meaning: "delicate, easily broken or hurt", patterns: ["fragile"] },
    { word: "haunting", meaning: "staying in your mind, hard to forget", patterns: ["haunting", "haunted"] },
    { word: "velvet", meaning: "soft, smooth, and luxurious", patterns: ["velvet"] },
    { word: "crimson", meaning: "deep dark red (often passion or pain)", patterns: ["crimson"] },
    { word: "remedy", meaning: "a cure that heals pain", patterns: ["remedy"] },
    { word: "fading", meaning: "slowly disappearing or losing strength", patterns: ["fading", "faded"] },
    { word: "phantom", meaning: "ghostly presence of someone gone", patterns: ["phantom"] },
    { word: "butterflies", meaning: "nervous excitement of falling in love", patterns: ["butterflies"] },
    { word: "cold shoulder", meaning: "deliberately ignoring someone", patterns: ["cold shoulder"] },
    { word: "falling apart", meaning: "breaking down emotionally", patterns: ["falling apart", "fell apart"] },
    { word: "let go", meaning: "accept the end and move on", patterns: ["let go", "letting go"] },
    { word: "hold on", meaning: "keep fighting / refuse to give up", patterns: ["hold on", "holding on"] },
    { word: "chasing shadows", meaning: "pursuing something you can't catch", patterns: ["chasing shadows", "chasing ghosts"] },
    { word: "ride or die", meaning: "loyal through every hard time", patterns: ["ride or die"] },
    { word: "runaway", meaning: "escape from pain or reality", patterns: ["runaway", "run away"] },
    { word: "echo", meaning: "memories/words repeating in your mind", patterns: ["echo", "echoes", "echoing"] },
    { word: "drowning", meaning: "overwhelmed by feelings or sorrow", patterns: ["drowning"] },
    { word: "serenade", meaning: "singing tenderly for someone you love", patterns: ["serenade"] },
    { word: "solitude", meaning: "peaceful or lonely being alone", patterns: ["solitude"] },
    { word: "ember", meaning: "a dying spark of love or memory", patterns: ["ember", "embers"] },
    { word: "gravity", meaning: "an irresistible pull toward someone", patterns: ["gravity"] },
    { word: "paradise", meaning: "heavenly bliss / perfect happiness", patterns: ["paradise"] },
    { word: "toxic", meaning: "emotionally harmful relationship", patterns: ["toxic"] },
    { word: "hollow", meaning: "empty inside", patterns: ["hollow"] },
    { word: "scar", meaning: "lasting mark left by past hurt", patterns: ["scar", "scars"] },
    { word: "anchor", meaning: "someone who keeps you steady", patterns: ["anchor"] },
    { word: "horizon", meaning: "the distant future / new hope", patterns: ["horizon"] },
    { word: "heartbeat", meaning: "life, rhythm, or deep love", patterns: ["heartbeat"] },
    { word: "midnight", meaning: "late night of deep thoughts & feelings", patterns: ["midnight"] },
    { word: "rebel", meaning: "refusing to follow the rules", patterns: ["rebel", "rebellious"] }
  ];

  function findEnglishGlossaryMatches(line, maxItems = 4, uiLang = "en") {
    if (!line || typeof line !== "string") return [];
    const lower = line.toLowerCase();
    const matches = [];
    for (const entry of EN_GLOSSARY_ENTRIES) {
      const hit = entry.patterns.some((p) => {
        if (p.includes(" ")) return lower.includes(p);
        return new RegExp(`\\b${p}\\b`, "i").test(lower);
      });
      if (hit) {
        matches.push({ word: entry.word, dev: "", meaning: entry.meaning });
        if (matches.length >= maxItems) break;
      }
    }
    return localizeMatches(matches, uiLang);
  }

  // Poetic Tamil song vocabulary glossary (works offline)
  const TAMIL_GLOSSARY_ENTRIES = [
    { word: "kadhal", dev: "காதல்", meaning: "love", aliases: ["kadhal", "kaadhal", "kaathal", "காதல்"] },
    { word: "uyir", dev: "உயிர்", meaning: "life / soul", aliases: ["uyir", "uyire", "உயிர்", "உயிரே"] },
    { word: "anbu", dev: "அன்பு", meaning: "love / care", aliases: ["anbu", "anbe", "அன்பு", "அன்பே"] },
    { word: "nenjam", dev: "நெஞ்சம்", meaning: "heart / chest", aliases: ["nenjam", "nenjil", "nenjukkul", "நெஞ்சம்", "நெஞ்சில்"] },
    { word: "idhayam", dev: "இதயம்", meaning: "heart", aliases: ["idhayam", "இதயம்"] },
    { word: "manam", dev: "மனம்", meaning: "mind / heart", aliases: ["manam", "manasu", "மனம்", "மனசு"] },
    { word: "kanavu", dev: "கனவு", meaning: "dream", aliases: ["kanavu", "kanave", "கனவு", "கனவே"] },
    { word: "kangal", dev: "கண்கள்", meaning: "eyes", aliases: ["kangal", "kannil", "kanne", "kannae", "கண்கள்", "கண்ணில்", "கண்ணே"] },
    { word: "paarvai", dev: "பார்வை", meaning: "look / sight", aliases: ["paarvai", "parvai", "பார்வை"] },
    { word: "azhagi", dev: "அழகி", meaning: "beautiful girl", aliases: ["azhagi", "azhagu", "azhage", "azhaga", "அழகி", "அழகு", "அழகே"] },
    { word: "mazhai", dev: "மழை", meaning: "rain", aliases: ["mazhai", "மழை"] },
    { word: "nilavu", dev: "நிலவு", meaning: "moon", aliases: ["nilavu", "nila", "nilave", "நிலவு", "நிலா", "நிலவே"] },
    { word: "vaanam", dev: "வானம்", meaning: "sky", aliases: ["vaanam", "vanam", "வானம்"] },
    { word: "kaatru", dev: "காற்று", meaning: "wind / breeze", aliases: ["kaatru", "kaathu", "காற்று"] },
    { word: "iravu", dev: "இரவு", meaning: "night", aliases: ["iravu", "இரவு"] },
    { word: "poove", dev: "பூவே", meaning: "flower (sweet name)", aliases: ["poove", "poo", "malar", "பூவே", "பூ", "மலர்"] },
    { word: "mutham", dev: "முத்தம்", meaning: "kiss", aliases: ["mutham", "முத்தம்"] },
    { word: "sirippu", dev: "சிரிப்பு", meaning: "smile / laugh", aliases: ["sirippu", "சிரிப்பு"] },
    { word: "aasai", dev: "ஆசை", meaning: "wish / desire", aliases: ["aasai", "ஆசை"] },
    { word: "thanimai", dev: "தனிமை", meaning: "loneliness", aliases: ["thanimai", "தனிமை"] },
    { word: "pirivu", dev: "பிரிவு", meaning: "being apart", aliases: ["pirivu", "பிரிவு"] },
    { word: "vidai", dev: "விடை", meaning: "goodbye / answer", aliases: ["vidai", "விடை"] },
    { word: "thaen", dev: "தேன்", meaning: "honey", aliases: ["thaen", "then", "தேன்"] },
    { word: "kadal", dev: "கடல்", meaning: "sea / ocean", aliases: ["kadal", "கடல்"] },
    { word: "puyal", dev: "புயல்", meaning: "storm", aliases: ["puyal", "புயல்"] },
    { word: "thozhi", dev: "தோழி", meaning: "close friend", aliases: ["thozhi", "thozha", "தோழி", "தோழா"] },
    { word: "vaazhkkai", dev: "வாழ்க்கை", meaning: "life", aliases: ["vaazhkkai", "vazhkai", "வாழ்க்கை"] }
  ];

  // Poetic Malayalam song vocabulary glossary (works offline)
  const MALAYALAM_GLOSSARY_ENTRIES = [
    { word: "pranayam", dev: "പ്രണയം", meaning: "romantic love", aliases: ["pranayam", "pranayini", "പ്രണയം"] },
    { word: "sneham", dev: "സ്നേഹം", meaning: "love / kindness", aliases: ["sneham", "സ്നേഹം"] },
    { word: "hridayam", dev: "ഹൃദയം", meaning: "heart", aliases: ["hridayam", "hridhayam", "ഹൃദയം"] },
    { word: "manassu", dev: "മനസ്സ്", meaning: "mind / heart", aliases: ["manassu", "manassil", "manasu", "മനസ്സ്", "മനസ്സിൽ"] },
    { word: "swapnam", dev: "സ്വപ്നം", meaning: "dream", aliases: ["swapnam", "സ്വപ്നം"] },
    { word: "orma", dev: "ഓർമ്മ", meaning: "memory", aliases: ["orma", "ormakal", "ഓർമ്മ", "ഓർമ്മകൾ"] },
    { word: "mazha", dev: "മഴ", meaning: "rain", aliases: ["mazha", "mazhaye", "മഴ", "മഴയേ"] },
    { word: "nilaavu", dev: "നിലാവ്", meaning: "moonlight", aliases: ["nilaavu", "nilavu", "nilaav", "നിലാവ്"] },
    { word: "mizhi", dev: "മിഴി", meaning: "eyes", aliases: ["mizhi", "mizhikal", "mizhikalil", "മിഴി", "മിഴികൾ"] },
    { word: "kannuneer", dev: "കണ്ണുനീർ", meaning: "tears", aliases: ["kannuneer", "കണ്ണുനീർ"] },
    { word: "chiri", dev: "ചിരി", meaning: "smile", aliases: ["chiri", "chirichu", "chirikkum", "ചിരി"] },
    { word: "poovu", dev: "പൂവ്", meaning: "flower", aliases: ["poovu", "poove", "pookkal", "പൂവ്", "പൂവേ", "പൂക്കൾ"] },
    { word: "kaattu", dev: "കാറ്റ്", meaning: "wind / breeze", aliases: ["kaattu", "kattu", "കാറ്റ്"] },
    { word: "raavu", dev: "രാവ്", meaning: "night", aliases: ["raavu", "ravu", "raathri", "രാവ്", "രാത്രി"] },
    { word: "pakal", dev: "പകൽ", meaning: "daytime", aliases: ["pakal", "പകൽ"] },
    { word: "veyil", dev: "വെയിൽ", meaning: "sunlight", aliases: ["veyil", "വെയിൽ"] },
    { word: "aakasham", dev: "ആകാശം", meaning: "sky", aliases: ["aakasham", "aakaasham", "ആകാശം"] },
    { word: "puzha", dev: "പുഴ", meaning: "river", aliases: ["puzha", "പുഴ"] },
    { word: "kadal", dev: "കടൽ", meaning: "sea / ocean", aliases: ["kadal", "കടൽ"] },
    { word: "vazhi", dev: "വഴി", meaning: "path / road", aliases: ["vazhi", "വഴി"] },
    { word: "paattu", dev: "പാട്ട്", meaning: "song", aliases: ["paattu", "പാട്ട്"] },
    { word: "koottu", dev: "കൂട്ട്", meaning: "company / partner", aliases: ["koottu", "കൂട്ട്"] },
    { word: "thooval", dev: "തൂവൽ", meaning: "feather (soft/gentle)", aliases: ["thooval", "തൂവൽ"] },
    { word: "sakhi", dev: "സഖി", meaning: "friend / loved one", aliases: ["sakhi", "സഖി"] },
    { word: "kanmani", dev: "കണ്മണി", meaning: "apple of my eye / darling", aliases: ["kanmani", "കണ്മണി"] },
    { word: "muthe", dev: "മുത്തേ", meaning: "pearl / sweetheart", aliases: ["muthe", "muthu", "മുത്തേ", "മുത്ത്"] },
    { word: "kaalam", dev: "കാലം", meaning: "time / season", aliases: ["kaalam", "kalam", "കാലം"] },
    { word: "theeram", dev: "തീരം", meaning: "shore / bank", aliases: ["theeram", "തീരം"] }
  ];

  // Poetic Telugu song vocabulary glossary (works offline)
  const TELUGU_GLOSSARY_ENTRIES = [
    { word: "prema", dev: "ప్రేమ", meaning: "love", te: "ప్రేమ", aliases: ["prema", "premaku", "premincha", "ప్రేమ"] },
    { word: "hrudayam", dev: "హృదయం", meaning: "heart", te: "మనసు / గుండె", aliases: ["hrudayam", "hridayam", "హృదయం"] },
    { word: "gunde", dev: "గుండె", meaning: "heart", te: "గుండె", aliases: ["gunde", "gundello", "గుండె", "గుండెల్లో"] },
    { word: "manasu", dev: "మనసు", meaning: "mind / heart", te: "మనసు", aliases: ["manasu", "manase", "మనసు", "మనసే"] },
    { word: "kala", dev: "కల", meaning: "dream", te: "కల", aliases: ["kala", "kalalu", "swapnam", "కల", "కలలు", "స్వప్నం"] },
    { word: "kanulu", dev: "కనులు", meaning: "eyes", te: "కళ్ళు", aliases: ["kanulu", "kallu", "kalle", "kannula", "కనులు", "కళ్ళు", "కళ్ళే"] },
    { word: "vaana", dev: "వాన", meaning: "rain", te: "వర్షం", aliases: ["vaana", "varsham", "వాన", "వర్షం"] },
    { word: "vennela", dev: "వెన్నెల", meaning: "moonlight", te: "చందమామ వెలుగు", aliases: ["vennela", "chandamama", "వెన్నెల"] },
    { word: "raatri", dev: "రాత్రి", meaning: "night", te: "రాత్రి", aliases: ["raatri", "ratri", "రాత్రి"] },
    { word: "navvu", dev: "నవ్వు", meaning: "smile", te: "చిరునవ్వు", aliases: ["navvu", "navvulu", "నవ్వు", "నవ్వులు"] },
    { word: "ooha", dev: "ఊహ", meaning: "thought / imagination", te: "ఆలోచన / ఊహ", aliases: ["ooha", "oohalu", "ఊహ", "ఊహలు"] },
    { word: "pranam", dev: "ప్రాణం", meaning: "life / soul", te: "ప్రాణం", aliases: ["pranam", "praanam", "ప్రాణం"] },
    { word: "cheli", dev: "చెలి", meaning: "beloved / dear girl", te: "ప్రియమైన అమ్మాయి / ప్రేయసి", aliases: ["cheli", "cheliya", "చెలి", "చెలియా"] },
    { word: "bangaram", dev: "బంగారం", meaning: "gold / sweetheart", te: "ప్రియమైన వ్యక్తి", aliases: ["bangaram", "బంగారం"] },
    { word: "nesthama", dev: "నేస్తమా", meaning: "dear friend", te: "ప్రియమైన స్నేహితుడా", aliases: ["nesthama", "నేస్తమా"] },
    { word: "gaali", dev: "గాలి", meaning: "wind / breeze", te: "గాలి", aliases: ["gaali", "gali", "గాలి"] },
    { word: "puvvu", dev: "పువ్వు", meaning: "flower", te: "పువ్వు", aliases: ["puvvu", "puvvulu", "పువ్వు", "పువ్వులు"] },
    { word: "viraham", dev: "విరహం", meaning: "pain of being apart", te: "విడిపోయిన బాధ", aliases: ["viraham", "విరహం"] },
    { word: "gurtu", dev: "గుర్తు", meaning: "memory", te: "జ్ఞాపకం", aliases: ["gurtu", "gurthu", "gurtulu", "గుర్తు", "గుర్తులు"] },
    { word: "lokam", dev: "లోకం", meaning: "world", te: "ప్రపంచం", aliases: ["lokam", "prapancham", "లోకం", "ప్రపంచం"] },
    { word: "kshanam", dev: "క్షణం", meaning: "moment", te: "క్షణం / ఒక నిమిషం", aliases: ["kshanam", "క్షణం"] },
    { word: "andam", dev: "అందం", meaning: "beauty", te: "అందం", aliases: ["andam", "andham", "అందం"] }
  ];

  // Telugu meanings for popular Hindi/Urdu, Tamil, Malayalam & English poetic song words
  const WORD_MEANINGS_TE = {
    // Hindi/Urdu
    ishq: "లోతైన ప్రేమ", mohabbat: "ప్రేమ", pyaar: "ప్రేమ", aashiqui: "గాఢమైన ప్రేమ",
    dil: "గుండె / మనసు", dhadkan: "గుండె చప్పుడు", jaan: "ప్రాణం / ప్రియురాలు", rooh: "ఆత్మ",
    saans: "శ్వాస", jazbaat: "భావాలు", ehsaas: "అనుభూతి", junoon: "పిచ్చి ప్రేమ",
    sukoon: "ప్రశాంతత", chain: "మనశ్శాంతి", chahat: "కోరిక / ప్రేమ", khushi: "సంతోషం",
    yaad: "జ్ఞాపకం / గుర్తు", khwaab: "కల", sapna: "కల", dard: "బాధ",
    zakhm: "గాయం", tanha: "ఒంటరిగా", judai: "విడిపోవడం", alvida: "వీడ్కోలు",
    gham: "బాధ / దుఃఖం", aansu: "కన్నీళ్ళు", intezaar: "ఎదురుచూడటం", wafaa: "నమ్మకం / విశ్వాసం",
    bewafa: "మోసం చేసిన", majboor: "నిస్సహాయంగా", adhoora: "అసంపూర్తిగా", khaali: "ఖాళీగా",
    khamosh: "నిశ్శబ్దంగా", sanam: "ప్రియురాలు / ప్రేమికుడు", mehboob: "నేను ప్రేమించే వ్యక్తి",
    humsafar: "జీవిత భాగస్వామి", humdum: "సన్నిహిత తోడు", yaar: "స్నేహితుడు / ప్రేమికుడు",
    dost: "స్నేహితుడు", maahi: "ప్రియమైనవాడు", ajnabi: "పరిచయం లేని వ్యక్తి",
    nazar: "చూపు", aankhein: "కళ్ళు", naina: "కళ్ళు", chehra: "ముఖం",
    muskaan: "చిరునవ్వు", khubsurat: "అందమైన", baatein: "మాటలు", baat: "మాట / విషయం",
    alfaaz: "పదాలు", awaaz: "గొంతు", chaand: "చందమామ", taara: "నక్షత్రం",
    sitara: "నక్షత్రం", aasmaan: "ఆకాశం", zameen: "భూమి", baarish: "వర్షం",
    saawan: "వానాకాలం", hawa: "గాలి", raat: "రాత్రి", subah: "ఉదయం",
    shaam: "సాయంత్రం", savera: "తెల్లవారుజాము", roshni: "వెలుగు", andhera: "చీకటి",
    sooraj: "సూర్యుడు", dhoop: "ఎండ", samundar: "సముద్రం", dariya: "నది",
    kinaara: "తీరం", toofan: "తుఫాను", phool: "పువ్వు", khushboo: "సువాసన",
    mausam: "వాతావరణం", rang: "రంగు", zindagi: "జీవితం", duniya: "ప్రపంచం",
    safar: "ప్రయాణం", raasta: "దారి", manzil: "గమ్యం", saath: "తోడు / కలిసి",
    lamha: "క్షణం", pal: "క్షణం", waqt: "సమయం", kal: "రేపు / నిన్న",
    aaj: "ఈ రోజు", qismat: "అదృష్టం / రాత", taqdeer: "రాత / తలరాత", naseeb: "అదృష్టం",
    kahaani: "కథ", dastaan: "పెద్ద కథ", saaya: "నీడ", khuda: "దేవుడు",
    rab: "దేవుడు", dua: "ప్రార్థన / దీవెన", ibadat: "భక్తి / ఆరాధన", rehmat: "దయ / దీవెన",
    jannat: "స్వర్గం", noor: "ప్రకాశం / వెలుగు", sajda: "ప్రార్థించడం", mehfil: "సభ / వేడుక",
    nasha: "మత్తు / ఆనందం", sur: "స్వరం / రాగం", dhun: "ట్యూన్ / రాగం", geet: "పాట",
    tere: "నీ / నీ యొక్క", mere: "నా / నా యొక్క", tum: "నువ్వు", hum: "నేను / మనం",
    bina: "లేకుండా", kuch: "కొంచెం / ఏదో", sab: "అన్నీ", sirf: "కేవలం",
    bas: "చాలు / కేవలం", phir: "మళ్ళీ", abhi: "ఇప్పుడే", kabhi: "ఎప్పుడైనా",
    hamesha: "ఎల్లప్పుడూ", kyun: "ఎందుకు", kahan: "ఎక్కడ", naam: "పేరు",
    // Tamil
    kadhal: "ప్రేమ", uyir: "ప్రాణం", anbu: "ప్రేమ / ఆప్యాయత", nenjam: "గుండె",
    idhayam: "గుండె", manam: "మనసు", kanavu: "కల", kangal: "కళ్ళు",
    paarvai: "చూపు", azhagi: "అందమైన అమ్మాయి", mazhai: "వర్షం", nilavu: "చందమామ",
    vaanam: "ఆకాశం", kaatru: "గాలి", iravu: "రాత్రి", poove: "పువ్వు",
    mutham: "ముద్దు", sirippu: "చిరునవ్వు", aasai: "కోరిక", thanimai: "ఒంటరితనం",
    pirivu: "విడిపోవడం", vidai: "వీడ్కోలు", thaen: "తేనె", kadal: "సముద్రం",
    puyal: "తుఫాను", thozhi: "స్నేహితురాలు", vaazhkkai: "జీవితం",
    // Malayalam
    pranayam: "ప్రేమ", sneham: "ప్రేమ / ఆప్యాయత", hridayam: "గుండె", manassu: "మనసు",
    swapnam: "కల", orma: "జ్ఞాపకం", mazha: "వర్షం", nilaavu: "వెన్నెల",
    mizhi: "కళ్ళు", kannuneer: "కన్నీళ్ళు", chiri: "చిరునవ్వు", poovu: "పువ్వు",
    kaattu: "గాలి", raavu: "రాత్రి", pakal: "పగలు", veyil: "ఎండ",
    aakasham: "ఆకాశం", puzha: "నది", vazhi: "దారి", paattu: "పాట",
    koottu: "తోడు", thooval: "ఈక", sakhi: "స్నేహితురాలు / ప్రేయసి", kanmani: "కనుపాప",
    muthe: "ముత్యం / బంగారం", kaalam: "సమయం", theeram: "తీరం",
    // English
    nostalgia: "గత జ్ఞాపకాలపై తీపి బాధ", bittersweet: "ఆనందం, బాధ రెండూ కలిసిన",
    silhouette: "చీకటి నీడ", euphoria: "అమితమైన ఆనందం", "deja vu": "ఇంతకుముందే జరిగినట్టు అనిపించడం",
    mirage: "భ్రమ / మాయ", reckless: "జాగ్రత్త లేకుండా", numb: "భావాలు లేకుండా",
    shatter: "ముక్కలైపోవడం", fragile: "త్వరగా విరిగిపోయే", haunting: "మర్చిపోలేని",
    fading: "మెల్లగా మాయమవుతున్న", butterflies: "ప్రేమలోని ఉత్సాహం", "falling apart": "మనసు విరిగిపోవడం",
    "let go": "వదిలేసి ముందుకు సాగడం", "hold on": "వదలకుండా పట్టుకోవడం",
    "chasing shadows": "అందని వాటి వెంట పడటం", runaway: "దూరంగా వెళ్లిపోవడం",
    echo: "మనసులో మళ్ళీ మళ్ళీ వినిపించడం", drowning: "భావాలలో మునిగిపోవడం",
    solitude: "ఒంటరి ప్రశాంతత", gravity: "బలమైన ఆకర్షణ", paradise: "స్వర్గం",
    toxic: "హానికరమైన సంబంధం", hollow: "లోపల ఖాళీగా", scar: "పాత బాధ గుర్తు",
    anchor: "ఆధారం", horizon: "భవిష్యత్తు / ఆశ", heartbeat: "గుండె చప్పుడు",
    midnight: "అర్ధరాత్రి"
  };

  function localizeMatches(matches, uiLang) {
    if (uiLang !== "te") return matches;
    return matches.map((m) => ({
      ...m,
      meaning: m.te || WORD_MEANINGS_TE[m.word] || m.meaning
    }));
  }

  function buildLookupMap(entries) {
    const map = new Map();
    for (const entry of entries) {
      for (const alias of entry.aliases) {
        map.set(alias.toLowerCase(), entry);
      }
    }
    return map;
  }

  const TELUGU_MAP = buildLookupMap(TELUGU_GLOSSARY_ENTRIES);
  const TAMIL_MAP = buildLookupMap(TAMIL_GLOSSARY_ENTRIES);
  const MALAYALAM_MAP = buildLookupMap(MALAYALAM_GLOSSARY_ENTRIES);

  function findFromMap(map, line, maxItems = 4, uiLang = "en") {
    if (!line || typeof line !== "string") return [];
    const tokens = line
      .toLowerCase()
      .replace(/[.,!?;:"'()\[\]{}\-—–_/\\|]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const seen = new Set();
    const matches = [];
    for (const tok of tokens) {
      const entry = map.get(tok);
      if (entry && !seen.has(entry.word)) {
        seen.add(entry.word);
        matches.push({ word: entry.word, dev: entry.dev, meaning: entry.meaning, te: entry.te });
        if (matches.length >= maxItems) break;
      }
    }
    return localizeMatches(matches, uiLang);
  }

  function findTeluguGlossaryMatches(line, maxItems = 4, uiLang = "en") {
    return findFromMap(TELUGU_MAP, line, maxItems, uiLang);
  }

  function findTamilGlossaryMatches(line, maxItems = 4, uiLang = "en") {
    return findFromMap(TAMIL_MAP, line, maxItems, uiLang);
  }

  function findMalayalamGlossaryMatches(line, maxItems = 4, uiLang = "en") {
    return findFromMap(MALAYALAM_MAP, line, maxItems, uiLang);
  }

  const exported = {
    GLOSSARY_ENTRIES,
    EN_GLOSSARY_ENTRIES,
    TELUGU_GLOSSARY_ENTRIES,
    TAMIL_GLOSSARY_ENTRIES,
    MALAYALAM_GLOSSARY_ENTRIES,
    WORD_MEANINGS_TE,
    localizeMatches,
    findGlossaryMatches,
    findEnglishGlossaryMatches,
    findTeluguGlossaryMatches,
    findTamilGlossaryMatches,
    findMalayalamGlossaryMatches
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  globalScope.SurGlossary = exported;
})(typeof self !== "undefined" ? self : globalThis);
