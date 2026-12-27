import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS, NEEDS, ORG_TYPES, CRITERIA, FACT_CHECKS, SOURCES, setExchangeRate } from '../src/data.js';
import {
  createDefaultProfile,
  sanitiseProfile,
  defaultWeights,
  normaliseWeights,
  costFit,
  estimateCost,
  evaluateConstraints,
  scoreTools,
  explainPick,
  buildRolloutPlan,
  buildCriteria,
  topDriver,
  formatCurrency,
  formatCount,
  getTool,
  getDataFreshness,
  getDefaultBudget,
  getBudgetPresets,
  encodeShareState,
  decodeShareState,
  hasShareParams,
  hasLegacyShareBudget,
  hasExplicitShareBudget,
  sanitiseScenarios,
  MAX_SCENARIOS,
} from '../src/engine.js';
import { rateLabel } from '../src/currency.js';
import { buildMarkdownBrief } from '../src/report.js';

const profile = (overrides = {}) => ({
  ...createDefaultProfile(),
  ...overrides,
  mustHaves: { ...createDefaultProfile().mustHaves, ...(overrides.mustHaves || {}) },
});

test('dataset contains ten unique, complete tools', () => {
  assert.equal(TOOLS.length, 10);
  assert.equal(new Set(TOOLS.map((tool) => tool.id)).size, 10);
  for (const tool of TOOLS) {
    assert.ok(tool.name);
    assert.ok(tool.vendor);
    assert.ok(tool.tagline);
    assert.ok(tool.plan.instrument.length >= 3, `${tool.id} needs instrument tasks`);
    assert.ok(tool.plan.validate.length >= 3, `${tool.id} needs validate tasks`);
    assert.ok(tool.plan.risks.length >= 3, `${tool.id} needs risks`);
    for (const need of NEEDS) {
      assert.ok(Number.isFinite(tool.fit[need.id]), `${tool.id}.${need.id}`);
      assert.ok(tool.fit[need.id] >= 0 && tool.fit[need.id] <= 100);
    }
  }
  assert.equal(FACT_CHECKS.length, 11);
  assert.ok(SOURCES.length >= 10);
  assert.ok(FACT_CHECKS.every((item) => item.source.url.startsWith('https://')));
});

test('weights always normalise to 100 integers', () => {
  assert.deepEqual(normaliseWeights({}), { goalFit: 17, privacy: 17, cost: 17, ease: 17, depth: 16, ownership: 16 });
  assert.equal(Object.values(normaliseWeights({ goalFit: 1, privacy: 2, cost: 3 })).reduce((a, b) => a + b, 0), 100);
  assert.equal(Object.values(normaliseWeights({ goalFit: 0, privacy: 0, cost: 0, ease: 0, depth: 0, ownership: 0 })).reduce((a, b) => a + b, 0), 100);
  for (const org of ORG_TYPES) {
    for (const need of NEEDS) {
      const weights = defaultWeights(profile({ org: org.id, goal: need.id }));
      assert.equal(Object.values(weights).reduce((a, b) => a + b, 0), 100, `${org.id}/${need.id}`);
      assert.ok(Object.values(weights).every((value) => Number.isInteger(value) && value >= 4), `${org.id}/${need.id} minimums`);
    }
  }
});

test('profile sanitisation rejects invalid input and preserves valid values', () => {
  const fallback = sanitiseProfile({ goal: 'nonsense', org: 'nope', volume: -10, budget: 'abc', deployment: 'moon' });
  assert.equal(fallback.goal, 'traffic');
  assert.equal(fallback.org, 'mid');
  assert.equal(fallback.volume, 1000);
  assert.equal(fallback.budget, 450_000);
  assert.equal(fallback.deployment, 'any');
  const valid = sanitiseProfile({ ...createDefaultProfile(), volume: 2_000_000, budget: 0, mustHaves: { hipaa: true } });
  assert.equal(valid.volume, 2_000_000);
  assert.equal(valid.budget, 0);
  assert.equal(valid.mustHaves.hipaa, true);
  assert.equal(valid.mustHaves.euResidency, false);
  assert.deepEqual(sanitiseProfile(null), createDefaultProfile());
  assert.deepEqual(sanitiseProfile('broken'), createDefaultProfile());
});

