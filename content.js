// SurMeaning Content Script — Runs on Spotify Web Player, YouTube & YouTube Music
(function () {
  if (window.__SUR_MEANING_INITIALIZED__) return;
  window.__SUR_MEANING_INITIALIZED__ = true;

  const HOST = location.hostname;
  const SITE = HOST.includes("spotify.com")
    ? "spotify"
    : HOST.includes("music.youtube.com")
      ? "ytmusic"
      : "youtube";

  const state = {
    settings: {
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
    },
    expanded: false,
    visible: true,
    activeTab: "live", // live | full | settings
    searchOpen: false,
    currentTrackKey: "",
    detectedTrack: null, // { title, artist, rawTitle, rawArtist, duration }
    songData: null, // result from background GET_SONG_MEANING
    loading: false,
    errorMsg: "",
    activeLineIdx: -1,
    // Smooth clock interpolation for Spotify DOM timestamp
    spotifyClock: {
      lastDomSec: 0,
      lastTickMs: 0,
      isPlaying: false
    },
    plainOffsetIdx: 0,
    lastPlainAutoIdx: -1,
    songOffsets: {},
    currentOffset: 0
  };

  let shadow = null;
  let hostEl = null;
  let els = {};
  let toastTimer = null;
  let lastAutoFetchTime = 0;

  // ---------- UTILITY HELPERS ----------

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function parseMMSS(text) {
    if (!text) return null;
    const clean = text.trim().replace(/^[−-]/, "");
    const parts = clean.split(":").map((p) => parseInt(p, 10));
    if (parts.some((n) => isNaN(n))) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2200);
  }

  // ---------- PLATFORM TRACK & PLAYBACK DETECTION ----------

  function detectSpotifyTrack() {
    const titleEl =
      document.querySelector('[data-testid="context-item-info-title"] a') ||
      document.querySelector('[data-testid="context-item-info-title"]') ||
      document.querySelector('[data-testid="now-playing-widget"] a[href*="/track/"]');

    const artistLinks = [...document.querySelectorAll('[data-testid="context-item-info-subtitles"] a')];
    const artistEl = document.querySelector('[data-testid="context-item-info-subtitles"]');

    let rawTitle = titleEl?.textContent?.trim() || "";
    let rawArtist = artistLinks.length
      ? artistLinks.map((a) => a.textContent.trim()).filter(Boolean).join(", ")
      : artistEl?.textContent?.trim() || "";

    // Fallback: MediaSession metadata
    if (!rawTitle && navigator.mediaSession?.metadata?.title) {
      rawTitle = navigator.mediaSession.metadata.title;
      rawArtist = rawArtist || navigator.mediaSession.metadata.artist || "";
    }

    // Fallback: document.title when Spotify puts "Song • Artist"
    if (!rawTitle && document.title && document.title.includes("•")) {
      const [t, a] = document.title.split("•");
      if (t && !/spotify/i.test(t)) {
        rawTitle = t.trim();
        rawArtist = rawArtist || (a || "").trim();
      }
    }

    if (!rawTitle) return null;

    // Playback position & duration
    const posEl = document.querySelector('[data-testid="playback-position"]');
    const durEl = document.querySelector('[data-testid="playback-duration"]');
    const posSec = parseMMSS(posEl?.textContent);
    const durRaw = durEl?.textContent?.trim() || "";
    const durParsed = parseMMSS(durRaw);

    let duration = 0;
    if (durParsed !== null) {
      // If Spotify displays remaining time with leading minus
      if (/^[−-]/.test(durRaw) && posSec !== null) {
        duration = posSec + durParsed;
      } else {
        duration = durParsed;
      }
    }

    // Detect play/pause via control button aria-label (with DOM tick fallback)
    const playBtn = document.querySelector('[data-testid="control-button-playpause"]');
    const aria = (playBtn?.getAttribute("aria-label") || "").toLowerCase();
    let isPlaying = aria.includes("pause");

    if (posSec !== null) {
      const now = performance.now();
      const advanced = posSec > state.spotifyClock.lastDomSec && now - state.spotifyClock.lastTickMs < 4000;
      if (!aria && advanced) isPlaying = true;
      if (posSec !== state.spotifyClock.lastDomSec || Math.abs(now - state.spotifyClock.lastTickMs) > 2500) {
        state.spotifyClock.lastDomSec = posSec;
        state.spotifyClock.lastTickMs = now;
      }
      state.spotifyClock.isPlaying = isPlaying;
    } else {
      state.spotifyClock.isPlaying = isPlaying;
    }

    const parsed = SurUtils.parseSongQuery(rawTitle, rawArtist, "spotify");
    return { ...parsed, duration, isPlaying };
  }

  function detectYouTubeMusicTrack() {
    const titleEl = document.querySelector("ytmusic-player-bar .title");
    const bylineEl = document.querySelector("ytmusic-player-bar .byline");
    let rawTitle = titleEl?.textContent?.trim() || "";
    let rawArtist = "";

    if (bylineEl) {
      const firstLink = bylineEl.querySelector("a");
      rawArtist = firstLink
        ? firstLink.textContent.trim()
        : bylineEl.textContent.split("•")[0].trim();
    }

    if (!rawTitle && navigator.mediaSession?.metadata?.title) {
      rawTitle = navigator.mediaSession.metadata.title;
      rawArtist = rawArtist || navigator.mediaSession.metadata.artist || "";
    }

    if (!rawTitle) return null;

    const video = document.querySelector("video");
    const duration = video && isFinite(video.duration) ? video.duration : 0;
    const isPlaying = Boolean(video && !video.paused);
    const parsed = SurUtils.parseSongQuery(rawTitle, rawArtist, "spotify");
    return { ...parsed, duration, isPlaying };
  }

  function detectYouTubeTrack() {
    if (!location.pathname.startsWith("/watch")) return null;

    // Skip overriding song while an ad is actively playing
    const moviePlayer = document.querySelector("#movie_player");
    if (moviePlayer && moviePlayer.classList.contains("ad-showing")) {
      return state.detectedTrack;
    }

    const titleEl =
      document.querySelector("h1.ytd-watch-metadata yt-formatted-string") ||
      document.querySelector("h1.title yt-formatted-string");
    const channelEl =
      document.querySelector("ytd-watch-metadata ytd-channel-name a") ||
      document.querySelector("#owner #channel-name a");

    let rawTitle = titleEl?.textContent?.trim() || "";
    let rawArtist = channelEl?.textContent?.trim() || "";

    if (!rawTitle && document.title) {
      rawTitle = document.title.replace(/\s*-\s*YouTube$/i, "").replace(/^\(\d+\)\s*/, "").trim();
    }

    if (!rawTitle) return null;

    const video = document.querySelector("video.html5-main-video") || document.querySelector("video");
    const duration = video && isFinite(video.duration) ? video.duration : 0;
    const isPlaying = Boolean(video && !video.paused);

    const parsed = SurUtils.parseSongQuery(rawTitle, rawArtist, "youtube");
    return { ...parsed, duration, isPlaying };
  }

  function detectCurrentTrack() {
    if (SITE === "spotify") return detectSpotifyTrack();
    if (SITE === "ytmusic") return detectYouTubeMusicTrack();
    return detectYouTubeTrack();
  }

  function getCurrentPlaybackTime() {
    if (SITE === "spotify") {
      if (state.spotifyClock.isPlaying) {
        const elapsed = (performance.now() - state.spotifyClock.lastTickMs) / 1000;
        return state.spotifyClock.lastDomSec + Math.min(elapsed, 1.5);
      }
      return state.spotifyClock.lastDomSec;
    }
    const video =
      document.querySelector("video.html5-main-video") || document.querySelector("video");
    return video && isFinite(video.currentTime) ? video.currentTime : 0;
  }

  function seekToTime(timeSec) {
    if (typeof timeSec !== "number" || !isFinite(timeSec)) return;
    if (SITE === "spotify") {
      showToast("Use Spotify's progress bar to jump to " + SurUtils.formatTime(timeSec));
      return;
    }
    const video =
      document.querySelector("video.html5-main-video") || document.querySelector("video");
    if (video) {
      video.currentTime = Math.max(0, timeSec);
      showToast("Jumped to " + SurUtils.formatTime(timeSec));
    }
  }

  // ---------- BUILD OVERLAY UI (SHADOW DOM) ----------

  function buildUI() {
    hostEl = document.createElement("div");
    hostEl.id = "sur-meaning-root";
    shadow = hostEl.attachShadow({ mode: "open" });

    const styleLink = document.createElement("link");
    styleLink.rel = "stylesheet";
    styleLink.href = chrome.runtime.getURL("overlay.css");
    shadow.appendChild(styleLink);

    const wrap = document.createElement("div");
    wrap.className = "sur-wrap sur-size-md";
    wrap.innerHTML = `
      <div class="sur-pill" id="sur-pill" title="Open SurMeaning Hindi Lyrics">
        <span class="sur-pill-dot" id="sur-pill-dot"></span>
        <span class="sur-pill-text" id="sur-pill-text">SurMeaning • Lyrics</span>
      </div>

      <div class="sur-panel sur-hidden" id="sur-panel">
        <div class="sur-header" id="sur-drag-handle">
          <div class="sur-logo">सुर</div>
          <div class="sur-track-info">
            <div class="sur-track-title" id="sur-track-title">Waiting for song...</div>
            <div class="sur-track-meta">
              <span id="sur-track-artist">Play a Hindi song on ${SITE === "spotify" ? "Spotify" : "YouTube"}</span>
              <span class="sur-badge synced sur-hidden" id="sur-mode-badge">Synced</span>
              <span class="sur-badge ai sur-hidden" id="sur-ai-badge">AI</span>
            </div>
          </div>
          <div class="sur-header-actions">
            <button class="sur-icon-btn" id="sur-btn-search" title="Search or fix song">🔍</button>
            <button class="sur-icon-btn" id="sur-btn-refresh" title="Refresh meaning">↻</button>
            <button class="sur-icon-btn" id="sur-btn-collapse" title="Minimize">─</button>
          </div>
        </div>

        <div class="sur-search-box sur-hidden" id="sur-search-box">
          <div class="sur-search-row">
            <input class="sur-input" id="sur-search-input" type="text" placeholder="Song name or artist (e.g. Kesariya Arijit)..." />
            <button class="sur-btn" id="sur-search-go">Find</button>
          </div>
          <div class="sur-search-results" id="sur-search-results"></div>
        </div>

        <div class="sur-tabs">
          <button class="sur-tab active" data-tab="live">Live Meaning</button>
          <button class="sur-tab" data-tab="full">Full Song</button>
          <button class="sur-tab" data-tab="settings">Settings</button>
        </div>

        <div class="sur-lang-bar" id="sur-lang-bar">
          <span class="sur-lang-bar-label">Meaning:</span>
          <div class="sur-lang-pills">
            <button class="sur-lang-pill active" id="sur-pill-en" type="button">English</button>
            <button class="sur-lang-pill" id="sur-pill-te" type="button">తెలుగు</button>
          </div>
        </div>

        <div class="sur-body" id="sur-body"></div>

        <div class="sur-footer" id="sur-footer">
          <div class="sur-sync-group">
            <span>Sync</span>
            <button class="sur-sync-btn" id="sur-sync-minus5" title="Lyrics 5s later">−5s</button>
            <button class="sur-sync-btn" id="sur-sync-minus" title="Lyrics 0.5s later">−0.5</button>
            <span class="sur-sync-val" id="sur-sync-val" title="Click to reset sync to 0.0s" style="cursor:pointer;">0.0s</span>
            <button class="sur-sync-btn" id="sur-sync-plus" title="Lyrics 0.5s earlier">+0.5</button>
            <button class="sur-sync-btn" id="sur-sync-plus5" title="Lyrics 5s earlier">+5s</button>
          </div>
          <span id="sur-clock-label">0:00</span>
        </div>

        <div class="sur-toast" id="sur-toast"></div>
      </div>
    `;

    shadow.appendChild(wrap);
    document.documentElement.appendChild(hostEl);

    els = {
      wrap,
      pill: shadow.getElementById("sur-pill"),
      pillDot: shadow.getElementById("sur-pill-dot"),
      pillText: shadow.getElementById("sur-pill-text"),
      panel: shadow.getElementById("sur-panel"),
      dragHandle: shadow.getElementById("sur-drag-handle"),
      trackTitle: shadow.getElementById("sur-track-title"),
      trackArtist: shadow.getElementById("sur-track-artist"),
      modeBadge: shadow.getElementById("sur-mode-badge"),
      aiBadge: shadow.getElementById("sur-ai-badge"),
      btnSearch: shadow.getElementById("sur-btn-search"),
      btnRefresh: shadow.getElementById("sur-btn-refresh"),
      btnCollapse: shadow.getElementById("sur-btn-collapse"),
      searchBox: shadow.getElementById("sur-search-box"),
      searchInput: shadow.getElementById("sur-search-input"),
      searchGo: shadow.getElementById("sur-search-go"),
      searchResults: shadow.getElementById("sur-search-results"),
      tabs: [...shadow.querySelectorAll(".sur-tab")],
      langPillEn: shadow.getElementById("sur-pill-en"),
      langPillTe: shadow.getElementById("sur-pill-te"),
      body: shadow.getElementById("sur-body"),
      footer: shadow.getElementById("sur-footer"),
      syncMinus5: shadow.getElementById("sur-sync-minus5"),
      syncMinus: shadow.getElementById("sur-sync-minus"),
      syncPlus: shadow.getElementById("sur-sync-plus"),
      syncPlus5: shadow.getElementById("sur-sync-plus5"),
      syncVal: shadow.getElementById("sur-sync-val"),
      clockLabel: shadow.getElementById("sur-clock-label"),
      toast: shadow.getElementById("sur-toast")
    };

    bindEvents();
    restorePosition();
  }

  function bindEvents() {
    els.pill.addEventListener("click", (e) => {
      if (e.target.dataset.dragged) return;
      state.expanded = true;
      renderShell();
      renderBody();
    });

    els.btnCollapse.addEventListener("click", () => {
      state.expanded = false;
      renderShell();
    });

    els.btnSearch.addEventListener("click", () => {
      state.searchOpen = !state.searchOpen;
      els.searchBox.classList.toggle("sur-hidden", !state.searchOpen);
      if (state.searchOpen) {
        els.searchInput.value = state.detectedTrack
          ? `${state.detectedTrack.title} ${state.detectedTrack.artist}`.trim()
          : "";
        els.searchInput.focus();
      }
    });

    els.btnRefresh.addEventListener("click", () => {
      if (state.detectedTrack) {
        fetchSongMeaning(state.detectedTrack, true);
        showToast("Refreshing lyrics & meaning...");
      }
    });

    els.searchGo.addEventListener("click", runManualSearch);
    els.searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") runManualSearch();
    });

    els.tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.dataset.tab;
        els.tabs.forEach((t) => t.classList.toggle("active", t === btn));
        renderBody();
      });
    });

    if (els.langPillEn) {
      els.langPillEn.addEventListener("click", () => switchMeaningLanguage("en"));
    }
    if (els.langPillTe) {
      els.langPillTe.addEventListener("click", () => switchMeaningLanguage("te"));
    }

    els.syncMinus5.addEventListener("click", () => updateSyncOffset(-5));
    els.syncMinus.addEventListener("click", () => updateSyncOffset(-0.5));
    els.syncPlus.addEventListener("click", () => updateSyncOffset(0.5));
    els.syncPlus5.addEventListener("click", () => updateSyncOffset(5));
    els.syncVal.addEventListener("click", () => setSyncOffset(0));

    // Dragging support for panel header & pill
    makeDraggable(els.dragHandle);
    makeDraggable(els.pill, true);
  }

  async function switchMeaningLanguage(mode) {
    const isTe = mode === "te";
    const nextTarget = isTe ? "te" : "en";
    const nextEnTarget = isTe ? "te" : "en_explain";

    if (
      state.settings.targetLang === nextTarget &&
      state.settings.englishTargetLang === nextEnTarget &&
      state.songData?.targetLang === nextTarget
    ) {
      return;
    }

    state.settings.targetLang = nextTarget;
    state.settings.englishTargetLang = nextEnTarget;
    updateLangBarUI();

    await chrome.runtime.sendMessage({
      type: "SAVE_SETTINGS",
      settings: { targetLang: nextTarget, englishTargetLang: nextEnTarget }
    });

    if (state.detectedTrack) {
      showToast(isTe ? "తెలుగు అర్థాలు చూపిస్తున్నాము..." : "Switching to English meaning...");
      fetchSongMeaning(state.detectedTrack, false);
    } else if (state.activeTab === "settings") {
      renderSettingsTab();
    }
  }

  function updateLangBarUI() {
    const isTe = state.settings.targetLang === "te";
    if (els.langPillEn) els.langPillEn.classList.toggle("active", !isTe);
    if (els.langPillTe) els.langPillTe.classList.toggle("active", isTe);
  }

  function makeDraggable(handle, isPill = false) {
    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0;
    let startRight = 20, startBottom = 92;

    handle.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") && !isPill) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      const rect = els.wrap.getBoundingClientRect();
      startRight = window.innerWidth - rect.right;
      startBottom = window.innerHeight - rect.bottom;
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      if (!moved) return;

      const newRight = Math.max(8, Math.min(window.innerWidth - 100, startRight - dx));
      const newBottom = Math.max(8, Math.min(window.innerHeight - 60, startBottom - dy));
      els.wrap.style.right = `${newRight}px`;
      els.wrap.style.bottom = `${newBottom}px`;
    });

    handle.addEventListener("pointerup", () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        if (isPill) {
          els.pill.dataset.dragged = "1";
          setTimeout(() => delete els.pill.dataset.dragged, 80);
        }
        chrome.storage.local.set({
          sur_pos: {
            right: parseInt(els.wrap.style.right, 10) || 20,
            bottom: parseInt(els.wrap.style.bottom, 10) || 92
          }
        });
      }
    });
  }

  async function restorePosition() {
    try {
      const data = await chrome.storage.local.get("sur_pos");
      if (data.sur_pos) {
        const right = Math.max(8, Math.min(window.innerWidth - 100, data.sur_pos.right));
        const bottom = Math.max(8, Math.min(window.innerHeight - 60, data.sur_pos.bottom));
        els.wrap.style.right = `${right}px`;
        els.wrap.style.bottom = `${bottom}px`;
      }
    } catch (_) {}
  }

  function setSyncOffset(value) {
    const next = Math.round(value * 10) / 10;
    state.currentOffset = next;
    if (state.currentTrackKey) {
      if (next === 0) {
        delete state.songOffsets[state.currentTrackKey];
      } else {
        state.songOffsets[state.currentTrackKey] = next;
      }
      chrome.storage.local.set({ sur_song_offsets: state.songOffsets }).catch(() => {});
    }
    if (els.syncVal) {
      els.syncVal.textContent = `${next >= 0 ? "+" : ""}${next.toFixed(1)}s`;
    }
    updateActiveLine(true);
    showToast(next === 0 ? "Sync reset to 0.0s" : `Sync set to ${next > 0 ? "+" : ""}${next.toFixed(1)}s for this song`);
  }

  function updateSyncOffset(delta) {
    setSyncOffset((state.currentOffset || 0) + delta);
  }

  // ---------- SEARCH & FETCHING ----------

  async function runManualSearch() {
    const query = els.searchInput.value.trim();
    if (!query) return;
    els.searchResults.innerHTML = `<div class="sur-hint" style="text-align:center;padding:8px;">Searching lyrics...</div>`;

    try {
      const res = await chrome.runtime.sendMessage({ type: "SEARCH_SONGS", query });
      if (!res?.ok || !res.items?.length) {
        els.searchResults.innerHTML = `<div class="sur-hint" style="text-align:center;padding:8px;">No matches found. Try a shorter song name.</div>`;
        return;
      }

      els.searchResults.innerHTML = res.items
        .map(
          (item, i) => `
        <button class="sur-search-item" data-idx="${i}">
          <div style="min-width:0;">
            <div class="sur-search-item-title">${escapeHtml(item.trackName)}</div>
            <div class="sur-search-item-sub">${escapeHtml(item.artistName || "Unknown")} ${item.duration ? "• " + SurUtils.formatTime(item.duration) : ""}</div>
          </div>
          <span class="sur-badge ${item.isSynced ? "synced" : "plain"}">${item.isSynced ? "Synced" : "Text"}</span>
        </button>
      `
        )
        .join("");

      els.searchResults.querySelectorAll(".sur-search-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          const picked = res.items[Number(btn.dataset.idx)];
          state.searchOpen = false;
          els.searchBox.classList.add("sur-hidden");
          fetchSongMeaning({
            title: picked.trackName,
            artist: picked.artistName,
            duration: picked.duration
          }, false);
        });
      });
    } catch (err) {
      const msg = String(err?.message || err || "");
      const stale = !chrome.runtime?.id || /context invalidated|receiving end does not exist/i.test(msg);
      els.searchResults.innerHTML = stale
        ? `<div class="sur-hint" style="color:#fde68a;text-align:center;">Extension was updated — press <b>F5</b> to refresh this tab!</div>`
        : `<div class="sur-hint" style="color:#fda4af;text-align:center;">Search failed. Check connection.</div>`;
    }
  }

  async function fetchSongMeaning(track, forceRefresh = false) {
    if (!track || !track.title) return;

    state.loading = true;
    state.errorMsg = "";
    state.songData = null;
    state.activeLineIdx = -1;
    state.plainOffsetIdx = 0;
    state.lastPlainAutoIdx = -1;
    renderHeader();
    renderBody();

    try {
      const res = await chrome.runtime.sendMessage({
        type: "GET_SONG_MEANING",
        payload: {
          title: track.title,
          artist: track.artist || "",
          duration: track.duration || 0,
          forceRefresh
        }
      });

      // Ignore stale response if user switched songs already
      if (
        !forceRefresh &&
        state.detectedTrack &&
        track.title !== state.detectedTrack.title &&
        !state.searchOpen
      ) {
        // Still allow manual search picks
      }

      if (res?.ok) {
        state.songData = res;
        state.errorMsg = "";
        updateActiveLine(true);
      } else {
        state.songData = null;
        state.errorMsg = res?.message || "Lyrics not found for this track.";
      }
    } catch (err) {
      state.songData = null;
      const msg = String(err?.message || err || "");
      const stale = !chrome.runtime?.id || /context invalidated|receiving end does not exist/i.test(msg);
      state.errorMsg = stale
        ? "Extension was updated — press F5 (Refresh) on this tab to load the new version."
        : "Could not reach lyrics service. Click ↻ to retry.";
    } finally {
      state.loading = false;
      renderHeader();
      renderBody();
    }
  }

  // ---------- RENDERING ----------

  function renderShell() {
    if (!hostEl) return;
    if (!state.settings.enabled || !state.visible || (SITE === "youtube" && !location.pathname.startsWith("/watch"))) {
      hostEl.style.display = "none";
      return;
    }
    hostEl.style.display = "block";
    els.wrap.className = `sur-wrap sur-size-${state.settings.fontSize || "md"}`;
    els.pill.classList.toggle("sur-hidden", state.expanded);
    els.panel.classList.toggle("sur-hidden", !state.expanded);
    els.syncVal.textContent = `${(state.currentOffset || 0) >= 0 ? "+" : ""}${(state.currentOffset || 0).toFixed(1)}s`;
    updateLangBarUI();
    renderHeader();
  }

  function renderHeader() {
    if (!els.trackTitle) return;

    const track = state.songData || state.detectedTrack;
    if (track) {
      const title = track.trackName || track.title;
      const artist = track.artistName || track.artist || "";
      els.trackTitle.textContent = title;
      els.trackArtist.textContent = artist || (SITE === "spotify" ? "Spotify" : "YouTube");
      els.pillText.textContent = state.songData?.lines?.[state.activeLineIdx]?.meaning
        ? state.songData.lines[state.activeLineIdx].meaning.slice(0, 34) + (state.songData.lines[state.activeLineIdx].meaning.length > 34 ? "…" : "")
        : `${title} • Meaning`;
      els.pillDot.classList.toggle("pulse", Boolean(state.detectedTrack?.isPlaying));
    } else {
      els.trackTitle.textContent = "Waiting for song...";
      els.trackArtist.textContent = `Play a song on ${SITE === "spotify" ? "Spotify" : "YouTube"}`;
      els.pillText.textContent = "SurMeaning • Lyrics";
      els.pillDot.classList.remove("pulse");
    }

    if (state.songData) {
      els.modeBadge.classList.remove("sur-hidden");
      els.modeBadge.className = `sur-badge ${state.songData.isSynced ? "synced" : "plain"}`;
      els.modeBadge.textContent = state.songData.isSynced ? "Synced" : "Text";
      els.aiBadge.classList.toggle("sur-hidden", state.songData.translationProvider !== "gemini");
    } else {
      els.modeBadge.classList.add("sur-hidden");
      els.aiBadge.classList.add("sur-hidden");
    }
  }

  function renderBody() {
    if (!els.body) return;

    if (state.activeTab === "settings") {
      renderSettingsTab();
      return;
    }

    if (state.loading) {
      const targetHint = state.settings.targetLang === "te" ? "తెలుగు అర్థం సిద్ధం చేస్తున్నాము..." : "Translating lyrics fast...";
      els.body.innerHTML = `
        <div class="sur-skeleton-wrap">
          <div class="sur-shimmer" style="width:52%;height:9px;opacity:0.65;"></div>
          <div class="sur-skeleton-card">
            <div class="sur-shimmer" style="width:82%;height:15px;"></div>
            <div class="sur-shimmer" style="width:58%;height:11px;opacity:0.7;"></div>
            <div class="sur-divider" style="margin:6px auto;opacity:0.45;"></div>
            <div class="sur-shimmer" style="width:74%;height:14px;"></div>
          </div>
          <div class="sur-state-desc" style="font-size:11px;color:#cbd5e1;">${targetHint}</div>
        </div>
      `;
      return;
    }

    if (!state.detectedTrack && !state.songData) {
      els.body.innerHTML = `
        <div class="sur-state">
          <div style="font-size:28px;">🎵</div>
          <div class="sur-state-title">Ready for Songs</div>
          <div class="sur-state-desc">Play any Hindi, Telugu, Tamil, Malayalam, or English song on ${SITE === "spotify" ? "Spotify Web Player" : "YouTube"} and live lyrics + simple meanings will appear here automatically.</div>
        </div>
      `;
      return;
    }

    if (state.errorMsg || !state.songData) {
      els.body.innerHTML = `
        <div class="sur-state">
          <div style="font-size:26px;">🔎</div>
          <div class="sur-state-title">Couldn't match this song</div>
          <div class="sur-state-desc">${escapeHtml(state.errorMsg || "Try searching manually with just the song name.")}</div>
          <button class="sur-btn" id="sur-open-search-cta">Search Song Manually</button>
        </div>
      `;
      const cta = els.body.querySelector("#sur-open-search-cta");
      if (cta) {
        cta.addEventListener("click", () => {
          state.searchOpen = true;
          els.searchBox.classList.remove("sur-hidden");
          els.searchInput.value = state.detectedTrack?.title || "";
          els.searchInput.focus();
        });
      }
      return;
    }

    if (state.activeTab === "live") {
      renderLiveTab();
    } else {
      renderFullTab();
    }
  }

  function renderLiveTab() {
    const data = state.songData;
    const lines = data.lines || [];
    const isPlaying = Boolean(state.detectedTrack?.isPlaying);

    if (!lines.length) {
      els.body.innerHTML = `<div class="sur-state"><div class="sur-state-title">No lyrics available</div></div>`;
      return;
    }

    // For unsynced lyrics, show a clean single active line card (NOT the entire song!)
    // with estimated auto-follow + manual Prev/Next controls.
    let idx = 0;
    if (data.isSynced) {
      idx = state.activeLineIdx >= 0 ? state.activeLineIdx : 0;
    } else {
      idx = Math.max(0, Math.min(lines.length - 1, state.plainOffsetIdx || 0));
    }

    const prev = idx > 0 ? lines[idx - 1] : null;
    const curr = lines[idx];
    const next = idx < lines.length - 1 ? lines[idx + 1] : null;

    if (!curr) {
      els.body.innerHTML = `<div class="sur-state"><div class="sur-state-title">Instrumental / Intro</div></div>`;
      return;
    }

    const isEnglishSong = data.songLang === "en";
    const isTeluguMode = data.targetLang === "te";
    const uiLang = isTeluguMode ? "te" : "en";
    const isEnglishExplainOnly = Boolean(data.englishExplainMode);
    const showRoman = state.settings.showTransliteration && curr.roman && curr.roman.toLowerCase() !== curr.text.toLowerCase();
    const showLyricTe =
      isTeluguMode &&
      curr.lyricTe &&
      curr.lyricTe.trim() !== curr.text.trim();
    const glossaryMatches = (() => {
      if (!state.settings.showGlossary || !window.SurGlossary) return [];
      if (isEnglishSong && SurGlossary.findEnglishGlossaryMatches) {
        return SurGlossary.findEnglishGlossaryMatches(curr.text, 4, uiLang);
      }
      if (data.songLang === "te" && SurGlossary.findTeluguGlossaryMatches) {
        return SurGlossary.findTeluguGlossaryMatches(`${curr.text} ${curr.roman || ""}`, 4, uiLang);
      }
      if (data.songLang === "ta" && SurGlossary.findTamilGlossaryMatches) {
        return SurGlossary.findTamilGlossaryMatches(`${curr.text} ${curr.roman || ""}`, 4, uiLang);
      }
      if (data.songLang === "ml" && SurGlossary.findMalayalamGlossaryMatches) {
        return SurGlossary.findMalayalamGlossaryMatches(`${curr.text} ${curr.roman || ""}`, 4, uiLang);
      }
      return SurGlossary.findGlossaryMatches(`${curr.text} ${curr.roman || ""}`, 4, uiLang);
    })();

    // Smart intro/duration mismatch detector (e.g. YouTube music video has 22s intro before song starts)
    let alignBannerHtml = "";
    const playerDur = state.detectedTrack?.duration || 0;
    const lyricDur = data.duration || 0;
    const durDiff = Math.round(playerDur - lyricDur);
    if (
      data.isSynced &&
      playerDur > 40 &&
      lyricDur > 40 &&
      Math.abs(durDiff) >= 6 &&
      Math.abs(durDiff) <= 90 &&
      Math.abs(state.currentOffset || 0) < 1
    ) {
      const suggested = -durDiff;
      const label =
        durDiff > 0
          ? `Lyrics ~${durDiff}s early? Align (${suggested}s)`
          : `Lyrics ~${Math.abs(durDiff)}s late? Align (+${suggested}s)`;
      alignBannerHtml = `<button class="sur-sync-btn" id="sur-auto-align" style="align-self:center;border-color:rgba(251,191,36,0.5);color:#fde68a;background:rgba(251,191,36,0.14);">⚡ ${label}</button>`;
    }

    let statusPill = "";
    if (!isPlaying) {
      statusPill = `<div class="sur-status-pill paused">⏸ Paused — Press play to follow live</div>`;
    } else if (!data.isSynced) {
      statusPill = `<div class="sur-status-pill">Auto-scroll estimate • Use ‹ › to adjust</div>`;
    } else if (state.activeLineIdx === -1) {
      statusPill = `<div class="sur-status-pill">🎵 Intro — Coming up next</div>`;
    }

    const plainControlsHtml = !data.isSynced
      ? `<div class="sur-plain-nav">
           <button class="sur-sync-btn" id="sur-plain-prev" ${idx <= 0 ? "disabled" : ""}>‹ Prev line</button>
           <span class="sur-plain-count">${idx + 1} / ${lines.length}</span>
           <button class="sur-sync-btn" id="sur-plain-next" ${idx >= lines.length - 1 ? "disabled" : ""}>Next line ›</button>
           <button class="sur-sync-btn" id="sur-plain-full" title="View all lyrics">Full Song</button>
         </div>`
      : "";

    const isSargamLine = (text) => {
      if (!text) return false;
      const t = text.toLowerCase();
      // Matches Indian classical notes like "सा-रे-प-नि, प-ग" or "sa-re-ga-ma-pa"
      const noteHits = (t.match(/(^|[\s,\-])(सा|स|रे|ग|म|प|ध|नि|नी|sa|re|ga|ma|pa|dha|ni)(?=$|[\s,\-])/g) || []).length;
      const hyphenCount = (t.match(/-/g) || []).length;
      return noteHits >= 4 && hyphenCount >= 2;
    };

    const normCmp = (s) => (s || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]/g, "");
    const isSargam = isSargamLine(curr.text);
    const meaningIsDuplicate = curr.meaning && normCmp(curr.meaning) === normCmp(curr.text);
    const meaningLabel = isSargam
      ? isTeluguMode
        ? "సంగీత స్వరాలు"
        : "Musical Notes"
      : isEnglishExplainOnly
        ? "English Song • Translate to:"
        : isTeluguMode
          ? "అర్థం (తెలుగు)"
          : data.targetLangName
            ? `Meaning (${data.targetLangName})`
            : "Meaning";

    let meaningBlockHtml = "";
    if (isSargam) {
      meaningBlockHtml = `<div class="sur-lyric-meaning">${isTeluguMode ? "🎵 సంగీత రాగం / స్వరాలు (Sargam melody)" : "🎵 Musical melody notes (Sargam)"}</div>`;
    } else if (isEnglishExplainOnly) {
      meaningBlockHtml = `
        <div class="sur-plain-nav" style="flex-wrap:wrap;margin-top:6px;">
          <button class="sur-sync-btn sur-quick-en-lang" data-lang="hi">Hindi</button>
          <button class="sur-sync-btn sur-quick-en-lang" data-lang="ta">Tamil</button>
          <button class="sur-sync-btn sur-quick-en-lang" data-lang="te">Telugu</button>
          <button class="sur-sync-btn sur-quick-en-lang" data-lang="ml">Malayalam</button>
          <button class="sur-sync-btn sur-quick-en-lang" data-lang="kn">Kannada</button>
        </div>
        <div class="sur-hint" style="margin-top:6px;text-align:center;">Add a free Gemini key in Settings for plain-English poetic line explanations.</div>
      `;
    } else if (meaningIsDuplicate && glossaryMatches.length) {
      meaningBlockHtml = `<div class="sur-lyric-meaning">${glossaryMatches.map((g) => `${escapeHtml(g.word)}: ${escapeHtml(g.meaning)}`).join(" • ")}</div>`;
    } else {
      meaningBlockHtml = `<div class="sur-lyric-meaning">${escapeHtml(curr.meaning || "Translation unavailable for this line")}</div>`;
    }

    els.body.innerHTML = `
      <div class="sur-live-container">
        ${statusPill}
        ${alignBannerHtml}
        <div class="sur-prev-line">${prev ? escapeHtml(prev.text) : "&nbsp;"}</div>

        <div class="sur-active-card">
          <div class="sur-lyric-original">${escapeHtml(curr.text)}</div>
          ${showLyricTe ? `<div class="sur-lyric-te">${escapeHtml(curr.lyricTe)}</div>` : ""}
          ${showRoman ? `<div class="sur-lyric-roman">${escapeHtml(curr.roman)}</div>` : ""}
          <div class="sur-divider"></div>
          <div class="sur-meaning-label">${escapeHtml(meaningLabel)}</div>
          ${meaningBlockHtml}
        </div>

        ${
          glossaryMatches.length
            ? `<div class="sur-glossary-strip">
                ${glossaryMatches
                  .map(
                    (g) => `<span class="sur-chip" title="${escapeHtml(g.dev)}"><strong>${escapeHtml(g.word)}</strong> = ${escapeHtml(g.meaning)}</span>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        <div class="sur-next-line">${next ? escapeHtml(next.text) : "&nbsp;"}</div>
        ${plainControlsHtml}
      </div>
    `;

    const autoAlignBtn = els.body.querySelector("#sur-auto-align");
    if (autoAlignBtn) {
      autoAlignBtn.addEventListener("click", () => {
        const suggested = -Math.round((state.detectedTrack?.duration || 0) - (data.duration || 0));
        setSyncOffset(suggested);
      });
    }

    // Wire 1-click quick translate buttons for English songs
    els.body.querySelectorAll(".sur-quick-en-lang").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const lang = btn.dataset.lang;
        state.settings.englishTargetLang = lang;
        await chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", settings: { englishTargetLang: lang } });
        if (state.detectedTrack) {
          fetchSongMeaning(state.detectedTrack, true);
          showToast(`Translating English song to ${btn.textContent}...`);
        }
      });
    });

    if (!data.isSynced) {
      const prevBtn = els.body.querySelector("#sur-plain-prev");
      const nextBtn = els.body.querySelector("#sur-plain-next");
      const fullBtn = els.body.querySelector("#sur-plain-full");
      if (prevBtn) {
        prevBtn.addEventListener("click", () => {
          state.plainOffsetIdx = Math.max(0, state.plainOffsetIdx - 1);
          renderLiveTab();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          state.plainOffsetIdx = Math.min(lines.length - 1, state.plainOffsetIdx + 1);
          renderLiveTab();
        });
      }
      if (fullBtn) {
        fullBtn.addEventListener("click", () => {
          state.activeTab = "full";
          els.tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === "full"));
          renderBody();
        });
      }
    }
  }

  function renderFullTab(showUnsyncedNotice = false) {
    const data = state.songData;
    const lines = data.lines || [];

    const noticeHtml = showUnsyncedNotice
      ? `<div class="sur-summary-card" style="background:rgba(148,163,184,0.1);border-color:rgba(148,163,184,0.25);">
           <div class="sur-summary-title" style="color:#cbd5e1;">Plain Lyrics</div>
           <div class="sur-summary-text" style="color:#cbd5e1;">Timestamps weren't available for this track — scroll along as you listen!</div>
         </div>`
      : "";

    const isTeluguMode = data.targetLang === "te";
    const uiLang = isTeluguMode ? "te" : "en";
    const summaryHtml = data.summary
      ? `<div class="sur-summary-card">
           <div class="sur-summary-title">${isTeluguMode ? "✨ పాట సారాంశం (తెలుగు)" : "✨ Poetic Song Meaning"}</div>
           <div class="sur-summary-text">${escapeHtml(data.summary)}</div>
         </div>`
      : "";

    const normCmp = (s) => (s || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]/g, "");
    const listHtml = lines
      .map((line, i) => {
        let meaningText = line.meaning || "";
        const isDup = meaningText && normCmp(meaningText) === normCmp(line.text);
        if (data.englishExplainMode) {
          const enChips = window.SurGlossary?.findEnglishGlossaryMatches
            ? SurGlossary.findEnglishGlossaryMatches(line.text, 2, uiLang)
            : [];
          meaningText = enChips.map((c) => `${c.word}: ${c.meaning}`).join(" • ");
        } else if (isDup && window.SurGlossary) {
          const chips =
            data.songLang === "te" && SurGlossary.findTeluguGlossaryMatches
              ? SurGlossary.findTeluguGlossaryMatches(`${line.text} ${line.roman || ""}`, 3, uiLang)
              : data.songLang === "ta" && SurGlossary.findTamilGlossaryMatches
                ? SurGlossary.findTamilGlossaryMatches(`${line.text} ${line.roman || ""}`, 3, uiLang)
                : data.songLang === "ml" && SurGlossary.findMalayalamGlossaryMatches
                  ? SurGlossary.findMalayalamGlossaryMatches(`${line.text} ${line.roman || ""}`, 3, uiLang)
                  : SurGlossary.findGlossaryMatches
                    ? SurGlossary.findGlossaryMatches(`${line.text} ${line.roman || ""}`, 3, uiLang)
                    : [];
          meaningText = chips.length
            ? chips.map((c) => `${c.word}: ${c.meaning}`).join(" • ")
            : "";
        }
        const showFullTe = isTeluguMode && line.lyricTe && line.lyricTe.trim() !== line.text.trim();
        return `
      <div class="sur-full-line ${i === state.activeLineIdx ? "active" : ""}" data-line-idx="${i}">
        <div class="sur-full-top">
          <div class="sur-full-orig">${escapeHtml(line.text)}</div>
          ${line.time !== null ? `<div class="sur-full-time">${SurUtils.formatTime(line.time)}</div>` : ""}
        </div>
        ${showFullTe ? `<div class="sur-full-te">${escapeHtml(line.lyricTe)}</div>` : ""}
        ${
          state.settings.showTransliteration && line.roman && line.roman.toLowerCase() !== line.text.toLowerCase()
            ? `<div class="sur-full-roman">${escapeHtml(line.roman)}</div>`
            : ""
        }
        ${meaningText ? `<div class="sur-full-meaning">${escapeHtml(meaningText)}</div>` : ""}
      </div>
    `;
      })
      .join("");

    els.body.innerHTML = `${noticeHtml}${summaryHtml}<div class="sur-full-list">${listHtml}</div>`;

    els.body.querySelectorAll(".sur-full-line").forEach((el) => {
      el.addEventListener("click", () => {
        const line = lines[Number(el.dataset.lineIdx)];
        if (line && line.time !== null) seekToTime(line.time);
      });
    });

    scrollActiveFullLine();
  }

  function scrollActiveFullLine() {
    const activeEl = els.body.querySelector(".sur-full-line.active");
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function renderSettingsTab() {
    const s = state.settings;
    els.body.innerHTML = `
      <div class="sur-settings-form">
        <div class="sur-field">
          <label for="sur-lang-select">Hindi / Telugu / Tamil / Malayalam / other →</label>
          <select class="sur-select" id="sur-lang-select">
            <option value="en" ${s.targetLang === "en" ? "selected" : ""}>English</option>
            <option value="hi" ${s.targetLang === "hi" ? "selected" : ""}>Hindi (हिन्दी)</option>
            <option value="ta" ${s.targetLang === "ta" ? "selected" : ""}>Tamil (தமிழ்)</option>
            <option value="te" ${s.targetLang === "te" ? "selected" : ""}>Telugu (తెలుగు)</option>
            <option value="ml" ${s.targetLang === "ml" ? "selected" : ""}>Malayalam (മലയാളം)</option>
            <option value="kn" ${s.targetLang === "kn" ? "selected" : ""}>Kannada (ಕನ್ನಡ)</option>
            <option value="bn" ${s.targetLang === "bn" ? "selected" : ""}>Bengali (বাংলা)</option>
            <option value="mr" ${s.targetLang === "mr" ? "selected" : ""}>Marathi (मराठी)</option>
            <option value="es" ${s.targetLang === "es" ? "selected" : ""}>Spanish</option>
            <option value="fr" ${s.targetLang === "fr" ? "selected" : ""}>French</option>
          </select>
        </div>

        <div class="sur-field">
          <label for="sur-en-lang-select">English songs → show meaning in</label>
          <select class="sur-select" id="sur-en-lang-select">
            <option value="en_explain" ${(s.englishTargetLang || "en_explain") === "en_explain" ? "selected" : ""}>Simple Meaning (Plain English / Quick Pick)</option>
            <option value="hi" ${s.englishTargetLang === "hi" ? "selected" : ""}>Hindi (हिन्दी)</option>
            <option value="ta" ${s.englishTargetLang === "ta" ? "selected" : ""}>Tamil (தமிழ்)</option>
            <option value="te" ${s.englishTargetLang === "te" ? "selected" : ""}>Telugu (తెలుగు)</option>
            <option value="ml" ${s.englishTargetLang === "ml" ? "selected" : ""}>Malayalam (മലയാളം)</option>
            <option value="kn" ${s.englishTargetLang === "kn" ? "selected" : ""}>Kannada (ಕನ್ನಡ)</option>
            <option value="bn" ${s.englishTargetLang === "bn" ? "selected" : ""}>Bengali (বাংলা)</option>
            <option value="mr" ${s.englishTargetLang === "mr" ? "selected" : ""}>Marathi (मराठी)</option>
            <option value="es" ${s.englishTargetLang === "es" ? "selected" : ""}>Spanish</option>
            <option value="fr" ${s.englishTargetLang === "fr" ? "selected" : ""}>French</option>
          </select>
        </div>

        <label class="sur-toggle-row">
          <span>Show Romanized lyrics (Hinglish/Tanglish)</span>
          <input type="checkbox" id="sur-opt-roman" ${s.showTransliteration ? "checked" : ""} />
        </label>

        <label class="sur-toggle-row">
          <span>Show Poetic Word Meanings</span>
          <input type="checkbox" id="sur-opt-glossary" ${s.showGlossary ? "checked" : ""} />
        </label>

        <label class="sur-toggle-row">
          <span>Auto-open panel when playing</span>
          <input type="checkbox" id="sur-opt-autoshow" ${s.autoShow ? "checked" : ""} />
        </label>

        <div class="sur-field">
          <label>Text size</label>
          <div class="sur-font-pills">
            <button class="sur-font-pill ${s.fontSize === "sm" ? "active" : ""}" data-size="sm">Small</button>
            <button class="sur-font-pill ${s.fontSize === "md" ? "active" : ""}" data-size="md">Medium</button>
            <button class="sur-font-pill ${s.fontSize === "lg" ? "active" : ""}" data-size="lg">Large</button>
          </div>
        </div>

        <div class="sur-field">
          <label for="sur-gemini-key">Gemini API Key (Optional — AI Poetic Mode)</label>
          <input class="sur-input" style="width:100%;" id="sur-gemini-key" type="password" placeholder="Paste free AIza... key for poetic Hinglish meaning" value="${escapeHtml(s.geminiApiKey || "")}" />
          <div class="sur-hint">Works great for free without a key! Add a free Gemini key from Google AI Studio for deep poetic song summaries & much better Hinglish translation.</div>
        </div>

        <div style="display:flex;gap:8px;">
          <button class="sur-btn" style="flex:1;" id="sur-save-settings">Save Settings</button>
          <button class="sur-btn sur-btn-secondary" id="sur-clear-cache">Clear Cache</button>
        </div>
        <div class="sur-status-msg" id="sur-settings-status"></div>
      </div>
    `;

    const statusEl = els.body.querySelector("#sur-settings-status");
    els.body.querySelectorAll(".sur-font-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        els.body.querySelectorAll(".sur-font-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        state.settings.fontSize = pill.dataset.size;
        els.wrap.className = `sur-wrap sur-size-${pill.dataset.size}`;
      });
    });

    els.body.querySelector("#sur-save-settings").addEventListener("click", async () => {
      const langChanged =
        els.body.querySelector("#sur-lang-select").value !== state.settings.targetLang;
      const enLangChanged =
        els.body.querySelector("#sur-en-lang-select").value !== (state.settings.englishTargetLang || "en_explain");
      const keyChanged =
        els.body.querySelector("#sur-gemini-key").value.trim() !== (state.settings.geminiApiKey || "");

      const next = {
        targetLang: els.body.querySelector("#sur-lang-select").value,
        englishTargetLang: els.body.querySelector("#sur-en-lang-select").value,
        showTransliteration: els.body.querySelector("#sur-opt-roman").checked,
        showGlossary: els.body.querySelector("#sur-opt-glossary").checked,
        autoShow: els.body.querySelector("#sur-opt-autoshow").checked,
        fontSize: state.settings.fontSize,
        geminiApiKey: els.body.querySelector("#sur-gemini-key").value.trim()
      };

      const res = await chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", settings: next });
      if (res?.ok) {
        state.settings = res.settings;
        statusEl.textContent = "Saved!";
        setTimeout(() => (statusEl.textContent = ""), 2000);
        if ((langChanged || enLangChanged || keyChanged) && state.detectedTrack) {
          fetchSongMeaning(state.detectedTrack, true);
        }
      }
    });

    els.body.querySelector("#sur-clear-cache").addEventListener("click", async () => {
      const res = await chrome.runtime.sendMessage({ type: "CLEAR_CACHE" });
      statusEl.textContent = `Cleared ${res?.removed || 0} cached songs.`;
      setTimeout(() => (statusEl.textContent = ""), 2500);
    });
  }

  // ---------- SYNC LOOP ----------

  function updateActiveLine(forceRender = false) {
    const rawTime = getCurrentPlaybackTime();
    if (els.clockLabel) {
      els.clockLabel.textContent = SurUtils.formatTime(rawTime);
    }

    if (!state.songData || !state.songData.lines?.length) return;

    // For plain (unsynced) lyrics, gently estimate current line from playback progress
    if (!state.songData.isSynced) {
      const dur = state.detectedTrack?.duration || state.songData.duration || 0;
      const isPlaying = Boolean(state.detectedTrack?.isPlaying);
      if (isPlaying && dur > 20 && rawTime > 0) {
        const est = Math.min(
          state.songData.lines.length - 1,
          Math.floor((rawTime / dur) * state.songData.lines.length)
        );
        if (est !== state.lastPlainAutoIdx) {
          state.lastPlainAutoIdx = est;
          state.plainOffsetIdx = est;
          if (state.expanded && state.activeTab === "live") {
            renderLiveTab();
          }
        }
      }
      return;
    }

    const adjustedTime = rawTime + (state.currentOffset || 0);
    const idx = SurUtils.findActiveLineIndex(state.songData.lines, adjustedTime);

    if (idx !== state.activeLineIdx || forceRender) {
      state.activeLineIdx = idx;
      if (state.expanded) {
        if (state.activeTab === "live") {
          renderLiveTab();
        } else if (state.activeTab === "full") {
          els.body.querySelectorAll(".sur-full-line").forEach((el) => {
            el.classList.toggle("active", Number(el.dataset.lineIdx) === idx);
          });
          scrollActiveFullLine();
        }
      }
      renderHeader();
    }
  }

  let lastPlayingState = false;

  function pollTrack() {
    renderShell();
    if (!state.settings.enabled) return;

    const detected = detectCurrentTrack();
    if (!detected) return;

    const newKey = `${detected.title.toLowerCase()}__${(detected.artist || "").toLowerCase()}`;
    const playStateChanged = Boolean(detected.isPlaying) !== lastPlayingState;
    lastPlayingState = Boolean(detected.isPlaying);
    state.detectedTrack = detected;

    // Auto-open the panel only when the user actually starts playing music
    if (detected.isPlaying && state.settings.autoShow && !state.expanded && SITE !== "youtube" && playStateChanged) {
      state.expanded = true;
      renderShell();
      renderBody();
    } else if (playStateChanged && state.expanded && state.activeTab === "live" && state.songData) {
      renderLiveTab();
    }

    if (newKey !== state.currentTrackKey) {
      const now = Date.now();
      if (now - lastAutoFetchTime < 400) return;
      lastAutoFetchTime = now;
      state.currentTrackKey = newKey;
      state.currentOffset = state.songOffsets[newKey] || 0;
      if (els.syncVal) {
        els.syncVal.textContent = `${state.currentOffset >= 0 ? "+" : ""}${state.currentOffset.toFixed(1)}s`;
      }
      state.searchOpen = false;
      if (els.searchBox) els.searchBox.classList.add("sur-hidden");

      if (detected.isPlaying && state.settings.autoShow && !state.expanded && SITE !== "youtube") {
        state.expanded = true;
        renderShell();
      }
      fetchSongMeaning(detected, false);
    }
  }

  // ---------- MESSAGE LISTENER (FROM POPUP) ----------

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return false;

    if (message.type === "GET_ACTIVE_TRACK") {
      sendResponse({
        ok: true,
        site: SITE,
        track: state.detectedTrack,
        hasLyrics: Boolean(state.songData),
        expanded: state.expanded,
        isSynced: Boolean(state.songData?.isSynced),
        provider: state.songData?.translationProvider || null
      });
      return false;
    }

    if (message.type === "TOGGLE_OVERLAY") {
      state.visible = true;
      state.expanded = typeof message.expanded === "boolean" ? message.expanded : !state.expanded;
      renderShell();
      renderBody();
      sendResponse({ ok: true, expanded: state.expanded });
      return false;
    }

    if (message.type === "SETTINGS_UPDATED") {
      const prevLang = state.settings.targetLang;
      const prevEnLang = state.settings.englishTargetLang;
      const prevKey = state.settings.geminiApiKey;
      state.settings = { ...state.settings, ...(message.settings || {}) };
      renderShell();
      renderBody();
      if (
        (prevLang !== state.settings.targetLang ||
          prevEnLang !== state.settings.englishTargetLang ||
          prevKey !== state.settings.geminiApiKey) &&
        state.detectedTrack
      ) {
        fetchSongMeaning(state.detectedTrack, true);
      }
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });

  // ---------- INIT ----------

  async function init() {
    try {
      const res = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
      if (res?.ok && res.settings) {
        state.settings = { ...state.settings, ...res.settings };
      }
    } catch (_) {}

    try {
      const offsetData = await chrome.storage.local.get("sur_song_offsets");
      if (offsetData.sur_song_offsets && typeof offsetData.sur_song_offsets === "object") {
        state.songOffsets = offsetData.sur_song_offsets;
      }
    } catch (_) {}

    buildUI();
    renderShell();
    renderBody();

    // Fast sync loop for lyric timing & snappy track change detection
    setInterval(() => updateActiveLine(false), 200);
    setInterval(pollTrack, 650);
    pollTrack();

    // React instantly to YouTube SPA navigation
    window.addEventListener("yt-navigate-finish", () => {
      setTimeout(pollTrack, 180);
    });
  }

  init();
})();
