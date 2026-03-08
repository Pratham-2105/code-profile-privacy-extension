# Code Profile Privacy Mode — Chrome Extension

A Chrome Extension (Manifest V3) that hides identity information on coding platform profile pages while keeping performance statistics fully visible. Share your stats without exposing your personal details.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│                  Chrome Extension                    │
│                                                      │
│  popup.html / popup.js                               │
│  ├── Toggle switch → sends SET_PRIVACY message       │
│  ├── Blur toggle   → sends SET_BLUR_MODE message     │
│  └── Reads state via GET_STATE message               │
│                                                      │
│  content.js  (injected into coding platform pages)   │
│  ├── Calls detectAdapter() from siteAdapters.js      │
│  ├── Reads chrome.storage.local for persisted state  │
│  ├── Applies .cpp-hidden / .cpp-blurred CSS classes  │
│  ├── MutationObserver — reapplies after SPA renders  │
│  └── Keyboard shortcut listener (Ctrl+Shift+H)       │
│                                                      │
│  siteAdapters.js — platform selector registry        │
│  styles.css      — injected hide/blur CSS classes    │
└─────────────────────────────────────────────────────┘
```

### Data Flow

```
User clicks toggle
      │
      ▼
popup.js sends { type: "SET_PRIVACY", enabled: true }
      │
      ▼
content.js receives message
      │
      ├── saves to chrome.storage.local
      ├── calls hideSidebar() or showSidebar()
      └── sends PRIVACY_STATE_CHANGED back to popup
```

---

## Folder Structure

```
chrome-extension/
├── manifest.json       ← Extension config, permissions, commands
├── content.js          ← DOM manipulation, observer, toggle logic
├── siteAdapters.js     ← Platform selector registry (loaded before content.js)
├── popup.html          ← Popup UI markup
├── popup.js            ← Popup interaction logic
├── styles.css          ← Injected CSS for .cpp-hidden and .cpp-blurred
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

## Installation (Local / Developer Mode)

1. Clone or download this repository.

2. Open Chrome and navigate to:
   ```
   chrome://extensions
   ```

3. Enable **Developer mode** (toggle in the top-right corner).

4. Click **"Load unpacked"**.

5. Select the `chrome-extension/` folder.

6. The extension icon will appear in the Chrome toolbar.

---

## Usage

1. Navigate to a supported coding platform's **profile page**.
   - LeetCode: `leetcode.com/u/<username>/`
   - Codeforces: `codeforces.com/profile/<handle>`
   - Others: see Supported Platforms below

2. Click the **shield icon** in the toolbar to open the popup.

3. Flip the **Privacy Mode** toggle to ON.
   - The left identity sidebar will disappear immediately.
   - Your contest ratings, problem counts, and difficulty charts remain visible.

4. Alternatively, press **Ctrl+Shift+H** (Cmd+Shift+H on Mac) to toggle without opening the popup.

5. Enable **Blur Mode** in the popup options if you prefer a blurred sidebar over a hidden one.

---

## Supported Platforms

| Platform        | Domain               | Profile URL Pattern                        |
|-----------------|----------------------|--------------------------------------------|
| LeetCode        | leetcode.com         | `leetcode.com/u/<username>/`               |
| Codeforces      | codeforces.com       | `codeforces.com/profile/<handle>`          |
| CodeChef        | codechef.com         | `codechef.com/users/<username>`            |
| HackerRank      | hackerrank.com       | `hackerrank.com/profile/<username>`        |
| AtCoder         | atcoder.jp           | `atcoder.jp/users/<username>`              |
| GeeksforGeeks   | geeksforgeeks.org    | `geeksforgeeks.org/user/<username>/`       |

---

## Adding Support for a New Platform

Open `siteAdapters.js` and add a new entry to the `SITE_ADAPTERS` object.

### Step-by-step

**1. Identify the profile URL pattern.**

Open DevTools on the profile page and inspect the URL. Example for a fictional platform:

```
https://newsite.io/user/johndoe
```

