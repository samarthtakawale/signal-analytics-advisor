# Signal — Analytics Stack Advisor

Signal turns the supplied ten-vendor web-analytics research into a working
purchase decision. It asks for your primary job, traffic, budget, organization,
deployment, and must-haves. It removes tools that fail a hard requirement, scores
the rest on six weighted criteria, explains the winner, compares candidates,
builds an eight-week rollout plan, and exports a Markdown decision brief.

It works offline in the browser with a fixed planning rate. When online, it
fetches a live USD→INR exchange rate. There are no accounts, tracking scripts, or
vendor sponsorship.

## Quick start

Requires Node.js 20 or later (tested on Node 24).

```bash
npm start          # http://localhost:3003
npm test           # 20 engine and report tests
npm run check      # syntax checks for every module, then the test suite
npm run smoke      # 35 Playwright smoke tests in Chromium
```

`npm run smoke` needs the dev dependency and a browser once:

```bash
npm install
npx playwright install --with-deps chromium   # omit --with-deps if system libraries are present
```

The smoke run starts its own server on port 4173 and does not touch port 3003.

`PORT` and `HOST` are optional: `PORT=8080 HOST=127.0.0.1 npm start`.

## What you can do

| Route | Screen | Main actions |
| --- | --- | --- |
| `#/overview` | Overview | Read the market findings, trade-off map, job-based leaderboard, and sample shortlist. |
| `#/how-to` | How to use | Follow five short steps from profile setup to a shortlist, rollout plan, and shared brief. |
| `#/advisor` | Advisor | Set the profile and must-haves; get an immediate ranked shortlist with reasons, caveats, and a cost verdict. Save named scenarios and compare their shortlists side by side. |
| `#/compare` | Compare | Put up to three tools side by side on positioning, capability, cost, and risk. |
| `#/lab` | Decision lab | Move six weight sliders and watch scores and ranking update live. |
| `#/rollout` | Rollout plan | Generate five phases across eight weeks, a risk register, and a Markdown download for any tool. |
| `#/brief` | Research brief | Read the analysis, reference architecture, timeline, fact-check log, limits, and sources. |

The selected profile, weights, compare set, plan target, and saved scenarios
persist in `localStorage` under `signal-analytics-advisor-v1`, with a
`currency: "INR"` marker. "Reset" buttons clear parts of that state. The footer
action "Reset all saved data" clears the profile, weights, compare set, plan
tool, and saved scenarios, and removes the stored entry. Clearing site data also
returns everything to defaults. Saved data from before the currency marker is
migrated once: its budgets are reset to the current default because old values
may be USD, while other settings and saved scenarios are kept.

The same state also lives in the URL hash, so the address bar is a shareable
decision link. The app keeps the profile, custom weights, compare set, and plan
tool in the hash as you work, plus `cur=inr` to mark the currency. Opening a link
validates each value: unknown IDs, bad numbers, malformed weights, unknown tools,
and invalid plan targets fall back to safe defaults. A link with no currency
marker may hold a USD budget, so its budget is reset to the default and the user
sees a notice. A hash with share parameters wins over saved browser state.

Saved scenarios keep a named copy of the current profile and weights in the
same browser storage. The Advisor compares up to six saved shortlists side by
side. "Load" restores a scenario for editing; "Delete" removes it. Share links
do not include saved scenarios.

The Overview landing page adds a visual "pour" motion layer in
`src/landing-motion.js`: blocks settle in as they enter the viewport, and a slim
liquid rail on the right follows scroll progress on wide screens. The layer only
changes presentation: content is visible at rest, motion is skipped when
`prefers-reduced-motion: reduce` is set, and the rail is hidden below 1280 px.
Tune the feel in `POUR_SETTINGS`: `duration` (ms), `easing`, `rise` (px),
`stagger`, `triggerMargin` and `threshold` (when blocks start), and
`smoothing` (rail follow). Decorative CSS uses `--pour-ease` on
`.page-overview`. See `qa/overview-pour-1440.png`.

## Decision model in one screen

1. **Hard gate first.** A tool is excluded before scoring if it fails a stated
   must-have (HIPAA BAA, EU data residency, cookieless operation) or the chosen
   deployment mode. If nothing survives, the app says so instead of forcing a
   recommendation and offers buttons to remove individual constraints.
