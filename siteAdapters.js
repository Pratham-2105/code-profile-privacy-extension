/**
 * siteAdapters.js
 *
 * Registry of site-specific configurations for the Code Profile Privacy extension.
 * Each adapter describes:
 *   - domain:      the hostname this adapter applies to
 *   - name:        human-readable platform name
 *   - maskedPath:  the fake URL path shown in the address bar when privacy is ON
 *                  Must still match isProfile() so toggle keeps working after masking
 *   - isProfile:   function returning true when the current page is a profile page
 *   - selectors:
 *       sidebar:   primary selector for the identity sidebar / panel
 *       fallbacks: additional selectors tried if sidebar yields nothing
 *       extras:    additional identity elements to hide (graph labels, links, etc.)
 */

const SITE_ADAPTERS = {

  // ─────────────────────────────────────────────────────────────
  // LeetCode
  // Profile URL: leetcode.com/u/<username>/
  // ─────────────────────────────────────────────────────────────
  leetcode: {
    domain: "leetcode.com",
    name: "LeetCode",
    maskedPath: "/u/hidden-profile/",
    isProfile(href) {
      // Matches both /u/username/ and legacy /username/ style profiles
      return /leetcode\.com\/(u\/[^/]+|[^/]+)\/?(\?.*)?$/.test(href);
    },
    selectors: {
      sidebar: 'div[class*="lc-lg:w-\\[300px\\]"]',
      fallbacks: [
        'div[class*="w-\\[300px\\]"][class*="flex-col"]',
        '.flex.flex-1 > div:first-child[class*="min-w"]',
      ],
      extras: {
        communityStats: '[class*="community-stats"], [data-cy="user-community-stats"]',
        followers:      '[class*="followers"], [data-cy="followers-count"]',
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // Codeforces
  // Profile URL: codeforces.com/profile/<handle>
  // ─────────────────────────────────────────────────────────────
  codeforces: {
    domain: "codeforces.com",
    name: "Codeforces",
    // Must still match isProfile() regex so toggle keeps working after URL mask
    maskedPath: "/profile/hidden-profile",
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
        // Social / contact links block
        socialLinks:  ".userSocialLinks, .user-links",
        // Username in the rating graph legend (chart tooltip label)
        legendLabel:  ".legendLabel",
        // "→ Typist_codes" heading above the rating graph
        captionTitle: ".caption.titled",
        // Username link appearing under the avatar inside the userbox
        ratedUserLink: "a.rated-user",
        // Top-right nav bar username link  e.g. /profile/Typist_codes
        topRightUser:  '.lang-chooser a[href^="/profile/"]',
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // CodeChef
  // Profile URL: codechef.com/users/<username>
  // ─────────────────────────────────────────────────────────────
  codechef: {
    domain: "codechef.com",
    name: "CodeChef",
    maskedPath: "/users/hidden-profile",
    isProfile(href) {
      return /codechef\.com\/users\//.test(href);
    },
    selectors: {
      sidebar: ".user-details-container",
      fallbacks: [
        ".sidebar-user-stat",
        ".user-profile-container > aside",
        ".aside-user",
      ],
      extras: {
        avatar:   ".user-profile-image",
        username: ".user-details-container h2, .username",
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // HackerRank
  // Profile URL: hackerrank.com/profile/<username>
  // ─────────────────────────────────────────────────────────────
  hackerrank: {
    domain: "hackerrank.com",
    name: "HackerRank",
    maskedPath: "/profile/hidden-profile",
    isProfile(href) {
      return /hackerrank\.com\/profile\//.test(href);
    },
    selectors: {
      sidebar: ".profile-sidebar",
      fallbacks: [
        '[class*="ProfileCard"]',
        ".profile-left",
        ".user-profile-info",
      ],
      extras: {
        socialLinks: ".social-links",
        username:    ".profile-username, .user-name",
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // AtCoder
  // Profile URL: atcoder.jp/users/<username>
  // ─────────────────────────────────────────────────────────────
  atcoder: {
    domain: "atcoder.jp",
    name: "AtCoder",
    maskedPath: "/users/hidden-profile",
    isProfile(href) {
      return /atcoder\.jp\/users\/[^/]+\/?$/.test(href);
    },
    selectors: {
      sidebar: ".user-info",
      fallbacks: [
        "#main-container .col-sm-3",
        "table.dl-table:first-of-type",
      ],
      extras: {
        username: "a[href*='/users/'].username, h3.username",
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // GeeksforGeeks
  // Profile URL: geeksforgeeks.org/user/<username>/
  // ─────────────────────────────────────────────────────────────
  geeksforgeeks: {
    domain: "geeksforgeeks.org",
    name: "GeeksforGeeks",
    maskedPath: "/user/hidden-profile/",
    isProfile(href) {
      return /geeksforgeeks\.org\/user\//.test(href);
    },
    selectors: {
      sidebar: ".profilePicSection_head__6wh0F",
      fallbacks: [
        '[class*="profilePicSection"]',
        ".profile_info",
        ".leftProfile",
      ],
      extras: {
        personalInfo: '[class*="personalInfo"]',
        username:     '[class*="profileUserName"], [class*="profile_username"]',
      },
    },
  },

};

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions (called by content.js)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Detect which adapter applies to the current page.
 * Checks hostname first, then validates it is actually a profile URL.
 * Returns the adapter object or null.
 */
function detectAdapter() {
  const hostname = window.location.hostname;
  const href     = window.location.href;

  for (const key of Object.keys(SITE_ADAPTERS)) {
    const adapter = SITE_ADAPTERS[key];
    if (hostname.includes(adapter.domain)) {
      if (adapter.isProfile(href)) {
        return adapter;
      }
    }
  }
  return null;
}

/**
 * Given an adapter, find the sidebar element.
 * Tries the primary selector then each fallback in order.
 * Returns the first matched HTMLElement or null.
 */
function findSidebarElement(adapter) {
  const allSelectors = [
    adapter.selectors.sidebar,
    ...(adapter.selectors.fallbacks || []),
  ];

  for (const selector of allSelectors) {
    try {
      const el = document.querySelector(selector);
      if (el) return el;
    } catch (e) {
      console.warn(`[PrivacyMode] Selector failed: ${selector}`, e);
    }
  }
  return null;
}
