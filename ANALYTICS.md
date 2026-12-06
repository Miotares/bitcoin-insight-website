# Umami event tracking

The site uses a self-hosted, cookieless Umami (`t.miotares.com`). Page views, referrer, UTM
parameters, country, device and browser are collected by Umami automatically. Everything below
is custom and lives in two places:

- `data-umami-event="..."` attributes on App Store and GitHub links (handled by Umami itself)
- [`assets/js/track.js`](assets/js/track.js), loaded on every page (all other events)

This file is excluded from the Jekyll build (`_config.yml`).

## Events

| Event | Fires when | Properties |
| --- | --- | --- |
| `appstore-click` | Any App Store link is clicked | `location` (nav/button/link), `section`, `page` |
| `github-click` | Any GitHub link is clicked | `location` (nav/button/link), `section`, `page` |
| `guide-click` | Link to a guide or the guides hub | `guide` (slug or `hub`), `source`, `from` (path) |
| `internal-click` | Link to another non-guide page (home, about) | `target`, `source`, `from` |
| `nav-click` | In-page anchor link (e.g. header nav on the homepage) | `target` (section id), `source` |
| `toc-click` | "On this page" link in a guide | `target` |
| `outbound-click` | Any other external link (e.g. mempool.space) | `host`, `source` |
| `contact-click` | `mailto:` link | `source` |
| `modal-open` | Privacy or Imprint opened | `modal` |
| `menu-toggle` | Mobile menu opened/closed | `state` |
| `carousel-click` | Screenshot carousel arrow | `direction` (prev/next) |
| `carousel-swipe` | First real swipe/scroll in the carousel (auto-advance excluded) | none |
| `faq-open` | A homepage FAQ question is opened | `question` |
| `section-view` | A homepage section is reached (once per visit) | `section` (features, explore, charts, wallets, security, widgets, compare, screenshots, faq, open-source) |
| `scroll-depth` | 25 / 50 / 75 / 100 % reached (guides: of the article, homepage: of the page) | `depth` |
| `engaged-time` | 30 / 60 / 120 seconds with the tab visible | `seconds` |
| `not-found` | The 404 page is shown | `path`, `referrer` |

`source` / `section` values: `nav`, `hero`, `cta`, `footer`, `related`, `hub`, `toc`, `callout`,
`faq`, `article`, a homepage section id, or `page`.

## Reports worth setting up in Umami

- **Journeys**: shows page-to-page and event-to-event paths, for example
  `/` → `section-view` → `guide-click` → `/guides/...` → `appstore-click`.
- **Funnel "Home → download"**: `/` → `scroll-depth` (25) → `appstore-click`.
- **Funnel "Guide → download"**: a guide URL → `scroll-depth` (50) → `appstore-click`.
- **Which guides convert**: filter `appstore-click` by property `page`.
- **Which sections lead to downloads**: break `appstore-click` down by `section`.
- **Content interest**: `faq-open` by `question`, `section-view` by `section`, `guide-click` by `guide`.

## Adding a new event

Use `umami.track('event-name', { prop: 'value' })` in code, or add
`data-umami-event="event-name"` (plus optional `data-umami-event-<prop>="value"`) to a link or
button. Use kebab-case names. Keep properties free of personal data. If tracking scope
changes, update the "Cookies and Website Analytics" section of the privacy policy in `index.html`.

## Local testing

Umami also records visits from `localhost`. Before testing locally run
`localStorage.setItem('umami.disabled', '1')` in the browser console, or filter by hostname in Umami.
