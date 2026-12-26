import {
  TOOLS,
  NEEDS,
  CRITERIA,
  FAMILIES,
  TIMELINE,
  FACT_CHECKS,
  SOURCES,
  DATA_SNAPSHOT,
  MARKET_SHARE_NOTE,
} from './data.js';
import { rateLabel } from './currency.js';
import {
  getTool,
  formatMoneyFull,
  estimateCost,
  buildRolloutPlan,
  topDriver,
  getDataFreshness,
} from './engine.js';
import { icon } from './icons.js';
import { esc, familyDot, renderScoreRing, pageHead, sectionHead, profilePills } from './views-core.js';

const CRITERION_ICONS = {
  goalFit: 'target',
  privacy: 'shield',
  cost: 'scale',
  ease: 'cursor',
  depth: 'layers',
  ownership: 'database',
};

function weightShareText(value) {
  return `${Math.round(value)}%`;
}

// ── Decision lab ─────────────────────────────────────────────────────────────

export function renderLabPage(evaluation, state) {
  const rawWeights = state.weights || evaluation.weights;
  const shares = evaluation.weights;

  const controls = CRITERIA.map((criterion) => {
    const value = Math.round(Number(rawWeights[criterion.id]) || 0);
    return `<div class="weight-control">
      <div class="weight-head">
        <label for="weight-${criterion.id}"><span class="weight-icon">${icon(CRITERION_ICONS[criterion.id])}</span><span><strong>${esc(criterion.label)}</strong><small id="weight-desc-${criterion.id}">${esc(criterion.description)}</small></span></label>
        <span class="weight-share" data-share="${criterion.id}">${weightShareText(shares[criterion.id])}</span>
      </div>
      <input class="weight-slider" type="range" id="weight-${criterion.id}" data-weight="${criterion.id}" min="0" max="50" step="1" value="${value}" aria-describedby="weight-desc-${criterion.id}" aria-valuetext="${weightShareText(shares[criterion.id])} effective share"/>
    </div>`;
  }).join('');

  return `<div class="page page-lab">
    ${pageHead('Decision lab', 'Tune the <em>model.</em>', 'The scorecard is opinionated, so the weights are visible. Move a slider and the shortlist recalculates instantly. Shares normalise to 100%, even when the raw points no longer add up.', `<button type="button" class="btn btn-outline btn-sm" data-action="reset-weights">${icon('refresh')} Reset to profile defaults</button>`)}
    <div class="profile-strip card">
      <div class="profile-strip-list"><span class="eyebrow">Current profile</span>${profilePills(evaluation.profile)}</div>
      <a class="text-link" href="#/advisor">Edit profile ${icon('arrow')}</a>
    </div>
    <div class="lab-grid">
      <aside class="lab-controls card" aria-label="Scoring weights">
        <div class="card-head">
          <div><span class="eyebrow">Your weights</span><h2>What matters most?</h2></div>
        </div>
        <p class="form-intro">Profile defaults reflect your job and organization type. Adjust them to test a different procurement stance.</p>
        <div class="weight-list">${controls}</div>
        <div class="formula-box">
          <code>Score = ( Σ criterion × weight ) ÷ 100</code>
          <p>Hard constraints still run first. A weight of 0 removes a criterion from the total; a tool that fails a must-have stays out.</p>
        </div>
        <p class="field-hint">${icon('info')} Sliders show raw importance points. The badge beside each label shows its normalised share of 100%.</p>
      </aside>
      <section class="lab-ranking" id="lab-ranking" aria-label="Live ranking">${renderLabRanking(evaluation)}</section>
    </div>
  </div>`;
}