test('cost-fit falls smoothly above budget and is 100 at or below budget', () => {
  assert.equal(costFit(0, 0), 100);
  assert.equal(costFit(5000, 5000), 100);
  assert.equal(costFit(500, 1000), 100);
  assert.equal(costFit(1000, 0), 0);
  assert.equal(costFit(2000, 1000), 67);
  assert.equal(costFit(4000, 1000), 0);
  assert.equal(costFit(25_000, 5000), 0);
});

test('price calculators match the checked December 2026 anchors', () => {
  const base = profile();
  const at = (id, volume, overrides = {}) => estimateCost(getTool(id), profile({ volume, ...overrides })).amount;

  assert.equal(at('ga4', 50_000_000), 0);
  assert.equal(at('adobe', 250_000), 21_60_000);

  assert.equal(at('matomo', 250_000), 0);
  assert.equal(at('matomo', 250_000, { deployment: 'cloud' }), 76_500);
  assert.equal(at('matomo', 50_000, { deployment: 'cloud' }), 23_400);

  assert.equal(at('piwikpro', 250_000), 22_50_000);
  assert.equal(at('piwikpro', 250_000, { mustHaves: { hipaa: true } }), 27_00_000);

  assert.equal(at('mixpanel', 1_000_000), 0);
  assert.equal(at('mixpanel', 2_000_000), 0);
  assert.equal(at('mixpanel', 3_000_000), 81_000);
  assert.equal(at('mixpanel', 10_000_000), 6_22_080);
  assert.equal(at('mixpanel', 20_000_000, { mustHaves: { hipaa: true } }), 22_50_000);

  assert.equal(at('amplitude', 2_000_000), 0);
  assert.equal(at('amplitude', 3_000_000), 81_000);
  assert.equal(at('amplitude', 10_000_000), 6_22_080);
  assert.equal(at('amplitude', 20_000_000, { mustHaves: { hipaa: true } }), 22_50_000);

  assert.equal(at('snowplow', 250_000), 2_16_000);
  assert.equal(at('snowplow', 250_000, { deployment: 'cloud' }), 33_75_000);

  assert.equal(at('fathom', 100_000), 13_500);
  assert.equal(at('fathom', 250_000), 40_500);
  assert.equal(at('fathom', 1_000_000), 54_000);
  assert.equal(at('fathom', 25_000_000), 4_23_000);

  assert.equal(at('hotjar', 100_000), 0);
  assert.equal(at('hotjar', 200_000), 0);
  assert.ok(at('hotjar', 250_000) > 0);

  assert.equal(at('statcounter', 5_000), 0);
  assert.equal(at('statcounter', 5_001), 8_010);
  assert.equal(at('statcounter', 250_000), 17_010);
  assert.equal(at('statcounter', 50_000_000), 2_41_110);

  // Low-confidence quote placeholders cannot score better than 70 on cost.
  const snowplow = getTool('snowplow');
  const scoredCost = buildCriteria(snowplow, base, estimateCost(snowplow, base)).cost;
  assert.equal(scoredCost, 70);
});

test('default mid-market traffic profile recommends Matomo, then Fathom and GA4', () => {
  const result = scoreTools(createDefaultProfile());
  assert.equal(result.eligible.length, 10);
  assert.equal(result.excluded.length, 0);
  assert.deepEqual(result.eligible.slice(0, 3).map((item) => item.tool.id), ['matomo', 'fathom', 'ga4']);
  assert.equal(new Set(result.eligible.map((item) => item.tool.id)).size, 10);
  assert.equal(result.eligible[3].tool.id, 'snowplow');
  assert.equal(result.eligible[3].criteria.cost, 70, 'a quote placeholder is capped below a confirmed list price');
  assert.equal(result.top.tool.id, 'matomo');
  assert.equal(result.top.score, 90);
  assert.equal(result.alternates.length, 2);
  assert.equal(result.alternates[0].tool.id, 'fathom');
  assert.equal(result.alternates[1].tool.id, 'ga4');
  assert.equal(result.top.cost.amount, 0);
  assert.ok(result.all.every((item) => item.score >= 0 && item.score <= 100));
});

