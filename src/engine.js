import {
  TOOLS,
  NEEDS,
  ORG_TYPES,
  CRITERIA,
  DEPLOYMENT_OPTIONS,
  MUST_HAVES,
  DATA_SNAPSHOT,
  DATA_REVIEWED,
  DATA_REVIEW_MAX_AGE_DAYS,
} from './data.js';
import { formatInr, formatInrFull, usdToInrAmount } from './currency.js';

const DEFAULT_BUDGET_USD = 5_000; // default budget anchor, converted at the live rate
const BUDGET_PRESETS_USD = [0, 1_000, 5_000, 25_000, 100_000];

const DEFAULT_PROFILE = Object.freeze({
  goal: 'traffic',
  volume: 250_000,
  org: 'mid',
  deployment: 'any',
  mustHaves: Object.freeze({ hipaa: false, euResidency: false, cookieless: false }),
});

/** Default annual budget in rupees. It follows the current USD→INR rate. */
export function getDefaultBudget() {
  return usdToInrAmount(DEFAULT_BUDGET_USD);
}

/** Budget quick-choice values in rupees, converted from USD anchors. */
export function getBudgetPresets() {
  return BUDGET_PRESETS_USD.map((usd) => usdToInrAmount(usd));
}

const BASE_WEIGHTS = { goalFit: 30, privacy: 20, cost: 20, ease: 12, depth: 12, ownership: 6 };

const ORG_ADJUSTMENTS = {
  startup: { cost: 4, ease: 4, depth: -4, privacy: -2, ownership: -2 },
  mid: { privacy: 2, depth: 2, cost: -2, ownership: -2 },
  enterprise: { depth: 10, privacy: 4, ease: -6, cost: -6, ownership: -2 },
  regulated: { privacy: 16, depth: 4, ease: -8, cost: -6, ownership: -2, goalFit: -4 },
};

const GOAL_ADJUSTMENTS = {
  traffic: {},
  product: { depth: 6, ease: -2, ownership: -2, goalFit: -2 },
  ux: { ease: 8, depth: -4, ownership: -2, goalFit: -2 },
  enterprise: { depth: 4, ease: -2, cost: -2 },
  ownership: { ownership: 12, ease: -6, cost: -4, goalFit: -2 },
  simple: { ease: 8, cost: 4, privacy: -2, depth: -6, ownership: -4 },
};

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

const REVIEW_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function formatReviewDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!match) return '';
  return `${Number(match[3])} ${REVIEW_MONTHS[Number(match[2]) - 1] || ''} ${match[1]}`;
}

/**
 * Check the age of the price and compliance snapshot. Pass a fixed `now` in tests.
 */
export function getDataFreshness(now = new Date()) {
  const reviewedAt = Date.parse(`${DATA_REVIEWED}T00:00:00Z`);
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const ageDays = Math.max(0, Math.floor((todayUtc - reviewedAt) / 86_400_000));
  const nextReview = new Date(reviewedAt + DATA_REVIEW_MAX_AGE_DAYS * 86_400_000).toISOString().slice(0, 10);
  return {
    reviewed: DATA_REVIEWED,
    reviewedLabel: DATA_SNAPSHOT,
    ageDays,
    maxAgeDays: DATA_REVIEW_MAX_AGE_DAYS,
    stale: ageDays > DATA_REVIEW_MAX_AGE_DAYS,
    nextReview,
    nextReviewLabel: formatReviewDate(nextReview),
  };
}

export function createDefaultProfile() {
  return {
    ...DEFAULT_PROFILE,
    budget: getDefaultBudget(),
    mustHaves: { ...DEFAULT_PROFILE.mustHaves },
  };
}

