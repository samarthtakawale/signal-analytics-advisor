import { inr, setUsdToInr } from './currency.js';

// Signal dataset · vendor facts and list prices checked 24 December 2026.
// Every cost figure is stored in USD, not a quote. Rupee text is generated from
// those USD amounts with inr() at the live exchange rate (see currency.js).
// The supplied research brief is the base source. Material corrections are recorded in FACT_CHECKS.

export const DATA_SNAPSHOT = '24 December 2026';
export const DATA_REVIEWED = '2026-12-24';
export const DATA_REVIEW_MAX_AGE_DAYS = 90;

export const FAMILIES = {
  web: { label: 'Web analytics', color: '#2f7668' },
  product: { label: 'Product analytics', color: '#386b9c' },
  ux: { label: 'Behavioral analytics', color: '#c16442' },
  enterprise: { label: 'Enterprise suite', color: '#5b6870' },
  data: { label: 'Data pipeline', color: '#a17a2a' },
  simple: { label: 'Simple / privacy-first', color: '#6f8d4c' },
};

export const NEEDS = [
  {
    id: 'traffic',
    title: 'Web & marketing analytics',
    short: 'Traffic & marketing',
    icon: 'chart',
    description: 'Measure traffic, campaigns, conversions, and content performance.',
  },
  {
    id: 'product',
    title: 'Product & event analytics',
    short: 'Product & events',
    icon: 'spark',
    description: 'Track user actions, funnels, cohorts, and retention in apps or digital products.',
  },
  {
    id: 'ux',
    title: 'UX & behavioral insight',
    short: 'UX & behavior',
    icon: 'cursor',
    description: 'See heatmaps, scroll depth, and session replays to diagnose friction.',
  },
  {
    id: 'enterprise',
    title: 'Enterprise analytics',
    short: 'Enterprise',
    icon: 'building',
    description: 'Support deep segmentation, governance, scale, and a large analytics practice.',
  },
  {
    id: 'ownership',
    title: 'Data ownership & pipeline',
    short: 'Ownership & pipeline',
    icon: 'database',
    description: 'Own raw events in your own warehouse and control the full data model.',
  },
  {
    id: 'simple',
    title: 'Simple, private traffic stats',
    short: 'Simple & private',
    icon: 'leaf',
    description: 'Get clear visit and referrer numbers with minimal setup and low privacy risk.',
  },
];

export const ORG_TYPES = [
  { id: 'startup', label: 'Startup / SMB', hint: 'Lean team, fast decisions' },
  { id: 'mid', label: 'Mid-market', hint: 'Growing team and stack' },
  { id: 'enterprise', label: 'Enterprise', hint: 'Scale and governance' },
  { id: 'regulated', label: 'Regulated / public', hint: 'Strict compliance gate' },
];

export const DEPLOYMENT_OPTIONS = [
  { id: 'any', label: 'Any deployment', hint: 'Score all vendors' },
  { id: 'cloud', label: 'Cloud only', hint: 'Price cloud plans' },
  { id: 'selfHosted', label: 'Self-host option', hint: 'Only vendors you can run yourself' },
];

export const MUST_HAVES = [
  {
    id: 'hipaa',
    label: 'HIPAA / BAA',
    icon: 'shield',
    description: 'Vendor offers a BAA for this product. Plan cost uses the BAA-eligible tier.',
  },
  {
    id: 'euResidency',
    label: 'EU data residency',
    icon: 'globe',
    description: 'Vendor offers EU hosting or self-hosting where you choose the region.',
  },
  {
    id: 'cookieless',
    label: 'Cookieless operation',
    icon: 'cookie',
    description: 'Tracking can run without cookies. This is stricter than a consent banner.',
  },
];

export const CRITERIA = [
  { id: 'goalFit', label: 'Goal fit', short: 'Goal', description: 'How well the tool performs the job you selected.' },
  { id: 'privacy', label: 'Privacy & compliance', short: 'Privacy', description: 'Data ownership, consent burden, regional control, and BAA coverage.' },
  { id: 'cost', label: 'Budget fit', short: 'Cost', description: 'How the estimated annual run-rate compares with your stated budget.' },
  { id: 'ease', label: 'Ease of use', short: 'Ease', description: 'Setup effort, maintenance load, and day-to-day usability.' },
  { id: 'depth', label: 'Capability depth', short: 'Depth', description: 'Customisation, analysis features, scale, and reporting depth.' },
  { id: 'ownership', label: 'Data ownership', short: 'Ownership', description: 'Control of raw data, infrastructure, and portability.' },
];

export const MARKET_SHARE_NOTE = 'GA4 usage share reported in the supplied brief (82.7%). Not independently re-measured for this tool.';

// ── Pricing helpers ──────────────────────────────────────────────────────────

function pickMonthlyTier(volume, tiers) {
  const v = Math.max(0, Number(volume) || 0);
  return tiers.find((tier) => v <= tier.upTo) || null;
}

function interpolateMonthly(volume, anchors) {
  const v = Math.max(0, Number(volume) || 0);
  const first = anchors[0];
  const last = anchors[anchors.length - 1];
  if (v <= first[0]) return first[1];
  if (v >= last[0]) return last[1] * (v / last[0]);
  for (let i = 1; i < anchors.length; i += 1) {
    const [x0, y0] = anchors[i - 1];
    const [x1, y1] = anchors[i];
    if (v <= x1) return y0 + ((y1 - y0) * (v - x0)) / (x1 - x0);
  }
  return last[1];
}

const FATHOM_TIERS = [
  { upTo: 100_000, monthly: 15, label: '100K pageviews' },
  { upTo: 200_000, monthly: 25, label: '200K pageviews' },
  { upTo: 500_000, monthly: 45, label: '500K pageviews' },
  { upTo: 1_000_000, monthly: 60, label: '1M pageviews' },
  { upTo: 2_000_000, monthly: 100, label: '2M pageviews' },
  { upTo: 5_000_000, monthly: 140, label: '5M pageviews' },
  { upTo: 10_000_000, monthly: 200, label: '10M pageviews' },
  { upTo: 15_000_000, monthly: 290, label: '15M pageviews' },
  { upTo: 20_000_000, monthly: 380, label: '20M pageviews' },
  { upTo: 25_000_000, monthly: 470, label: '25M pageviews' },
];

const MATOMO_CLOUD_TIERS = [
  { upTo: 50_000, monthly: 26, label: '50K hits' },
  { upTo: 100_000, monthly: 42, label: '100K hits' },
  { upTo: 300_000, monthly: 85, label: '300K hits' },
  { upTo: 600_000, monthly: 139, label: '600K hits' },
  { upTo: 1_000_000, monthly: 204, label: '1M hits' },
  { upTo: 2_000_000, monthly: 399, label: '2M hits' },
  { upTo: 5_000_000, monthly: 975, label: '5M hits' },
  { upTo: 10_000_000, monthly: 1900, label: '10M hits' },
];

const MIXPANEL_GROWTH_ANCHORS = [
  [2_000_000, 0],
  [3_000_000, 75],
  [5_000_000, 225],
  [10_000_000, 576],
  [20_000_000, 1260],
  [50_000_000, 3114],
  [70_000_000, 3696],
];

const AMPLITUDE_PLUS_ANCHORS = [
  [2_000_000, 0],
  [3_000_000, 75],
  [5_000_000, 225],
  [7_500_000, 396],
  [10_000_000, 576],
  [12_500_000, 756],
  [15_000_000, 936],
  [17_500_000, 1116],
  [20_000_000, 1260],
  [25_000_000, 1610],
  [30_000_000, 1960],
  [35_000_000, 2310],
  [40_000_000, 2660],
  [45_000_000, 3010],
  [50_000_000, 3312],
  [60_000_000, 4002],
  [70_000_000, 4692],
];

const STATCOUNTER_TIERS = [
  { upTo: 100_000, annual: 89, label: '100K' },
  { upTo: 250_000, annual: 189, label: '250K' },
  { upTo: 500_000, annual: 289, label: '500K' },
  { upTo: 1_000_000, annual: 399, label: '1M' },
  { upTo: 2_000_000, annual: 499, label: '2M' },
  { upTo: 3_000_000, annual: 599, label: '3M' },
  { upTo: 5_000_000, annual: 799, label: '5M' },
  { upTo: 10_000_000, annual: 1199, label: '10M' },
  { upTo: 50_000_000, annual: 2679, label: '50M' },
];