test('hard constraints exclude tools before scoring and report every blocker', () => {
  const hipaa = scoreTools(profile({ mustHaves: { hipaa: true } }));
  assert.deepEqual(hipaa.eligible.map((item) => item.tool.id).sort(), ['amplitude', 'mixpanel', 'piwikpro']);
  assert.equal(hipaa.top.tool.id, 'piwikpro');
  assert.equal(hipaa.excluded.length, 7);
  const ga4 = hipaa.excluded.find((item) => item.tool.id === 'ga4');
  assert.deepEqual(ga4.blockers, ['No HIPAA BAA for this product']);
  const adobe = hipaa.excluded.find((item) => item.tool.id === 'adobe');
  assert.ok(adobe.blockers.includes('No HIPAA BAA for this product'), 'Adobe Analytics is not HIPAA-ready');

  const eu = scoreTools(profile({ mustHaves: { euResidency: true } }));
  assert.deepEqual(eu.eligible.map((item) => item.tool.id).sort(), ['amplitude', 'matomo', 'mixpanel', 'piwikpro', 'snowplow']);
  assert.ok(eu.excluded.find((item) => item.tool.id === 'adobe').blockers.includes('No EU data-residency option confirmed'));

  const cookieless = scoreTools(profile({ mustHaves: { cookieless: true } }));
  assert.deepEqual(cookieless.eligible.map((item) => item.tool.id).sort(), ['fathom', 'matomo', 'snowplow']);

  const selfHosted = scoreTools(profile({ deployment: 'selfHosted' }));
  assert.deepEqual(selfHosted.eligible.map((item) => item.tool.id).sort(), ['matomo', 'piwikpro', 'snowplow']);

  const cloudOnly = scoreTools(profile({ deployment: 'cloud' }));
  assert.equal(cloudOnly.excluded.length, 0);
});

test('impossible constraint stack returns no pick instead of a false positive', () => {
  const result = scoreTools(profile({ deployment: 'selfHosted', mustHaves: { hipaa: true, euResidency: true, cookieless: true } }));
  assert.equal(result.eligible.length, 0);
  assert.equal(result.top, null);
  assert.equal(result.excluded.length, 10);
  assert.ok(result.excluded.every((item) => item.blockers.length > 0));
});

test('cost changes rankings: zero budget favours free options', () => {
  const result = scoreTools(profile({ budget: 0 }));
  assert.equal(result.top.tool.id, 'matomo');
  const fathom = result.all.find((item) => item.tool.id === 'fathom');
  assert.ok(fathom.criteria.cost < 100);
  const ga4 = result.all.find((item) => item.tool.id === 'ga4');
  assert.equal(ga4.criteria.cost, 100);
});

test('custom weights change the result and are normalised', () => {
  const securityLed = scoreTools(
    profile({ goal: 'product', org: 'enterprise', volume: 10_000_000, budget: 50_000, mustHaves: { hipaa: true } }),
    { goalFit: 10, privacy: 40, cost: 5, ease: 5, depth: 30, ownership: 10 },
  );
  assert.equal(securityLed.weights.privacy, 40);
  assert.equal(Object.values(securityLed.weights).reduce((a, b) => a + b, 0), 100);
  assert.ok(['piwikpro', 'mixpanel', 'amplitude'].includes(securityLed.top.tool.id));
  assert.equal(securityLed.excluded.length, 7);
  const productLed = scoreTools(
    profile({ goal: 'product', org: 'startup', volume: 1_000_000, budget: 1000 }),
    { goalFit: 70, privacy: 5, cost: 10, ease: 5, depth: 5, ownership: 5 },
  );
  assert.equal(productLed.top.tool.id, 'mixpanel');
});

test('explanations reference real criteria, budget, and caveats', () => {
  const result = scoreTools(createDefaultProfile());
  const explanation = explainPick(result.top, result.alternates[0], createDefaultProfile(), result.weights);
  assert.ok(explanation.reasons.length >= 3);
  assert.ok(explanation.reasons[0].includes('Matomo'));
  assert.ok(explanation.reasons.some((line) => line.includes('₹4,50,000 annual budget')));
  assert.ok(explanation.caveats.length >= 1);
  assert.ok(explanation.caveats.every((line) => typeof line === 'string' && line.length > 10));
  const driver = topDriver(result.top, result.weights);
  assert.ok(CRITERIA.some((criterion) => criterion.id === driver.id));
});