export function sanitiseProfile(input) {
  const source = input && typeof input === 'object' ? input : {};
  const goal = NEEDS.some((item) => item.id === source.goal) ? source.goal : DEFAULT_PROFILE.goal;
  const org = ORG_TYPES.some((item) => item.id === source.org) ? source.org : DEFAULT_PROFILE.org;
  const deployment = DEPLOYMENT_OPTIONS.some((item) => item.id === source.deployment)
    ? source.deployment
    : DEFAULT_PROFILE.deployment;
  const rawVolume = Number(source.volume);
  const rawBudget = Number(source.budget);
  const volume = Number.isFinite(rawVolume) ? clamp(Math.round(rawVolume), 1000, 1_000_000_000) : DEFAULT_PROFILE.volume;
  const budget = Number.isFinite(rawBudget) ? clamp(Math.round(rawBudget), 0, 1_000_000_000) : getDefaultBudget();
  const mustHaves = {};
  for (const item of MUST_HAVES) {
    mustHaves[item.id] = Boolean(source.mustHaves?.[item.id]);
  }
  return { goal, volume, budget, org, deployment, mustHaves };
}

export function sanitiseWeights(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const clean = {};
  for (const criterion of CRITERIA) {
    const value = Number(raw[criterion.id]);
    if (!Number.isFinite(value)) return null;
    clean[criterion.id] = clamp(Math.round(value), 0, 50);
  }
  return clean;
}

export const MAX_SCENARIOS = 6;

/**
 * Validate saved scenarios from storage: trim names, require a name, keep a
 * unique safe ID, sanitise profile and weights, and cap the list length.
 */
export function sanitiseScenarios(raw) {
  if (!Array.isArray(raw)) return [];
  const clean = [];
  const ids = new Set();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) continue;
    let id = String(item.id ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
    if (!id || ids.has(id)) {
      let n = clean.length + 1;
      do {
        id = `sc-${n}`;
        n += 1;
      } while (ids.has(id));
    }
    ids.add(id);
    clean.push({
      id,
      name,
      profile: sanitiseProfile(item.profile),
      weights: sanitiseWeights(item.weights),
    });
    if (clean.length >= MAX_SCENARIOS) break;
  }
  return clean;
}

const SHARE_KEYS = ['goal', 'volume', 'budget', 'org', 'deployment', 'must', 'weights', 'compare', 'plan'];

/**
 * Encode decision state as a URL query string for the hash. Custom weights and
 * an explicit plan tool are included only when they are set.
 */
export function encodeShareState(state = {}) {
  const profile = sanitiseProfile(state.profile);
  const params = new URLSearchParams();
  params.set('goal', profile.goal);
  params.set('volume', String(profile.volume));
  params.set('budget', String(profile.budget));
  params.set('org', profile.org);
  params.set('deployment', profile.deployment);
  const must = MUST_HAVES.filter((item) => profile.mustHaves[item.id]).map((item) => item.id);
  params.set('must', must.join(','));
  params.set('cur', 'inr');
  const weights = sanitiseWeights(state.weights);
  if (weights) {
    params.set('weights', CRITERIA.map((criterion) => `${criterion.id}:${weights[criterion.id]}`).join(','));
  }
  const compare = Array.isArray(state.compare)
    ? [...new Set(state.compare.filter((id) => getTool(id)))].slice(0, 3)
    : [];
  params.set('compare', compare.join(','));
  const planTool = getTool(state.planTool);
  if (planTool) params.set('plan', planTool.id);
  return params.toString().replace(/%2C/g, ',').replace(/%3A/g, ':');
}

export function hasShareParams(query) {
  const params = new URLSearchParams(query || '');
  return SHARE_KEYS.some((key) => params.has(key));
}

function hasInrMarker(params) {
  return (params.get('cur') || '').toLowerCase() === 'inr';
}

/** True when a link has a budget but no currency marker (made before INR labels). */
export function hasLegacyShareBudget(query) {
  const params = new URLSearchParams(query || '');
  return params.has('budget') && !hasInrMarker(params);
}

/** True when a link has a numeric budget marked as INR. */
export function hasExplicitShareBudget(query) {
  const params = new URLSearchParams(query || '');
  return numericParam(params, 'budget') !== undefined && hasInrMarker(params);
}