function fathomCalc(volume) {
  const v = Math.max(0, Number(volume) || 0);
  const tier = pickMonthlyTier(v, FATHOM_TIERS);
  if (tier) {
    return {
      amount: tier.monthly * 10,
      basis: `Up to ${tier.label} — annual billing`,
      confidence: 'high',
      note: 'Fathom list price, two months free on annual billing. No free plan; 7-day trial.',
    };
  }
  const monthly = 470 * (v / 25_000_000);
  return {
    amount: Math.round(monthly * 10),
    basis: 'Above 25M pageviews — extrapolated',
    confidence: 'low',
    note: 'Fathom prices above 25M monthly pageviews by custom quote. Amount extrapolates the top published tier.',
  };
}

function matomoCalc(volume, profile) {
  const v = Math.max(0, Number(volume) || 0);
  if (profile.deployment !== 'cloud') {
    return {
      amount: 0,
      basis: 'Self-hosted Community edition',
      confidence: 'medium',
      note: 'No software licence fee. Servers, backups, engineering time, and premium plugin bundles (Team from €275/mo) are extra. Choose “Cloud only” to price Matomo Cloud.',
    };
  }
  const tier = pickMonthlyTier(v, MATOMO_CLOUD_TIERS);
  if (tier) {
    return {
      amount: tier.monthly * 10,
      basis: `Matomo Cloud — ${tier.label}, annual billing`,
      confidence: 'medium',
      note: 'Cloud list price annualised at 10× monthly (two months free), excluding tax. Cloud includes the premium feature set.',
    };
  }
  const monthly = 1900 * (v / 10_000_000);
  return {
    amount: Math.round(monthly * 10),
    basis: 'Matomo Cloud — above 10M hits, extrapolated',
    confidence: 'low',
    note: 'Matomo Cloud is quote-only above 10M monthly hits. Amount extrapolates the top published tier.',
  };
}

function mixpanelCalc(volume, profile) {
  const v = Math.max(0, Number(volume) || 0);
  const hipaa = Boolean(profile.mustHaves?.hipaa);
  if (v <= 2_000_000 && !hipaa) {
    return {
      amount: 0,
      basis: v <= 1_000_000 ? 'Free — up to 1M events/mo' : 'Growth — first 2M events/mo free',
      confidence: 'high',
      note: v <= 1_000_000
        ? 'Free plan includes 1M events/mo and 10K replays. Growth requires a card and raises the free allowance to 2M events/mo.'
        : 'Growth starts at ₹0 with the first 2M events/mo free, but requires a card on file.',
    };
  }
  const monthly = interpolateMonthly(v, MIXPANEL_GROWTH_ANCHORS);
  const amount = Math.round(Math.max(monthly * 12, hipaa ? 25_000 : 0));
  if (hipaa) {
    return {
      amount: Math.max(amount, 25_000),
      basis: 'Enterprise (BAA-eligible) — planning placeholder',
      confidence: 'low',
      note: `Mixpanel offers a HIPAA BAA on qualifying Enterprise plans only. ${inr(25_000)}/yr is a placeholder, not a list price; get a quote.`,
    };
  }
  return {
    amount,
    basis: v > 70_000_000 ? 'Growth — above 70M events, extrapolated' : 'Growth — annual billing',
    confidence: v > 70_000_000 ? 'low' : 'medium',
    note: 'Growth lists annual-billing prices from 3M to 70M events/mo; values between tiers are interpolated. Tax and add-ons are excluded. Enterprise is custom.',
  };
}

function amplitudeCalc(volume, profile) {
  const v = Math.max(0, Number(volume) || 0);
  const hipaa = Boolean(profile.mustHaves?.hipaa);
  if (v <= 2_000_000 && !hipaa) {
    return {
      amount: 0,
      basis: 'Free / Plus — first 2M events/mo free',
      confidence: 'high',
      note: 'Amplitude Free includes 2M events/mo with no card. Plus also starts at ₹0 with the first 2M events/mo free and adds paid features.',
    };
  }
  const monthly = interpolateMonthly(v, AMPLITUDE_PLUS_ANCHORS);
  const amount = Math.round(Math.max(monthly * 12, hipaa ? 25_000 : 0));
  if (hipaa) {
    return {
      amount: Math.max(amount, 25_000),
      basis: 'Growth / Enterprise (BAA-eligible) — planning placeholder',
      confidence: 'low',
      note: `Amplitude offers a HIPAA BAA on Growth and Enterprise plans only. ${inr(25_000)}/yr is a placeholder, not a list price; get a quote.`,
    };
  }
  return {
    amount,
    basis: v > 70_000_000 ? 'Plus — above 70M events, extrapolated' : 'Plus — annual billing',
    confidence: v > 70_000_000 ? 'low' : 'medium',
    note: 'Plus publishes annual-billing prices up to 70M events/mo; values between tiers are interpolated. Growth and Enterprise are custom. Tax and add-ons excluded.',
  };
}

function hotjarCalc(volume) {
  const v = Math.max(0, Number(volume) || 0);
  if (v <= 200_000) {
    return {
      amount: 0,
      basis: 'Free — up to 200K sessions/mo',
      confidence: 'medium',
      note: 'Free includes 200K sessions/mo, 1 month of data, and replays on 5% of sessions (max 10K). Hotjar meters sessions, so this is a planning proxy when your volume is pageviews or events.',
    };
  }
  const annual = 739 * 0.8 * 12 * (v / 200_000);
  return {
    amount: Math.round(annual),
    basis: 'Growth — above free allowance, extrapolated',
    confidence: 'low',
    note: 'Growth lists plans from 7K to 240K+ sessions/mo; Pro and Enterprise are quote-only from 1M sessions. Amount extrapolates the top listed Growth tier and assumes 20% annual savings.',
  };
}

function statcounterCalc(volume) {
  const v = Math.max(0, Number(volume) || 0);
  if (v <= 5_000) {
    return {
      amount: 0,
      basis: 'Basic — up to 5K sessions/mo',
      confidence: 'medium',
      note: 'Basic is free with 5,000 sessions/mo and 14-day data retention. It is a short history, not a long-term archive.',
    };
  }
  const tier = STATCOUNTER_TIERS.find((item) => v <= item.upTo);
  if (tier) {
    return {
      amount: tier.annual,
      basis: `Premium — up to ${tier.label} monthly traffic, annual billing`,
      confidence: 'medium',
      note: 'Statcounter prices by traffic volume. Confirm whether your plan meters pageviews or sessions; annual prices save roughly two months.',
    };
  }
  return {
    amount: Math.round(2679 * (v / 50_000_000)),
    basis: 'Premium — above 50M, extrapolated',
    confidence: 'low',
    note: 'Plans above 50M require a custom quote. Amount extrapolates the top published tier.',
  };
}

// ── Tools ────────────────────────────────────────────────────────────────────