test('rollout plan has five phases, tool-specific steps, owners, and risks', () => {
  const ga4 = buildRolloutPlan(getTool('ga4'), createDefaultProfile());
  assert.equal(ga4.phases.length, 5);
  assert.deepEqual(ga4.phases.map((phase) => phase.id), ['align', 'design', 'instrument', 'pilot', 'launch']);
  assert.ok(ga4.phases.every((phase) => phase.tasks.length >= 4 && phase.exit.length > 10));
  assert.ok(ga4.phases.flatMap((phase) => phase.tasks).every((task) => task.task && task.owner));
  assert.ok(ga4.phases[2].tasks.some((task) => task.task.includes('Consent Mode')));
  assert.equal(ga4.risks.length, 3);
  assert.equal(ga4.budgetOver, false);

  const piwik = buildRolloutPlan(getTool('piwikpro'), profile({ volume: 250_000, budget: 450_000 }));
  assert.equal(piwik.budgetOver, true);
  assert.ok(piwik.risks[0].title.includes('budget'));
  assert.ok(piwik.cost.amount === 22_50_000);

  const blocked = buildRolloutPlan(getTool('ga4'), profile({ deployment: 'selfHosted' }));
  assert.equal(blocked.excluded, true);
  assert.equal(blocked.risks[0].title, 'Fails a stated must-have');
  assert.ok(blocked.blockers.length === 1);
});

test('formatting helpers handle zero, thresholds, and large numbers', () => {
  assert.equal(formatCurrency(0), '₹0');
  assert.equal(formatCurrency(450), '₹450');
  assert.equal(formatCurrency(2400), '₹2,400');
  assert.equal(formatCurrency(24_000), '₹24,000');
  assert.equal(formatCurrency(4_50_000), '₹4.5L');
  assert.equal(formatCurrency(22_50_000), '₹22.5L');
  assert.equal(formatCurrency(1_00_00_000), '₹1Cr');
  assert.equal(formatCount(250_000), '250K');
  assert.equal(formatCount(1_000_000), '1M');
  assert.equal(formatCount(2_500_000), '2.5M');
  assert.equal(formatCount(950), '950');
});

test('Markdown brief is complete, deterministic, and free of rendering defects', () => {
  const fixed = new Date('2026-12-24T12:00:00Z');
  const md = buildMarkdownBrief(createDefaultProfile(), null, 'ga4', { now: fixed });
  assert.ok(md.startsWith('# Analytics Stack Decision Brief'));
  assert.ok(md.includes('**Generated:** 2026-12-24'));
  assert.ok(md.includes('**Data reviewed:** 24 December 2026 · next review 24 March 2027'));
  assert.ok(md.includes('## 1. Decision profile'));
  assert.ok(md.includes('## 2. Recommendation'));
  assert.ok(md.includes('### Best fit: Matomo — 90/100'));
  assert.ok(md.includes('## 3. Scorecard'));
  assert.ok(md.includes('## 4. Rollout plan — Google Analytics 4'));
  assert.ok(md.includes('### Phase 05 — Launch & operate (Weeks 6–8)'));
  assert.ok(md.includes('## 5. Assumptions and data quality'));
  assert.ok(md.includes('Consent Mode'));
  assert.ok(!md.includes('undefined'));
  assert.ok(!md.includes('NaN'));
  assert.ok(!md.includes('[object Object]'));

  const noMatch = buildMarkdownBrief(profile({ deployment: 'selfHosted', mustHaves: { hipaa: true, euResidency: true, cookieless: true } }), null, 'matomo', { now: fixed });
  assert.ok(noMatch.includes('No tool meets every must-have'));
  assert.ok(noMatch.includes('_No eligible tools._'));
  assert.ok(noMatch.includes('Excluded by hard constraints'));
  assert.ok(!noMatch.includes('undefined'));
});

