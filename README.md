<h1 align="center">BlockyNSFW</h1>

<p align="center">
  A small userscript that blocks adult websites and hides adult links, entirely inside your browser.
</p>

<p align="center">
  <a href="https://github.com/eskridd/BlockyNSFW/blob/main/blocky.user.js">Install</a>
  ·
  <a href="https://github.com/eskridd/BlockyNSFW/issues">Report an issue</a>
  ·
  <a href="https://github.com/eskridd">Author</a>
</p>

---

## Overview

BlockyNSFW makes unwanted adult content harder to reach. It checks every page you open, replaces blocked pages with a plain notice, and removes links that lead toward adult sites before you can click them. It has no dependencies, no network access and no settings to maintain.

## Features

| Feature | What it does |
| --- | --- |
| Domain blocking | Matches a built in list of known adult sites, including lookalike and hyphenated names. |
| TLD blocking | Blocks `.xxx`, `.adult`, `.porn` and `.sex` outright. |
| Keyword detection | Flags adult keywords in hostnames and URL paths, using whole word matching to avoid false positives. |
| Link removal | Hides links, iframes and forms that point to blocked destinations, including ones added later by the page. |
| Content check | Reads the page title, description, Open Graph tags, first heading and rating tag. |
| Navigation guard | Catches `window.open`, form submits, link clicks and single page app navigation. |
| Allowlist | Skips health, education and reference sites such as Wikipedia, NIH and Mayo Clinic. |

## Installation

1. Install a userscript manager such as [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. Open the [raw script](https://github.com/eskridd/BlockyNSFW/raw/refs/heads/main/blocky.user.js). Your manager will offer to install it.
3. Confirm the installation and make sure the script is enabled.

Updates are delivered through the manager using the `@updateURL` in the script header.

## How it works

1. **At load.** The script runs at `document-start`, before the page renders, and checks the hostname and URL against the domain list, TLD list and keyword patterns.
2. **On a match.** Loading is stopped and the page is replaced with a blocked notice.
3. **While browsing.** A batched observer scans newly added links, iframes and forms and hides any that point to blocked destinations.
4. **After load.** Page metadata and the main heading are checked. Strong keywords block the page immediately. Weaker ones only block when two or more distinct terms appear together.

## Customizing

Everything is defined at the top of `blocky.user.js`.

| Constant | Purpose |
| --- | --- |
| `BLOCKED_DOMAINS` | Site names to block. Use the name without the TLD, for example `example` for `example.com`. |
| `ALLOWLISTED_HOSTS` | Domains that are never blocked, including their subdomains. |
| `STRONG_KEYWORDS` | Terms that block on a single match. |
| `URL_WEAK_KEYWORDS` | Terms matched only as whole words in URLs. |
| `CONTENT_WEAK_THRESHOLD` | How many distinct weak terms on a page trigger a block. |

To request a site or keyword, open an [issue](https://github.com/eskridd/BlockyNSFW/issues). Editing the script yourself works too.

## Limitations

BlockyNSFW runs inside the browser, so it cannot guarantee complete coverage. It can miss:

- New or unknown domains
- URLs that avoid every listed name and keyword
- Content hosted on large general platforms
- Media embedded from other domains
- Pages in browsers or profiles where the script is not installed
- Situations where the script is disabled or edited

It can also block legitimate pages that happen to match a keyword. Add those sites to `ALLOWLISTED_HOSTS`.

For stronger protection, combine it with DNS filtering or a browser level blocker.

## Privacy

Everything runs locally. BlockyNSFW does not collect browsing history, send data anywhere, use analytics, track you, or require an account or external API.

## License

Released under the [MIT License](https://github.com/eskridd/BlockyNSFW/blob/main/LICENSE). Use, modify and distribute it freely.

<p align="center">
  <img src="https://raw.githubusercontent.com/eskridd/assets5b/main/spn.gif" alt="Null's third Banner GIF" width="50%" />
</p>