function numericParam(params, key) {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function decodeWeightsParam(raw) {
  if (!raw) return null;
  const parsed = {};
  for (const part of raw.split(',')) {
    const [id, value] = part.split(':');
    if (!CRITERIA.some((criterion) => criterion.id === id)) return null;
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    parsed[id] = number;
  }
  return sanitiseWeights(parsed);
}

/**
 * Decode share parameters from the URL hash. Values are validated; invalid
 * entries fall back to defaults. Returns null when no share parameters exist.
 */
export function decodeShareState(query) {
  if (!hasShareParams(query)) return null;
  const params = new URLSearchParams(query || '');
  const mustIds = new Set(
    (params.get('must') || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  );
  const mustHaves = {};
  for (const item of MUST_HAVES) mustHaves[item.id] = mustIds.has(item.id);
  const profileInput = { mustHaves };
  const goal = params.get('goal');
  const org = params.get('org');
  const deployment = params.get('deployment');
  if (goal) profileInput.goal = goal;
  if (org) profileInput.org = org;
  if (deployment) profileInput.deployment = deployment;
  const volume = numericParam(params, 'volume');
  const budget = numericParam(params, 'budget');
  if (volume !== undefined) profileInput.volume = volume;
  // Budget is accepted only from links that declare INR. Older unmarked links
  // could hold USD amounts, so the budget falls back to the current default.
  if (budget !== undefined && hasInrMarker(params)) profileInput.budget = budget;
  const profile = sanitiseProfile(profileInput);
  const weights = decodeWeightsParam(params.get('weights'));
  const compare = [
    ...new Set(
      (params.get('compare') || '')
        .split(',')
        .map((id) => id.trim())
        .filter((id) => getTool(id)),
    ),
  ].slice(0, 3);
  const planRaw = params.get('plan');
  const planTool = getTool(planRaw) ? planRaw : null;
  return { profile, weights, compare, planTool };
}

/** Format an INR amount in a compact Indian style: ₹, thousands, lakh (L), crore (Cr). */
export function formatCurrency(amount) {
  return formatInr(amount);
}

export function formatMoneyFull(amount) {
  return formatInrFull(amount);
}

export function formatCount(value) {
  const n = Math.max(0, Number(value) || 0);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(n % 1_000_000_000 === 0 ? 0 : 1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
  return String(Math.round(n));
}

export function getNeed(id) {
  return NEEDS.find((item) => item.id === id) || NEEDS[0];
}

export function getOrg(id) {
  return ORG_TYPES.find((item) => item.id === id) || ORG_TYPES[1];
}

export function getTool(id) {
  return TOOLS.find((tool) => tool.id === id) || null;
}

export function confidenceLabel(confidence) {
  if (confidence === 'high') return 'Public list price';
  if (confidence === 'medium') return 'Planning estimate';
  return 'Quote required';
}

/**
 * Normalise arbitrary non-negative weights to integer percentages that sum to 100.
 * Uses largest-remainder rounding so no point is lost.
 */
export function normaliseWeights(raw) {
  const keys = CRITERIA.map((criterion) => criterion.id);
  const values = keys.map((key) => Math.max(0, Number(raw?.[key]) || 0));
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total <= 0) {
    const even = Math.floor(100 / keys.length);
    const result = Object.fromEntries(keys.map((key) => [key, even]));
    for (let i = 0; i < 100 - even * keys.length; i += 1) result[keys[i % keys.length]] += 1;
    return result;
  }
  const exact = values.map((value) => (value * 100) / total);
  const floors = exact.map((value) => Math.floor(value));
  let remainder = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, fraction: value - floors[index] }))
    .sort((a, b) => b.fraction - a.fraction);
  for (let i = 0; i < remainder; i += 1) floors[order[i % order.length].index] += 1;
  return Object.fromEntries(keys.map((key, index) => [key, floors[index]]));
}

export function defaultWeights(profileInput) {
  const profile = sanitiseProfile(profileInput);
  const weights = { ...BASE_WEIGHTS };
  const apply = (adjustments) => {
    for (const [key, delta] of Object.entries(adjustments || {})) {
      if (key in weights) weights[key] = Math.max(4, weights[key] + delta);
    }
  };
  apply(ORG_ADJUSTMENTS[profile.org]);
  apply(GOAL_ADJUSTMENTS[profile.goal]);
  return normaliseWeights(weights);
}