test('every tool can produce a roll-out plan and a Markdown brief without defects', () => {
  const fixed = new Date('2026-12-24T12:00:00Z');
  for (const tool of TOOLS) {
    const plan = buildRolloutPlan(tool, createDefaultProfile());
    assert.equal(plan.phases.length, 5, tool.id);
    const md = buildMarkdownBrief(createDefaultProfile(), null, tool.id, { now: fixed });
    assert.ok(md.includes(`## 4. Rollout plan — ${tool.name}`), tool.id);
    assert.ok(!md.includes('undefined'), tool.id);
    assert.ok(!md.includes('NaN'), tool.id);
  }
});

test('price and compliance snapshot is fresh and flags an overdue review', () => {
  const freshness = getDataFreshness(new Date());
  assert.equal(freshness.reviewed, '2026-12-24');
  assert.equal(freshness.nextReviewLabel, '24 March 2027');
  assert.equal(
    freshness.stale,
    false,
    `Price and compliance data were reviewed on ${freshness.reviewedLabel} and are ${freshness.ageDays} days old (limit ${freshness.maxAgeDays}). Check vendor pages and update DATA_REVIEWED and DATA_SNAPSHOT.`,
  );
  assert.equal(getDataFreshness(new Date('2027-03-24T12:00:00Z')).stale, false);
  assert.equal(getDataFreshness(new Date('2027-03-25T00:00:00Z')).stale, true);
  const overdue = buildMarkdownBrief(createDefaultProfile(), null, 'ga4', { now: new Date('2027-04-01T12:00:00Z') });
  assert.ok(overdue.includes('**Freshness warning:**'));
});

test('share links round-trip state and reject invalid values', () => {
  const custom = {
    profile: profile({
      goal: 'product',
      org: 'startup',
      volume: 10_000_000,
      budget: 25_000,
      deployment: 'cloud',
      mustHaves: { hipaa: true, euResidency: true },
    }),
    weights: { goalFit: 10, privacy: 40, cost: 5, ease: 5, depth: 30, ownership: 10 },
    compare: ['snowplow', 'hotjar'],
    planTool: 'snowplow',
  };
  const query = encodeShareState(custom);
  assert.equal(hasShareParams(query), true);
  assert.ok(query.includes('goal=product'));
  assert.ok(query.includes('volume=10000000'));
  assert.ok(query.includes('must=hipaa,euResidency'));
  assert.ok(query.includes('cur=inr'));
  assert.ok(query.includes('weights=goalFit:10,privacy:40,cost:5,ease:5,depth:30,ownership:10'));
  assert.ok(query.includes('compare=snowplow,hotjar'));
  assert.ok(query.includes('plan=snowplow'));
  assert.deepEqual(decodeShareState(query), custom);

  const plain = { profile: createDefaultProfile(), weights: null, compare: [], planTool: null };
  const plainQuery = encodeShareState(plain);
  assert.ok(!plainQuery.includes('weights='));
  assert.ok(!plainQuery.includes('plan='));
  assert.deepEqual(decodeShareState(plainQuery), plain);
  assert.equal(hasShareParams(''), false);
  assert.equal(hasShareParams('foo=bar'), false);
  assert.equal(decodeShareState(''), null);
  assert.equal(decodeShareState('foo=bar'), null);

  const mixed = decodeShareState(
    'goal=moon&volume=abc&budget=-500&org=nope&deployment=moon&must=hipaa,bogus&weights=garbage&compare=ga4,notatool,ga4,hotjar,matomo,piwikpro&plan=nope&cur=inr',
  );
  assert.equal(mixed.profile.goal, 'traffic');
  assert.equal(mixed.profile.volume, 250_000);
  assert.equal(mixed.profile.budget, 0);
  assert.equal(mixed.profile.org, 'mid');
  assert.equal(mixed.profile.deployment, 'any');
  assert.deepEqual(mixed.profile.mustHaves, { hipaa: true, euResidency: false, cookieless: false });
  assert.equal(mixed.weights, null);
  assert.deepEqual(mixed.compare, ['ga4', 'hotjar', 'matomo']);
  assert.equal(mixed.planTool, null);

  const clamped = decodeShareState('weights=goalFit:80,privacy:-5,cost:5,ease:5,depth:5,ownership:5');
  assert.deepEqual(clamped.weights, { goalFit: 50, privacy: 0, cost: 5, ease: 5, depth: 5, ownership: 5 });
  assert.equal(decodeShareState('weights=goalFit:10,privacy:10').weights, null);

  const legacyQuery = 'goal=product&volume=1000000&budget=5000';
  assert.equal(hasLegacyShareBudget(legacyQuery), true);
  assert.equal(hasExplicitShareBudget(legacyQuery), false);
  assert.equal(decodeShareState(legacyQuery).profile.budget, getDefaultBudget());
  assert.equal(hasLegacyShareBudget(query), false);
  assert.equal(hasExplicitShareBudget(query), true);
  assert.equal(hasExplicitShareBudget('goal=product&cur=inr'), false);
  assert.equal(decodeShareState('goal=product&budget=5000&cur=inr').profile.budget, 5000);
});