function buildTools() {
  return [
  {
    id: 'ga4',
    name: 'Google Analytics 4',
    shortName: 'GA4',
    vendor: 'Google',
    category: 'Web analytics',
    family: 'web',
    tagline: 'The free default for traffic and marketing analytics.',
    summary:
      'An event-driven cloud platform with broad reporting, Google Ads integration, and a free standard tier. Its strengths are reach and ecosystem; its costs are consent complexity, limited built-in retention, and sampling in large Explorations.',
    fit: { traffic: 97, product: 58, ux: 20, enterprise: 78, ownership: 20, simple: 55 },
    scores: { privacy: 42, ease: 58, depth: 86, ownership: 20 },
    deployment: {
      label: 'Cloud SaaS (Google Cloud)',
      cloud: true,
      selfHosted: false,
      euResidency: false,
      cookieless: false,
      note: 'No self-hosting and no EU-only processing option for GA4. EU, UK, and Swiss traffic is collected in-region and forwarded for processing; consent is still required.',
    },
    collection: 'Client-side JS (gtag or Google Tag Manager) and mobile SDKs; server-side events through the Measurement Protocol.',
    metrics: ['Users', 'Sessions', 'Events', 'Key events', 'Funnels', 'Retention', 'Monetization'],
    retention: 'Event data: 2 or 14 months. Explorations are sampled above 10M events per query. Standard BigQuery daily export: 1M events/day.',
    integrations: 'Google Ads, Search Console, GTM, BigQuery, Looker Studio, Data API and Admin API, Measurement Protocol.',
    ml: 'Predictive metrics (purchase and churn probability), custom insights, and anomaly alerts. 360 adds higher limits, unsampled Explorations, and SLAs.',
    privacy: {
      score: 42,
      summary: 'Consent Mode and cookieless modeling reduce gaps, but GA4 still depends on identifiers and shares data across Google products. No BAA. Treat consent, retention, and data-sharing settings as design requirements, not defaults.',
      badges: ['Consent Mode', 'Cookieless modeling', 'No BAA'],
      baa: false,
      baaNote: 'Google Analytics does not offer a BAA. Do not send PHI.',
    },
    strengths: ['Free at any web traffic volume', 'Native Google Ads and Search Console links', 'Large ecosystem and BigQuery export'],
    caveats: [
      'Explorations sample above 10M events per query; standard has no unsampled tokens.',
      'Event retention is short (2 or 14 months) unless you export raw data.',
      'Consent gaps can make reports incomplete; no EU-only processing option.',
    ],
    pricing: {
      summary: `Standard GA4 is free with no web event cap. Analytics 360 is quote-only; reported entry is near ${inr(50_000)}/yr for the first 25M events/mo.`,
      calc: () => ({
        amount: 0,
        basis: 'GA4 standard — free at any volume',
        confidence: 'high',
        note: `Uses standard GA4. Analytics 360 is quote-only (reported entry near ${inr(50_000)}/yr for 25M events/mo; high-volume contracts higher) and is not included.`,
      }),
    },
    plan: {
      instrument: [
        ['Install Google tag or GTM and register the events and key events from the tracking plan.', 'Web engineering'],
        ['Configure Consent Mode and set data retention to 14 months.', 'Analytics + Privacy'],
        ['Enable BigQuery export and monitor the 1M events/day standard limit.', 'Data engineering'],
      ],
      validate: [
        ['Check events and parameters in DebugView; compare counts with server logs or a parallel tag.', 'Web engineering'],
        ['Review Explorations for sampling above 10M events/query and document the 360 trigger.', 'Analytics lead'],
        ['Confirm no PII or PHI reaches GA4 and that consent-denied traffic is explained.', 'Privacy + Analytics'],
      ],
      risks: [
        { title: 'History disappears after 14 months', likelihood: 'High', impact: 'Medium', mitigation: 'Set 14-month retention on day one and export raw events to BigQuery if history matters.' },
        { title: 'Consent gaps and GDPR exposure', likelihood: 'Medium', impact: 'High', mitigation: 'Use Consent Mode, exclude PHI, document the DPA, and consider an EU-hosted parallel tool.' },
        { title: 'Sampling in large Explorations', likelihood: 'Medium', impact: 'Medium', mitigation: 'Keep queries under 10M events or use SQL in BigQuery. Upgrade to 360 only for unsampled/SLA needs.' },
      ],
    },
  },
  {
    id: 'adobe',
    name: 'Adobe Analytics',
    shortName: 'Adobe',
    vendor: 'Adobe',
    category: 'Enterprise analytics',
    family: 'enterprise',
    tagline: 'Deep, customisable analytics for large digital estates.',
    summary:
      'An enterprise analytics suite with highly configurable variables, segments, attribution, and Analysis Workspace. It fits organisations with dedicated analytics teams and procurement capacity; it is not a self-serve or HIPAA product.',
    fit: { traffic: 90, product: 55, ux: 25, enterprise: 98, ownership: 38, simple: 10 },
    scores: { privacy: 63, ease: 28, depth: 98, ownership: 38 },
    deployment: {
      label: 'Cloud SaaS (Adobe Experience Cloud)',
      cloud: true,
      selfHosted: false,
      euResidency: false,
      cookieless: false,
      note: 'Adobe lists processing locations in the United States (Oregon), United Kingdom (London), and Singapore for Adobe Analytics. Strict EU-only residency is not confirmed.',
    },
    collection: 'AppMeasurement JavaScript tag or mobile SDKs, usually deployed through Adobe Launch or another tag manager; offline and server-side sources via data sources/APIs.',
    metrics: ['Visitors', 'Sessions', 'Page views', 'Custom events', 'Segments', 'Attribution', 'Anomaly detection'],
    retention: '25 months by default; extendable to 10 years and 1 month. Unsampled within contract terms.',
    integrations: 'Adobe Experience Cloud (Target, AEP, Customer Journey Analytics), Analysis Workspace, Report Builder, Data Warehouse, and APIs.',
    ml: 'Anomaly detection, attribution models, and contribution analysis; AI capabilities depend on the Select, Prime, or Ultimate package.',
    privacy: {
      score: 63,
      summary: 'Strong enterprise governance and data-processing controls, but cookie-based collection needs consent, there is no EU data centre confirmed for Adobe Analytics, and Adobe Analytics itself is not HIPAA-ready. PHI use cases belong in Customer Journey Analytics with Healthcare Shield.',
      badges: ['Enterprise governance', '25-month retention', 'No BAA for AA'],
      baa: false,
      baaNote: 'Adobe Analytics is not HIPAA-ready and does not offer a BAA. Adobe Customer Journey Analytics with Healthcare Shield is the separate HIPAA-ready path.',
    },
    strengths: ['Extremely deep segmentation and reporting', '25-month default retention, extendable', 'Fits large Adobe Experience Cloud estates'],
    caveats: [
      'No public pricing and no self-serve tier; procurement is slow.',
      'Steep learning curve and heavy implementation effort.',
      'Not HIPAA-ready; Adobe Customer Journey Analytics is a separate product and licence for PHI.',
    ],
    pricing: {
      summary: 'Quote-only. Packages Select, Prime, and Ultimate are metered by primary and secondary server calls. No free tier.',
      calc: () => ({
        amount: 24_000,
        basis: `Quote-only — ${inr(24_000)}/yr entry placeholder`,
        confidence: 'low',
        note: `Adobe publishes no price. This uses the supplied brief’s ≈${inr(2_000)}/mo entry marker as a placeholder; public buyer data suggests contracts can be materially higher. Get a written quote.`,
      }),
    },
    plan: {
      instrument: [
        ['Define report suites, variables/eVars, events, classifications, and a data layer before build.', 'Analytics architect'],
        ['Deploy AppMeasurement through Adobe Launch or your tag manager and map every data element.', 'Web engineering'],
        ['Confirm package (Select/Prime/Ultimate), server-call commitment, retention, and processing region.', 'Procurement + Analytics'],
      ],
      validate: [
        ['Use Adobe Experience Cloud Debugger and compare server calls with tag firings.', 'Web engineering'],
        ['Audit key segments, calculated metrics, Workspace projects, and data feeds.', 'Analytics lead'],
        ['Confirm PHI stays out of Adobe Analytics; scope CJA + Healthcare Shield separately if needed.', 'Privacy + Legal'],
      ],
      risks: [
        { title: 'Complexity outruns the team', likelihood: 'Medium', impact: 'High', mitigation: 'Phase use cases, assign a governance owner, and budget for a certified implementation partner.' },
        { title: 'Server-call overages', likelihood: 'Medium', impact: 'High', mitigation: 'Set a server-call budget, monitor primary and secondary calls monthly, and avoid duplicate report-suite copies.' },
        { title: 'HIPAA scope error', likelihood: 'Low', impact: 'High', mitigation: 'Keep PHI out of Adobe Analytics. Licence Customer Journey Analytics with Healthcare Shield and a BAA separately.' },
      ],
    },
  },
  {
    id: 'matomo',
    name: 'Matomo',
    shortName: 'Matomo',
    vendor: 'Matomo (formerly Piwik)',
    category: 'Open-source web analytics',
    family: 'web',
    tagline: 'Full data ownership without giving up core analytics.',
    summary:
      'A privacy-first, open-source analytics platform that you can self-host or buy as Matomo Cloud. It combines standard traffic and conversion reporting with cookieless operation, GDPR tooling, and no sampling. Self-hosting trades licence cost for engineering work.',
    fit: { traffic: 91, product: 52, ux: 48, enterprise: 84, ownership: 97, simple: 62 },
    scores: { privacy: 97, ease: 58, depth: 88, ownership: 96 },
    deployment: {
      label: 'Self-hosted or Matomo Cloud',
      cloud: true,
      selfHosted: true,
      euResidency: true,
      cookieless: true,
      note: 'Matomo Cloud stores data in Frankfurt, Germany. Self-hosting lets you choose the region and keep raw data on your own infrastructure.',
    },
    collection: 'JS tracker and mobile SDKs; optional log analytics for server logs; tag manager and API imports.',
    metrics: ['Visitors', 'Page views', 'Sessions', 'Events', 'Goals', 'E-commerce', 'Funnels (bundle/add-on)'],
    retention: 'Self-hosted: no sampling or retention cap. Matomo Cloud Business lists 24 months of raw data.',
    integrations: 'Tag Manager, WordPress/Shopify/Drupal/Joomla plugins, Data Warehouse Connector, open API, GA importer, and SQL/BI access.',
    ml: 'No native ML or anomaly detection. Advanced alerts and reporting depend on plugins, bundles, or your own warehouse queries.',
    privacy: {
      score: 97,
      summary: 'Privacy by design: 100% data ownership, cookieless mode, and built-in GDPR/PII tools. Self-hosting keeps data off third-party clouds. Matomo Cloud does not offer a HIPAA BAA, so PHI needs a separately governed self-hosted design.',
      badges: ['100% data ownership', 'Cookieless mode', 'GDPR/PII tools'],
      baa: false,
      baaNote: 'Matomo Cloud does not offer a BAA. Self-hosting on HIPAA-ready infrastructure can be evaluated with counsel; this tool does not count that as vendor-provided BAA coverage.',
    },
    strengths: ['Strong privacy and data ownership', 'No sampling or retention cap when self-hosted', 'Open source with deep customisation'],
    caveats: [
      'Self-hosting means you own upgrades, backups, security, and scaling.',
      'Heatmaps, session recording, funnels, and some reports need paid plugins or bundles.',
      'Matomo Cloud and on-prem teams need different cost cases; the estimator uses self-hosted Community unless “Cloud only” is selected.',
    ],
    pricing: {
      summary: `Self-hosted Community: free software; premium bundles from €275/mo. Matomo Cloud: from ${inr(26)}/mo for 50K hits (annual billing saves two months).`,
      calc: matomoCalc,
    },
    plan: {
      instrument: [
        ['Choose self-hosted or Cloud; provision PHP/MySQL, TLS, backups, and monitoring if self-hosting.', 'Platform engineering'],
        ['Install the tracker or Matomo Tag Manager and enable cookieless mode plus GDPR tools.', 'Web engineering + Privacy'],
        ['Add only the premium plugins or bundles the KPI set requires (heatmaps, recordings, funnels).', 'Analytics lead'],
      ],
      validate: [
        ['Validate events and goals in Matomo debug mode and compare with server logs.', 'Web engineering'],
        ['Confirm cookieless accuracy, consent behaviour, and PII scrubbing on test records.', 'Privacy + Analytics'],
        ['Load-test the self-hosted stack at peak; verify archiving cron, backups, and retention.', 'Platform engineering'],
      ],
      risks: [
        { title: 'Self-hosting becomes orphaned', likelihood: 'High', impact: 'Medium', mitigation: 'Name an owner, automate backups and upgrades, and set patching SLAs; or buy Matomo Cloud.' },
        { title: 'Plugin and bundle cost creep', likelihood: 'Medium', impact: 'Medium', mitigation: 'List required premium features up front; compare bundle cost with Matomo Cloud.' },
        { title: 'Cloud BAA gap for PHI', likelihood: 'Low', impact: 'High', mitigation: 'Do not send PHI to Matomo Cloud. Evaluate self-hosting on HIPAA-ready infrastructure with counsel.' },
      ],
    },
  },
  {
    id: 'piwikpro',
    name: 'Piwik PRO',
    shortName: 'Piwik PRO',
    vendor: 'Piwik PRO',
    category: 'Enterprise analytics suite',
    family: 'enterprise',
    tagline: 'Compliance-ready analytics, tag management, and consent in one suite.',
    summary:
      'A commercial analytics suite built for regulated organisations. Analytics, Tag Manager, Consent Manager, and audience activation ship together, with EU or US hosting and a HIPAA BAA on the Healthcare Enterprise plan. The trade-off is a five-figure annual licence.',
    fit: { traffic: 86, product: 55, ux: 42, enterprise: 94, ownership: 80, simple: 40 },
    scores: { privacy: 95, ease: 62, depth: 88, ownership: 80 },
    deployment: {
      label: 'Cloud (EU/US) · Private cloud · On-prem',
      cloud: true,
      selfHosted: true,
      euResidency: true,
      cookieless: false,
      note: 'Selectable data centres and private cloud/on-prem options. A BAA is available on the Enterprise plan and Healthcare Enterprise includes one.',
    },
    collection: 'JS tracker and mobile SDKs, built-in Tag Manager, Consent Manager, and server-side endpoints; consent state is captured alongside analytics events.',
    metrics: ['Visitors', 'Sessions', 'Page views', 'Events', 'Goals', 'Segments', 'Audiences', 'Attribution'],
    retention: '25+ months by default. No sampling.',
    integrations: 'Built-in Tag Manager, Consent Manager, Customer Data Platform/audience activation, API, and warehouse/BI exports.',
    ml: 'Basic alerts and anomaly detection. Less mature ML than GA4 or Adobe; add BI-layer checks if prediction matters.',
    privacy: {
      score: 95,
      summary: 'Built for GDPR, CCPA, and HIPAA workflows. EU/US hosting, consent logs, audit logs, and a single BAA covering Analytics, Tag Manager, and Data Activation on Healthcare Enterprise. Configuration and contract scope still matter.',
      badges: ['GDPR / CCPA', 'HIPAA BAA (Enterprise)', 'EU/US hosting', 'SOC 2 · ISO 27001'],
      baa: true,
      baaNote: `BAA available on Enterprise; Healthcare Enterprise includes one BAA covering all three modules (from ${inr(30_000)}/yr).`,
    },
    strengths: ['Strong regulated-industry fit', 'Tag Manager, Consent Manager, and analytics bundled', 'Selectable EU/US hosting and no sampling'],
    caveats: [
      `Enterprise pricing starts at ${inr(25_000)}/yr, and HIPAA Healthcare Enterprise at ${inr(30_000)}/yr.`,
      'Suite depth brings implementation scope: modules, workspaces, and user roles.',
      'Anomaly detection is less advanced than GA4 or Adobe.',
    ],
    pricing: {
      summary: `Enterprise from ${inr(25_000)}/yr (BAA not included). Healthcare Enterprise from ${inr(30_000)}/yr with a BAA. Enterprise scale starts at 1M actions/mo.`,
      calc: (volume, profile) => {
        const hipaa = Boolean(profile.mustHaves?.hipaa);
        return {
          amount: hipaa ? 30_000 : 25_000,
          basis: hipaa ? 'Healthcare Enterprise — list entry (BAA included)' : 'Enterprise — list entry',
          confidence: 'medium',
          note: 'Official starting price for 1M+ actions/mo, annual billing, excluding tax. Price scales with traffic, modules, and services; no free tier on the current official pricing page.',
        };
      },
    },
    plan: {
      instrument: [
        ['Deploy Piwik PRO tag, Tag Manager, and Consent Manager across every site and portal.', 'Analytics engineer'],
        ['Configure workspaces, user IDs, goals, segments, and connected sites for cross-domain attribution.', 'Analytics lead'],
        ['If HIPAA: sign the Healthcare Enterprise BAA before any PHI flows, then configure eligible hosting and roles.', 'Privacy + Procurement'],
      ],
      validate: [
        ['Validate tags and events in debug mode; compare counts with server logs.', 'Web engineering'],
        ['Test consent logs, retention (25+ months), user-ID stitching, and exports.', 'Privacy + Analytics'],
        ['Run an access-review and BAA scope check across Analytics, Tag Manager, and activation.', 'Security + Legal'],
      ],
      risks: [
        { title: 'High licence cost for limited use', likelihood: 'High', impact: 'High', mitigation: 'Use the 30-day trial, negotiate scope, and compare with Matomo or GA4 plus a warehouse.' },
        { title: 'BAA scope or configuration gap', likelihood: 'Low', impact: 'High', mitigation: 'Sign the BAA before collection, minimise PHI, audit access, and use vendor onboarding.' },
        { title: 'Weak native anomaly detection', likelihood: 'Medium', impact: 'Low', mitigation: 'Add external alerting or BI checks for business-critical metrics.' },
      ],
    },
  },
  {
    id: 'mixpanel',
    name: 'Mixpanel',
    shortName: 'Mixpanel',
    vendor: 'Mixpanel',
    category: 'Product analytics',
    family: 'product',
    tagline: 'Event-level product insight for funnels and retention.',
    summary:
      'A product analytics platform built around events, funnels, cohorts, and retention rather than pageviews. It is strong for SaaS and app teams, with self-serve pricing up to 70M events/mo and an Enterprise tier for scale, BAA, and custom retention.',
    fit: { traffic: 45, product: 97, ux: 30, enterprise: 76, ownership: 38, simple: 45 },
    scores: { privacy: 66, ease: 64, depth: 92, ownership: 38 },
    deployment: {
      label: 'Cloud SaaS (US or EU residency)',
      cloud: true,
      selfHosted: false,
      euResidency: true,
      cookieless: false,
      note: 'EU residency can be selected at project creation. Some supporting processing may still occur in the US; confirm in the DPA.',
    },
    collection: 'Client-side JS, mobile and server SDKs, and import APIs; event-based with identify/reset calls for user identity.',
    metrics: ['Events', 'Funnels', 'Retention', 'Cohorts', 'User paths', 'Session replays', 'Experiment results'],
    retention: 'Plan-dependent. Free plans limit history; Enterprise can set custom retention. Confirm the retention term before buying.',
    integrations: 'Segment and 100+ integrations, Slack, CRMs, BigQuery/Snowflake/Databricks, export API, and JQL queries.',
    ml: 'AI summaries on paid plans. Growth includes five alerts per project; Enterprise adds more governance and anomaly detection. Check current AI data-processing terms.',
    privacy: {
      score: 66,
      summary: 'User-level tracking with GDPR access/erasure support, EU residency, and a HIPAA BAA on qualifying Enterprise plans. Free and Growth plans are not for PHI. PII minimisation and identity design remain your responsibility.',
      badges: ['GDPR tools', 'EU residency', 'HIPAA BAA (Enterprise)'],
      baa: true,
      baaNote: 'Standard BAA available to qualifying Enterprise customers only. Not available on Free or Growth.',
    },
    strengths: ['Excellent funnel, cohort, and retention analysis', 'Self-serve Growth pricing up to 70M events/mo', 'Broad integration and warehouse export options'],
    caveats: [
      'Not a substitute for traffic, channel, or content analytics.',
      'Event taxonomy and identity bugs are common and expensive to fix later.',
      'Free plan stops at 1M events/mo; Growth’s free allowance is 2M events/mo with a card.',
    ],
    pricing: {
      summary: `Free: 1M events/mo. Growth: first 2M free, then published annual tiers to 70M (e.g., 10M at ${inr(576)}/mo equivalent). Enterprise: custom.`,
      calc: mixpanelCalc,
    },
    plan: {
      instrument: [
        ['Define a canonical event taxonomy, naming convention, identity rules, and user properties.', 'Product + Data'],
        ['Install the SDK or JS tag and wire identify/reset at login, logout, and account switching.', 'Client engineering'],
        ['Choose EU or US residency at project creation and configure retention and data controls.', 'Privacy + Data'],
      ],
      validate: [
        ['Run the QA event plan and check duplicates, missing properties, and identity merges.', 'Data + QA'],
        ['Reconcile funnels and retention with raw warehouse exports.', 'Data analyst'],
        ['Test opt-out/deletion, PII exclusions, and BAA scope before PHI can reach the project.', 'Privacy + Legal'],
      ],
      risks: [
        { title: 'Event sprawl and taxonomy debt', likelihood: 'High', impact: 'Medium', mitigation: 'Freeze a naming convention, assign an event owner, and review new events monthly.' },
        { title: 'Cost at high event volume', likelihood: 'Medium', impact: 'High', mitigation: 'Set usage alerts; compare Enterprise quotes above 70M events with warehouse-first alternatives.' },
        { title: 'Identity or duplicate-event errors', likelihood: 'Medium', impact: 'High', mitigation: 'Centralise identify/reset logic and run event QA in every release.' },
      ],
    },
  },
  {
    id: 'amplitude',
    name: 'Amplitude',
    shortName: 'Amplitude',
    vendor: 'Amplitude',
    category: 'Product analytics',
    family: 'product',
    tagline: 'Product analytics with a gentle learning curve.',
    summary:
      'A product analytics platform for events, funnels, cohorts, and journeys, known for a clear interface and strong analysis workflows. Free and Plus tiers include 2M events/mo; Growth and Enterprise are custom and needed for a HIPAA BAA.',
    fit: { traffic: 42, product: 96, ux: 48, enterprise: 76, ownership: 35, simple: 46 },
    scores: { privacy: 64, ease: 70, depth: 92, ownership: 35 },
    deployment: {
      label: 'Cloud SaaS (US or EU data centre)',
      cloud: true,
      selfHosted: false,
      euResidency: true,
      cookieless: false,
      note: 'US or Frankfurt data centre can be selected. Confirm residency for every add-on and integration in the DPA.',
    },
    collection: 'Client-side JS, mobile and server SDKs, CDPs, and warehouse imports; event-based with identify calls for user identity.',
    metrics: ['Events', 'Funnels', 'Retention', 'Cohorts', 'User paths', 'Session replays', 'Journeys'],
    retention: 'Plus includes 2-year retention. Growth and Enterprise offer custom retention.',
    integrations: 'Segment and other CDPs, Slack, CRMs, BigQuery/Snowflake, session replay add-on, and destination APIs.',
    ml: 'AI assistant, anomaly alerts, and cohort insights. BAA covers AI features on eligible plans, but confirm configuration.',
    privacy: {
      score: 64,
      summary: 'GDPR/CCPA tooling, US or EU hosting, and a HIPAA BAA on Growth and Enterprise. Free and Plus are not BAA-covered. Product analytics still depends on user identifiers, so minimise PII and test deletion workflows.',
      badges: ['GDPR / CCPA tools', 'EU or US hosting', 'HIPAA BAA (Growth/Enterprise)'],
      baa: true,
      baaNote: 'BAA available on Growth and Enterprise only. Not available on Free or Plus.',
    },
    strengths: ['Clear interface and fast funnel analysis', '2M free events/mo on Free and Plus', 'Strong journey, cohort, and retention tooling'],
    caveats: [
      'Not a traffic or marketing analytics tool.',
      'Growth and Enterprise are quote-only; pricing can rise quickly with events and add-ons.',
      'Free/Plus lack a BAA and some governance features.',
    ],
    pricing: {
      summary: `Free / Plus: first 2M events/mo free. Plus publishes annual tiers to 70M (e.g., 10M at ${inr(576)}/mo equivalent). Growth and Enterprise: custom.`,
      calc: amplitudeCalc,
    },
    plan: {
      instrument: [
        ['Design the event taxonomy and environment separation before SDK work starts.', 'Product + Data'],
        ['Install SDK or JS and call identify/reset at every auth boundary.', 'Client engineering'],
        ['Select the US or EU data centre; set retention, data controls, and project permissions.', 'Privacy + Data'],
      ],
      validate: [
        ['Run the event QA checklist and review autocaptured events for noise.', 'Data + QA'],
        ['Reconcile key funnels and retention with the warehouse.', 'Data analyst'],
        ['Test opt-out/deletion and BAA scope if PHI is in scope.', 'Privacy + Legal'],
      ],
      risks: [
        { title: 'Free-tier misread', likelihood: 'Medium', impact: 'Medium', mitigation: 'Budget from 2M free events/mo and model paid volume before launch.' },
        { title: 'Autotracking noise and event cost', likelihood: 'High', impact: 'Medium', mitigation: 'Disable unnecessary autocapture and review ingestion and MTU growth weekly.' },
        { title: 'Identity errors', likelihood: 'Medium', impact: 'High', mitigation: 'Centralise identify/reset and monitor merge warnings in QA.' },
      ],
    },
  },
  {
    id: 'snowplow',
    name: 'Snowplow',
    shortName: 'Snowplow',
    vendor: 'Snowplow Analytics',
    category: 'Data pipeline',
    family: 'data',
    tagline: 'Schema-driven event collection into your own warehouse.',
    summary:
      'A data pipeline for teams that want to define their own event schemas and land raw, validated events in a warehouse or lake. It is the most flexible and most engineering-heavy option. Current licensing makes production self-hosting and managed Cloud quote-based.',
    fit: { traffic: 60, product: 85, ux: 10, enterprise: 90, ownership: 100, simple: 6 },
    scores: { privacy: 96, ease: 20, depth: 97, ownership: 100 },
    deployment: {
      label: 'Snowplow Cloud · BYOC · Self-hosted',
      cloud: true,
      selfHosted: true,
      euResidency: true,
      cookieless: true,
      note: 'Choose Snowplow Cloud, your own AWS/GCP/Azure account (BYOC), or self-hosting. Community Edition is licensed for non-production use.',
    },
    collection: 'Schema-driven web, mobile, and server-side trackers send events to collectors; events are validated and loaded into your warehouse or lake.',
    metrics: ['Custom event streams', 'No preset KPI layer', 'Warehouse models', 'Any metric you model'],
    retention: 'No vendor retention limit. Data lives in your warehouse or lake for as long as you keep it.',
    integrations: 'Trackers and collectors, Redshift/BigQuery/Snowflake/Databricks, dbt, BI tools, and server-side or webhook event sources.',
    ml: 'No built-in BI or ML layer. Anomaly detection and models are built in the warehouse or BI layer on top of raw events.',
    privacy: {
      score: 96,
      summary: 'Full control of infrastructure, schemas, and PII treatment. Can run without cookies and keeps data in your cloud account. Compliance certifications and BAAs depend on the commercial deployment you sign; PHI controls are yours to build.',
      badges: ['Cookieless capable', 'PII control', 'Own infrastructure'],
      baa: false,
      baaNote: 'No product-level BAA is represented in this dataset. Contract terms depend on the managed deployment; confirm in writing.',
    },
    strengths: ['Maximum flexibility and data ownership', 'No sampling or vendor retention cap', 'Fits warehouse-first analytics teams'],
    caveats: [
      'Requires data/platform engineering to build and operate.',
      'No built-in dashboards; BI is a separate layer.',
      'Community Edition is non-production; Cloud/BYOC and production licences are quote-only.',
    ],
    pricing: {
      summary: `Cloud and BYOC: quote-only. Community Edition: free for non-production. Self-hosted infrastructure example: about ${inr(200)}/mo on AWS at ~100 events/sec.`,
      calc: (volume, profile) => {
        if (profile.deployment === 'cloud') {
          return {
            amount: 37_500,
            basis: 'Snowplow Cloud — quote placeholder',
            confidence: 'low',
            note: `No list price. ${inr(37_500)}/yr uses a public AWS Marketplace guide price for a 12-month enterprise contract. Actual quote depends on events, hosting, and destinations.`,
          };
        }
        return {
          amount: 2400,
          basis: `Self-hosted infrastructure floor (≈${inr(200)}/mo)`,
          confidence: 'low',
          note: 'Infrastructure only. Excludes any production licence quote, warehouse cost, and data-engineering time. Community Edition is licensed for non-production use.',
        };
      },
    },
    plan: {
      instrument: [
        ['Write JSON schemas and a tracking plan, then stand up the development pipeline with infrastructure-as-code.', 'Data engineering'],
        ['Deploy collectors and web/server/mobile trackers; enforce PII hashing and schema validation.', 'Platform engineering'],
        ['Load events into the warehouse and build tested dbt models for core KPIs.', 'Analytics engineering'],
      ],
      validate: [
        ['Run schema validation and end-to-end tests from tracker to warehouse.', 'Data engineering'],
        ['Reconcile event counts with server logs and test the failed-event path.', 'Data + QA'],
        ['Load-test at peak events/second; monitor pipeline latency and cost.', 'Platform engineering'],
      ],
      risks: [
        { title: 'Engineering-heavy build stalls', likelihood: 'High', impact: 'High', mitigation: 'Staff a dedicated data engineer; use managed Cloud or BYOC if the team is small.' },
        { title: 'Runaway infrastructure cost', likelihood: 'Medium', impact: 'High', mitigation: 'Model events/second, storage, and warehouse query cost before launch and set budgets.' },
        { title: 'Schema drift breaks models', likelihood: 'Medium', impact: 'Medium', mitigation: 'Version every schema and gate tracker and model changes in CI.' },
      ],
    },
  },
  {
    id: 'fathom',
    name: 'Fathom Analytics',
    shortName: 'Fathom',
    vendor: 'Fathom',
    category: 'Privacy-first web analytics',
    family: 'simple',
    tagline: 'Fast, cookieless traffic stats with almost no setup.',
    summary:
      'A minimalist, privacy-first web analytics product. It drops cookies by default, keeps lifetime history, and shows a small set of clear metrics. It is deliberately not a product analytics, funnel, or replay tool.',
    fit: { traffic: 78, product: 20, ux: 5, enterprise: 22, ownership: 45, simple: 96 },
    scores: { privacy: 92, ease: 96, depth: 38, ownership: 45 },
    deployment: {
      label: 'Cloud SaaS',
      cloud: true,
      selfHosted: false,
      euResidency: false,
      cookieless: true,
      note: 'Cookieless by default. The hosting region was not confirmed in sources checked; verify EU-only processing directly with Fathom.',
    },
    collection: 'A lightweight JavaScript snippet; goals and events are configured in the dashboard or sent through the API.',
    metrics: ['Unique visits', 'Page views', 'Bounce rate', 'Referrers', 'Goals', 'UTM campaigns'],
    retention: 'Unlimited data retention on every paid plan.',
    integrations: 'WordPress and Webflow plugins, tag managers, goals API, webhooks, and simple script embeds.',
    ml: 'No native ML, anomaly detection, or automated alerts. Monitoring is manual.',
    privacy: {
      score: 92,
      summary: 'Cookieless by default and positioned as GDPR/CCPA-friendly without a consent banner. Still confirm hosting region and your own legal basis; EU data residency is not confirmed in the sources checked.',
      badges: ['Cookieless by default', 'GDPR/CCPA positioning', 'Lifetime retention'],
      baa: false,
      baaNote: 'No BAA. Do not send PHI.',
    },
    strengths: ['Extremely fast setup and clean dashboard', 'No cookies by default', 'Lifetime data retention'],
    caveats: [
      'No funnels, cohorts, heatmaps, or session replays.',
      `No free plan; only a 7-day trial. Entry price is now ${inr(15)}/mo for 100K pageviews.`,
      'No EU residency or BAA confirmed in the sources checked.',
    ],
    pricing: {
      summary: `No free plan. Tiers from ${inr(15)}/mo (100K pageviews) or ${inr(150)}/yr; ${inr(60)}/mo (1M); up to ${inr(470)}/mo (25M). Above 25M: custom.`,
      calc: fathomCalc,
    },
    plan: {
      instrument: [
        ['Install the Fathom snippet on every page, directly or through your tag manager.', 'Web engineering'],
        ['Define goals for signups, purchases, and key events; exclude staff traffic.', 'Marketing + Analytics'],
        ['Have privacy counsel confirm whether cookieless tracking still triggers a consent duty in your jurisdiction.', 'Privacy'],
      ],
      validate: [
        ['Verify that no analytics cookies are set; compare pageview counts with server logs.', 'Web engineering'],
        ['Test goals, UTMs, referrers, and cross-domain tracking.', 'Marketing'],
        ['Confirm the plan tier covers peak pageviews under the annual billing model.', 'Finance + Analytics'],
      ],
      risks: [
        { title: 'Feature ceiling reached early', likelihood: 'Medium', impact: 'Medium', mitigation: 'Pair with product analytics or a warehouse for funnels, cohorts, and deep segmentation.' },
        { title: 'Traffic tier jumps', likelihood: 'Medium', impact: 'Low', mitigation: 'Monitor pageview run-rate monthly against the tier cap.' },
        { title: 'Consent nuance in some jurisdictions', likelihood: 'Low', impact: 'Medium', mitigation: 'Obtain jurisdiction-specific legal advice; cookieless does not automatically settle every privacy question.' },
      ],
    },
  },
  {
    id: 'hotjar',
    name: 'Hotjar (Contentsquare)',
    shortName: 'Hotjar',
    vendor: 'Contentsquare',
    category: 'Behavioral analytics',
    family: 'ux',
    tagline: 'See where users click, scroll, hesitate, and drop off.',
    summary:
      'A behavioral analytics tool for heatmaps, session recordings, funnels, and surveys. It explains how people use a page. It does not replace traffic, campaign, or product analytics, and budget should be planned around its session tiers.',
    fit: { traffic: 20, product: 48, ux: 98, enterprise: 55, ownership: 25, simple: 80 },
    scores: { privacy: 56, ease: 84, depth: 64, ownership: 25 },
    deployment: {
      label: 'Cloud SaaS (Contentsquare)',
      cloud: true,
      selfHosted: false,
      euResidency: false,
      cookieless: false,
      note: 'Hotjar is now part of Contentsquare. Hosting region and new-account packaging were not fully confirmed in sources checked; verify with the vendor.',
    },
    collection: 'JavaScript snippet records clicks, scroll, mouse movement, sessions, and survey responses; masking rules must be configured before capture.',
    metrics: ['Heatmaps', 'Scroll depth', 'Session recordings', 'Funnels', 'Surveys', 'Error monitoring'],
    retention: 'Free: 1 month of data. Growth: 13 months of analytics data; replays kept 2 months (Growth) or 3 months (Enterprise), extendable.',
    integrations: 'GA, tag managers, Slack, Jira, and other tools; survey and feedback widgets are a separate Contentsquare product line.',
    ml: 'AI summaries and session highlights on Growth through Contentsquare Sense. No traffic-source or anomaly-reporting model.',
    privacy: {
      score: 56,
      summary: 'Recordings can capture page content, so masking, retention, and access control are critical. Consent settings and anonymisation exist, but it is not a compliance-first analytics tool and no EU-only hosting or BAA was confirmed.',
      badges: ['Session masking', 'Consent settings', 'Anonymised UX data'],
      baa: false,
      baaNote: 'No BAA represented in this dataset. Do not record PHI-bearing screens.',
    },
    strengths: ['Clear heatmaps and session replays', 'Good free tier for small sites', 'Fits UX research and conversion optimisation'],
    caveats: [
      'Not a traffic, acquisition, or retention analytics system.',
      'Free plan uses sampled replays (5%, max 10K) and only one month of history.',
      'Replay capture creates PII risk; masking must be tested before launch.',
    ],
    pricing: {
      summary: `Free: up to 200K sessions/mo (sampled replays, 1-month data). Growth from ${inr(39)}/mo annual (${inr(49)} monthly) for 7K sessions, reaching ${inr(739)}/mo at 200K. Pro/Enterprise: quote-only.`,
      calc: hotjarCalc,
    },
    plan: {
      instrument: [
        ['Install the snippet through a tag manager and define masking rules for every sensitive field before recording.', 'Web engineering + Privacy'],
        ['Configure heatmaps, funnels, surveys, and replay sampling targets around the journey to diagnose.', 'UX researcher'],
        ['Confirm session limits, replay caps, data access, and retention on the plan.', 'Product + Privacy'],
      ],
      validate: [
        ['Audit a sample of recordings for unmasked PII; fix masks before going live.', 'Privacy + UX'],
        ['Check sampling caps and reconcile funnel counts with your web analytics tool.', 'UX + Analytics'],
        ['Test survey targeting, suppression, and access roles across devices.', 'UX + QA'],
      ],
      risks: [
        { title: 'Sensitive content captured on replay', likelihood: 'Medium', impact: 'High', mitigation: 'Use default-deny masking, audit recordings quarterly, and restrict playback access.' },
        { title: 'Sampling hides rare journeys', likelihood: 'High', impact: 'Medium', mitigation: 'Use replays for qualitative clues and validate findings with full-funnel web analytics.' },
        { title: 'No acquisition reporting', likelihood: 'High', impact: 'Low', mitigation: 'Pair Hotjar with GA4, Matomo, or Fathom.' },
      ],
    },
  },
  {
    id: 'statcounter',
    name: 'Statcounter',
    shortName: 'Statcounter',
    vendor: 'Statcounter',
    category: 'Web analytics',
    family: 'simple',
    tagline: 'A long-running, lightweight visitor log.',
    summary:
      'A simple hosted web stats tool with a real-time visitor log, basic reports, and low entry prices. It is suitable for small sites that need basic numbers. It lacks the depth, integrations, and privacy posture of modern alternatives.',
    fit: { traffic: 68, product: 12, ux: 5, enterprise: 18, ownership: 20, simple: 88 },
    scores: { privacy: 38, ease: 90, depth: 30, ownership: 20 },
    deployment: {
      label: 'Cloud SaaS',
      cloud: true,
      selfHosted: false,
      euResidency: false,
      cookieless: false,
      note: 'Hosted. Cookies distinguish new and returning visitors, so consent needs manual setup. EU-only hosting was not confirmed in sources checked.',
    },
    collection: 'JavaScript snippet; cookie-based visitor recognition; real-time visitor log.',
    metrics: ['Visitors', 'Page views', 'Sessions', 'Entry/exit pages', 'Referrers', 'Bounce rate', 'Visitor labels'],
    retention: 'Basic: 14 days. Premium: 3 years. Premium Plus: 5 years.',
    integrations: 'Email reports, CSV export, and API access on paid plans. Limited native integrations.',
    ml: 'Visitor alerts and scheduled email reports on paid plans. No ML or anomaly detection.',
    privacy: {
      score: 38,
      summary: 'Basic cookie-based tracking with manual GDPR/consent setup. Not a privacy-first design, no BAA, and EU residency is not confirmed. Use only where a simple visitor log is enough.',
      badges: ['Cookie-based', 'Manual consent setup', 'CSV export/API'],
      baa: false,
      baaNote: 'No BAA. Do not send PHI.',
    },
    strengths: ['Very low entry cost and simple interface', 'Real-time visitor log and alerts on paid plans', 'Long history on Premium plans'],
    caveats: [
      'Free plan has only 5K sessions/mo and 14-day retention.',
      'Limited funnels, events, integrations, and no modern product analytics.',
      'Cookie-based tracking with manual consent setup.',
    ],
    pricing: {
      summary: `Basic free (5K sessions/mo, 14-day history). Premium from ${inr(9)}/mo or ${inr(89)}/yr for 100K; ${inr(189)}/yr for 250K; up to ${inr(2679)}/yr for 50M.`,
      calc: statcounterCalc,
    },
    plan: {
      instrument: [
        ['Install the Statcounter snippet on every page and configure visitor labels and alerts.', 'Web engineering'],
        ['Upgrade before exceeding 5K monthly sessions; confirm the retention you need.', 'Analytics lead'],
        ['Implement manual consent handling before the snippet fires for non-essential traffic.', 'Privacy + Web engineering'],
      ],
      validate: [
        ['Compare counts with server logs; confirm Basic vs paid retention behaviour.', 'Analytics'],
        ['Test goals/conversion tracking and CSV/API export on the paid plan.', 'Marketing'],
        ['Confirm cookie behaviour and consent-script coverage on every template.', 'Privacy'],
      ],
      risks: [
        { title: 'Limited analytical depth', likelihood: 'High', impact: 'Medium', mitigation: 'Use it for basic traffic only and pair it with a richer analytics tool.' },
        { title: 'Short retention on free', likelihood: 'High', impact: 'Medium', mitigation: 'Upgrade to Premium or schedule regular exports.' },
        { title: 'Cookie consent gaps', likelihood: 'Medium', impact: 'High', mitigation: 'Implement consent before tags fire and document the manual setup.' },
      ],
    },
  },
  ];
}

