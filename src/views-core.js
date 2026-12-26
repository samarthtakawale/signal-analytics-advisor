import {
  TOOLS,
  NEEDS,
  ORG_TYPES,
  CRITERIA,
  DEPLOYMENT_OPTIONS,
  MUST_HAVES,
  FAMILIES,
  DATA_SNAPSHOT,
  FACT_CHECKS,
} from './data.js';
import { inr, rateLabel } from './currency.js';
import {
  MAX_SCENARIOS,
  getNeed,
  getOrg,
  getTool,
  formatCount,
  formatMoneyFull,
  estimateCost,
  scoreTools,
  createDefaultProfile,
  explainPick,
  resultTags,
  formatCurrency,
  confidenceLabel,
  getDataFreshness,
  getBudgetPresets,
} from './engine.js';
import { icon } from './icons.js';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: 'compass' },
  { id: 'advisor', label: 'Advisor', icon: 'sliders' },
  { id: 'compare', label: 'Compare', icon: 'columns' },
  { id: 'lab', label: 'Decision lab', icon: 'flask' },
  { id: 'rollout', label: 'Rollout plan', icon: 'map' },
  { id: 'brief', label: 'Research brief', icon: 'book' },
];

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

export function familyDot(family) {
  const item = FAMILIES[family] || FAMILIES.web;
  return `<span class="family-dot" style="background:${item.color}" aria-hidden="true"></span>`;
}

export function badge(text, tone = 'neutral') {
  return `<span class="badge badge-${tone}">${esc(text)}</span>`;
}

export function scoreTone(score) {
  if (score >= 80) return 'high';
  if (score >= 60) return 'mid';
  if (score >= 40) return 'low';
  return 'bad';
}

export function renderScoreRing(score, theme = 'dark') {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  return `<div class="score-ring ${theme === 'light' ? 'on-light' : ''}" role="img" aria-label="Weighted score ${score} out of 100">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="ring-track" cx="60" cy="60" r="${radius}"></circle>
      <circle class="ring-fill" cx="60" cy="60" r="${radius}" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
    </svg>
    <div class="score-ring-text"><strong>${score}</strong><span>match</span></div>
  </div>`;
}

export function renderHeader(route) {
  const links = NAV_ITEMS.map(
    (item) =>
      `<a class="nav-link${item.id === route ? ' is-active' : ''}" href="#/${item.id}"${
        item.id === route ? ' aria-current="page"' : ''
      }>${icon(item.icon, 'nav-icon')}<span>${item.label}</span></a>`,
  ).join('');
  return `<header class="site-header">
    <div class="header-inner">
      <a class="brand" href="#/overview" aria-label="Signal home">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M7 20c4-7 14-11 19-8" fill="none" stroke="#d8f36b" stroke-width="3" stroke-linecap="round"/><path d="M9 24c3.5-4.5 10-6 14.5-4" fill="none" stroke="#f7f2e8" stroke-width="3" stroke-linecap="round" opacity=".82"/><circle cx="24" cy="11" r="2.5" fill="#d8f36b"/></svg>
        </span>
        <span class="brand-text"><strong>Signal</strong><small>Stack advisor</small></span>
      </a>
      <nav class="main-nav" aria-label="Primary"><div class="nav-track">${links}</div></nav>
      <button type="button" class="btn btn-outline btn-sm export-btn" data-action="export-brief">${icon('download')}<span>Export brief</span></button>
    </div>
  </header>`;
}

export function renderFooter() {
  const freshness = getDataFreshness();
  return `<footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-brand">
        <a class="brand brand-footer" href="#/overview" aria-label="Signal home">
          <span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M7 20c4-7 14-11 19-8" fill="none" stroke="#d8f36b" stroke-width="3" stroke-linecap="round"/><path d="M9 24c3.5-4.5 10-6 14.5-4" fill="none" stroke="#f7f2e8" stroke-width="3" stroke-linecap="round" opacity=".82"/><circle cx="24" cy="11" r="2.5" fill="#d8f36b"/></svg></span>
          <span class="brand-text"><strong>Signal</strong><small>Stack advisor</small></span>
        </a>
        <p>Evidence-based analytics selection for teams that have to defend the decision.</p>
      </div>
      <div class="footer-col">
        <span class="footer-title">Workflow</span>
        <a href="#/how-to">How to use</a>
        <a href="#/advisor">Build a shortlist</a>
        <a href="#/lab">Tune the model</a>
        <a href="#/rollout">Plan the rollout</a>
        <button type="button" class="footer-link-btn" data-action="reset-all">Reset all saved data</button>
      </div>
      <div class="footer-col">
        <span class="footer-title">Evidence</span>
        <a href="#/brief">Research brief</a>
        <button type="button" class="footer-link-btn" data-action="export-brief">Download brief (.md)</button>
        <a href="#/compare">Compare 10 tools</a>
      </div>
      <div class="footer-col footer-col-wide">
        <span class="footer-title">Data snapshot</span>
        <p><strong>Reviewed ${esc(DATA_SNAPSHOT)}</strong> · Next review ${esc(freshness.nextReviewLabel)}. INR estimates converted from USD list prices at the ${rateLabel()}, not quotes. ${FACT_CHECKS.length} corrections to the source brief. Scores are a decision aid, not legal or procurement advice.</p>
        ${freshness.stale ? `<p class="footer-stale">Review overdue: prices and compliance were checked ${freshness.ageDays} days ago. Check vendor pages before you rely on them.</p>` : ''}
      </div>
    </div>
    <div class="footer-base"><span>© 2026 Signal</span><span>Built as a self-contained decision project.</span></div>
  </footer>`;
}

export function pageHead(kicker, title, lead, extra = '') {
  return `<header class="page-head">
    <div class="page-head-copy"><span class="eyebrow">${kicker}</span><h1>${title}</h1><p class="page-lead">${lead}</p></div>
    ${extra}
  </header>`;
}