2. **Six criteria, 0–100.** Goal fit, privacy and compliance, budget fit, ease of
   use, capability depth, and data ownership. Profile defaults set raw weights
   from the primary job and organization type; every weight stays editable.
3. **Weights normalise to 100%.** Shares use largest-remainder rounding. If all
   sliders are zero, the model falls back to equal shares rather than dividing
   by zero.
4. **Score.** `Σ (criterion × normalised weight) ÷ 100`, rounded to a whole
   number. Ties break on goal fit, then privacy, then name.
5. **Cost fit.** The estimator compares an annual planning estimate with the
   stated budget. At or below budget scores 100; above budget the score falls
   smoothly toward 0 as cost rises above the budget. Quote-only placeholders are
   capped at 70 so they cannot outrank confirmed list prices on cost confidence
   alone.

Vendor prices and default budget anchors are stored in USD. `src/currency.js`
converts them to INR for budgets, estimates, labels, prose, and exports. When
online, the app fetches a live USD→INR rate from a public no-key endpoint
(ExchangeRate-API, with ECB rates via Frankfurter as fallback) and caches it in
`localStorage` for 1 hour. When offline or blocked, it uses the last cached
rate; with no cache it uses the fixed planning fallback `DEFAULT_USD_TO_INR`
(90, so ₹90 = $1). The footer and budget hint show the rate in use, its source,
and its update date. Rupee text is built with `inr(usd)` from USD amounts, so a
rate change needs no manual text edits. On a first load with no saved or
explicit budget, the default budget follows the live rate when it arrives. A
budget the user typed, a saved budget, or a numeric INR share budget is not
rewritten; Reset uses the current default. To pin a rate (tests do this), set
`localStorage['signal-usd-inr-pinned']` to the rate; the app then skips the
network fetch.

Cost estimates are planning aids, not quotes. They exclude staffing, taxes,
implementation partners, add-ons, and most hosting unless stated. Each tool
carries a confidence badge: Public list price, Planning estimate, or Quote
required. The estimator is in `src/data.js`; the scoring logic is in
`src/engine.js`.

## Data and corrections

The dataset covers ten tools as of 24 December 2026: Google Analytics 4, Adobe
Analytics, Matomo, Piwik PRO, Mixpanel, Amplitude, Snowplow, Fathom Analytics,
Hotjar (Contentsquare), and Statcounter.

The supplied brief is useful for categories and trade-offs, but eleven claims
needed correction or added detail before they could drive a decision. Examples:

- GA4 Standard has no web event cap; its real limits are 2/14-month retention,
  Exploration sampling above 10M events per query, and the 1M events/day standard
  BigQuery export.
- GA4 360 has no public list price; the brief's ~$150K/yr (~₹1.35Cr/yr) figure is
  Universal Analytics-era pricing.
- Adobe Analytics is not HIPAA-ready and does not offer a BAA for it; Customer
  Journey Analytics with Healthcare Shield is a separate service.
- Adobe Analytics lists US, UK, and Singapore processing locations, not an EU one.
- Mixpanel Free covers 1M events/mo; Amplitude Free and Plus cover 2M events/mo.
- Snowplow Community Edition is licensed for non-production use; managed options
  are quote-only.
- BAA availability is plan-specific for Piwik PRO, Mixpanel, and Amplitude, and
  Matomo Cloud does not offer a BAA.

All eleven entries are listed with sources on the Research brief screen and
included in exported briefs. Compliance notes summarise vendor documentation and
are not legal advice.

Prices and compliance notes were reviewed on 24 December 2026. Every screen
shows the review date and the next review date in the footer, and the exported
brief repeats both. The review limit is 90 days. When the snapshot is older, the
screen and the export show a warning, and `npm test` fails with a message that
asks you to check vendor pages and update `DATA_REVIEWED` and `DATA_SNAPSHOT`
in `src/data.js`.

## Project layout