export function costFit(amount, budget) {
  const cost = Math.max(0, Number(amount) || 0);
  const cap = Math.max(0, Number(budget) || 0);
  if (cost === 0) return 100;
  if (cap === 0) return 0;
  if (cost <= cap) return 100;
  return clamp(Math.round(100 * (1 - (cost - cap) / (cap * 3))), 0, 100);
}

export function estimateCost(tool, profileInput) {
  const profile = sanitiseProfile(profileInput);
  const raw = tool.pricing.calc(profile.volume, profile) || {};
  // Vendor prices are stored in USD; convert at the current rate before scoring and display.
  const amount = usdToInrAmount(raw.amount);
  const confidence = raw.confidence || 'low';
  return {
    amount,
    display: formatCurrency(amount),
    basis: raw.basis || tool.pricing.summary,
    note: raw.note || '',
    confidence,
    confidenceLabel: confidenceLabel(confidence),
  };
}

export function evaluateConstraints(tool, profileInput) {
  const profile = sanitiseProfile(profileInput);
  const blockers = [];
  if (profile.deployment === 'selfHosted' && !tool.deployment.selfHosted) {
    blockers.push('Needs self-hosting, but this vendor is cloud-only');
  }
  if (profile.deployment === 'cloud' && !tool.deployment.cloud) {
    blockers.push('Cloud-only profile, but this tool needs self-hosting');
  }
  if (profile.mustHaves.hipaa && !tool.privacy.baa) {
    blockers.push('No HIPAA BAA for this product');
  }
  if (profile.mustHaves.euResidency && !tool.deployment.euResidency) {
    blockers.push('No EU data-residency option confirmed');
  }
  if (profile.mustHaves.cookieless && !tool.deployment.cookieless) {
    blockers.push('Cookieless operation not supported');
  }
  return blockers;
}

export function buildCriteria(tool, profileInput, costInput) {
  const profile = sanitiseProfile(profileInput);
  const cost = costInput || estimateCost(tool, profile);
  let costScore = costFit(cost.amount, profile.budget);
  // A quote placeholder must not score as confidently as a published list price.
  if (cost.confidence === 'low') costScore = Math.min(costScore, 70);
  return {
    goalFit: tool.fit[profile.goal],
    privacy: tool.privacy.score,
    cost: costScore,
    ease: tool.scores.ease,
    depth: tool.scores.depth,
    ownership: tool.scores.ownership,
  };
}

export function scoreTools(profileInput, weightsInput) {
  const profile = sanitiseProfile(profileInput);
  const rawWeights = weightsInput ?? defaultWeights(profile);
  const weights = normaliseWeights(rawWeights);

  const scored = TOOLS.map((tool) => {
    const cost = estimateCost(tool, profile);
    const criteria = buildCriteria(tool, profile, cost);
    const blockers = evaluateConstraints(tool, profile);
    const score = Math.round(CRITERIA.reduce((sum, criterion) => sum + criteria[criterion.id] * weights[criterion.id], 0) / 100);
    return { tool, score, criteria, cost, blockers, eligible: blockers.length === 0, rank: null };
  });

  const sortScored = (a, b) =>
    b.score - a.score ||
    b.criteria.goalFit - a.criteria.goalFit ||
    b.criteria.privacy - a.criteria.privacy ||
    a.tool.name.localeCompare(b.tool.name);

  const eligible = scored.filter((item) => item.eligible).sort(sortScored);
  eligible.forEach((item, index) => {
    item.rank = index + 1;
  });
  const excluded = scored.filter((item) => !item.eligible).sort(sortScored);

  return {
    profile,
    weights,
    eligible,
    excluded,
    all: [...eligible, ...excluded],
    top: eligible[0] || null,
    alternates: eligible.slice(1, 3),
    weightsAreCustom: Boolean(weightsInput),
  };
}