export function renderHowToPage() {
  const steps = [
    {
      kicker: 'Step 01',
      title: 'Set your profile',
      body: 'Open Advisor. Choose your primary job, monthly interactions, annual budget, organization, deployment preference, and must-haves. The shortlist updates as you change each input.',
      actions: [['#/advisor', 'Open Advisor', 'btn-primary']],
    },
    {
      kicker: 'Step 02',
      title: 'Read the shortlist',
      body: 'Start with the best fit card. Check the score, cost estimate, budget verdict, reasons, and warnings. Then compare it with the runner-up cards.',
      actions: [],
    },
    {
      kicker: 'Step 03',
      title: 'Save and compare options',
      body: 'Save the current profile as a scenario. Change one requirement and save again. Compare up to six shortlists side by side, or place up to three tools side by side in Compare.',
      actions: [['#/advisor', 'Save a scenario', 'btn-outline'], ['#/compare', 'Open Compare', 'btn-outline']],
    },
    {
      kicker: 'Step 04',
      title: 'Tune the weights',
      body: 'Open Decision lab. Move the six weight sliders and watch scores and ranking update. Use Reset to profile defaults if you want to start again.',
      actions: [['#/lab', 'Open Decision lab', 'btn-outline']],
    },
    {
      kicker: 'Step 05',
      title: 'Plan, export, and share',
      body: 'Open Rollout plan to pick a tool and download the eight-week plan. Use Research brief for sources. Export brief downloads a summary. Copy the address bar link to share your inputs.',
      actions: [['#/rollout', 'Open Rollout plan', 'btn-outline'], ['#/brief', 'Open Research brief', 'btn-outline']],
    },
  ];

  const cards = steps
    .map(
      (step) => `<article class="howto-step card">
        <span class="howto-kicker">${step.kicker}</span>
        <h2>${step.title}</h2>
        <p>${step.body}</p>
        ${step.actions.length ? `<div class="howto-actions">${step.actions
          .map(([href, label, tone]) => `<a class="btn ${tone} btn-sm" href="${href}">${label} ${icon('arrow')}</a>`)
          .join('')}</div>` : ''}
      </article>`,
    )
    .join('');

  return `<div class="page page-howto">
    ${pageHead('How to use', 'A short guide to <em>Signal.</em>', 'Five steps from your requirements to a shortlist, a rollout plan, and a brief you can share.')}
    <div class="howto-grid">${cards}</div>
    <div class="howto-note card">
      <p><strong>Your data stays in this browser.</strong> No account is needed. To clear your profile, weights, compare set, saved scenarios, and plan target, use <em>Reset all saved data</em> in the footer.</p>
      <a class="btn btn-primary btn-sm" href="#/advisor">Start with Advisor ${icon('arrow')}</a>
    </div>
  </div>`;
}

export function profilePills(profile) {
  const chips = [];
  chips.push(getNeed(profile.goal).short);
  chips.push(getOrg(profile.org).label);
  chips.push(`${formatCount(profile.volume)} / mo`);
  chips.push(`${formatMoneyFull(profile.budget)} budget`);
  if (profile.deployment === 'cloud') chips.push('Cloud only');
  if (profile.deployment === 'selfHosted') chips.push('Self-host required');
  if (profile.mustHaves.hipaa) chips.push('HIPAA / BAA');
  if (profile.mustHaves.euResidency) chips.push('EU residency');
  if (profile.mustHaves.cookieless) chips.push('Cookieless');
  return chips.map((chip) => `<span class="mini-chip">${esc(chip)}</span>`).join('');
}

export function sectionHead(kicker, title, lead = '', extra = '') {
  return `<div class="section-head">
    <div><span class="eyebrow">${kicker}</span><h2>${title}</h2>${lead ? `<p>${lead}</p>` : ''}</div>
    ${extra}
  </div>`;
}

// ── Overview ─────────────────────────────────────────────────────────────────

const CHART_LABEL_POSITIONS = {
  ga4: { dx: 14, dy: 4, anchor: 'start' },
  adobe: { dx: -13, dy: 4, anchor: 'end' },
  matomo: { dx: -14, dy: 4, anchor: 'end' },
  piwikpro: { dx: 14, dy: 4, anchor: 'start' },
  mixpanel: { dx: -13, dy: 4, anchor: 'end' },
  amplitude: { dx: 14, dy: 4, anchor: 'start' },
  snowplow: { dx: 13, dy: 4, anchor: 'start' },
  fathom: { dx: -13, dy: 4, anchor: 'end' },
  hotjar: { dx: 13, dy: 4, anchor: 'start' },
  statcounter: { dx: 14, dy: 4, anchor: 'start' },
};

const CHART_LABELS = {
  ga4: 'Google Analytics 4',
  adobe: 'Adobe Analytics',
  matomo: 'Matomo',
  piwikpro: 'Piwik PRO',
  mixpanel: 'Mixpanel',
  amplitude: 'Amplitude',
  snowplow: 'Snowplow',
  fathom: 'Fathom',
  hotjar: 'Hotjar',
  statcounter: 'Statcounter',
};

function renderTradeoffChart() {
  const width = 920;
  const height = 456;
  const plotLeft = 64;
  const plotRight = 884;
  const plotTop = 26;
  const plotBottom = 384;
  const x = (ease) => plotLeft + (ease / 100) * (plotRight - plotLeft);
  const y = (ownership) => plotBottom - (ownership / 100) * (plotBottom - plotTop);
  const ticks = [0, 25, 50, 75, 100];
  const grid = ticks
    .map((tick) => {
      const gx = x(tick);
      const gy = y(tick);
      return `<line class="chart-grid" x1="${gx}" y1="${plotTop}" x2="${gx}" y2="${plotBottom}"/>
        <line class="chart-grid" x1="${plotLeft}" y1="${gy}" x2="${plotRight}" y2="${gy}"/>
        <text class="chart-tick" x="${gx}" y="${plotBottom + 22}" text-anchor="middle">${tick}</text>
        <text class="chart-tick" x="${plotLeft - 13}" y="${gy + 4}" text-anchor="end">${tick}</text>`;
    })
    .join('');

  const points = TOOLS.map((tool) => {
    const pos = CHART_LABEL_POSITIONS[tool.id] || { dx: 13, dy: 4, anchor: 'start' };
    const cx = x(tool.scores.ease);
    const cy = y(tool.scores.ownership);
    const radius = 6.5 + tool.scores.depth * 0.075;
    const color = (FAMILIES[tool.family] || FAMILIES.web).color;
    const lx = cx + pos.dx;
    const ly = cy + pos.dy;
    return `<g class="chart-point" role="button" tabindex="0" data-action="open-tool" data-tool="${tool.id}" aria-label="Open details for ${esc(tool.name)}. Ease ${tool.scores.ease}, ownership ${tool.scores.ownership}, depth ${tool.scores.depth}.">
      <title>${esc(tool.name)} — ease ${tool.scores.ease}, ownership ${tool.scores.ownership}, depth ${tool.scores.depth}</title>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(radius + 7).toFixed(1)}" fill="transparent"/>
      <circle class="chart-bubble" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="${color}"/>
      <text class="chart-label" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${pos.anchor}">${esc(CHART_LABELS[tool.id] || tool.shortName)}</text>
    </g>`;
  }).join('');

  const legend = Object.entries(FAMILIES)
    .map(([key, item]) => `<span class="legend-item"><i style="background:${item.color}"></i>${esc(item.label)}</span>`)
    .join('');

  return `<p class="chart-swipe-hint">${icon('arrow')} Scroll the chart sideways to see all ten tools</p>
  <div class="chart-wrap">
    <svg class="tradeoff-chart" viewBox="0 0 ${width} ${height}" role="group" aria-labelledby="tradeoff-title tradeoff-desc">
      <title id="tradeoff-title">Ease of use versus data ownership for ten analytics tools</title>
      <desc id="tradeoff-desc">A bubble chart. Horizontal axis: ease of use, from 0 to 100. Vertical axis: data ownership, from 0 to 100. Bubble size shows capability depth. Select a bubble to open the tool sheet.</desc>
      ${grid}
      <line class="chart-axis" x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight + 8}" y2="${plotBottom}"/>
      <line class="chart-axis" x1="${plotLeft}" y1="${plotTop - 8}" x2="${plotLeft}" y2="${plotBottom}"/>
      ${points}
      <text class="chart-axis-title" x="${(plotLeft + plotRight) / 2}" y="${height - 10}" text-anchor="middle">Ease of use →</text>
      <text class="chart-axis-title" transform="translate(18 ${(plotTop + plotBottom) / 2}) rotate(-90)" text-anchor="middle">Data ownership →</text>
    </svg>
  </div>
  <div class="chart-legend">${legend}</div>
  <p class="chart-note">Ease of use vs. data ownership. Bubble size = capability depth. Select a bubble or label to open the full tool sheet. Scores are model inputs, not vendor ratings.</p>`;
}

