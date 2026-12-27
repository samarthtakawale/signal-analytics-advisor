# Signal — Analysis and Project Plan

Delivered: 24 December 2026 · Project: Signal, Analytics Stack Advisor
Status: live on GitHub Pages at https://samarthtakawale.github.io/signal-analytics-advisor/.

## 1. Analysis of the research brief

The supplied report covers ten analytics products and compares deployment, data
collection, metrics, privacy, scale, pricing, reporting, alerts, and use cases.
Its strategic conclusions hold:

- There is no single best tool. The market segments into web analytics, product
  event analytics, behavioral UX, enterprise suites, and warehouse pipelines.
- GA4 is the default for broad web traffic because it is free and integrates
  with Google Ads; it is weak as a product-analytics or UX tool.
- Privacy and data ownership are buying gates, not feature preferences. Matomo,
  Piwik PRO, Fathom, and Snowplow win different parts of that requirement.
- Product analytics (Mixpanel, Amplitude) answer event, funnel, cohort, and
  retention questions; they are not replacements for traffic analytics.
- Hotjar describes interaction (heatmaps, recordings); it does not replace a
  traffic analytics system.
- Volumes, retention, and add-ons decide the bill more than the entry price.

The brief also contains factual errors and ambiguous claims that would produce a
wrong purchase decision if built into a tool unchanged. The project therefore
treated the brief as a research draft and corrected the dataset against vendor
pages and supporting sources checked on 24 December 2026.

| Claim in brief | Finding used in Signal |
| --- | --- |
| GA4 free tier has a 50K-event cap | Standard GA4 has no web event cap. Real limits: 2 or 14 months retention, Exploration sampling above 10M events/query, 1M events/day standard BigQuery export. |
| GA4 360 costs about $150K+/yr | Google publishes no list price. Reported entry is near ₹45L/yr for the first 25M events/mo (about $50K); $150K (~₹1.35Cr) was Universal Analytics-era pricing. |
| Adobe Analytics can sign HIPAA BAAs | Adobe says Adobe Analytics is not HIPAA-ready and offers no BAA. CJA with Healthcare Shield is the separate HIPAA-ready service. |
| Adobe Analytics has US/EU hosting | Listed processing locations are US, UK, and Singapore; no EU location. |
| Matomo 4 released around 2025 | Matomo 4.0 shipped November 2020; Matomo 6 shipped November 2026. |
| Mixpanel free up to ~20M events | Free covers 1M events/mo; paid tiers run for 2M–70M events/mo. |
| Amplitude free ~10M events | Free and Plus include 2M events/mo; Plus is self-serve to 70M. |
| Fathom starts at $14/mo | Entry is about ₹1,350/mo or ₹13,500/yr for 100K pageviews (USD list price $15/mo or $150/yr). |
| Snowplow open-source is free for production | Community Edition is non-production only; Cloud, BYOC, and production self-host licences are quote-based. |
| Hotjar paid plans start ~$80/mo | Hotjar (now Contentsquare) Growth starts at about ₹3,510/mo billed yearly (USD list price $39/mo); Free covers up to 200K sessions with sampled replays. |
| BAA availability unclear | Piwik PRO: Enterprise BAA, included in Healthcare Enterprise. Mixpanel: qualifying Enterprise plans. Amplitude: Growth and Enterprise. Matomo Cloud: no BAA. |

Anecdotal usage shares in the brief (for example GA4 ≈82.7%, Snowplow ≈2.2%)
are labelled as reported by the brief, not re-measured. Compliance summaries are
not legal advice.

## 2. Product decision

Instead of producing another static report, the project packages the analysis as
a working decision tool. The product brief:

- **Primary user:** a founder, engineering lead, or procurement-minded analyst
  choosing a first or replacement analytics stack.
- **Job to be done:** turn research into a defensible shortlist, a cost check,
  and a rollout plan that can go to approval.
- **Core promise:** constraints eliminate first; scores explain the rest; every
  number is traceable to a stated assumption or source.
- **In scope:** tenant-free offline web app; ten-tool dataset; hard filters;
  weighted scoring; cost estimator; comparison; editable weights; eight-week
  rollout plans; risk register; Markdown export; print; shareable decision
  links; saved scenarios with side-by-side shortlist comparison; landing page
  restyle with reduced-motion-aware pour scroll motion; research brief with
  fact-check log; responsive layout; unit tests and browser QA.