export function renderLabRanking(evaluation) {
  const { eligible, excluded, weights } = evaluation;
  const weightLine = CRITERIA.map((criterion) => `${criterion.short} ${weights[criterion.id]}%`).join(' · ');

  if (!eligible.length) {
    return `<div class="ranking-head"><div><span class="eyebrow">Live ranking</span><h2>No eligible tools</h2></div></div>
      <div class="empty-pick card"><span class="empty-icon">${icon('warning')}</span><h3>All ten tools are filtered out.</h3><p>Your profile’s must-haves and deployment setting leave no vendor. Edit the profile to relax one hard constraint.</p><a class="btn btn-primary" href="#/advisor">Edit profile ${icon('arrow')}</a></div>`;
  }

  const rows = eligible
    .map((item) => {
      const driver = topDriver(item, weights);
      return `<button type="button" class="rank-row${item.rank === 1 ? ' is-first' : ''}" data-action="open-tool" data-tool="${item.tool.id}">
        <span class="rank-num">${item.rank}</span>
        <span class="rank-main">
          <span class="rank-name">${familyDot(item.tool.family)}${esc(item.tool.name)}</span>
          <span class="rank-meta">${esc(item.tool.vendor)} · ${esc(item.tool.category)}</span>
        </span>
        <span class="rank-driver"><small>Top driver</small><span>${esc(driver.label)}</span></span>
        <span class="rank-cost"><strong>${item.cost.display}<small>/yr</small></strong><small>${esc(item.cost.confidenceLabel)}</small></span>
        <span class="rank-score"><strong>${item.score}</strong><span class="rank-bar"><i style="width:${item.score}%"></i></span></span>
      </button>`;
    })
    .join('');

  const excludedBlock = excluded.length
    ? `<details class="rank-excluded">
        <summary>${icon('chevron')} ${excluded.length} ${excluded.length === 1 ? 'tool is' : 'tools are'} excluded by constraints</summary>
        <ul>${excluded.map((item) => `<li><button type="button" class="text-tool-btn" data-action="open-tool" data-tool="${item.tool.id}">${esc(item.tool.name)}</button><span>${esc(item.blockers.join(' · '))}</span></li>`).join('')}</ul>
      </details>`
    : '';

  return `<div class="ranking-head">
      <div><span class="eyebrow">Live ranking</span><h2>${eligible.length} eligible ${eligible.length === 1 ? 'tool' : 'tools'}</h2><p class="ranking-weights">${esc(weightLine)}</p></div>
      <span class="live-pill"><i></i>Recalculates live</span>
    </div>
    <div class="rank-list">${rows}</div>
    ${excludedBlock}
    <p class="results-note">${icon('info')} Select any row to open the full tool sheet. Scores are rounded to whole numbers; ties break on goal fit, then privacy, then name.</p>`;
}

// ── Rollout plan ─────────────────────────────────────────────────────────────