function needTopTools(needId) {
  return [...TOOLS].sort((a, b) => b.fit[needId] - a.fit[needId] || a.name.localeCompare(b.name)).slice(0, 3);
}

export function renderOverview() {
  const preview = scoreTools(createDefaultProfile());
  const previewRows = preview.eligible
    .slice(0, 3)
    .map(
      (item, index) => `<button type="button" class="hero-pick" data-action="open-tool" data-tool="${item.tool.id}">
        <span class="hero-pick-rank">${String(index + 1).padStart(2, '0')}</span>
        <span class="hero-pick-main">
          <span class="hero-pick-name">${esc(item.tool.name)}</span>
          <span class="hero-pick-meta">${esc(item.tool.category)} · ${esc(item.tool.tagline)}</span>
          <span class="hero-pick-bar"><i style="width:${item.score}%"></i></span>
        </span>
        <span class="hero-pick-score">${item.score}</span>
      </button>`,
    )
    .join('');

  const stats = [
    { value: '82.7%', label: 'Reported GA4 usage share', sub: 'From the supplied brief; not re-measured' },
    { value: '10', label: 'Tools scored', sub: 'Web, product, UX, enterprise, pipeline' },
    { value: '6', label: 'Buying jobs mapped', sub: 'From traffic to full data ownership' },
    { value: String(FACT_CHECKS.length), label: 'Claims corrected or clarified', sub: 'Each change linked to a source' },
  ]
    .map(
      (item) => `<div class="stat"><strong>${item.value}</strong><span>${item.label}</span><small>${item.sub}</small></div>`,
    )
    .join('');

  const needs = NEEDS.map((need) => {
    const tools = needTopTools(need.id);
    return `<article class="need-card card">
      <div class="need-top"><span class="need-icon">${icon(need.icon)}</span><span class="need-count">${tools.length} strong fits</span></div>
      <h3>${esc(need.short)}</h3>
      <p>${esc(need.description)}</p>
      <div class="need-picks">
        ${tools
          .map(
            (tool, index) =>
              `<button type="button" class="need-pick" data-action="open-tool" data-tool="${tool.id}"><span class="need-pick-idx">${index + 1}</span><span>${esc(tool.shortName)}</span></button>`,
          )
          .join('')}
      </div>
    </article>`;
  }).join('');

  return `<div class="page page-overview">
    <div class="pour-trail" aria-hidden="true">
      <span class="pour-trail-track"></span>
      <span class="pour-trail-fill"></span>
      <span class="pour-trail-drop"></span>
    </div>
    <section class="hero">
      <div class="hero-art" aria-hidden="true">
        <svg class="hero-pour" viewBox="0 0 620 700" preserveAspectRatio="xMidYMin slice" focusable="false">
          <defs>
            <linearGradient id="pour-body" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#d8f36b" stop-opacity=".44"/>
              <stop offset=".55" stop-color="#7fc9a8" stop-opacity=".12"/>
              <stop offset="1" stop-color="#d99732" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="pour-edge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#f3ffc0" stop-opacity="0"/>
              <stop offset=".35" stop-color="#e8f9a4" stop-opacity=".8"/>
              <stop offset="1" stop-color="#d99732" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <g class="hero-pour-ribbon hero-pour-ribbon-a">
            <path d="M395 -40 C 330 120 510 195 445 355 C 395 480 250 520 255 740 L 640 740 L 640 -40 Z" fill="url(#pour-body)"/>
          </g>
          <g class="hero-pour-ribbon hero-pour-ribbon-b">
            <path d="M486 -30 C 432 118 568 196 512 348 C 470 462 366 540 392 730" fill="none" stroke="url(#pour-edge)" stroke-width="2" stroke-linecap="round"/>
            <circle cx="392" cy="730" r="5" fill="#d8f36b" opacity=".55"/>
          </g>
          <g fill="#d8f36b">
            <circle cx="348" cy="596" r="3.2" opacity=".4"/>
            <circle cx="430" cy="640" r="2" opacity=".28"/>
            <circle cx="292" cy="678" r="2.4" opacity=".3"/>
          </g>
        </svg>
        <span class="hero-orb hero-orb-a"></span>
        <span class="hero-orb hero-orb-b"></span>
      </div>
      <div class="hero-copy">
        <span class="hero-eyebrow"><i class="pulse-dot"></i> Analytics stack advisor · Dec 2026</span>
        <h1>Pick the analytics stack that fits your <em>risk.</em></h1>
        <p class="hero-lead">A decision tool built from a ten-vendor research brief. Set your goal, traffic, budget, and constraints. Get a ranked shortlist, a defensible reason, and a rollout plan you can take to approval.</p>
        <div class="hero-actions">
          <a class="btn btn-lime btn-lg" href="#/advisor">Build my shortlist ${icon('arrow')}</a>
          <button type="button" class="btn btn-ghost btn-lg" data-action="scroll-to" data-target="tradeoffs">Explore the trade-offs ${icon('arrowUp')}</button>
        </div>
        <p class="hero-footnote">${icon('check')} No sign-up. No vendor sponsorship. Your inputs stay in this browser.</p>
      </div>
      <div class="hero-panel">
        <div class="panel-head">
          <span class="panel-kicker">Sample shortlist</span>
          <span class="panel-profile">Mid-market · Traffic · ${formatCurrency(createDefaultProfile().budget)} budget</span>
        </div>
        <div class="hero-picks">${previewRows}</div>
        <div class="panel-foot">
          <span>Weighted model, six criteria, hard constraints first.</span>
          <a href="#/advisor">Change the inputs ${icon('arrow')}</a>
        </div>
      </div>
    </section>

    <section class="stat-band" aria-label="Key figures">${stats}</section>

    <section class="section" id="tradeoffs">
      ${sectionHead('The trade-off map', 'Easy to run and fully yours rarely arrive together.', 'Position every shortlisted tool before you read a single feature list. Fathom and Statcounter sit high on ease; Snowplow and Matomo sit high on ownership. The middle is where most buying decisions get interesting.', `<a class="text-link" href="#/compare">Open side-by-side compare ${icon('arrow')}</a>`)}
      <div class="chart-card card">${renderTradeoffChart()}</div>
    </section>

    <section class="section">
      ${sectionHead('What the evidence says', 'Three findings change how you should buy.', 'The research is not a feature list. It points to a sequence: define the job, apply the hard constraints, then pay for the depth you will actually use.')}
      <div class="insight-grid">
        <article class="insight-card insight-wide card">
          <span class="eyebrow">01 / The core finding</span>
          <h3>There is no single best analytics tool.</h3>
          <p>GA4 dominates usage because it is free, broad, and connected to Google Ads. Matomo and Piwik PRO win when ownership or regulated compliance matters. Mixpanel and Amplitude answer product questions. Hotjar explains friction. Snowplow feeds a warehouse.</p>
          <p class="insight-tail">The brief’s own conclusion holds up: choose a mix only where the jobs are genuinely different. Do not buy a second tool to duplicate the same job.</p>
          <div class="insight-chips"><span class="mini-chip">Traffic</span><span class="mini-chip">Product</span><span class="mini-chip">UX</span><span class="mini-chip">Enterprise</span><span class="mini-chip">Pipeline</span></div>
        </article>
        <article class="insight-card card">
          <span class="eyebrow">02 / The gate</span>
          <h3>Compliance eliminates first. Scores come second.</h3>
          <p>A weighted average can hide a fatal mismatch. A BAA, an EU region, or cookieless operation is a pass/fail requirement. In this model, hard constraints remove tools before any score is calculated.</p>
          <div class="gate-demo" aria-label="Selection sequence: must-have, score, shortlist">
            <span>Must-have</span><i>${icon('arrow')}</i><span>Score</span><i>${icon('arrow')}</i><span>Shortlist</span>
          </div>
        </article>
        <article class="insight-card card">
          <span class="eyebrow">03 / The cost trap</span>
          <h3>Retention and volume decide the bill.</h3>
          <p>GA4 keeps event data for 2 or 14 months. Mixpanel Free stops at 1M events per month. Fathom prices by pageviews from ${inr(15)}/mo. Cheap entry plans often become expensive archives.</p>
          <p class="insight-tail">If history matters, put raw events in a warehouse you control before you pay for a bigger vendor tier.</p>
        </article>
      </div>
    </section>

    <section class="section">
      ${sectionHead('Six jobs, ten tools', 'Start from the job, not the brand.', 'Each job ranks tools by unweighted fit. Open any tool to see where it is strong and where it breaks.')}
      <div class="need-grid">${needs}</div>
    </section>

    <section class="section process-band">
      <div class="process-copy">
        <span class="eyebrow">How Signal works</span>
        <h2>Three moves from research to a rollout you can defend.</h2>
        <a class="btn btn-lime" href="#/advisor">Start with your numbers ${icon('arrow')}</a>
      </div>
      <ol class="process-steps">
        <li><span>01</span><div><h3>Set the gate</h3><p>Pick the primary job, volume, budget, team, deployment, and must-haves. Non-starters are removed immediately.</p></div></li>
        <li><span>02</span><div><h3>Read the scorecard</h3><p>Six criteria produce a weighted score. Tune every weight in the Decision lab and watch the ranking move.</p></div></li>
        <li><span>03</span><div><h3>Export the plan</h3><p>Get an eight-week rollout plan, risk register, and Markdown decision brief for design review or procurement.</p></div></li>
      </ol>
    </section>
  </div>`;
}