- **Out of scope:** accounts, backend database, live vendor quotes, real-time
  vendor pricing feeds, legal advice, and a general-purpose BI dashboard.

## 3. Architecture

```text
Browser
  index.html + styles.css
        │
        ▼
  src/app.js ── state (profile, weights, compare, planTool, scenarios)
        │         ├─ localStorage: signal-analytics-advisor-v1 (currency: INR marker)
        │         ├─ hash router: overview | how-to | advisor | compare | lab | rollout | brief
        │         ├─ delegated actions, dialog, toast, Markdown download
        │         ▼
  views-core.js / views-tools.js  (HTML renderers)
        │
        ▼
  engine.js + data.js + report.js + currency.js  (pure functions, no DOM)
        ▲
        └─ tests/engine.test.mjs

server.mjs: zero-dependency static server, MIME types, SPA fallback, path guard
assets/: self-hosted fonts and favicon
currency.js: public no-key USD→INR rate at runtime, 1-hour cache, fixed ₹90=$1 fallback
Exchange-rate endpoints: open.er-api.com (primary), api.frankfurter.dev (fallback)
```

Key architectural choices:

1. **Pure core, thin shell.** Pricing, constraints, scoring, rankings, and
   rollout generation are exported functions. This makes edge cases testable in
   Node and keeps rendering free of business logic.
2. **Zero dependencies.** No framework, bundler, or package install is needed to
   run or test the app. Native ES modules and Node's built-in test runner cover
   the project.
3. **Hash routing.** Seven routes remain linkable, refresh-safe, and deployable on
   any static host without rewrite rules. The hash also carries the decision
   state (profile, weights, compare set, plan tool) and a `cur=inr` marker, so
   any screen is a shareable link. Unmarked legacy budgets are reset to the
   default with a notice. Share parameters are validated on load. Rendering
   focuses `<main>` after route changes for keyboard and screen-reader users.
4. **Progressive detail.** Overview → Advisor → Compare → Lab → Rollout →
   Brief; any tool can be opened in a native `<dialog>` sheet from a chart,
   ranking row, or compare header. Escape and backdrop click close it.
5. **Design system.** Instrument Serif display type, Manrope body type, JetBrains
   Mono labels; forest/cream/lime palette; responsive two-column desktops and
   single-column mobile; print rules that remove chrome and keep core content.

## 4. Decision model

### Hard constraints (run before scoring)

| Must-have | Rule | Eligible tools |
| --- | --- | --- |
| HIPAA / BAA | Vendor offers a BAA for the product | Amplitude, Mixpanel, Piwik PRO |
| EU data residency | EU hosting or self-hosting where region is chosen | Amplitude, Matomo, Mixpanel, Piwik PRO, Snowplow |
| Cookieless operation | Runs without cookies by design | Fathom, Matomo, Snowplow |
| Self-host option | Vendor can be self-hosted | Matomo, Piwik PRO, Snowplow |
| Cloud only | Excludes vendors without a cloud/managed option | All tools with a cloud or managed path (prices cloud plans where configured) |

Every excluded tool keeps its blocker reasons and diagnostic fit data, but cannot
be recommended. When the intersection is empty, the Advisor shows an honest
no-result state with buttons to remove each active constraint, then a link to
reset the profile. This is tested directly.

### Criteria and weights

Six 0–100 criteria: goal fit, privacy and compliance, budget fit, ease of use,
capability depth, and data ownership. Defaults derive from organization type and
primary job, then normalise to 100 integer points using largest-remainder
rounding. Users can edit raw sliders (0–50) in the Decision lab; shares
recalculate live with a zero-sum fallback to equal weights.

`score = round(Σ(criterion_i × weight_i) / 100)`. Ties break on goal fit, then
privacy, then name.

### Cost estimator

Each vendor has a deterministic annual calculator driven by monthly volume,
budget, deployment, and (where relevant) organization type. Estimates carry one
of three confidence labels:

- **Public list price:** published self-serve tiers, with the basis and
  exclusions stated (for example GA4 Standard ₹0, Fathom tiers, Mixpanel and
  Amplitude self-serve tiers, Statcounter).