export let TOOLS = buildTools();

// ── Research context ─────────────────────────────────────────────────────────

export const TIMELINE = [
  { year: '2005', title: 'Google Analytics launches', text: 'Google acquires Urchin and launches Google Analytics.' },
  { year: '2009', title: 'Adobe acquires Omniture', text: 'Omniture becomes the base of Adobe’s enterprise analytics line.' },
  { year: '2012', title: 'Piwik 1.0 ships', text: 'The open-source project later renamed Matomo reaches 1.0.' },
  { year: '2014', title: 'Hotjar launches', text: 'Heatmaps and session recordings become a mainstream UX category.' },
  { year: '2016', title: 'Google Analytics 360 Suite', text: 'Google brands its enterprise analytics suite as Analytics 360.' },
  { year: '2018', title: 'Privacy-first tools rise', text: 'Cookieless, lightweight analytics gains momentum in Europe.' },
  { year: '2020', title: 'GA4 and Matomo 4', text: 'Google launches GA4; Matomo 4.0 ships in November.' },
  { year: '2023', title: 'Universal Analytics retires', text: 'UA stops processing standard properties on 1 July; GA4 becomes the default.' },
  { year: '2026', title: 'Pricing and packaging shift', text: 'Matomo 6 ships; product analytics tiers and packaging change across the market.' },
];