// ── Advisor ──────────────────────────────────────────────────────────────────

function quickChips(field, presets, current) {
  return `<div class="quick-chips" role="group" aria-label="${field === 'volume' ? 'Volume presets' : 'Budget presets'}">
    ${presets
      .map((preset) => {
        const label = field === 'volume' ? formatCount(preset) : formatCurrency(preset);
        return `<button type="button" class="quick-chip${current === preset ? ' is-active' : ''}" data-action="set-field" data-field="${field}" data-value="${preset}" aria-pressed="${current === preset}">${label}</button>`;
      })
      .join('')}
  </div>`;
}

export function renderAdvisorPage(evaluation, state) {
  const profile = state.profile;
  const need = getNeed(profile.goal);

  const goalOptions = NEEDS.map(
    (item) => `<label class="goal-option${profile.goal === item.id ? ' is-active' : ''}">
      <input type="radio" name="goal" value="${item.id}" ${profile.goal === item.id ? 'checked' : ''}/>
      <span class="goal-icon">${icon(item.icon)}</span>
      <span class="goal-name">${esc(item.title)}</span>
      <span class="goal-check">${icon('check')}</span>
    </label>`,
  ).join('');

  const orgOptions = ORG_TYPES.map(
    (item) => `<label class="segment-card${profile.org === item.id ? ' is-active' : ''}">
      <input type="radio" name="org" value="${item.id}" ${profile.org === item.id ? 'checked' : ''}/>
      <span><strong>${esc(item.label)}</strong><small>${esc(item.hint)}</small></span>
    </label>`,
  ).join('');

  const deploymentOptions = DEPLOYMENT_OPTIONS.map(
    (item) => `<label class="segment-card segment-card-tight${profile.deployment === item.id ? ' is-active' : ''}" title="${esc(item.hint)}">
      <input type="radio" name="deployment" value="${item.id}" ${profile.deployment === item.id ? 'checked' : ''}/>
      <span><strong>${esc(item.label)}</strong></span>
    </label>`,
  ).join('');

  const mustHaves = MUST_HAVES.map(
    (item) => `<label class="switch-row${profile.mustHaves[item.id] ? ' is-on' : ''}">
      <input type="checkbox" name="mustHaves" value="${item.id}" ${profile.mustHaves[item.id] ? 'checked' : ''}/>
      <span class="switch-control" aria-hidden="true"></span>
      <span class="switch-copy"><span class="switch-title">${icon(item.icon)}${esc(item.label)}</span><span class="switch-hint">${esc(item.description)}</span></span>
    </label>`,
  ).join('');

  const scenarioCount = state.scenarios?.length || 0;

  return `<div class="page page-advisor">
    ${pageHead('Advisor', 'Build your <em>shortlist.</em>', 'Set the job and the hard constraints. The scorecard updates as you change each input; the reasons change with it.', `<button type="button" class="btn btn-outline btn-sm" data-action="scroll-to" data-target="saved-scenarios">${icon('columns')} Saved scenarios (${scenarioCount})</button>`)}
    <div class="advisor-grid">
      <form class="form-card card" id="advisor-form" novalidate>
        <div class="form-head">
          <div><span class="eyebrow">Your profile</span><h2>Five inputs. One defensible shortlist.</h2></div>
          <button type="button" class="text-btn" data-action="reset-profile">${icon('refresh')} Reset</button>
        </div>

        <fieldset class="form-group">
          <legend>Primary job <span class="legend-note">required</span></legend>
          <div class="goal-grid" role="radiogroup" aria-label="Primary job">${goalOptions}</div>
          <p class="goal-hint" id="goal-hint">${esc(need.description)}</p>
        </fieldset>

        <div class="form-row">
          <div class="field">
            <label for="volume">Monthly tracked interactions</label>
            <div class="number-wrap"><input id="volume" name="volume" type="number" min="1000" step="1000" inputmode="numeric" value="${profile.volume}" aria-describedby="volume-help"/><span>/ month</span></div>
            ${quickChips('volume', [50_000, 250_000, 1_000_000, 10_000_000, 50_000_000], profile.volume)}
            <p class="field-hint" id="volume-help">Pageviews, sessions, or events. Each vendor meters a different unit; this number is the shared planning proxy.</p>
          </div>
        </div>

        <div class="form-row">
          <div class="field">
            <label for="budget">Annual budget (INR)</label>
            <div class="number-wrap"><span class="number-prefix">₹</span><input id="budget" name="budget" type="number" min="0" step="1" inputmode="numeric" value="${profile.budget}" aria-describedby="budget-help"/><span>/ year</span></div>
            ${quickChips('budget', getBudgetPresets(), profile.budget)}
            <p class="field-hint" id="budget-help">Licence and platform run-rate only. Vendor USD list prices are converted at the ${rateLabel()}. Staff, implementation partners, and warehouses are not in this number.</p>
          </div>
        </div>

        <fieldset class="form-group">
          <legend>Organization profile</legend>
          <div class="segment-grid">${orgOptions}</div>
        </fieldset>

        <fieldset class="form-group">
          <legend>Deployment preference</legend>
          <div class="segment-grid segment-grid-three">${deploymentOptions}</div>
          <p class="field-hint">“Self-host option” removes cloud-only vendors. It does not force self-hosting. Pick “Cloud only” to price Matomo Cloud and avoid self-host cost assumptions.</p>
        </fieldset>

        <fieldset class="form-group form-group-last">
          <legend>Must-haves <span class="legend-note">hard filters</span></legend>
          <div class="switch-list">${mustHaves}</div>
          <p class="field-hint">${icon('info')} A must-have removes a tool; it does not reduce its score. HIPAA uses the BAA-eligible plan price. Confirm contract scope with the vendor.</p>
        </fieldset>
      </form>

      <div class="advisor-results" id="advisor-results" aria-label="Recommendation results">${renderAdvisorResults(evaluation, state.compare)}</div>
      <div id="advisor-status" class="sr-only" role="status" aria-live="polite"></div>
    </div>
    <section class="section scenarios-section" id="saved-scenarios">
      ${sectionHead('Saved scenarios', 'Compare shortlists side by side.', 'Keep named copies of the profile and weights. Save the current one, change a requirement such as HIPAA / BAA or the deployment mode, save it again, then read both shortlists side by side.')}
      ${renderScenariosPanel(state)}
    </section>
  </div>`;
}