- **Planning estimate:** a defensible scenario from public inputs, such as
  Matomo self-hosted ₹0 licence cost, Matomo Cloud tiers, Piwik PRO entry,
  Hotjar Growth reference point, or Snowplow's self-hosted infrastructure floor.

Vendor prices and budget anchors are stored in USD. `src/currency.js` converts
them at the current USD→INR rate for every estimate, budget preset, prose
figure, label, and export. The live rate comes from a public no-key endpoint,
is cached for 1 hour, and falls back to the cached rate or fixed ₹90 = $1 when
offline. A rate change needs no manual text edits.
- **Quote required:** placeholder used only to keep a vendor comparable (Adobe
  Analytics, enterprise Piwik PRO, Snowplow Cloud/BYOC).

Cost score is 100 at or below budget, then declines linearly to 0 at 4× budget.
Low-confidence placeholders are capped at 70 so an unknown price
cannot beat a known price on cost confidence. Snowplow's self-host infrastructure
floor represents infrastructure only: it excludes a production licence quote,
warehouse cost, and data-engineering time, and Community Edition is non-production.

### Rollout generator

Each selected tool produces five phases across eight weeks: align and approve,
design the tracking plan, instrument and integrate, pilot and validate, launch
and operate. Each phase has a week band, tasks, an accountable owner, and exit
criteria. Tool-specific integration, validation, and first risks come from the
vendor dataset; budget-over, must-have-failure, and compliance/retention risks
are appended from the active profile. A plan can be generated for an excluded or
over-budget tool, with a prominent warning rather than a silent pass.

## 5. Delivery milestones (all complete)

| Milestone | Output | Verification |
| --- | --- | --- |
| M0 Research analysis | Corrections list, source links, scope, decision model | Eleven fact-check entries rendered on the Research brief and included in reports |
| M1 Dataset and model | `src/data.js`, `src/currency.js`, `src/engine.js`, `src/report.js` | 20 passing unit/report tests |
| M2 Experience design | `styles.css`, seven route views, tool dialog, responsive and print rules | Desktop 1440 px and mobile 390 px browser captures |
| M3 Interaction layer | State, localStorage, routing, filters, compare, lab, rollout, export | Browser acceptance flows, persistence reload, downloads |
| M4 QA loop | First browser pass, defect fixes, re-run, cleanup review | See section 6; 20/20 engine tests and 35/35 smoke tests pass |
| M5 Handoff | `server.mjs`, `README.md`, `PLAN.md`, QA screenshots, Playwright smoke suite | `npm run check`; `npm run smoke`; local server smoke checks |

## 6. Test and QA loop

The working loop was: change → run the smallest relevant check → inspect the
real surface in Chromium → fix the cause → re-run.

### Automated gates

`npm run check` runs `node --check` over `server.mjs` and all nine modules in
`src/`, then `node --test tests/*.test.mjs`. The 20 tests cover dataset
integrity, weight normalisation across every org/job combination, sanitation
boundaries, cost-fit curve, placeholder cap, pricing anchors at multiple
volumes/budgets/deployments, default ranking, hard constraints, impossible
constraint combinations, cost and weight sensitivity, explanations, rollout
plans for all tools, formatting, Markdown report validity, price and compliance
freshness (a test fails when the 24 December 2026 snapshot is more than 90 days
old), exchange-rate updates to costs, budgets, presets, and prose, share-link
encoding and validation including the currency marker, saved-scenario validation
and shortlist differences, and input immutability.

