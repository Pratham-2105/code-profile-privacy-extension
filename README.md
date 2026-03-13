# 🛡️ Code Profile Privacy Mode

A Chrome Extension (Manifest V3) that hides identity information on coding platform profile pages while keeping all performance statistics fully visible. Share your stats, contest ratings, and problem-solving history — without exposing your username, avatar, or personal details.

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Published-brightgreen)](https://chromewebstore.google.com/detail/code-profile-privacy-mode/ioeanmejelpgkajoblempgbnomfmcfnf?authuser=0&hl=en-GB)
[![GitHub](https://img.shields.io/badge/GitHub-Pratham--2105-181717?logo=github)](https://github.com/Pratham-2105/code-profile-privacy-extension)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## 📥 Install

**[→ Get it on the Chrome Web Store](https://chromewebstore.google.com/detail/code-profile-privacy-mode/ioeanmejelpgkajoblempgbnomfmcfnf?authuser=0&hl=en-GB)**

Or load unpacked from source — see [Installation](#installation) below.

---

## What It Does

When Privacy Mode is **ON**, the extension:

- ✅ Hides the identity sidebar (avatar, username, location, links, followers)
- ✅ Hides extra username references scattered across the page (graph legends, nav links, headings)
- ✅ Replaces the browser tab title with a generic name
- ✅ Replaces the URL bar path with a masked path so your handle isn't visible
- ✅ Leaves contest ratings, problem counts, difficulty charts, badges, and activity graphs **completely untouched**

When Privacy Mode is **OFF**, everything is restored exactly as it was — sidebar, tab title, and URL.

---

## Supported Platforms

| Platform | Profile URL Pattern | Hidden Elements |
|---|---|---|
| LeetCode | `leetcode.com/u/<username>/` | Left sidebar (avatar, name, bio, links, community stats) |
| Codeforces | `codeforces.com/profile/<handle>` | Userbox, rating graph legend, caption heading, rated-user links, top-right nav username |
| CodeChef | `codechef.com/users/<username>` | User details sidebar, avatar, username |
| HackerRank | `hackerrank.com/profile/<username>` | Profile sidebar, social links, username |
| AtCoder | `atcoder.jp/users/<username>` | User info panel, username links |
| GeeksforGeeks | `geeksforgeeks.org/user/<username>/` | Profile picture section, personal info, username |

---

## Installation

### From the Chrome Web Store (Recommended)

**[Click here to install](https://chromewebstore.google.com/detail/code-profile-privacy-mode/ioeanmejelpgkajoblempgbnomfmcfnf?authuser=0&hl=en-GB)**

### Developer Mode (Load Unpacked)

1. Clone this repository
   ```
   git clone https://github.com/Pratham-2105/code-profile-privacy-extension.git
   ```
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer Mode** (toggle in the top-right corner)
4. Click **"Load unpacked"**
5. Select the `code-profile-privacy-extension/` folder — the one containing `manifest.json`

The shield icon will appear in your Chrome toolbar. If you don't see it, click the 🧩 puzzle icon and pin the extension.

---

## Usage

1. Navigate to a supported coding platform profile page
2. Click the shield icon in the toolbar to open the popup
3. Flip the **Privacy Mode** toggle to ON

Or use the keyboard shortcut directly on the page:

```
Ctrl + Shift + H    (Windows / Linux)
Cmd  + Shift + H    (Mac)
```

Toggle again to restore everything — the sidebar reappears, the tab title and URL bar return to normal.

---

## File Structure

```
code-profile-privacy-extension/
├── manifest.json        ← MV3 config, permissions, keyboard shortcut declaration
├── siteAdapters.js      ← Platform selector registry (loaded before content.js)
├── content.js           ← DOM manipulation, MutationObserver, toggle logic
├── popup.html           ← Popup UI
├── popup.js             ← Popup interaction and state management
├── styles.css           ← Injected CSS (.cpp-hidden)
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

## How It Works

### Architecture

```
Keyboard shortcut / Popup toggle
         │
         ▼
    content.js
    ├── detectAdapter()        → matches hostname + URL to a platform adapter
    ├── findSidebarElement()   → tries primary selector, then fallbacks in order
    ├── hideSidebar()          → stamps .cpp-hidden on the sidebar element
    ├── hideExtras()           → hides additional identity elements per platform
    ├── maskPageTitle()        → replaces document.title with a generic string
    ├── maskPageURL()          → calls history.replaceState() with masked path
    └── MutationObserver       → reapplies after React/SPA re-renders (debounced 250ms)
```

### Data Flow

```
User clicks toggle in popup
         │
         ▼
popup.js → chrome.tabs.sendMessage({ type: "SET_PRIVACY", enabled: true })
         │
         ▼
content.js receives message
    ├── saves state to chrome.storage.local
    ├── calls applyPrivacyMode()
    └── sends PRIVACY_STATE_CHANGED back to popup (if open)
```

### URL Masking

Each platform defines a `maskedPath` in `siteAdapters.js`. The path is chosen to still match the platform's own `isProfile()` regex — this ensures the extension keeps detecting the page correctly and toggling works on/off as many times as you like after the URL is replaced.

```
LeetCode      →  /u/hidden-profile/
Codeforces    →  /profile/hidden-profile
CodeChef      →  /users/hidden-profile
HackerRank    →  /profile/hidden-profile
AtCoder       →  /users/hidden-profile
GeeksforGeeks →  /user/hidden-profile/
```

> ⚠️ **Note:** If you click the masked URL in the address bar and press Enter, Chrome will try to navigate to the fake path. Toggle Privacy Mode **OFF** before copying or sharing your real profile link.

### Selector Fallback Chain

```
findSidebarElement(adapter)
  └── tries adapter.selectors.sidebar
  └── tries adapter.selectors.fallbacks[0]
  └── tries adapter.selectors.fallbacks[1]
  └── ...
  └── returns null → logs warning, retries on next MutationObserver callback
```

This keeps the extension working even when a platform makes minor CSS class changes.

---

## Adding a New Platform

Open `siteAdapters.js` and add a new entry to the `SITE_ADAPTERS` object:

```javascript
newsite: {
  domain: "newsite.io",
  name: "NewSite",
  // maskedPath must still match isProfile() so toggling keeps working after URL is replaced
  maskedPath: "/user/hidden-profile",
  isProfile(href) {
    return /newsite\.io\/user\//.test(href);
  },
  selectors: {
    sidebar: ".user-profile-sidebar",
    fallbacks: [
      ".profile-left-panel",
      'div[class*="user-card"]',
    ],
    extras: {
      socialLinks: ".social-media-links",
      username:    ".profile-username",
    },
  },
},
```

Then add the domain to both arrays in `manifest.json`:

```json
"host_permissions": ["*://*.newsite.io/*"],
"content_scripts": [{ "matches": ["*://*.newsite.io/*"] }]
```

Reload the extension at `chrome://extensions` — done.

**Selector Tips:**
- Prefer `[class*="profile"]` substring matches over exact Tailwind or CSS Module hashes — these change on every build
- Always add 2–3 fallback selectors ordered from specific to broad
- Test in the DevTools console: `document.querySelector(".your-selector")`

---

## Permissions

| Permission | Reason |
|---|---|
| `storage` | Persist privacy mode state across browser sessions |
| `activeTab` | Send messages from popup to the current tab's content script |
| `host_permissions` | Required by Manifest V3 to inject content scripts into specific domains |

No `tabs`, `history`, `cookies`, or broad `<all_urls>` permissions are used.

---

## Known Limitations

- **Platform UI updates** — if a site significantly redesigns its profile page, selectors may stop matching. The fallback chain absorbs minor changes; bigger redesigns will need a selector update in `siteAdapters.js`.
- **URL bar navigation** — clicking the masked URL and pressing Enter will navigate to the fake path. Toggle OFF before sharing your real link.

---

## Contributing

Pull requests are welcome, especially new platform adapters.

1. Fork the repo
2. Add your adapter in `siteAdapters.js` following the pattern above
3. Test on a real profile page — verify the toggle works correctly multiple times in a row
4. Open a PR describing which selectors you used and why

---

## Changelog

### v1.0.0
- LeetCode support — full left sidebar hiding
- Codeforces support — userbox sidebar, rating graph legend, caption heading (→ username), rated-user links under avatar, top-right nav bar username link
- CodeChef, HackerRank, AtCoder, GeeksforGeeks adapters
- Site adapter architecture with primary selector + fallback chain
- Per-platform `maskedPath` — fixes toggle getting permanently stuck after URL replacement
- Tab title masking — replaced with generic platform name while privacy is ON
- URL bar masking via `history.replaceState()`
- Privacy mode toggle via popup UI with live status indicator
- Keyboard shortcut `Ctrl+Shift+H` / `Cmd+Shift+H`
- MutationObserver for React/SPA dynamic DOM rendering (debounced 250ms)
- SPA navigation detection for client-side routing (LeetCode)
- Popup stays in sync with keyboard shortcut via `PRIVACY_STATE_CHANGED` message

---

## License

MIT — see [LICENSE](LICENSE) for details.