test('one exchange rate updates costs, budget defaults, presets, and prose', () => {
  try {
    assert.equal(setExchangeRate(100, { live: true, source: 'Test feed', date: '26 Dec 2026' }), true);
    assert.equal(getDefaultBudget(), 500_000);
    assert.deepEqual(getBudgetPresets(), [0, 100_000, 500_000, 2_500_000, 10_000_000]);
    assert.equal(estimateCost(getTool('fathom'), profile({ volume: 250_000 })).amount, 45_000);
    assert.ok(getTool('fathom').pricing.summary.includes('₹1,500/mo'));
    assert.ok(FACT_CHECKS.find((item) => item.id === 'fathom-pricing').finding.includes('₹1,500/mo'));
    assert.ok(rateLabel().includes('live rate ₹100 = $1'));
  } finally {
    setExchangeRate(90, { live: false, source: 'Fixed planning rate' });
  }
  assert.equal(getDefaultBudget(), 450_000);
  assert.equal(estimateCost(getTool('fathom'), profile({ volume: 250_000 })).amount, 40_500);
  assert.ok(getTool('fathom').pricing.summary.includes('₹1,350/mo'));
  assert.ok(rateLabel().includes('fixed planning rate ₹90 = $1'));
});

test('saved scenarios are validated, capped, and score separate shortlists', () => {
  const raw = [
    null,
    { id: 'now', name: '  Now  ', profile: profile(), weights: null },
    {
      id: 'hipaa',
      name: 'After HIPAA BAA',
      profile: profile({ mustHaves: { hipaa: true } }),
      weights: { goalFit: 10, privacy: 40, cost: 5, ease: 5, depth: 30, ownership: 10 },
    },
    { id: 'bad id!', name: '', profile: {}, weights: null },
    { id: 'now', name: 'Duplicate ID', profile: { goal: 'moon' }, weights: { goalFit: 10 } },
  ];
  for (let i = 0; i < 10; i += 1) {
    raw.push({ id: `extra-${i}`, name: `Extra ${i}`, profile: profile(), weights: null });
  }
  const clean = sanitiseScenarios(raw);
  assert.equal(clean.length, MAX_SCENARIOS);
  assert.equal(clean[0].name, 'Now');
  assert.equal(clean[1].profile.mustHaves.hipaa, true);
  assert.equal(clean[1].weights.privacy, 40);
  assert.equal(clean[2].name, 'Duplicate ID');
  assert.equal(clean[2].id, 'sc-3');
  assert.equal(clean[2].profile.goal, 'traffic');
  assert.equal(clean[2].weights, null);
  assert.ok(clean.every((scenario) => scenario.id && scenario.name));
  assert.equal(sanitiseScenarios(null).length, 0);
  assert.equal(sanitiseScenarios('nope').length, 0);

  const now = scoreTools(profile());
  const hipaa = scoreTools(profile({ mustHaves: { hipaa: true } }));
  assert.equal(now.top.tool.id, 'matomo');
  assert.equal(now.eligible.length, 10);
  assert.equal(hipaa.top.tool.id, 'piwikpro');
  assert.equal(hipaa.eligible.length, 3);
});

test('constraint handling is side-effect free on input objects', () => {
  const p = profile({ mustHaves: { hipaa: true } });
  const before = JSON.stringify(p);
  evaluateConstraints(getTool('piwikpro'), p);
  scoreTools(p);
  buildMarkdownBrief(p, null, 'piwikpro', { now: new Date('2026-12-24T00:00:00Z') });
  assert.equal(JSON.stringify(p), before);
});