function buildFactChecks() {
  return [
  {
    id: 'ga4-limits',
    topic: 'GA4 free-tier limits',
    brief: '“Free tier limits … 50K events for free projects.”',
    finding: 'Standard GA4 has no web event cap. The real limits are 2 or 14 months of event-data retention, sampling in Explorations above 10M events per query, and a 1M events/day standard BigQuery daily export.',
    action: 'Removed the 50K claim. The tool now shows retention, sampling, and export limits instead.',
    source: { label: 'Google Analytics Help — event collection limits', url: 'https://support.google.com/analytics/answer/9267744' },
  },
  {
    id: 'ga4-360',
    topic: 'GA4 360 pricing',
    brief: '“360 Enterprise ~$150K+/yr.”',
    finding: `Google publishes no GA4 360 list price. Current public buyer and reseller accounts put entry near ${inr(50_000)}/yr for the first 25M events/mo. The brief’s $150K (~${inr(150_000)}) figure is associated with Universal Analytics-era pricing; high-volume GA4 contracts can still reach six figures in USD.`,
    action: `Changed to quote-only with a reported entry near ${inr(50_000)}/yr. Standard GA4 remains ₹0 in the estimator.`,
    source: { label: 'Google Marketing Platform billing structure (reported pricing summary)', url: 'https://support.google.com/marketingplatform/answer/9013858' },
  },
  {
    id: 'adobe-hipaa',
    topic: 'Adobe Analytics and HIPAA',
    brief: '“It can sign BAAs for HIPAA.”',
    finding: 'Adobe states that Adobe Analytics is not HIPAA-ready and does not offer a BAA for it. Adobe Customer Journey Analytics with the Healthcare Shield add-on is the separate HIPAA-ready service.',
    action: 'Set Adobe Analytics BAA to unavailable. The HIPAA filter excludes it and the tool notes the CJA path.',
    source: { label: 'Adobe — HIPAA-Ready Services list', url: 'https://www.adobe.com/trust/compliance/hipaa-hds/hipaa-ready.html' },
  },
  {
    id: 'adobe-eu',
    topic: 'Adobe Analytics and EU residency',
    brief: '“US/EU hosting options.”',
    finding: 'Adobe Analytics processing locations are listed as the United States (Oregon), United Kingdom (London), and Singapore. No EU location is listed for Adobe Analytics. The UK is not in the EU.',
    action: 'EU residency filter treats Adobe Analytics as not confirmed. Verify current options directly with Adobe before procurement.',
    source: { label: 'Adobe Analytics data processing locations (third-party summary, Dec 2026)', url: 'https://allthingscompared.com/providers/adobe-analytics' },
  },
  {
    id: 'matomo-date',
    topic: 'Matomo 4 timeline',
    brief: '“2025: Matomo 4 release.”',
    finding: 'Matomo 4.0 launched in November 2020. Matomo 4 reached end of life in December 2024; Matomo 6 launched in November 2026.',
    action: 'Corrected the timeline. The tool now records Matomo 4 in 2020 and Matomo 6 in 2026.',
    source: { label: 'Matomo — Announcing Matomo 4', url: 'https://matomo.org/blog/2020/11/announcing-matomo-4' },
  },
  {
    id: 'mixpanel-pricing',
    topic: 'Mixpanel free tier and pricing',
    brief: '“Free up to ~20M events/mo; Growth ~$25K+/yr.”',
    finding: `December 2026 list prices: Free covers 1M events/mo. Growth starts at ₹0 with the first 2M events free, then published tiers run to 70M (3M at ${inr(75)}/mo annual-equivalent; 10M at ${inr(576)}/mo equivalent). Enterprise is custom.`,
    action: 'Replaced the free allowance and paid estimates with the current public ladder; values include annual billing.',
    source: { label: 'Mixpanel — Pricing', url: 'https://mixpanel.com/pricing' },
  },
  {
    id: 'amplitude-pricing',
    topic: 'Amplitude free tier and pricing',
    brief: '“Free tier ~10M events; Growth from $49+/mo.”',
    finding: `December 2026 list prices: Free and Plus both include the first 2M events/mo. Plus is self-serve to 70M with published tiers (3M at ${inr(75)}/mo annual-equivalent; 10M at ${inr(576)}/mo equivalent). Growth and Enterprise are custom.`,
    action: 'Updated the free allowance and price ladder. HIPAA BAA is now shown as Growth/Enterprise only.',
    source: { label: 'Amplitude — Pricing', url: 'https://amplitude.com/pricing' },
  },
  {
    id: 'fathom-pricing',
    topic: 'Fathom entry pricing',
    brief: '“$14/mo for 100K pageviews; $69/mo up to 1M.”',
    finding: `December 2026 list prices: ${inr(15)}/mo or ${inr(150)}/yr for 100K pageviews; ${inr(25)} for 200K; ${inr(45)} for 500K; ${inr(60)} for 1M. Tiers continue to 25M pageviews.`,
    action: 'Replaced with the current tier table and annual list prices.',
    source: { label: 'Fathom — Pricing', url: 'https://usefathom.com/pricing' },
  },
  {
    id: 'snowplow-license',
    topic: 'Snowplow licensing',
    brief: '“Open-source core is free; managed Insights subscription.”',
    finding: `Snowplow Community Edition is licensed for non-production use. Snowplow Cloud and BYOC are quote-only; a self-hosted production licence is quoted for existing open-source users. Snowplow’s docs give about ${inr(200)}/mo AWS cost at ~100 events/sec for infrastructure alone.`,
    action: 'Estimator separates the self-host infrastructure floor from the managed quote and no longer calls production free.',
    source: { label: 'Snowplow — Pricing and self-hosted setup', url: 'https://docs.snowplow.io/docs/get-started/self-hosted' },
  },
  {
    id: 'hotjar-pricing',
    topic: 'Hotjar free plan and entry price',
    brief: '“Free basic; paid Business starts ~$80/mo.”',
    finding: `Hotjar now sits under Contentsquare. Free covers up to 200K sessions/mo with sampled replays (5%, max 10K) and 1 month of data. Growth starts at ${inr(39)}/mo billed yearly (${inr(49)} monthly) for 7K sessions. Pro and Enterprise are quote-only.`,
    action: 'Updated brand, free-tier limits, entry price, and retention.',
    source: { label: 'Contentsquare — Pricing', url: 'https://contentsquare.com/pricing/' },
  },
  {
    id: 'baa-plans',
    topic: 'BAA availability by plan (added detail)',
    brief: 'The brief mentioned only Piwik PRO for HIPAA BAAs.',
    finding: 'In December 2026 vendor pages: Piwik PRO offers a BAA on Enterprise and includes one in Healthcare Enterprise. Mixpanel offers a BAA on qualifying Enterprise plans. Amplitude offers one on Growth and Enterprise. Matomo Cloud does not offer a BAA.',
    action: 'Added plan-gated BAA coverage to the compliance filter. Adobe Analytics remains excluded because its BAA path is Customer Journey Analytics, not Adobe Analytics.',
    source: { label: 'Mixpanel — HIPAA and BAA', url: 'https://mixpanel.com/legal/mixpanel-hipaa/' },
  },
  ];
}