export function renderScenariosPanel(state) {
  const scenarios = Array.isArray(state.scenarios) ? state.scenarios : [];
  const full = scenarios.length >= MAX_SCENARIOS;

  const saveCard = `<div class="scenario-save card">
    <div class="scenario-save-copy">
      <span class="eyebrow">Save current profile</span>
      <h3>Keep this shortlist under a name.</h3>
      <p>Each scenario stores the profile and weights. Change a requirement, save again, then compare the shortlists side by side. Up to ${MAX_SCENARIOS} scenarios stay in this browser.</p>
      <div class="profile-strip-list" id="scenario-current-profile">${profilePills(state.profile)}</div>
    </div>
    <form class="scenario-form" id="scenario-form" novalidate>
      <label for="scenario-name">Scenario name</label>
      <div class="scenario-form-row">
        <input id="scenario-name" name="scenario-name" type="text" maxlength="60" placeholder="For example: After HIPAA BAA" autocomplete="off"${full ? ' disabled' : ''}/>
        <button type="submit" class="btn btn-primary btn-sm"${full ? ' disabled' : ''}>${icon('plus')} Save scenario</button>
      </div>
      <p class="field-hint">${scenarios.length} of ${MAX_SCENARIOS} saved. Names must be unique. The compare set and plan tool are not part of a scenario.</p>
    </form>
  </div>`;

  if (!scenarios.length) {
    return `${saveCard}
      <div class="empty-compare scenario-empty card">
        <span class="empty-icon">${icon('columns')}</span>
        <h3>No saved scenarios yet.</h3>
        <p>Save the current profile as “Now”. Then change one requirement in the Advisor and save it again, for example “After HIPAA BAA” or “Self-hosted”. Both shortlists will sit side by side here.</p>
      </div>`;
  }

  const columns = scenarios.map((scenario) => ({
    scenario,
    evaluation: scoreTools(scenario.profile, scenario.weights),
  }));
  const dash = `<span class="scenario-empty-note">—</span>`;
  const pickCell = (item, rank) =>
    item
      ? `<div class="scenario-pick"><span class="scenario-rank">#${rank}</span><strong title="${esc(item.tool.name)}">${esc(item.tool.shortName)}</strong><span class="scenario-score">${item.score}/100</span></div>${
          rank === 1 ? `<span class="scenario-cost">${item.cost.display}/yr · ${esc(item.cost.confidenceLabel)}</span>` : ''
        }`
      : dash;

  const heads = columns
    .map(
      ({ scenario }) => `<th scope="col" class="scenario-head">
        <span class="scenario-name">${esc(scenario.name)}</span>
        <span class="scenario-actions">
          <button type="button" class="text-btn" data-action="load-scenario" data-scenario="${esc(scenario.id)}">${icon('refresh')} Load</button>
          <button type="button" class="text-btn scenario-delete" data-action="delete-scenario" data-scenario="${esc(scenario.id)}">${icon('x')} Delete</button>
        </span>
      </th>`,
    )
    .join('');
  const cells = (render) =>
    columns.map(({ scenario, evaluation }) => `<td>${render(scenario, evaluation)}</td>`).join('');

  const rows = [
    `<tr data-scenario-row="profile"><th scope="row">Profile</th>${cells((scenario) => `<div class="chip-list">${profilePills(scenario.profile)}</div>`)}</tr>`,
    `<tr data-scenario-row="weights"><th scope="row">Weights</th>${cells((scenario, evaluation) => {
      const line = CRITERIA.map((criterion) => `${criterion.short} ${evaluation.weights[criterion.id]}%`).join(' · ');
      return `<span class="cell-strong">${evaluation.weightsAreCustom ? 'Custom weights' : 'Profile defaults'}</span><span class="cell-sub">${esc(line)}</span>`;
    })}</tr>`,
    `<tr data-scenario-row="eligible"><th scope="row">Eligible tools</th>${cells((scenario, evaluation) => `<span class="cell-strong">${evaluation.eligible.length} of ${TOOLS.length} tools</span><span class="cell-sub">${evaluation.excluded.length} excluded by constraints</span>`)}</tr>`,
    `<tr data-scenario-row="best-fit"><th scope="row">Best fit</th>${cells((scenario, evaluation) =>
      evaluation.top
        ? pickCell(evaluation.top, 1)
        : `<span class="badge badge-clay">No eligible tools</span><span class="cell-sub">Every tool fails a must-have.</span>`,
    )}</tr>`,
    `<tr data-scenario-row="second"><th scope="row">Runner-up</th>${cells((scenario, evaluation) => pickCell(evaluation.eligible[1], 2))}</tr>`,
    `<tr data-scenario-row="third"><th scope="row">Third</th>${cells((scenario, evaluation) => pickCell(evaluation.eligible[2], 3))}</tr>`,
  ].join('');

  return `${saveCard}
    <div class="compare-card card scenario-card">
      <div class="table-scroll">
        <table class="scenario-table" style="--scenario-cols:${columns.length}">
          <thead><tr><th scope="col" class="scenario-corner"><span>Scenario</span><small>${columns.length} saved</small></th>${heads}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
    <p class="table-note">Shortlists use the saved profile and weights for each scenario. Hard constraints run before scoring. Scores are a decision aid, not a vendor rating.</p>`;
}