function signed(value) {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function explainPick(topResult, runnerUp, profileInput, weightsInput) {
  const profile = sanitiseProfile(profileInput);
  const weights = normaliseWeights(weightsInput ?? defaultWeights(profile));
  const tool = topResult.tool;
  const need = getNeed(profile.goal);

  const ranked = CRITERIA.map((criterion) => ({
    criterion,
    contribution: (topResult.criteria[criterion.id] * weights[criterion.id]) / 100,
    delta: runnerUp ? topResult.criteria[criterion.id] - runnerUp.criteria[criterion.id] : null,
  })).sort((a, b) => b.contribution - a.contribution);

  const differentiators = ranked
    .filter((item) => item.criterion.id !== 'goalFit')
    .filter((item) => item.delta === null || item.delta > 0)
    .slice(0, 2);

  const reasons = [
    `Goal fit: ${tool.shortName} scores ${topResult.criteria.goalFit}/100 for ${need.short.toLowerCase()}.`,
    ...differentiators.map(
      (item) =>
        `${item.criterion.label}: ${topResult.criteria[item.criterion.id]}/100${
          runnerUp ? ` (${signed(item.delta)} vs ${runnerUp.tool.shortName})` : ''
        }.`,
    ),
  ];

  const budgetVerdict =
    topResult.cost.amount === 0
      ? `No licence cost at this profile in the ${formatMoneyFull(profile.budget)} annual budget.`
      : topResult.cost.amount <= profile.budget
        ? `Estimated at ${topResult.cost.display}/yr, inside the ${formatMoneyFull(profile.budget)} annual budget.`
        : `Estimated at ${topResult.cost.display}/yr, ${formatCurrency(topResult.cost.amount - profile.budget)} above the ${formatMoneyFull(profile.budget)} budget.`;
  reasons.push(budgetVerdict);

  const caveats = [...tool.caveats];
  if (topResult.cost.confidence === 'low') {
    caveats.unshift(`Cost is a low-confidence placeholder. ${topResult.cost.note}`);
  }

  return { reasons: reasons.slice(0, 4), caveats: caveats.slice(0, 3), budgetVerdict };
}

export function topDriver(scored, weightsInput) {
  const weights = normaliseWeights(weightsInput);
  return CRITERIA.map((criterion) => ({
    criterion,
    contribution: (scored.criteria[criterion.id] * weights[criterion.id]) / 100,
  })).sort((a, b) => b.contribution - a.contribution)[0].criterion;
}

export function resultTags(scored, profileInput) {
  const profile = sanitiseProfile(profileInput);
  const tags = [];
  if (scored.cost.amount === 0) tags.push('Free at this profile');
  if (scored.tool.deployment.selfHosted) tags.push('Self-host option');
  if (scored.tool.deployment.euResidency) tags.push('EU residency');
  if (scored.tool.deployment.cookieless) tags.push('Cookieless');
  if (scored.tool.privacy.baa) tags.push(scored.tool.id === 'amplitude' ? 'BAA: Growth/Enterprise' : 'BAA: Enterprise');
  if (!scored.eligible) tags.push('Excluded by constraints');
  if (profile.goal === 'ux' && scored.tool.id === 'hotjar') tags.push('Needs a web analytics pair');
  return tags.slice(0, 4);
}

/**
 * Build an eight-week rollout plan tailored to a tool and the current profile.
 */
export function buildRolloutPlan(tool, profileInput, weightsInput) {
  const profile = sanitiseProfile(profileInput);
  const cost = estimateCost(tool, profile);
  const evaluation = scoreTools(profile, weightsInput);
  const scored = evaluation.all.find((item) => item.tool.id === tool.id) || null;
  const blockers = scored?.blockers || [];
  const budgetOver = cost.amount > profile.budget;
  const budgetDelta = cost.amount - profile.budget;

  const quoteLine =
    cost.confidence === 'low'
      ? `request a binding written quote for the ${cost.display}/yr placeholder`
      : cost.confidence === 'medium'
        ? `confirm the ${cost.display}/yr planning estimate, its hosting and usage assumptions, and renewal terms`
        : `confirm the ${cost.display}/yr list-price estimate and renewal terms`;

  const phases = [
    {
      id: 'align',
      number: '01',
      time: 'Week 1',
      title: 'Align & approve',
      intro: 'Lock the decision, owner, budget, and data-handling rules before any tag is installed.',
      tasks: [
        { task: 'Confirm the primary KPI set and must-have requirements.', owner: 'Analytics lead' },
        { task: `Approve the budget envelope and ${quoteLine}.`, owner: 'Finance + Procurement' },
        { task: 'Complete security and privacy review: DPA, subprocessors, retention, residency, and BAA if needed.', owner: 'Privacy + Legal' },
        { task: 'Name the project owner, tag owner, data-quality owner, and access approver.', owner: 'Project lead' },
      ],
      exit: 'Signed scope, budget envelope, and data-handling approval.',
    },
    {
      id: 'design',
      number: '02',
      time: 'Week 2',
      title: 'Design the tracking plan',
      intro: 'Decide what to measure, what never to collect, and how success will be tested.',
      tasks: [
        { task: 'Write the tracking plan: events, properties, naming convention, owners, and test cases.', owner: 'Analytics lead + Engineering' },
        { task: 'Map priority user journeys and conversions to the KPI set.', owner: 'Product + Marketing' },
        { task: 'Define consent states, PII exclusions, retention schedule, and access roles.', owner: 'Privacy + Engineering' },
        { task: 'Agree dev, staging, and production environments plus the tag release path.', owner: 'Engineering' },
      ],
      exit: 'Approved tracking plan, consent matrix, and environment plan.',
    },
    {
      id: 'instrument',
      number: '03',
      time: 'Weeks 3–4',
      title: 'Instrument & integrate',
      intro: `Build the ${tool.shortName} implementation in staging and connect it to the tools that consume the data.`,
      tasks: [
        ...tool.plan.instrument.map(([task, owner]) => ({ task, owner })),
        { task: 'Build dashboards for the KPI set and share drafts with each report owner.', owner: 'Analytics lead' },
      ],
      exit: 'Tracking live in staging, dashboards drafted, and access roles configured.',
    },
    {
      id: 'pilot',
      number: '04',
      time: 'Week 5',
      title: 'Pilot & validate',
      intro: 'Prove the numbers, the consent path, and the operating limits before production traffic arrives.',
      tasks: [
        ...tool.plan.validate.map(([task, owner]) => ({ task, owner })),
        { task: 'Test consent rejection, opt-out, deletion requests, and access roles end to end.', owner: 'Privacy + QA' },
        { task: 'Run a peak-volume check and confirm sampling, retention, and usage limits.', owner: 'Engineering' },
      ],
      exit: 'Acceptance tests pass; differences are explained; rollback is ready.',
    },
    {
      id: 'launch',
      number: '05',
      time: 'Weeks 6–8',
      title: 'Launch & operate',
      intro: 'Cut over, train the consumers, and schedule the first value review.',
      tasks: [
        { task: 'Cut over in production and monitor collection health for 48 hours.', owner: 'Engineering' },
        { task: 'Train report consumers, publish the data dictionary, and open a support channel.', owner: 'Analytics lead' },
        { task: 'Set alerts for volume anomalies, tag failures, and usage or budget thresholds.', owner: 'Engineering + Analytics' },
        { task: 'Hold a 30-day review: KPI adoption, data quality, cost vs. budget, and renew-or-switch decision.', owner: 'Project lead' },
      ],
      exit: 'Signed launch review with a named owner and a recurring review cadence.',
    },
  ];

  const risks = tool.plan.risks.map((risk) => ({ ...risk }));
  if (budgetOver) {
    risks.unshift({
      title: 'Estimated cost exceeds budget',
      likelihood: 'High',
      impact: 'High',
      mitigation: `The estimate is ${formatCurrency(budgetDelta)}/yr above budget. Negotiate scope, choose a cheaper deployment, or do not proceed without new funding.`,
    });
  }
  if (blockers.length > 0) {
    risks.unshift({
      title: 'Fails a stated must-have',
      likelihood: 'High',
      impact: 'High',
      mitigation: `Do not approve until resolved: ${blockers.join('; ')}.`,
    });
  }

  return {
    tool,
    cost,
    excluded: Boolean(scored && !scored.eligible),
    blockers,
    budgetOver,
    budgetDelta,
    phases,
    risks: risks.slice(0, 4),
  };
}