export let FACT_CHECKS = buildFactChecks();

/** Apply a new exchange rate and rebuild every rupee string built from USD. */
export function setExchangeRate(rate, meta = {}) {
  const changed = setUsdToInr(rate, meta);
  if (changed) {
    TOOLS = buildTools();
    FACT_CHECKS = buildFactChecks();
  }
  return changed;
}

export const SOURCES = [
  { group: 'GA4', label: 'Google Analytics Help — [GA4] Event collection limits', url: 'https://support.google.com/analytics/answer/9267744' },
  { group: 'GA4', label: 'Google Analytics Help — [GA4] Configuration limits', url: 'https://support.google.com/analytics/answer/12229528' },
  { group: 'GA4', label: 'Google Marketing Platform — Analytics 360 billing documentation', url: 'https://support.google.com/marketingplatform/answer/9013858' },
  { group: 'Adobe', label: 'Adobe — HIPAA-Ready Services', url: 'https://www.adobe.com/trust/compliance/hipaa-hds/hipaa-ready.html' },
  { group: 'Adobe', label: 'Adobe Analytics — Product Description (July 2026)', url: 'https://helpx.adobe.com/legal/product-descriptions/adobe-analytics.html' },
  { group: 'Matomo', label: 'Matomo — Pricing', url: 'https://matomo.org/pricing/' },
  { group: 'Matomo', label: 'Matomo — Announcing Matomo 4 (November 2020)', url: 'https://matomo.org/blog/2020/11/announcing-matomo-4' },
  { group: 'Piwik PRO', label: 'Piwik PRO — Pricing', url: 'https://piwik.pro/pricing/' },
  { group: 'Mixpanel', label: 'Mixpanel — Pricing', url: 'https://mixpanel.com/pricing' },
  { group: 'Mixpanel', label: 'Mixpanel — HIPAA and BAA', url: 'https://mixpanel.com/legal/mixpanel-hipaa/' },
  { group: 'Amplitude', label: 'Amplitude — Pricing', url: 'https://amplitude.com/pricing' },
  { group: 'Amplitude', label: 'Amplitude — Security and privacy (BAA availability)', url: 'https://amplitude.com/docs/admin/security-and-privacy' },
  { group: 'Snowplow', label: 'Snowplow — Pricing', url: 'https://snowplow.io/pricing' },
  { group: 'Snowplow', label: 'Snowplow — Self-hosted setup and cost example', url: 'https://docs.snowplow.io/docs/get-started/self-hosted' },
  { group: 'Fathom', label: 'Fathom — Pricing', url: 'https://usefathom.com/pricing' },
  { group: 'Hotjar', label: 'Contentsquare (Hotjar) — Pricing', url: 'https://contentsquare.com/pricing/' },
  { group: 'Statcounter', label: 'Statcounter — Pricing', url: 'https://statcounter.com/pricing' },
];