export function renderAdvisorResults(evaluation, compareIds = []) {
  const { profile, eligible, excluded, top, alternates, weights } = evaluation;
  const countWord = eligible.length === 1 ? 'tool' : 'tools';
  const head = `<div class="results-head">
    <div><span class="eyebrow">Live shortlist</span><h2>${eligible.length ? `${eligible.length} ${countWord} in contention` : 'No eligible tools'}</h2></div>
    <span class="results-count">${eligible.length} eligible · ${excluded.length} excluded</span>
  </div>`;

  if (!top) {
    const activeMust = MUST_HAVES.filter((item) => profile.mustHaves[item.id]);
    return `${head}
      <div class="empty-pick card">
        <span class="empty-icon">${icon('warning')}</span>
        <h3>No tool clears every must-have.</h3>
        <p>That is a valid result, not a bug. Remove one constraint to reopen the shortlist, or treat an excluded tool as an exception that needs explicit risk acceptance from privacy and legal.</p>
        <div class="empty-actions">
          ${activeMust.map((item) => `<button type="button" class="btn btn-outline btn-sm" data-action="relax-constraint" data-kind="${item.id}">Remove ${esc(item.label)}</button>`).join('')}
          ${profile.deployment === 'selfHosted' ? `<button type="button" class="btn btn-outline btn-sm" data-action="relax-constraint" data-kind="deployment">Allow any deployment</button>` : ''}
        </div>
        <button type="button" class="text-btn" data-action="reset-profile">${icon('refresh')} Reset the whole profile</button>
      </div>
      ${renderExcludedBlock(excluded)}`;
  }

  const explanation = explainPick(top, alternates[0] || null, profile, weights);
  const topTags = resultTags(top, profile);
  const budgetState =
    top.cost.amount === 0 ? 'No licence cost' : top.cost.amount <= profile.budget ? 'Inside budget' : 'Over budget';
  const budgetTone = top.cost.amount > profile.budget ? 'clay' : 'lime';
  const topInCompare = compareIds.includes(top.tool.id);

  const topCard = `<article class="pick-card">
    <div class="pick-top">
      <span class="pick-label"><i class="pulse-dot"></i> Best fit for this profile</span>
      <span class="pick-family">${familyDot(top.tool.family)} ${esc((FAMILIES[top.tool.family] || FAMILIES.web).label)}</span>
    </div>
    <div class="pick-main">
      <div class="pick-title">
        <h2>${esc(top.tool.name)}</h2>
        <p class="pick-vendor">${esc(top.tool.vendor)} · ${esc(top.tool.category)}</p>
        <p class="pick-tagline">${esc(top.tool.tagline)}</p>
      </div>
      ${renderScoreRing(top.score)}
    </div>
    <div class="pick-tags">${topTags
      .map((tag, index) => `<span class="pick-tag${index === 0 ? ' pick-tag-accent' : ''}">${esc(tag)}</span>`)
      .join('')}</div>
    <div class="pick-metrics">
      <div><span>Indicative cost</span><strong>${top.cost.display}<small>/yr</small></strong><em>${esc(top.cost.confidenceLabel)}</em></div>
      <div><span>Budget verdict</span><strong>${budgetState}</strong><em>${formatMoneyFull(profile.budget)}/yr budget</em></div>
      <div><span>Deployment</span><strong>${top.tool.deployment.selfHosted ? 'Self-host or cloud' : 'Cloud SaaS'}</strong><em>${top.tool.deployment.euResidency ? 'EU option available' : 'Check region before buying'}</em></div>
    </div>
    <div class="pick-columns">
      <div class="pick-col">
        <h4>${icon('target')} Why this wins</h4>
        <ul class="reason-list">${explanation.reasons.map((reason) => `<li>${esc(reason)}</li>`).join('')}</ul>
      </div>
      <div class="pick-col pick-col-warn">
        <h4>${icon('warning')} Watch-outs</h4>
        <ul class="reason-list">${explanation.caveats.map((caveat) => `<li>${esc(caveat)}</li>`).join('')}</ul>
      </div>
    </div>
    <div class="pick-actions">
      <button type="button" class="btn btn-lime" data-action="plan-tool" data-tool="${top.tool.id}">Build rollout plan ${icon('arrow')}</button>
      <button type="button" class="btn btn-ghost-dark" data-action="open-tool" data-tool="${top.tool.id}">Tool details</button>
      <button type="button" class="btn btn-ghost-dark" data-action="${topInCompare ? 'compare-and-open' : 'toggle-compare'}" data-tool="${top.tool.id}">${topInCompare ? 'Open in compare' : 'Add to compare'}</button>
    </div>
  </article>`;

  const altCards = alternates.length
    ? `<div class="alt-grid">${alternates
        .map((item) => {
          const inCompare = compareIds.includes(item.tool.id);
          return `<article class="alt-card card">
            <div class="alt-top"><span class="alt-rank">0${item.rank}</span><span class="badge badge-neutral">${esc((FAMILIES[item.tool.family] || FAMILIES.web).label)}</span></div>
            <h3>${esc(item.tool.name)}</h3>
            <p class="alt-vendor">${esc(item.tool.vendor)}</p>
            <p class="alt-tag">${esc(item.tool.tagline)}</p>
            <div class="alt-score-row"><span class="bar bar-sm"><i style="width:${item.score}%"></i></span><strong>${item.score}</strong></div>
            <div class="alt-meta"><span>${item.cost.display}/yr</span><span>·</span><span>${esc(item.cost.confidenceLabel)}</span></div>
            <div class="alt-actions">
              <button type="button" class="text-btn" data-action="open-tool" data-tool="${item.tool.id}">Details ${icon('arrowUp')}</button>
              <button type="button" class="text-btn" data-action="${inCompare ? 'compare-and-open' : 'toggle-compare'}" data-tool="${item.tool.id}">${inCompare ? 'In compare' : 'Add to compare'}</button>
            </div>
          </article>`;
        })
        .join('')}</div>`
    : '';

  const breakdownRows = eligible
    .slice(0, 3)
    .map(
      (item) => `<tr>
        <th scope="row"><span class="score-tool">${familyDot(item.tool.family)}${esc(item.tool.shortName)}</span></th>
        ${CRITERIA.map((criterion) => `<td><span class="score-cell s-${scoreTone(item.criteria[criterion.id])}">${item.criteria[criterion.id]}</span></td>`).join('')}
        <td><strong class="score-total">${item.score}</strong></td>
      </tr>`,
    )
    .join('');

  const breakdown = `<div class="card score-card">
    <div class="card-head">
      <div><span class="eyebrow">Transparent by default</span><h3>How the top three score</h3></div>
      <a class="text-link" href="#/lab">Tune the weights ${icon('arrow')}</a>
    </div>
    <div class="table-scroll">
      <table class="score-table">
        <thead><tr><th scope="col">Tool</th>${CRITERIA.map((criterion) => `<th scope="col"><span>${esc(criterion.short)}</span><small>${weights[criterion.id]}%</small></th>`).join('')}<th scope="col"><span>Weighted</span><small>of 100</small></th></tr></thead>
        <tbody>${breakdownRows}</tbody>
      </table>
    </div>
    <p class="table-note">Each criterion is scored 0–100. Weighted score = Σ (criterion score × weight) ÷ 100. Hard constraints are applied before scoring.</p>
  </div>`;

  return `${head}${topCard}${altCards}${breakdown}${renderExcludedBlock(excluded)}
    <p class="results-note">${icon('info')} Costs are indicative annual run-rates for this profile. Quote-based tools are placeholders. Scores are a decision aid, not a vendor rating or legal advice.</p>`;
}