**2. Find the sidebar / identity container CSS selector.**

In DevTools → Elements, right-click the sidebar → "Copy selector" or inspect class names.

**3. Add the adapter:**

```javascript
newsite: {
  domain: "newsite.io",                  // hostname match string
  name: "NewSite",                       // human-readable name for popup badge
  isProfile(href) {
    // Return true only on profile pages — avoids firing on problem/contest pages
    return /newsite\.io\/user\//.test(href);
  },
  selectors: {
    sidebar: ".user-profile-sidebar",    // primary selector
    fallbacks: [
      ".profile-left-panel",             // tried if primary fails
      'div[class*="user-card"]',         // attribute substring match (resilient)
    ],
    extras: {
      // Optional: additional elements to hide
      socialLinks: ".social-media-links",
    },
  },
},
```

**4. Add the domain to `manifest.json` host_permissions:**

```json
"*://*.newsite.io/*"
```

**5. Add it to the content_scripts matches array in `manifest.json`:**

```json
"*://*.newsite.io/*"
```

**6. Reload the extension** at `chrome://extensions`.

### Selector Robustness Tips

- Prefer **class substring matches** (`[class*="profile"]`) over exact Tailwind/CSS-module hashes.
- Add **multiple fallbacks** from broad to specific.
- Test by temporarily adding `console.log(document.querySelector(yourSelector))` in the browser console on the target page.

---

## Example Adapter: Codeforces

Already included in `siteAdapters.js`. For reference:

```javascript
codeforces: {
  domain: "codeforces.com",
  name: "Codeforces",
  isProfile(href) {
    return /codeforces\.com\/profile\//.test(href);
  },
  selectors: {
    sidebar: ".userbox",
    fallbacks: [
      "#pageContent .userbox",
      ".roundbox.sidebox",
      'div[class*="user-rank"]',
    ],
    extras: {
      socialLinks: ".userSocialLinks, .user-links",
    },
  },
},
```

The `.userbox` selector targets Codeforces' stable left panel containing avatar, handle, country flag, rating, and friend list.

---

## Technical Design Notes

### Why MutationObserver?

LeetCode uses React with client-side routing. When you navigate to a profile page, the URL changes but no full page load occurs — the sidebar is injected into the DOM dynamically, sometimes 500ms–1s after URL change. The MutationObserver watches `document.body` and re-runs `applyPrivacyMode()` whenever the DOM changes (debounced at 250ms to avoid thrashing).

### Why CSS Classes Instead of inline style?

Using `.cpp-hidden { display: none !important; }` instead of `element.style.display = "none"` means:
- It's undoable by toggling a class (no need to remember the original `display` value).
- It avoids conflicts with inline styles set by the site's own JavaScript.
- The `!important` overrides any specificity issues.

### Selector Fallback Chain

```
findSidebarElement(adapter)
  └── tries adapter.selectors.sidebar
  └── tries adapter.selectors.fallbacks[0]
  └── tries adapter.selectors.fallbacks[1]
  └── ...
  └── returns null (logs warning, retries on next mutation)
```

This makes the extension resilient to minor class renames from site updates.

---

## Bonus Features Implemented

| Feature | Implementation |
|---------|---------------|
| **Blur Mode** | `.cpp-blurred` applies `filter: blur(12px)` instead of `display: none` |
| **Extra element hiding** | `extras` object in each adapter hides secondary identity elements |
| **SPA navigation** | Second `MutationObserver` watches for URL changes and re-runs detection |
| **Real-time popup sync** | `PRIVACY_STATE_CHANGED` message keeps popup toggle in sync with keyboard shortcut |

---

## Permissions Justification

| Permission | Reason |
|------------|--------|
| `storage` | Persist privacy mode on/off and blur mode state across browser sessions |
| `activeTab` | Send messages to the currently active tab's content script from the popup |
| `host_permissions` | Required by Manifest V3 to inject content scripts into specific domains |

No `tabs`, `cookies`, `history`, or broad `<all_urls>` permissions are requested.