`npm run smoke` runs `tests/smoke/*.spec.mjs` with Playwright in Chromium. The
config starts `server.mjs` on port 4173, uses a 1440 × 1000 desktop viewport by
default, and a 390 × 844 viewport for the mobile spec. Thirty-three tests cover
all seven routes (title, active nav, fallback, export download), currency
migration, live-rate update, cache reuse, endpoint fallback, fixed-rate
fallback, and invalid cache handling, the advisor
(default, constraints, no-result relax, goal and volume changes, clamp, reset),
the compare basket (clear, top three, full toast, swap, tool sheet),
the decision lab (shares, zero-weight fallback, reset), the rollout plan
(phases, Snowplow quote switch, Print button and print styles on the plan and
brief), chart keyboard access (Tab focus, Enter and Space open the sheet,
Escape returns focus), state after a full page reload (profile, weights, compare
set, plan tool), shareable URL hashes (state kept in sync, restore in a clean
browser, invalid values cleaned), saved scenarios (name checks, side-by-side
shortlists, reload persistence, load and delete), reset-all clearing saved state,
landing motion (entry pour, scroll rail, reduced-motion fallback), and mobile
layout (no page overflow on every route, nav, goal check, internal table scroll,
compare swipe hint, active nav tab fully visible, compare footer spacing). Two
visual tests compare full-page images of all seven screens at
1440 px and 390 px against `tests/smoke/visual.spec.mjs-snapshots/` (compared
with Playwright's default color tolerance; refresh with `npx playwright test
visual --update-snapshots`). Each screen test also asserts that no page or console
error occurred.

### Browser acceptance matrix

Checked in Chromium at 1440 × 1000 and 390 × 844; the main flows are now locked
in by `npm run smoke`:

| Area | Checks performed | Result |
| --- | --- | --- |
| All routes | Header navigation, title updates, scroll reset, focus moves to `<main>` after route change, no page-level horizontal overflow at 390 px | Pass |
| Overview | Hero, sample shortlist buttons, chart bubble click and keyboard Enter open tool sheet, Escape closes, legend, job lists | Pass after label fix |
| Advisor default | Matomo 90 / Fathom 80 / GA4 76; 10 eligible; tags and cost verdict | Pass |
| Advisor logic | Product 10M at ₹4.5L → Mixpanel top (after cap fix); ₹90L + HIPAA → 3 eligible, Mixpanel; self-host → Piwik PRO; EU + cookieless → 0 eligible and no false pick; relax constraint; reset profile | Pass |
| Advisor inputs | Quick chips, typed values, 0 → 1,000 clamp, empty keeps previous, negative budget → 0, all results refresh in place | Pass |
| Compare | Three-tool table, full-basket toast, remove/add chips, "Use my top 3", clear, empty state, restore | Pass |
| Decision lab | Raw slider change updates normalised shares and ranking; shares always sum to 100; zero weights fall back evenly; reset restores defaults | Pass |
| Rollout | Default Matomo plan, GA4 switch, Snowplow "Quote required" badge and notice, GA4 fails HIPAA notice, 5 phases, risk cards, focus restored to select | Pass |
| Research brief | All sections, 9 milestones in a wrapping grid, 11 fact items, sources with `target=_blank rel="noopener noreferrer"`, TOC jump lands 18 px below the sticky header | Pass after timeline fix |
| Export and print | Header and rollout Markdown downloads produce a complete Markdown brief (about 10 KB); toast copy; print button invokes `window.print`; brief contains profile, recommendation, scorecard, rollout, assumptions, corrections | Pass |
| Persistence | Custom profile, custom weights, compare list, and plan target restored after full reload; clean state on cleared storage | Pass |
| Mobile | 390 px routes render with no page overflow; compare/score tables scroll inside their cards with peeking next column; chart hints sideways scroll; header nav scrolls to "Research brief" and navigates; only active goal tile shows a check | Pass after fixes |
| Console | No page errors or console errors during the fresh-module pass | Pass |

### Defects caught by the loop and fixed

1. **Chart label collision.** Hotjar and Statcounter bubbles are close, and the
   label placement put "Hotjar" under Statcounter's bubble. Labels now sit to the
   right of their own bubbles and were re-checked on the desktop screenshot.
2. **Self-host quote beat a confirmed product price.** Snowplow's placeholder
   floor outranked Mixpanel for a 10M-event product profile. Quote placeholders
   now cap at 70 on cost fit, so Mixpanel leads with Snowplow third. The test
   assertion was updated to the intended 70 cap rather than weakened.
3. **Timeline hid eight of nine milestones.** The rail was a fixed horizontal
   scroller with no visual cue and would clip in print. It is now a wrapping grid
   (3 columns at desktop width, 1 at 390 px) showing every event.
4. **All goal check marks appeared on mobile.** Mobile CSS displayed checks on
   unselected goal tiles. The rule now targets only `.goal-option.is-active`.
5. **Over-claiming cost language.** Medium-confidence estimates were described
   as list-price estimates in rollout tasks. They now say "planning estimate,
   its hosting and usage assumptions, and renewal terms"; quote-required tools
   get a rollout badge.
6. **Stale assets while editing.** The local server originally sent a 5-minute
   cache header, so browser fixes did not appear on reload. All responses now
   send `Cache-Control: no-cache`.
7. **Reduced motion and key handling.** Smooth scrolling now respects
   `prefers-reduced-motion`; global Enter/Space activation for SVG chart points
   was verified in the browser.

### Cleanup after the fresh-eyes review

- Removed unused imports and dead exports (`criteriaContributions`,
  `validateProfile`, `SAMPLE_PROFILE`, `NAV_ITEMS` export, `DEFAULT_PROFILE`
  export, unused report/engine imports).
- Removed the QA-only `window.__SIGNAL__` global from `src/app.js`; the smoke
  suite checks the real DOM instead.
- Removed dead CSS (`.badge-lime`, `.facts-card`) and two redundant mobile
  `.goal-check` override blocks; the base rules already hide checks on inactive
  goal tiles.
- Removed the duplicate `dev` script from `package.json`; `npm start` covers it.
- Added `tests/smoke/`, `playwright.config.mjs`, `.gitignore`, and the
  `npm run smoke` script.

### Known limitations and residual risks

- The Playwright smoke suite covers routes, main flows, print styles, keyboard
  chart access, reload persistence, and full-page image comparisons of all six
  screens at desktop and mobile widths. The saved images depend on the Chromium
  and font setup; refresh them after an intended visual change. Open dialogs,
  hover, and focus states are not covered by the saved images.
- Prices, packaging, and BAA plan coverage change. The dataset is explicitly a
  24 December 2026 snapshot; quote-based vendors must be confirmed in writing.
  The review date and next review date are shown in the footer on every screen
  and in the exported brief. The unit test fails after 90 days, and the screen
  and export add a warning when the snapshot is stale.
- Usage shares come from the supplied brief and were not independently
  re-measured.
- Cost estimates exclude most people, partner, tax, and integration costs. Total
  cost of ownership should be validated in procurement.
- Scores encode the research brief's judgement and the engineering weighting
  choices; they are not a vendor benchmark.
- The app is deployed as a static site on GitHub Pages. The live rate needs
  access to one public exchange-rate endpoint; offline use falls back to the
  cached or fixed planning rate. Restrict project docs/tests on the host if
  needed.

## 7. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Research claims drift from vendor pages | Wrong shortlist or compliance claim | Fact-check log with sources; review date on every screen and export; 90-day freshness test and stale warning; confidence labels on costs |
| Weighted score hides a fatal mismatch | Recommending a non-compliant vendor | Hard constraints always applied before scoring; explicit excluded list with reasons; no-result state instead of false positive |
| Quote placeholders look precise | Budget approval on a placeholder | Confidence tiers, 70-point cap, "Quote required" badges, notice text, and assumptions in exports |
| Self-host TCO understated | Underfunded rollout | Basis and exclusions shown; rollout risk register covers orphaned self-hosting and plugin creep |
| Mobile tables or charts hide content | Missed tools or columns | Internal horizontal scroll with visible next column/edge, explicit scroll hints, no page-level overflow |
| Single-maintainer UI regressions | Broken flow after changes | Pure engine tests plus documented browser matrix; separate renderers and shared helpers |

## 8. Definition of done

- [x] Research analysed and unreliable claims corrected with sources.
- [x] Working selection app covering advisor, compare, lab, rollout, brief, and
      overview.
- [x] Hard-constraint-first scoring and honest no-result behavior.
- [x] Deterministic pricing calculators with confidence labels.
- [x] Markdown export and print support.
- [x] 20 unit/report tests passing; syntax checks for every source module.
- [x] 35 Playwright smoke tests passing across routes, currency migration and
      live rate, first-load default budget, cache and fallback paths, advisor, compare, lab, rollout,
      keyboard, persistence, share links, saved scenarios, reset-all, landing
      motion, mobile, and saved full-page images for all seven screens at
      desktop and mobile sizes; fixes re-verified; clean console.
- [x] Server smoke checks: HTTP 200 for app assets, 404 for unknown assets, 400
      for traversal, SPA fallback serving the shell.
- [x] README, PLAN, and QA screenshots in the sandbox.

## 9. Sensible next steps (not built)

- A generated PDF version of the brief.
- Optional CSV import/refresh path for procurement-supplied quotes.
- Additional tools from the broader market (Plausible, Simple Analytics,
  Cloudflare Web Analytics, Microsoft Clarity) once their pricing is fact-checked.