function renderExcludedBlock(excluded) {
  if (!excluded.length) return '';
  return `<div class="card excluded-card">
    <div class="card-head">
      <div><span class="eyebrow">Filtered out</span><h3>${excluded.length} ${excluded.length === 1 ? 'tool failed' : 'tools failed'} a hard constraint</h3></div>
      <span class="badge badge-clay">${excluded.length} excluded</span>
    </div>
    <div class="excluded-list">
      ${excluded
        .map(
          (item) => `<div class="excluded-row">
            <button type="button" class="text-tool-btn" data-action="open-tool" data-tool="${item.tool.id}">${esc(item.tool.name)}</button>
            <span class="excluded-reason">${esc(item.blockers.join(' · '))}</span>
          </div>`,
        )
        .join('')}
    </div>
    <p class="table-note">Excluded tools keep a diagnostic score but cannot be recommended while the constraint is active.</p>
  </div>`;
}

// ── Compare ──────────────────────────────────────────────────────────────────

function compareRow(label, renderCell, className = '') {
  return { label, renderCell, className };
}

function bestFitNeed(tool) {
  return [...NEEDS].sort((a, b) => tool.fit[b.id] - tool.fit[a.id])[0];
}

export function renderComparePage(evaluation, state) {
  const selectedIds = state.compare.filter((id) => getTool(id));
  const selectedTools = selectedIds.map(getTool);
  const compareFull = selectedTools.length >= 3;

  const pickerChips = TOOLS.map((tool) => {
    const selected = selectedIds.includes(tool.id);
    return `<button type="button" class="tool-chip${selected ? ' is-selected' : ''}${compareFull && !selected ? ' is-full' : ''}" data-action="toggle-compare" data-tool="${tool.id}" aria-pressed="${selected}">
      ${familyDot(tool.family)}
      <span>${esc(tool.shortName)}</span>
      ${selected ? icon('check', 'tool-chip-check') : icon('plus', 'tool-chip-plus')}
    </button>`;
  }).join('');

  const topThreeIds = evaluation.eligible.slice(0, 3).map((item) => item.tool.id);
  const header = pageHead(
    'Compare',
    'Compare the <em>candidates.</em>',
    'Put up to three tools side by side on the things that matter after the demo: deployment, priced units, retention, control, and caveats.',
    `<div class="compare-head-actions">
      <button type="button" class="btn btn-outline btn-sm" data-action="use-top-three"${topThreeIds.length ? '' : ' disabled'}>Use my top ${Math.min(3, topThreeIds.length) || '3'}</button>
      <button type="button" class="btn btn-outline btn-sm" data-action="clear-compare"${selectedTools.length ? '' : ' disabled'}>${icon('x')} Clear</button>
    </div>`,
  );

  const picker = `<div class="picker-bar card">
    <div class="picker-top">
      <div><span class="eyebrow">Select up to three</span><p>${selectedTools.length} of 3 selected.${compareFull ? ' Remove one to add another.' : ' Choose any tool, including ones your constraints exclude.'}</p></div>
    </div>
    <div class="tool-picker">${pickerChips}</div>
  </div>`;

  if (!selectedTools.length) {
    return `<div class="page page-compare">${header}${picker}
      <div class="empty-compare card">
        <span class="empty-icon">${icon('columns')}</span>
        <h3>Nothing to compare yet.</h3>
        <p>Pick two or three tools above, or load the top three for your current profile.</p>
        <button type="button" class="btn btn-primary" data-action="use-top-three"${topThreeIds.length ? '' : ' disabled'}>Use my top 3</button>
      </div>
    </div>`;
  }

  const groups = [
    {
      title: 'Positioning',
      rows: [
        compareRow('Category', (tool) => `<span class="cell-strong">${familyDot(tool.family)}${esc(tool.category)}</span>`),
        compareRow('Strongest job', (tool) => {
          const need = bestFitNeed(tool);
          return `<span class="cell-strong">${esc(need.short)}</span><span class="cell-sub">${tool.fit[need.id]}/100 unweighted fit</span>`;
        }),
        compareRow('Deployment', (tool) => `<p>${esc(tool.deployment.label)}</p><p class="cell-sub">${esc(tool.deployment.note)}</p>`),
        compareRow('Data collection', (tool) => esc(tool.collection)),
        compareRow('Indicative annual cost', (tool) => {
          const cost = estimateCost(tool, evaluation.profile);
          const tone = cost.confidence === 'high' ? 'green' : cost.confidence === 'medium' ? 'amber' : 'clay';
          return `<div class="cost-cell"><strong>${cost.display}<small>/yr</small></strong><span class="badge badge-${tone}">${esc(cost.confidenceLabel)}</span></div><p class="cell-sub">${esc(cost.basis)}</p><p class="cell-sub">${esc(cost.note)}</p>`;
        }),
        compareRow('Pricing model', (tool) => esc(tool.pricing.summary)),
      ],
    },
    {
      title: 'Capability',
      rows: [
        compareRow('Key metrics', (tool) => `<div class="chip-list">${tool.metrics.map((metric) => `<span class="mini-chip">${esc(metric)}</span>`).join('')}</div>`),
        compareRow('Retention & sampling', (tool) => esc(tool.retention)),
        compareRow('Integrations', (tool) => esc(tool.integrations)),
        compareRow('Reporting, alerts & AI', (tool) => esc(tool.ml)),
      ],
    },
    {
      title: 'Risk & control',
      rows: [
        compareRow(
          'Fit for your profile',
          (tool) => {
            const item = evaluation.all.find((entry) => entry.tool.id === tool.id);
            if (!item.eligible) {
              return `<span class="badge badge-clay">Excluded by constraints</span><p class="cell-sub">${esc(item.blockers.join('; '))}</p>`;
            }
            return `<div class="compare-score"><strong>${item.score}</strong><span>#${item.rank} of ${evaluation.eligible.length}</span></div><div class="bar bar-sm"><i style="width:${item.score}%"></i></div><p class="cell-sub">Weighted score for this profile</p>`;
          },
        ),
        compareRow('Privacy posture', (tool) => esc(tool.privacy.summary)),
        compareRow('Privacy badges', (tool) => `<div class="chip-list">${tool.privacy.badges.map((item) => `<span class="mini-chip">${esc(item)}</span>`).join('')}</div>`),
        compareRow(
          'HIPAA BAA',
          (tool) => `<span class="badge badge-${tool.privacy.baa ? 'green' : 'clay'}">${tool.privacy.baa ? 'BAA available' : 'No BAA'}</span><p class="cell-sub">${esc(tool.privacy.baaNote)}</p>`,
        ),
        compareRow(
          'EU data residency',
          (tool) => `<span class="badge badge-${tool.deployment.euResidency ? 'green' : 'amber'}">${tool.deployment.euResidency ? 'Available' : 'Not confirmed'}</span><p class="cell-sub">${esc(tool.deployment.note)}</p>`,
        ),
        compareRow(
          'Cookieless operation',
          (tool) => `<span class="badge badge-${tool.deployment.cookieless ? 'green' : 'neutral'}">${tool.deployment.cookieless ? 'Supported' : 'Not a cookieless design'}</span>`,
        ),
        compareRow('Caveats', (tool) => `<ul class="cell-list">${tool.caveats.map((caveat) => `<li>${esc(caveat)}</li>`).join('')}</ul>`),
      ],
    },
  ];

  const tableHead = selectedTools
    .map(
      (tool) => `<th scope="col" class="compare-tool-head">
        <button type="button" class="compare-tool-btn" data-action="open-tool" data-tool="${tool.id}">
          <span class="compare-tool-top">${familyDot(tool.family)}<span>${esc(tool.vendor)}</span></span>
          <span class="compare-tool-name">${esc(tool.name)}</span>
          <span class="compare-tool-action">Open tool sheet ${icon('arrowUp')}</span>
        </button>
      </th>`,
    )
    .join('');

  const tableBody = groups
    .map(
      (group) => `<tr class="compare-group-row"><th colspan="${selectedTools.length + 1}" scope="colgroup">${esc(group.title)}</th></tr>
        ${group.rows
          .map(
            (row) => `<tr>
              <th scope="row" class="compare-row-label">${esc(row.label)}</th>
              ${selectedTools.map((tool) => `<td class="${row.className}">${row.renderCell(tool)}</td>`).join('')}
            </tr>`,
          )
          .join('')}`,
    )
    .join('');

  return `<div class="page page-compare">
    ${header}
    ${picker}
    <p class="chart-swipe-hint compare-swipe-hint">${icon('arrow')} Scroll the table sideways to see every tool</p>
    <div class="compare-card card">
      <div class="table-scroll compare-scroll">
        <table class="compare-table" style="--compare-cols:${selectedTools.length}">
          <thead><tr><th scope="col" class="compare-corner"><span>Compare</span><small>${esc(DATA_SNAPSHOT)}</small></th>${tableHead}</tr></thead>
          <tbody>${tableBody}</tbody>
        </table>
      </div>
    </div>
    <div class="compare-foot">
      <p>${icon('info')} Costs are indicative annual estimates for ${esc(getNeed(evaluation.profile.goal).short.toLowerCase())}, ${formatCount(evaluation.profile.volume)} monthly interactions, and a ${formatMoneyFull(evaluation.profile.budget)} budget. They are not quotes.</p>
      <a class="btn btn-primary btn-sm" href="#/advisor">Recalculate for my profile ${icon('arrow')}</a>
    </div>
  </div>`;
}