```text
index.html              app shell, modal and toast containers
styles.css              complete visual system, responsive layout, print rules
server.mjs              zero-dependency static server with SPA fallback
playwright.config.mjs   smoke test config; starts the server on port 4173
src/
  data.js               vendors (USD prices), pricing calculators, criteria, timeline, fact checks, sources
  currency.js           live USD→INR fetch, cache, fallback rate, INR formatting, rate labels
  engine.js             profile and share-link validation, weights, cost model, constraints, ranking, rollout builder
  report.js             deterministic Markdown brief builder
  icons.js              inline SVG icon map
  views-core.js         header/footer, overview, advisor, compare renderers
  views-tools.js        lab, rollout, brief, and tool-sheet renderers
  app.js                state, persistence, hash routing, events, dialog, export
tests/engine.test.mjs   20 tests for pricing anchors, constraints, weights, ranking, rollout, report, freshness, currency rate updates, share links, scenarios
tests/smoke/            Playwright specs: routes, advisor, compare, lab, rollout, keyboard, persistence, currency, mobile, visual
  visual.spec.mjs-snapshots/  saved full-page images for the visual checks
assets/                 bundled fonts and favicon
qa/                     browser-check screenshots from the build loop
```

Architecture in brief:

- **Static SPA.** Hash routes keep hosting simple and make every screen
  linkable. `renderApp()` picks a view, replaces the shell, and binds only the
  screen-specific behaviour it needs.
- **Pure decision core.** `data.js` and `engine.js` have no DOM access. The same
  functions run in the browser, Node tests, and the report builder, so a CSV or
  PDF exporter can be added later without changing the model.
- **Server.** `server.mjs` serves `index.html`, `styles.css`, `src/`, and
  `assets/` with MIME types and `no-cache`; unknown extension-less paths fall
  back to the shell. Traversal attempts are rejected before any file read.
- **No build step.** Native ES modules and a single stylesheet. Fonts are
  self-hosted WOFF2 files. The only optional external request is the exchange
  rate fetch; the app still works offline with the cached or fixed rate.

## Testing and QA loop

`npm run check` is the fast, dependency-free gate:

- `node --check` parses `server.mjs` and every module in `src/`.
- `node --test tests/*.test.mjs` runs 20 tests covering:
  - dataset completeness and unique IDs;
  - weight normalisation for every organization × job pair;
  - profile sanitisation boundaries;
  - cost-fit curve and quote-placeholder cap;
  - pricing calculator anchors at multiple volumes, budgets, and deployment modes;
  - default ranking, constraint exclusions, impossible constraint stacks, and
    every eligible tool's blocker reasons;
  - ranking changes with budget and custom weights;
  - explanation content, rollout phases/tasks/owners/risks, and formatting;
  - Markdown brief completeness and rendering-defect checks for all ten tools;
  - price and compliance freshness, including a stale-snapshot check that fails
    when the review date is more than 90 days old;
  - share-link round-trip for the profile, weights, compare set, and plan tool,
    plus validation of invalid values, the `cur=inr` marker, and legacy budget reset;
  - one exchange-rate change updating costs, budget defaults, presets, prose,
    and rate labels without code edits;
  - saved-scenario validation, duplicate ID replacement, the six-scenario cap,
    and different shortlists for different profiles;
  - side-effect safety on input objects.

`npm run smoke` is the browser gate. It runs 35 Playwright tests in Chromium.
Tests pin the rate to 90 through `storageState` so screenshots and amounts stay
deterministic.

  - **Routes:** all seven screens render with the right title, active nav link,
    or footer link, and route marker; header navigation works; an unknown hash
    falls back to the overview; the header export downloads a Markdown brief
    with the expected content.
- **Advisor:** the default profile shows Matomo at 90 with ten eligible tools,
  two alternates, and a clean console; HIPAA filters to three tools; an
  impossible stack shows the no-result state and a relax button restores a
  result; goal and volume changes re-rank to Mixpanel; typed volume clamps to
  1,000; reset restores defaults.
- **Compare:** three-tool table, clear and empty state, "Use my top 3",
  full-basket toast, swap a tool by chip, and open/close the tool sheet from the
  table with Escape.
- **Decision lab:** slider changes update shares and ranking; shares always sum
  to 100; zero raw weights fall back evenly; reset restores the default weights.
- **Rollout:** five phases and risk cards for the default plan; switching to
  Snowplow shows the "Quote required" badge and quote notice; the Print button
  calls `window.print`, and print styles hide the header and page actions on
  the rollout plan and on the research brief.
- **Keyboard:** Tab reaches the chart bubbles with the `:focus-visible` style,
  Enter and Space open the tool sheet, and Escape closes it and returns focus
  to the bubble.
- **Persistence:** a custom goal, volume, privacy weight, compare set, and plan
  tool are restored after a full page reload.