export function renderRolloutPage(evaluation, planToolId) {
  const selectedTool = getTool(planToolId) || evaluation.top?.tool || getTool('ga4');
  const plan = buildRolloutPlan(selectedTool, evaluation.profile, evaluation.weights);
  const recommendedId = evaluation.top?.tool.id || null;
  const options = TOOLS.map(
    (tool) =>
      `<option value="${tool.id}"${tool.id === selectedTool.id ? ' selected' : ''}>${esc(tool.name)}${tool.id === recommendedId ? ' — recommended' : ''}</option>`,
  ).join('');

  const notices = [];
  if (plan.blockers.length) {
    notices.push(`<div class="notice notice-clay">${icon('warning')}<div><strong>This tool fails a stated must-have.</strong><p>${esc(plan.blockers.join('; '))}. Do not approve the rollout until this is resolved or the constraint is formally waived.</p></div><a class="text-link" href="#/advisor">Review constraints</a></div>`);
  }
  if (plan.budgetOver) {
    notices.push(`<div class="notice notice-amber">${icon('info')}<div><strong>Indicative cost is ${formatMoneyFull(plan.budgetDelta)}/yr over budget.</strong><p>The estimate is ${plan.cost.display}/yr against a ${formatMoneyFull(evaluation.profile.budget)} budget. Negotiate scope, choose a cheaper deployment, or secure more funding before approval.</p></div></div>`);
  }
  if (!plan.blockers.length && !plan.budgetOver) {
    notices.push(`<div class="notice notice-green">${icon('check')}<div><strong>Constraints and budget check pass.</strong><p>${plan.cost.amount === 0 ? 'No licence cost at this profile in the estimator.' : `Estimated at ${plan.cost.display}/yr, inside the ${formatMoneyFull(evaluation.profile.budget)} budget.`} ${esc(plan.cost.confidenceLabel)} — ${plan.cost.confidence === 'low' ? 'request a written quote before signing.' : 'confirm final pricing and taxes with the vendor.'}</p></div></div>`);
  }

  const phases = plan.phases
    .map(
      (phase) => `<li class="phase-item">
        <div class="phase-marker" aria-hidden="true"><span>${phase.number}</span></div>
        <div class="phase-card card">
          <div class="phase-head">
            <div><span class="eyebrow">Phase ${phase.number}</span><h3>${esc(phase.title)}</h3></div>
            <span class="time-pill">${icon('clock')}${esc(phase.time)}</span>
          </div>
          <p class="phase-intro">${esc(phase.intro)}</p>
          <ul class="task-list">
            ${phase.tasks.map((task) => `<li><span class="task-bullet" aria-hidden="true"></span><div><p>${esc(task.task)}</p><span class="task-owner">${esc(task.owner)}</span></div></li>`).join('')}
          </ul>
          <div class="phase-exit"><span>${icon('flag')} Exit criteria</span><p>${esc(phase.exit)}</p></div>
        </div>
      </li>`,
    )
    .join('');

  const riskCards = plan.risks
    .map(
      (risk) => `<article class="risk-card card">
        <div class="risk-top">
          <h3>${esc(risk.title)}</h3>
          <div class="risk-badges">
            <span class="badge badge-${risk.impact === 'High' ? 'clay' : risk.impact === 'Medium' ? 'amber' : 'green'}">${esc(risk.impact)} impact</span>
            <span class="badge badge-neutral">${esc(risk.likelihood)} likelihood</span>
          </div>
        </div>
        <p class="risk-mitigation"><span>Mitigation</span>${esc(risk.mitigation)}</p>
      </article>`,
    )
    .join('');

  return `<div class="page page-rollout">
    ${pageHead('Rollout plan', 'From decision to <em>live data.</em>', 'A five-phase, eight-week plan tailored to the selected tool. Every task has an owner; every phase has an exit test. Change the tool and the steps change with it.', `<div class="rollout-head-actions"><button type="button" class="btn btn-outline btn-sm" data-action="download-plan">${icon('download')} Download plan (.md)</button><button type="button" class="btn btn-outline btn-sm" data-action="print">${icon('print')} Print</button></div>`)}

    <div class="rollout-top card">
      <div class="tool-select-wrap">
        <label for="plan-tool-select">Planning for</label>
        <div class="select-wrap"><select id="plan-tool-select">${options}</select>${icon('chevron')}</div>
      </div>
      <div class="rollout-top-meta">
        <span class="badge badge-neutral">${esc(selectedTool.category)}</span>
        ${plan.blockers.length ? `<span class="badge badge-clay">Fails a must-have</span>` : `<span class="badge badge-green">Eligible</span>`}
        ${plan.cost.confidence === 'low' ? `<span class="badge badge-clay">Quote required</span>` : ''}
        ${plan.budgetOver ? `<span class="badge badge-amber">Over budget</span>` : `<span class="badge badge-green">Inside budget</span>`}
      </div>
    </div>

    ${notices.join('')}

    <article class="plan-summary card">
      <div class="plan-summary-main">
        <span class="eyebrow">Recommended rollout target</span>
        <h2>${familyDot(selectedTool.family)}${esc(selectedTool.name)}</h2>
        <p>${esc(selectedTool.summary)}</p>
      </div>
      <div class="plan-facts">
        <div><span>Indicative cost</span><strong>${plan.cost.display}<small>/yr</small></strong><em>${esc(plan.cost.confidenceLabel)}</em></div>
        <div><span>Cost basis</span><strong class="fact-text">${esc(plan.cost.basis)}</strong><em>${esc(plan.cost.note)}</em></div>
        <div><span>Budget</span><strong>${plan.budgetOver ? 'Over budget' : 'Inside budget'}</strong><em>${formatMoneyFull(evaluation.profile.budget)}/yr</em></div>
        <div><span>Deployment</span><strong class="fact-text">${esc(selectedTool.deployment.label)}</strong><em>${selectedTool.deployment.euResidency ? 'EU residency available' : 'Confirm region with vendor'}</em></div>
      </div>
    </article>

    <section class="section">
      ${sectionHead('Eight-week sequence', 'Five phases. Clear exit gates.', 'Do not start a phase until the previous exit criteria are signed off. Small teams can compress phases; regulated buyers should not skip Phase 01.')}
      <ol class="phase-list">${phases}</ol>
    </section>

    <section class="section">
      ${sectionHead('Risk register', 'What usually goes wrong — and how to stop it.', 'The first risks come from this tool’s own caveats. Budget and constraint risks are added automatically when your profile triggers them.')}
      <div class="risk-grid">${riskCards}</div>
    </section>

    <p class="results-note">${icon('info')} Estimates use public list prices and stated scenarios checked ${esc(DATA_SNAPSHOT)}. Staff time, integration partners, taxes, and hosting are excluded unless stated. Compliance tasks require review by your own counsel.</p>
  </div>`;
}

