/**
 * popup.js
 *
 * Handles the extension popup UI.
 * - Reads state from the active tab's content script on open
 * - Sends SET_PRIVACY messages to content.js on toggle
 * - Stays in sync when the keyboard shortcut is used while popup is open
 */

(function () {
  "use strict";

  const privacyToggle    = document.getElementById("privacyToggle");
  const statusDot        = document.getElementById("statusDot");
  const statusText       = document.getElementById("statusText");
  const mainCard         = document.getElementById("mainCard");
  const platformBadge    = document.getElementById("platformBadge");
  const notOnProfileNote = document.getElementById("notOnProfileNotice");

  // ─── UI Update ────────────────────────────────────────────────────────────

  function updateUI(enabled, platform) {
    privacyToggle.checked = enabled;

    if (enabled) {
      statusDot.classList.add("on");
      statusText.innerHTML = 'Status: <span>ON</span>';
      mainCard.classList.add("active");
    } else {
      statusDot.classList.remove("on");
      statusText.innerHTML = 'Status: <span>OFF</span>';
      mainCard.classList.remove("active");
    }

    if (platform) {
      platformBadge.textContent = platform;
      platformBadge.classList.add("detected");
      notOnProfileNote.classList.add("hidden");
    } else {
      platformBadge.textContent = "Not a profile";
      platformBadge.classList.remove("detected");
      notOnProfileNote.classList.remove("hidden");
    }
  }

  // ─── Messaging ────────────────────────────────────────────────────────────

  async function sendToContent(message) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return null;
    try {
      return await chrome.tabs.sendMessage(tab.id, message);
    } catch {
      return null;
    }
  }

  // ─── Init ─────────────────────────────────────────────────────────────────

  async function init() {
    const state = await sendToContent({ type: "GET_STATE" });
    if (state) {
      updateUI(state.privacyEnabled, state.platform);
    } else {
      updateUI(false, null);
    }
  }

  // ─── Events ───────────────────────────────────────────────────────────────

  privacyToggle.addEventListener("change", async () => {
    const enabled = privacyToggle.checked;
    const res = await sendToContent({ type: "SET_PRIVACY", enabled });
    if (!res?.ok) {
      // Revert if message failed (not on a supported page)
      privacyToggle.checked = !enabled;
    }
  });

  // Keep popup toggle in sync if keyboard shortcut fires while popup is open
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "PRIVACY_STATE_CHANGED") {
      sendToContent({ type: "GET_STATE" }).then((state) => {
        if (state) updateUI(state.privacyEnabled, state.platform);
      });
    }
  });

  // ─── Boot ─────────────────────────────────────────────────────────────────

  init();

})();