- **Reset all:** the footer action clears the profile, weights, compare set, plan
  tool, and saved scenarios, removes the stored entry, and survives a reload.
- **Currency:** a legacy share link or saved browser data without the INR
  marker resets its budget and shows a notice; a mocked live rate updates
  prices, budget presets, labels, and the first-load default budget; typed and
  saved budgets stay unchanged; cache reuse, endpoint fallback, fixed-rate
  fallback, and malformed or future-dated cache entries are covered.
- **Share links:** state changes update the URL hash; a link opened in a clean
  browser restores the profile, custom weights, compare set, and plan tool; bad
  share parameters are cleaned and fall back to safe defaults.
- **Saved scenarios:** empty and duplicate names show a toast; saving "Now" and
  "After HIPAA BAA" shows both shortlists side by side; scenarios survive a
  reload; loading restores custom weights; deleting returns the empty state.
- **Landing motion:** hero blocks animate in and the liquid scroll rail follows
  scrolling; with reduced motion, the content stays visible, the rail is hidden,
  and the landing page has no sideways overflow.
  - **Mobile (390 px):** all seven routes have no sideways page scroll; the chart
  swipe hint is visible; the nav reaches the research brief; the active nav tab
  is fully visible on every route; only the active goal tile shows a check; the
  compare table shows its sideways-scroll hint and scrolls inside its card, and
  the cost note sits close to the "Recalculate" button.
- **Visual images (1440 px and 390 px):** every screen is compared with a saved
  full-page image in `tests/smoke/visual.spec.mjs-snapshots/`. Images are
  compared with Playwright's default color tolerance; any pixel outside that
  tolerance fails the test. Refresh the images after an intended visual change
  with `npx playwright test visual --update-snapshots`.

Browser acceptance was also checked by hand at 1440 px and 390 px, including:

- every route reached from the header, with no page-level horizontal overflow;
- default profile → Matomo 90; product profile → Mixpanel; HIPAA filter → three
  eligible tools; self-host + HIPAA + EU + cookieless → zero eligible with a
  working relax button; profile reset;
- typed numeric boundaries (volume 0 clamps to 1,000; empty keeps the prior
  value; negative budget clamps to 0);
- compare add/remove/full-toast, "use my top 3", clear, and restore;
- tool sheet from a chart bubble by mouse and keyboard, Escape and close button;
- Decision Lab sliders, zero-weight fallback, and reset;
- rollout tool switching, GA4 must-have blocker notice, Snowplow "Quote
  required" badge and copy;
- Research brief timeline layout at desktop and mobile, TOC jump offset, and
  open/close fact-check items;
- Markdown download from both the header and rollout screen, print handler, and
  state restoration after a full page reload;
- mobile navigation horizontal scroll reaching "Research brief", and only the
  active goal tile showing a check mark.

Defects found and fixed during that loop:

- chart labels for Hotjar and Statcounter overlapped; both labels now sit to the
  right of their bubbles without crossing each other;
- low-confidence quote placeholders could outrank confirmed prices on cost; the
  cap moved from 85 to 70 and a "Quote required" badge was added to rollout plans;
- the research timeline hid most milestones in a horizontal scroller and would
  clip in print; it is now a wrapping grid showing all nine events;
- all goal tiles showed check marks on small screens; only the active goal does;
- rollout wording called every non-quote cost a "list price"; medium-confidence
  estimates now say "planning estimate" with hosting/usage assumptions;
- static files were served with a 5-minute cache; the local server now sends
  `no-cache` so edits appear on reload.

Remaining limits: the smoke suite covers routes, main flows, print styles,
keyboard chart access, reload persistence, and full-page image comparisons of
all screens at desktop and mobile widths. The saved images depend on the
Chromium and font setup, so refresh them after an intended visual change.
Interaction states (open dialogs, hover, focus) are not in the saved images.
Scores are a decision aid, not a benchmark; vendor pricing and compliance terms
change and must be confirmed in writing before purchase.

## QA references

Screenshots from the check pass are in `qa/` (desktop 1440 px and mobile 390 px).
Open `qa/overview-1440.png`, `qa/advisor-1440.png`, `qa/compare-1440.png`,
`qa/lab-1440.png`, `qa/rollout-1440.png`, `qa/brief-1440.png`,
`qa/mobile-overview.png`, `qa/mobile-advisor.png`, and `qa/scenarios-1440.png`
(populated saved-scenario comparison).