// ── Research brief ───────────────────────────────────────────────────────────

const BRIEF_SECTIONS = [
  { id: 'brief-verdict', label: 'Executive verdict' },
  { id: 'brief-architecture', label: 'Reference architecture' },
  { id: 'brief-model', label: 'Scoring model' },
  { id: 'brief-timeline', label: 'Market timeline' },
  { id: 'brief-factcheck', label: 'Fact-check log' },
  { id: 'brief-limits', label: 'Limits & sources' },
];

export function renderBriefPage() {
  const verdicts = [
    {
      title: 'No tool wins every job.',
      text: 'The market has split into web analytics, product events, behavioral UX, enterprise suites, and warehouse pipelines. GA4 is the default for broad web traffic; it is not a product analytics system or a UX recorder.',
    },
    {
      title: 'Compliance is a gate, not a score.',
      text: 'A tool that cannot sign a BAA, keep data in the EU, or run cookieless cannot be rescued by a high feature score. Hard constraints remove non-starters before the weighted model runs.',
    },
    {
      title: 'Retention is a pricing lever.',
      text: 'Free tiers limit history as well as volume. GA4 keeps event data for 2 or 14 months. Mixpanel Free stops at 1M events per month. A warehouse archive can cost less than a larger vendor tier.',
    },
    {
      title: 'The licence is not the whole cost.',
      text: 'Matomo self-hosting and Snowplow remove licence fees but add servers, upgrades, monitoring, and data engineering. Budget the people who will own the system or buy the managed option.',
    },
  ]
    .map(
      (item, index) => `<article class="verdict-card card"><span class="verdict-num">0${index + 1}</span><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></article>`,
    )
    .join('');

  const layers = [
    {
      title: 'Collection & tag governance',
      text: 'A small, documented event schema is the contract between product, engineering, and analytics. Deliver it through one tag manager or SDK layer so every page and app uses the same names and rules.',
      tags: ['GTM', 'Piwik PRO Tag Manager', 'Matomo Tag Manager', 'Snowplow trackers', 'MP + SDKs'],
    },
    {
      title: 'Consent & privacy control',
      text: 'Consent state, PII exclusion, regional hosting, retention, and processor agreements belong in the architecture. They are configuration, not a policy PDF. Test the denied path before launch.',
      tags: ['Consent Mode', 'Piwik PRO Consent Manager', 'Matomo GDPR tools', 'BAA / DPA'],
    },
    {
      title: 'Durable event storage',
      text: 'SaaS reports are an interface, not an archive. If history, portability, or modelling matter, export raw events into a warehouse or lake you control on day one.',
      tags: ['GA4 → BigQuery', 'Snowplow → warehouse', 'Matomo database', 'Raw export APIs'],
    },
    {
      title: 'Modelling & identity',
      text: 'Define how anonymous and signed-in users stitch together, how sessions are built, and how conversions are attributed. Keep transformations in version control with tests.',
      tags: ['Event taxonomy', 'Identity rules', 'dbt / SQL', 'Data-quality tests'],
    },
    {
      title: 'Activation & reporting',
      text: 'Dashboards, alerts, experiments, ad platforms, and CRM activation consume the modelled data. A report nobody uses is cost without value. Assign an owner to every dashboard.',
      tags: ['Looker Studio', 'Power BI / Tableau', 'CDP activation', 'Alerts / anomaly checks'],
    },
  ]
    .map(
      (layer, index) => `<div class="layer-card">
        <div class="layer-num" aria-hidden="true">L${index + 1}</div>
        <div class="layer-body"><h3>${esc(layer.title)}</h3><p>${esc(layer.text)}</p><div class="chip-list">${layer.tags.map((tag) => `<span class="mini-chip">${esc(tag)}</span>`).join('')}</div></div>
      </div>`,
    )
    .join('');

  const rules = [
    ['Constraints before criteria', 'Filter on BAA, residency, deployment, and cookieless before comparing features. A yes/no failure must never be averaged away.'],
    ['Own the raw event log', 'If history, portability, or modelling matter, export raw events to a warehouse you control on day one.'],
    ['Pay for depth, not storage', 'Warehouse storage and SQL are often cheaper than upgrading a SaaS tier for retention. Buy the vendor interface that your team will actually use.'],
    ['Validate against a second source', 'Compare client-side counts with server logs or a parallel tag. Explain the gap before launch, not after the first board report.'],
  ]
    .map(
      (rule, index) => `<li><span>0${index + 1}</span><div><h3>${esc(rule[0])}</h3><p>${esc(rule[1])}</p></div></li>`,
    )
    .join('');

  const criterionTiles = CRITERIA.map(
    (criterion) => `<div class="model-criterion"><span class="model-icon">${icon(CRITERION_ICONS[criterion.id])}</span><strong>${esc(criterion.label)}</strong><p>${esc(criterion.description)}</p></div>`,
  ).join('');

  const timeline = TIMELINE.map(
    (item) => `<div class="timeline-item"><span class="timeline-year">${esc(item.year)}</span><span class="timeline-dot" aria-hidden="true"></span><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></div>`,
  ).join('');

  const factItems = FACT_CHECKS.map(
    (item, index) => `<details class="fact-item"${index < 2 ? ' open' : ''}>
      <summary><span class="fact-topic">${esc(item.topic)}</span><span class="fact-flag">Corrected</span>${icon('chevron', 'fact-chevron')}</summary>
      <div class="fact-body">
        <div class="fact-block fact-old"><span>Brief said</span><p>${esc(item.brief)}</p></div>
        <div class="fact-block fact-new"><span>What the source shows</span><p>${esc(item.finding)}</p></div>
        <div class="fact-block"><span>What changed in this tool</span><p>${esc(item.action)}</p></div>
        <a class="source-link" href="${esc(item.source.url)}" target="_blank" rel="noopener noreferrer">${esc(item.source.label)} ${icon('external')}</a>
      </div>
    </details>`,
  ).join('');

  const sourceGroups = [];
  for (const source of SOURCES) {
    let group = sourceGroups.find((entry) => entry.group === source.group);
    if (!group) {
      group = { group: source.group, items: [] };
      sourceGroups.push(group);
    }
    group.items.push(source);
  }
  const sourcesHtml = sourceGroups
    .map(
      (group) => `<div class="source-group"><h3>${esc(group.group)}</h3><ul>${group.items.map((source) => `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)} ${icon('external')}</a></li>`).join('')}</ul></div>`,
    )
    .join('');

  const toc = BRIEF_SECTIONS.map(
    (section, index) => `<button type="button" class="toc-link" data-action="scroll-to" data-target="${section.id}"><span>0${index + 1}</span>${esc(section.label)}</button>`,
  ).join('');

  return `<div class="page page-brief">
    ${pageHead('Research brief', 'What the research says — and what it <em>got wrong.</em>', `A critical read of the supplied ten-tool research, corrected against vendor documentation and checked on ${esc(DATA_SNAPSHOT)}. This is the evidence layer behind the scorecard.`)}
    <div class="brief-layout">
      <article class="brief-main">
        <section class="brief-section" id="brief-verdict">
          ${sectionHead('01 / Executive verdict', 'Four conclusions survive scrutiny.', 'The original brief is useful on categories, total cost, and selection strategy. Several specific figures and claims did not survive checking.')}
          <div class="verdict-grid">${verdicts}</div>
        </section>

        <section class="brief-section" id="brief-architecture">
          ${sectionHead('02 / Reference architecture', 'Build around five layers, not one vendor.', 'No single product covers all five well. The selection question is which layer the vendor owns, and which layer you must own yourself.')}
          <div class="layer-stack">${layers}</div>
          <div class="rules-card card">
            <span class="eyebrow">Engineering rules</span>
            <h3>Four rules that prevent expensive rework.</h3>
            <ol class="rules-list">${rules}</ol>
          </div>
        </section>

        <section class="brief-section" id="brief-model">
          ${sectionHead('03 / Scoring model', 'Hard gates first. Weighted judgement second.', 'Every number in the shortlist is reproducible from this formula. Change your profile or tune the weights to see exactly why a ranking moves.')}
          <div class="model-card card">
            <div class="formula-banner"><span>Weighted score</span><code>Σ (criterion score × weight) ÷ 100</code><small>Criteria are scored 0–100. Weights are normalised to sum to 100%.</small></div>
            <div class="model-steps">
              <span><i>1</i>Apply hard constraints</span>${icon('arrow')}
              <span><i>2</i>Score six criteria</span>${icon('arrow')}
              <span><i>3</i>Weight by profile</span>${icon('arrow')}
              <span><i>4</i>Rank and explain</span>
            </div>
            <div class="model-grid">${criterionTiles}</div>
            <div class="model-nav"><p>Default weights shift with the primary job and organization type. Every slider stays editable, with a minimum floor for each criterion.</p><a class="btn btn-primary btn-sm" href="#/lab">Open Decision lab ${icon('arrow')}</a></div>
          </div>
        </section>

        <section class="brief-section" id="brief-timeline">
          ${sectionHead('04 / Market timeline', 'Two decades from hit counters to event pipelines.', 'The source timeline has been corrected. Matomo 4 belongs in 2020, not 2025; Google Analytics 360 branding arrives in 2016; GA4 becomes the default after Universal Analytics retires in 2023.')}
          <div class="timeline-rail">${timeline}</div>
        </section>

        <section class="brief-section" id="brief-factcheck">
          ${sectionHead('05 / Fact-check log', `${FACT_CHECKS.length} claims corrected or clarified.`, `Each item shows what the brief claimed, what the checked source shows, and what changed in this tool. Open an item to inspect the source. Brief quotes keep their original USD figures; checked findings are converted to INR at the ${rateLabel()}.`)}
          <div class="fact-list">${factItems}</div>
        </section>

        <section class="brief-section" id="brief-limits">
          ${sectionHead('06 / Limits & sources', 'What this project did not verify.', 'A decision tool should state its blind spots. Treat these limits as part of the method, not a disclaimer at the bottom.')}
          <div class="limits-card card">
            <ul class="limits-list">
              <li><strong>No vendor trials or demos were run.</strong> Product scores reflect the brief and published documentation, not hands-on benchmarking.</li>
              <li><strong>Prices are list snapshots, not quotes.</strong> Taxes, exchange-rate changes, regional plans, negotiated discounts, implementation partners, and staff costs are excluded.</li>
              <li><strong>Compliance is documented, not certified by us.</strong> BAA, DPA, residency, and consent duties must be confirmed with the vendor and your counsel before collecting data.</li>
              <li><strong>The 82.7% GA4 share is from the supplied brief.</strong> ${esc(MARKET_SHARE_NOTE)} No independent market-share measurement was performed.</li>
              <li><strong>Costs for quote-based tools are placeholders.</strong> Adobe Analytics, Snowplow, and BAA-tier product analytics need a written quote before approval.</li>
              <li><strong>This is not legal advice.</strong> Privacy and healthcare rules depend on your jurisdiction, data types, and contracts.</li>
            </ul>
          </div>
          <div class="sources-card card">
            <span class="eyebrow">Primary and secondary sources</span>
            <h3>Where the corrections come from.</h3>
            <div class="sources-grid">${sourcesHtml}</div>
          </div>
        </section>
      </article>

      <aside class="brief-aside" aria-label="On this page">
        <div class="aside-card card">
          <span class="eyebrow">On this page</span>
          <nav class="toc" aria-label="Brief sections">${toc}</nav>
        </div>
        <div class="aside-card aside-snapshot card">
          <span class="eyebrow">Data reviewed</span>
          <strong>${esc(DATA_SNAPSHOT)}</strong>
          <p>Next review ${esc(getDataFreshness().nextReviewLabel)} · 10 tools · 6 criteria · ${FACT_CHECKS.length} corrections · ${SOURCES.length} source links</p>
          <a class="btn btn-primary btn-sm" href="#/advisor">Build my shortlist ${icon('arrow')}</a>
        </div>
      </aside>
    </div>
  </div>`;
}

