// ==UserScript==
// @name         BlockyNSFW - By nullb
// @namespace    local.gooning.quit
// @version      1.7.0
// @description  Blocks adult websites and removes adult-content links.
// @match        *://*/*
// @run-at       document-start
// @grant        none
// @author       nullb
// @license      MIT
// @homepageURL  https://codeberg.org/nullb/BlockyNSFW
// @supportURL   https://codeberg.org/nullb/BlockyNSFW
// @updateURL    https://codeberg.org/nullb/BlockyNSFW/raw/branch/main/blocky.user.js
// @downloadURL  https://codeberg.org/nullb/BlockyNSFW/raw/branch/main/blocky.user.js
// @noframes
// ==/UserScript==
(() => {
    'use strict';

    const ALLOWLISTED_HOSTS = new Set([
        'wikipedia.org', 'wikimedia.org', 'nih.gov', 'mayoclinic.org',
        'webmd.com', 'healthline.com', 'plannedparenthood.org', 'khanacademy.org'
    ]);

    const BLOCKED_DOMAINS = new Set([
        'pornhub', 'pornhubpremium', 'xvideos', 'xnxx', 'xhamster',
        'xhamsterlive', 'redtube', 'youporn', 'spankbang', 'rule34',
        'hentai', 'nhentai', 'hanime', 'chaturbate', 'brazzers',
        'onlyfans', 'erome', 'tube8', 'pornmd', 'motherless', 'eporner',
        'tnaflix', 'fapello', 'faphouse', 'pornpics', 'imagefap', 'xart',
        'porncom', 'pornone', 'porntrex', 'pornhd', 'pornoxo', 'thumbzilla',
        'cam4', 'camsoda', 'stripchat', 'bongacams', 'livejasmin',
        'myfreecams', 'flirt4free', 'hclips', 'txxx', 'hqporner',
        'porntube', 'fux', 'fuxxxx', 'fap24', 'beeg', 'youjizz', 'redgifs',
        'xtube', 'spankwire', 'keezmovies', 'sunporno', 'daftsex', 'nuvid',
        'drtuber', '4tube', 'sxyprn', 'fansly', 'manyvids', 'clips4sale',
        'jerkmate', 'cumlouder', 'coomer', 'gelbooru', 'realbooru', 'e621'
    ]);

    const SUBSTRING_MIN_LENGTH = 5;
    const BLOCKED_DOMAIN_LIST = [...BLOCKED_DOMAINS].filter(d => d.length >= SUBSTRING_MIN_LENGTH);
    const BLOCKED_TLDS = new Set(['xxx', 'adult', 'porn', 'sex']);

    const STRONG_KEYWORDS = [
        'porn', 'xxx', 'nsfw', 'hentai', 'blowjob', 'masturbat', 'threesome',
        'onlyfans', 'chaturbate', 'brazzers', 'erotic', 'camgirl', 'webcamsex', 'fuck'
    ];

    const URL_WEAK_KEYWORDS = [
        'sex', 'sexy', 'nude', 'nudes', 'cum', 'tits', 'boob', 'pussy', 'orgy',
        'slut', 'whore', 'milf', 'loli', 'shota', 'futa', 'femboy', 'lewd', 'ecchi'
    ];

    const CONTENT_WEAK_KEYWORDS = [
        ...URL_WEAK_KEYWORDS, 'adult', 'escort', 'naked', 'cock', 'dick', 'erotica'
    ];

    const CONTENT_WEAK_THRESHOLD = 2;
    const SCAN_DELAY_MS = 100;
    const CONTENT_CHECK_DELAY_MS = 1500;
    const LINK_SELECTOR = 'a[href], area[href], iframe[src], form[action]';
    const LINK_ATTRIBUTES = ['href', 'src', 'action'];

    const STRONG_PATTERN = new RegExp(STRONG_KEYWORDS.join('|'), 'i');
    const weakPattern = words => new RegExp(`(?<![a-z0-9])(${words.join('|')})s?(?![a-z0-9])`, 'gi');
    const URL_WEAK_PATTERN = weakPattern(URL_WEAK_KEYWORDS);
    const CONTENT_WEAK_PATTERN = weakPattern(CONTENT_WEAK_KEYWORDS);

    const BLOCKED_PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Blocked</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0b0f;color:#e6e6ea;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px}
.card{max-width:560px;text-align:center}
h1{font-size:28px;margin:0}
</style>
</head>
<body>
<div class="card">
<h1>This page was taken down by null.</h1>
</div>
</body>
</html>`;

    const hostCache = new Map();
    const checkedNodes = new WeakSet();
    const pendingRoots = new Set();
    let scanTimer = 0;
    let pageBlocked = false;

    const isAllowedHost = host => {
        const labels = host.split('.');
        for (let i = 0; i < labels.length - 1; i++) {
            if (ALLOWLISTED_HOSTS.has(labels.slice(i).join('.'))) return true;
        }
        return false;
    };

    const labelIsBlocked = label => {
        if (BLOCKED_DOMAINS.has(label)) return true;
        if (label.split('-').some(part => BLOCKED_DOMAINS.has(part))) return true;
        return BLOCKED_DOMAIN_LIST.some(domain => label.includes(domain));
    };

    const computeBlockedHost = host => {
        const labels = host.split('.');
        if (BLOCKED_TLDS.has(labels[labels.length - 1])) return true;
        return labels.some(label => {
            if (labelIsBlocked(label)) return true;
            if (STRONG_PATTERN.test(label)) return true;
            URL_WEAK_PATTERN.lastIndex = 0;
            return URL_WEAK_PATTERN.test(label);
        });
    };

    const isBlockedHost = host => {
        const key = host.toLowerCase();
        let result = hostCache.get(key);
        if (result === undefined) {
            result = !isAllowedHost(key) && computeBlockedHost(key);
            hostCache.set(key, result);
        }
        return result;
    };

    const safeDecode = value => {
        try {
            return decodeURIComponent(value);
        } catch {
            return value;
        }
    };

    const isBlockedUrl = raw => {
        let url;
        try {
            url = new URL(raw, location.href);
        } catch {
            return false;
        }
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
        const host = url.hostname.toLowerCase();
        if (isAllowedHost(host)) return false;
        if (isBlockedHost(host)) return true;
        const path = safeDecode(url.pathname);
        if (STRONG_PATTERN.test(path)) return true;
        URL_WEAK_PATTERN.lastIndex = 0;
        return URL_WEAK_PATTERN.test(path);
    };

    const showBlockedPage = () => {
        if (pageBlocked) return;
        pageBlocked = true;
        window.stop();
        document.open();
        document.write(BLOCKED_PAGE_HTML);
        document.close();
    };

    const checkCurrentLocation = () => {
        if (isAllowedHost(location.hostname.toLowerCase())) return false;
        if (isBlockedUrl(location.href)) {
            showBlockedPage();
            return true;
        }
        return false;
    };

    const metaContent = selector => {
        const el = document.querySelector(selector);
        return el ? el.getAttribute('content') || '' : '';
    };

    const checkPageContent = () => {
        if (pageBlocked || isAllowedHost(location.hostname.toLowerCase())) return;
        const heading = document.querySelector('h1');
        const text = [
            document.title,
            metaContent('meta[name="description"]'),
            metaContent('meta[property="og:title"]'),
            metaContent('meta[property="og:description"]'),
            metaContent('meta[name="rating"]'),
            heading ? heading.textContent : ''
        ].join(' ');
        if (/\b(adult|mature|rta-5042-1996-1400-1577-rta)\b/i.test(metaContent('meta[name="rating"]'))) {
            showBlockedPage();
            return;
        }
        if (STRONG_PATTERN.test(text)) {
            showBlockedPage();
            return;
        }
        const found = new Set((text.match(CONTENT_WEAK_PATTERN) || []).map(w => w.toLowerCase().replace(/s$/, '')));
        if (found.size >= CONTENT_WEAK_THRESHOLD) showBlockedPage();
    };

    const nodeUrl = node => {
        for (const attr of LINK_ATTRIBUTES) {
            const value = node.getAttribute(attr);
            if (value) return value;
        }
        return '';
    };

    const hideNode = node => {
        node.hidden = true;
        node.style.setProperty('display', 'none', 'important');
    };

    const checkNode = node => {
        if (checkedNodes.has(node)) return;
        checkedNodes.add(node);
        const url = nodeUrl(node);
        if (url && isBlockedUrl(url)) hideNode(node);
    };

    const scanTree = root => {
        if (root.nodeType !== 1) return;
        if (root.matches(LINK_SELECTOR)) checkNode(root);
        root.querySelectorAll(LINK_SELECTOR).forEach(checkNode);
    };

    const flushScan = () => {
        scanTimer = 0;
        const roots = [...pendingRoots];
        pendingRoots.clear();
        roots.forEach(root => {
            if (root.isConnected) scanTree(root);
        });
    };

    const queueScan = root => {
        pendingRoots.add(root);
        if (!scanTimer) scanTimer = setTimeout(flushScan, SCAN_DELAY_MS);
    };

    const startScanning = () => {
        scanTree(document.documentElement);
        new MutationObserver(records => {
            for (const record of records) {
                record.addedNodes.forEach(node => {
                    if (node.nodeType === 1) queueScan(node);
                });
            }
        }).observe(document.documentElement, { childList: true, subtree: true });
    };

    const guardedUrl = raw => {
        try {
            const url = new URL(raw, location.href);
            return isBlockedUrl(url.href);
        } catch {
            return false;
        }
    };

    const setupNavigation = () => {
        const onLocationChange = () => {
            if (checkCurrentLocation()) return;
            queueScan(document.documentElement);
            setTimeout(checkPageContent, CONTENT_CHECK_DELAY_MS);
        };

        if (window.navigation && typeof window.navigation.addEventListener === 'function') {
            window.navigation.addEventListener('navigate', event => {
                if (guardedUrl(event.destination.url)) {
                    if (event.cancelable) event.preventDefault();
                    showBlockedPage();
                }
            });
        } else {
            ['pushState', 'replaceState'].forEach(method => {
                const original = history[method];
                if (typeof original !== 'function') return;
                history[method] = function (...args) {
                    const result = original.apply(this, args);
                    onLocationChange();
                    return result;
                };
            });
            window.addEventListener('popstate', onLocationChange);
            window.addEventListener('hashchange', onLocationChange);
        }

        const originalOpen = window.open;
        window.open = function (url, ...rest) {
            if (url && guardedUrl(String(url))) {
                showBlockedPage();
                return null;
            }
            return originalOpen.call(this, url, ...rest);
        };

        const onLinkActivation = event => {
            const target = event.target;
            if (!target || typeof target.closest !== 'function') return;
            const link = target.closest('a[href], area[href]');
            if (link && isBlockedUrl(link.getAttribute('href'))) {
                event.preventDefault();
                event.stopImmediatePropagation();
                hideNode(link);
            }
        };
        document.addEventListener('click', onLinkActivation, true);
        document.addEventListener('auxclick', onLinkActivation, true);

        document.addEventListener('submit', event => {
            const form = event.target;
            if (!form || typeof form.getAttribute !== 'function') return;
            const action = form.getAttribute('action') || location.href;
            if (guardedUrl(action)) {
                event.preventDefault();
                showBlockedPage();
            }
        }, true);
    };

    const init = () => {
        if (isAllowedHost(location.hostname.toLowerCase())) return;
        if (checkCurrentLocation()) return;

        if (document.documentElement) {
            startScanning();
        } else {
            const observer = new MutationObserver(() => {
                if (!document.documentElement) return;
                observer.disconnect();
                startScanning();
            });
            observer.observe(document, { childList: true });
        }

        window.addEventListener('DOMContentLoaded', checkPageContent);
        setTimeout(checkPageContent, CONTENT_CHECK_DELAY_MS);
        setupNavigation();
    };

    init();
})();
