/**
 * content.js
 *
 * Main content script for Code Profile Privacy Mode.
 *
 * Responsibilities:
 *  1. Detect the current coding platform via siteAdapters.js
 *  2. Read privacy mode state from chrome.storage.local
 *  3. Apply or remove hiding of the identity sidebar + extra elements
 *  4. Mask / restore the page title and URL bar
 *  5. Watch for DOM changes (React / SPA re-renders) via MutationObserver
 *  6. Listen for toggle messages from popup.js
 *  7. Handle keyboard shortcut (Ctrl+Shift+H)
 */

(function () {
  "use strict";

  // ─── Constants ────────────────────────────────────────────────────────────

  /** CSS class added to elements when privacy mode is active */
  const HIDDEN_CLASS    = "cpp-hidden";

  /** Attribute stamped on elements we have processed */
  const PROCESSED_ATTR  = "data-cpp-processed";

  /** Debounce delay (ms) for MutationObserver callbacks */
  const OBSERVER_DEBOUNCE_MS = 250;

  // ─── State ────────────────────────────────────────────────────────────────

  let privacyEnabled  = false;
  let observer        = null;
  let debounceTimer   = null;
  let currentAdapter  = null;

  // ─── Init ─────────────────────────────────────────────────────────────────

  function init() {
    currentAdapter = detectAdapter();
    if (!currentAdapter) return;

    console.log(`[PrivacyMode] Detected platform: ${currentAdapter.name}`);

    // Save originals before anything changes
    document._originalTitle = document.title;
    window._originalURL     = window.location.href;

    chrome.storage.local.get(["privacyEnabled"], (result) => {
      privacyEnabled = !!result.privacyEnabled;
      applyPrivacyMode();
      startObserver();
    });
  }

  // ─── Core Apply / Remove ──────────────────────────────────────────────────

  function applyPrivacyMode() {
    if (!currentAdapter) return;

    if (privacyEnabled) {
      hideSidebar();
      hideExtras();
      maskPageTitle();
      maskPageURL();
    } else {
      showSidebar();
      showExtras();
      restorePageTitle();
      restorePageURL();
    }
  }

  // ─── Sidebar ──────────────────────────────────────────────────────────────

  function hideSidebar() {
    // Always clear previous tags first so swapping works cleanly
    document.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach((el) => {
      el.classList.remove(HIDDEN_CLASS);
      el.removeAttribute(PROCESSED_ATTR);
    });

    const sidebar = findSidebarElement(currentAdapter);
    if (!sidebar) {
      console.warn("[PrivacyMode] Sidebar not found — will retry on DOM change.");
      return;
    }

    sidebar.setAttribute(PROCESSED_ATTR, "true");
    sidebar.classList.add(HIDDEN_CLASS);
  }

  function showSidebar() {
    document.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach((el) => {
      el.classList.remove(HIDDEN_CLASS);
      el.removeAttribute(PROCESSED_ATTR);
    });
  }

  // ─── Extras ───────────────────────────────────────────────────────────────

  function hideExtras() {
    const extras = currentAdapter.selectors.extras || {};
    for (const key of Object.keys(extras)) {
      const selector = extras[key];
      if (!selector) continue;
      try {
        document.querySelectorAll(selector).forEach((el) => {
          el.classList.add(HIDDEN_CLASS);
        });
      } catch (e) {
        console.warn(`[PrivacyMode] Extra selector failed: ${selector}`, e);
      }
    }
  }

  function showExtras() {
    const extras = currentAdapter.selectors.extras || {};
    for (const key of Object.keys(extras)) {
      const selector = extras[key];
      if (!selector) continue;
      try {
        document.querySelectorAll(selector).forEach((el) => {
          el.classList.remove(HIDDEN_CLASS);
        });
      } catch (e) { /* ignore */ }
    }
  }

  // ─── Page Title ───────────────────────────────────────────────────────────

  function maskPageTitle() {
    document.title = currentAdapter.name + " — Profile";
  }

  function restorePageTitle() {
    if (document._originalTitle) {
      document.title = document._originalTitle;
    }
  }

  // ─── URL Bar ──────────────────────────────────────────────────────────────

  function maskPageURL() {
    // Use the platform's own masked path so detectAdapter() keeps matching
    const maskedPath = currentAdapter.maskedPath || "/hidden-profile/";
    history.replaceState(null, "", maskedPath);
  }

  function restorePageURL() {
    if (window._originalURL) {
      history.replaceState(null, "", window._originalURL);
    }
  }

  // ─── Toggle ───────────────────────────────────────────────────────────────

  function togglePrivacyMode(forceState) {
    privacyEnabled = forceState !== undefined ? forceState : !privacyEnabled;

    chrome.storage.local.set({ privacyEnabled }, () => {
      applyPrivacyMode();

      // Notify popup if it is open — wrapped so a closed popup doesn't throw
      try {
        chrome.runtime.sendMessage({
          type: "PRIVACY_STATE_CHANGED",
          privacyEnabled,
        }).catch(() => { /* popup not open, that's fine */ });
      } catch (_e) { /* ignore */ }
    });
  }

  // ─── MutationObserver ─────────────────────────────────────────────────────

  /**
   * Watches for DOM mutations so privacy mode re-applies after React re-renders.
   */
  function startObserver() {
    if (observer) observer.disconnect();

    observer = new MutationObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (privacyEnabled) applyPrivacyMode();
      }, OBSERVER_DEBOUNCE_MS);
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ─── Message Listener (from popup.js) ────────────────────────────────────

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    switch (message.type) {

      case "GET_STATE":
        sendResponse({
          privacyEnabled,
          platform: currentAdapter?.name || null,
        });
        break;

      case "SET_PRIVACY":
        togglePrivacyMode(message.enabled);
        sendResponse({ ok: true });
        break;

      default:
        break;
    }
    return true; // keep channel open for async sendResponse
  });

  // ─── Keyboard Shortcut ────────────────────────────────────────────────────

  document.addEventListener("keydown", (e) => {
    const isMac     = navigator.platform.toUpperCase().includes("MAC");
    const modifier  = isMac ? e.metaKey : e.ctrlKey;

    if (modifier && e.shiftKey && e.key.toLowerCase() === "h") {
      e.preventDefault();
      togglePrivacyMode();
    }
  });

  // ─── SPA / History Navigation ─────────────────────────────────────────────

  /**
   * LeetCode uses pushState navigation. When the URL changes (but there is no
   * full page reload), re-run detection and re-apply if needed.
   */
  let lastHref = window.location.href;

  const navObserver = new MutationObserver(() => {
    if (window.location.href !== lastHref) {
      lastHref = window.location.href;

      setTimeout(() => {
        // Re-save originals for the new page
        document._originalTitle = document.title;
        window._originalURL     = window.location.href;

        currentAdapter = detectAdapter();
        if (currentAdapter && privacyEnabled) {
          applyPrivacyMode();
        }
      }, 800);
    }
  });

  navObserver.observe(document.body, { childList: true, subtree: true });

  // ─── Boot ─────────────────────────────────────────────────────────────────

  init();

})();