// ── Tool dialog ──────────────────────────────────────────────────────────────

export function renderToolDialog(tool, evaluation, compareIds = []) {
  const scored = evaluation.all.find((item) => item.tool.id === tool.id);
  const cost = scored?.cost || estimateCost(tool, evaluation.profile);
  const family = FAMILIES[tool.family] || FAMILIES.web;
  const inCompare = compareIds.includes(tool.id);
  const activeGoal = evaluation.profile.goal;
  const status = scored?.eligible
    ? `<span class="badge badge-green">Rank #${scored.rank} of ${evaluation.eligible.length} · ${scored.score}/100 for your profile</span>`
    : `<span class="badge badge-clay">Excluded by hard constraints</span>`;
  const blockers = scored?.blockers?.length
    ? `<p class="dialog-blockers">${icon('warning')} ${esc(scored.blockers.join(' · '))}</p>`
    : '';

  const fitRows = [...NEEDS]
    .sort((a, b) => tool.fit[b.id] - tool.fit[a.id])
    .map(
      (need) => `<div class="fit-row${need.id === activeGoal ? ' is-goal' : ''}"><span>${esc(need.short)}${need.id === activeGoal ? ' <em>your goal</em>' : ''}</span><span class="bar bar-sm"><i style="width:${tool.fit[need.id]}%"></i></span><strong>${tool.fit[need.id]}</strong></div>`,
    )
    .join('');

  const stats = [
    ['Weighted score', `${scored?.score ?? '—'}${scored?.eligible ? '' : '*'}`],
    ['Indicative cost', `${cost.display}/yr`],
    ['Privacy score', `${tool.scores.privacy}/100`],
    ['Ease of use', `${tool.scores.ease}/100`],
    ['Capability depth', `${tool.scores.depth}/100`],
    ['Data ownership', `${tool.scores.ownership}/100`],
  ]
    .map(([label, value]) => `<div class="dialog-stat"><span>${esc(label)}</span><strong>${value}</strong></div>`)
    .join('');

  return `<div class="tool-dialog-inner">
    <button type="button" class="dialog-close" data-action="close-dialog" aria-label="Close tool details">${icon('x')}</button>
    <header class="dialog-head">
      <span class="eyebrow" style="color:${family.color}">${esc(tool.category)} · ${esc(tool.vendor)}</span>
      <h2 id="tool-dialog-title">${esc(tool.name)}</h2>
      <p class="dialog-tagline">${esc(tool.tagline)}</p>
      <div class="dialog-status">${status}${blockers}</div>
    </header>

    <div class="dialog-body">
      <div class="dialog-summary">
        <p>${esc(tool.summary)}</p>
        ${renderScoreRing(scored?.score ?? 0, 'light')}
      </div>

      <div class="dialog-stats">${stats}</div>

      <section class="dialog-section">
        <h3>Where it fits</h3>
        <div class="fit-grid">${fitRows}</div>
      </section>

      <div class="dialog-two-col">
        <section class="dialog-section">
          <h3>Strengths</h3>
          <ul class="tick-list">${tool.strengths.map((item) => `<li>${icon('check')}<span>${esc(item)}</span></li>`).join('')}</ul>
        </section>
        <section class="dialog-section">
          <h3>Watch-outs</h3>
          <ul class="warn-list">${tool.caveats.map((item) => `<li>${icon('warning')}<span>${esc(item)}</span></li>`).join('')}</ul>
        </section>
      </div>

      <section class="dialog-section">
        <h3>How it works</h3>
        <dl class="fact-list-dl">
          <div><dt>Deployment</dt><dd>${esc(tool.deployment.label)}<small>${esc(tool.deployment.note)}</small></dd></div>
          <div><dt>Data collection</dt><dd>${esc(tool.collection)}</dd></div>
          <div><dt>Retention & sampling</dt><dd>${esc(tool.retention)}</dd></div>
          <div><dt>Integrations</dt><dd>${esc(tool.integrations)}</dd></div>
          <div><dt>Reporting, alerts & AI</dt><dd>${esc(tool.ml)}</dd></div>
        </dl>
        <div class="chip-list dialog-metrics">${tool.metrics.map((metric) => `<span class="mini-chip">${esc(metric)}</span>`).join('')}</div>
      </section>

      <section class="dialog-section dialog-callout">
        <h3>${icon('shield')} Privacy & compliance</h3>
        <p>${esc(tool.privacy.summary)}</p>
        <div class="chip-list">${tool.privacy.badges.map((item) => `<span class="mini-chip">${esc(item)}</span>`).join('')}</div>
        <p class="dialog-fine"><strong>BAA:</strong> ${esc(tool.privacy.baaNote)}</p>
        <p class="dialog-fine"><strong>EU residency:</strong> ${tool.deployment.euResidency ? 'Option available' : 'Not confirmed in sources checked'}. <strong>Cookieless:</strong> ${tool.deployment.cookieless ? 'Supported' : 'Not a cookieless design'}.</p>
      </section>

      <section class="dialog-section dialog-pricing">
        <h3>${icon('scale')} Pricing for your profile</h3>
        <div class="dialog-cost-row">
          <strong>${cost.display}<small>/yr</small></strong>
          <span class="badge badge-${cost.confidence === 'high' ? 'green' : cost.confidence === 'medium' ? 'amber' : 'clay'}">${esc(cost.confidenceLabel)}</span>
        </div>
        <p class="dialog-basis">${esc(cost.basis)}</p>
        <p class="dialog-fine">${esc(cost.note)}</p>
        <p class="dialog-fine"><strong>List summary:</strong> ${esc(tool.pricing.summary)}</p>
      </section>
    </div>

    <footer class="dialog-footer">
      <button type="button" class="btn btn-lime" data-action="plan-tool" data-tool="${tool.id}">Build rollout plan ${icon('arrow')}</button>
      <button type="button" class="btn btn-outline" data-action="compare-and-open" data-tool="${tool.id}"${!inCompare && compareIds.length >= 3 ? ' aria-disabled="true"' : ''}>${inCompare ? 'Open in compare' : 'Compare'}</button>
      <button type="button" class="btn btn-text" data-action="close-dialog">Close</button>
    </footer>
  </div>`;
}
