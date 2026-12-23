// SurMeaning Toolbar Popup Script
document.addEventListener("DOMContentLoaded", async () => {
  const els = {
    enabled: document.getElementById("toggle-enabled"),
    npSite: document.getElementById("np-site"),
    npTitle: document.getElementById("np-title"),
    npSub: document.getElementById("np-sub"),
    btnToggleOverlay: document.getElementById("btn-toggle-overlay"),
    quickLangEn: document.getElementById("quick-lang-en"),
    quickLangTe: document.getElementById("quick-lang-te"),
    targetLang: document.getElementById("target-lang"),
    englishTargetLang: document.getElementById("english-target-lang"),
    optRoman: document.getElementById("opt-roman"),
    optGlossary: document.getElementById("opt-glossary"),
    optAutoshow: document.getElementById("opt-autoshow"),
    geminiKey: document.getElementById("gemini-key"),
    btnSave: document.getElementById("btn-save"),
    btnClearCache: document.getElementById("btn-clear-cache"),
    statusMsg: document.getElementById("status-msg")
  };

  let activeTab = null;

  function showStatus(text, isError = false) {
    els.statusMsg.style.color = isError ? "#fda4af" : "#6ee7b7";
    els.statusMsg.textContent = text;
    setTimeout(() => {
      if (els.statusMsg.textContent === text) els.statusMsg.textContent = "";
    }, 2400);
  }

  function syncQuickLangPills(targetLang) {
    if (els.quickLangEn) els.quickLangEn.classList.toggle("active", targetLang !== "te");
    if (els.quickLangTe) els.quickLangTe.classList.toggle("active", targetLang === "te");
  }

  // Load saved settings
  try {
    const res = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
    if (res?.ok && res.settings) {
      const s = res.settings;
      els.enabled.checked = s.enabled !== false;
      els.targetLang.value = s.targetLang || "en";
      els.englishTargetLang.value = s.englishTargetLang || "en_explain";
      syncQuickLangPills(els.targetLang.value);
      els.optRoman.checked = s.showTransliteration !== false;
      els.optGlossary.checked = s.showGlossary !== false;
      els.optAutoshow.checked = s.autoShow !== false;
      els.geminiKey.value = s.geminiApiKey || "";
    }
  } catch (err) {
    console.warn("Could not load settings:", err);
  }

  // Check active tab for Spotify / YouTube / YouTube Music
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = tab;
    const url = tab?.url || "";
    const isSupported =
      url.includes("open.spotify.com") ||
      url.includes("www.youtube.com") ||
      url.includes("music.youtube.com");

    if (isSupported && tab?.id) {
      try {
        const info = await chrome.tabs.sendMessage(tab.id, { type: "GET_ACTIVE_TRACK" });
        if (info?.ok) {
          els.btnToggleOverlay.disabled = false;
          els.btnToggleOverlay.textContent = info.expanded ? "Hide Overlay" : "Show Overlay";
          const siteName =
            info.site === "spotify"
              ? "Spotify Web Player"
              : info.site === "ytmusic"
                ? "YouTube Music"
                : "YouTube";
          els.npSite.textContent = `Connected • ${siteName}`;
          if (info.track) {
            els.npTitle.textContent = info.track.title;
            const modeText = info.hasLyrics
              ? info.isSynced
                ? info.provider === "gemini"
                  ? "Synced • AI Poetic Meaning"
                  : "Synced lyrics ready"
                : "Lyrics loaded (scroll mode)"
              : "Detected — click Show Overlay";
            els.npSub.textContent = `${info.track.artist ? info.track.artist + " • " : ""}${modeText}`;
          } else {
            els.npTitle.textContent = "Ready to listen";
            els.npSub.textContent = `Play a song on ${siteName} to auto-translate lyrics.`;
          }
        }
      } catch (_) {
        els.npSite.textContent = "Tab needs refresh";
        els.npTitle.textContent = "Reload this tab once";
        els.npSub.textContent = "Refresh Spotify or YouTube after installing the extension.";
      }
    }
  } catch (_) {}

  async function broadcastSettings(settings) {
    try {
      const tabs = await chrome.tabs.query({
        url: [
          "https://open.spotify.com/*",
          "https://www.youtube.com/*",
          "https://music.youtube.com/*"
        ]
      });
      for (const t of tabs) {
        if (t.id) {
          chrome.tabs.sendMessage(t.id, { type: "SETTINGS_UPDATED", settings }).catch(() => {});
        }
      }
    } catch (_) {}
  }

  // Toggle enabled switch immediately
  els.enabled.addEventListener("change", async () => {
    const next = { enabled: els.enabled.checked };
    const res = await chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", settings: next });
    if (res?.ok) {
      await broadcastSettings(res.settings);
      showStatus(els.enabled.checked ? "Extension enabled" : "Extension paused");
    }
  });

  // Show/Hide overlay button
  els.btnToggleOverlay.addEventListener("click", async () => {
    if (!activeTab?.id) return;
    try {
      const res = await chrome.tabs.sendMessage(activeTab.id, { type: "TOGGLE_OVERLAY" });
      if (res?.ok) {
        els.btnToggleOverlay.textContent = res.expanded ? "Hide Overlay" : "Show Overlay";
      }
    } catch (_) {
      showStatus("Reload the music tab first", true);
    }
  });

  async function applyQuickLanguage(lang) {
    const isTe = lang === "te";
    const next = {
      targetLang: isTe ? "te" : "en",
      englishTargetLang: isTe ? "te" : "en_explain"
    };
    els.targetLang.value = next.targetLang;
    els.englishTargetLang.value = next.englishTargetLang;
    syncQuickLangPills(next.targetLang);
    const res = await chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", settings: next });
    if (res?.ok) {
      await broadcastSettings(res.settings);
      showStatus(isTe ? "తెలుగు అర్థాలు ఆన్!" : "English meaning ON!");
    }
  }

  if (els.quickLangEn) els.quickLangEn.addEventListener("click", () => applyQuickLanguage("en"));
  if (els.quickLangTe) els.quickLangTe.addEventListener("click", () => applyQuickLanguage("te"));

  // Save preferences
  els.btnSave.addEventListener("click", async () => {
    const next = {
      enabled: els.enabled.checked,
      targetLang: els.targetLang.value,
      englishTargetLang: els.englishTargetLang.value,
      showTransliteration: els.optRoman.checked,
      showGlossary: els.optGlossary.checked,
      autoShow: els.optAutoshow.checked,
      geminiApiKey: els.geminiKey.value.trim()
    };
    const res = await chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", settings: next });
    if (res?.ok) {
      syncQuickLangPills(next.targetLang);
      await broadcastSettings(res.settings);
      showStatus("Preferences saved!");
    } else {
      showStatus("Could not save settings", true);
    }
  });

  // Clear cache
  els.btnClearCache.addEventListener("click", async () => {
    const res = await chrome.runtime.sendMessage({ type: "CLEAR_CACHE" });
    showStatus(`Cleared ${res?.removed || 0} cached songs`);
  });
});
