import { TOOLS, CRITERIA, MUST_HAVES, FACT_CHECKS, DATA_SNAPSHOT } from './data.js';
import { rateLabel } from './currency.js';
import {
  getNeed,
  getOrg,
  getTool,
  formatCount,
  formatMoneyFull,
  scoreTools,
  explainPick,
  buildRolloutPlan,
  confidenceLabel,
  getDataFreshness,
} from './engine.js';

function cell(value) {
  return String(value ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\s+/g, ' ')
    .trim();
}

function table(headers, rows) {
  return [
    `| ${headers.map(cell).join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ];
}

/**
 * Build a portable Markdown decision brief. Pure function: pass a fixed `now` in tests.
 */
export function buildMarkdownBrief(profileInput, weightsInput, planToolId, options = {}) {
  const evaluation = scoreTools(profileInput, weightsInput);
  const { profile, weights, top, alternates, eligible, excluded } = evaluation;
  const need = getNeed(profile.goal);
  const org = getOrg(profile.org);
  const now = options.now instanceof Date ? options.now : new Date();
  const date = now.toISOString().slice(0, 10);
  const planTool = getTool(planToolId) || top?.tool || TOOLS[0];
  const plan = buildRolloutPlan(planTool, profile, weights);
  const runnerUp = alternates[0] || null;
  const freshness = getDataFreshness(now);
  const lines = [];

  lines.push('# Analytics Stack Decision Brief', '');
  lines.push(`**Generated:** ${date}  `);
  lines.push('**Tool:** Signal — Analytics Stack Advisor  ');
  lines.push(`**Pricing snapshot:** ${DATA_SNAPSHOT} (INR estimates converted from USD list prices at the ${rateLabel()}; not a quote)  `);
  lines.push(`**Data reviewed:** ${DATA_SNAPSHOT} · next review ${freshness.nextReviewLabel} (every ${freshness.maxAgeDays} days)`, '');
  if (freshness.stale) {
    lines.push(`> **Freshness warning:** price and compliance data were reviewed ${freshness.ageDays} days ago. Check vendor pages before you use this brief.`, '');
  }

  lines.push('## 1. Decision profile', '');
  lines.push(
    ...table(
      ['Input', 'Value'],
      [
        ['Primary job', `${need.title} — ${need.description}`],
        ['Monthly tracked interactions', `${formatCount(profile.volume)} (pageviews, sessions, or events depending on the tool)`],
        ['Annual budget', formatMoneyFull(profile.budget)],
        ['Organization type', `${org.label} (${org.hint})`],
        ['Deployment preference', profile.deployment === 'any' ? 'Any deployment' : profile.deployment === 'cloud' ? 'Cloud only' : 'Self-hosted option required'],
        ['Must-haves', MUST_HAVES.filter((item) => profile.mustHaves[item.id]).map((item) => item.label).join(', ') || 'None'],
      ],
    ),
    '',
  );

  lines.push('## 2. Recommendation', '');
  if (top) {
    const explanation = explainPick(top, runnerUp, profile, weights);
    lines.push(`### Best fit: ${top.tool.name} — ${top.score}/100`, '');
    lines.push(`${top.tool.tagline}`, '');
    lines.push(
      `**Vendor:** ${top.tool.vendor}  `,
      `**Category:** ${top.tool.category}  `,
      `**Indicative annual cost:** ${top.cost.display}/yr — ${confidenceLabel(top.cost.confidence)}  `,
      `**Cost basis:** ${top.cost.basis}  `,
      `**Deployment:** ${top.tool.deployment.label}`,
      '',
    );
    lines.push('**Why it wins**', '');
    explanation.reasons.forEach((reason) => lines.push(`- ${reason}`));
    lines.push('', '**Watch-outs**', '');
    explanation.caveats.forEach((caveat) => lines.push(`- ${caveat}`));
    lines.push('');

    if (alternates.length > 0) {
      lines.push('**Alternates**', '');
      alternates.forEach((item, index) => {
        lines.push(`${index + 2}. **${item.tool.name}** — ${item.score}/100 · ${item.cost.display}/yr · ${item.tool.tagline}`);
      });
      lines.push('');
    }
  } else {
    lines.push('**No tool meets every must-have.** Relax one or more constraints, or treat the excluded options below as exceptions that need an explicit risk acceptance.', '');
  }

  lines.push('## 3. Scorecard', '');
  if (eligible.length > 0) {
    lines.push(
      ...table(
        ['Rank', 'Tool', 'Weighted score', 'Est. annual cost', 'Goal fit', 'Privacy', 'Cost fit', 'Ease', 'Depth', 'Ownership'],
        eligible.map((item) => [
          item.rank,
          item.tool.name,
          `${item.score}/100`,
          item.cost.display,
          item.criteria.goalFit,
          item.criteria.privacy,
          item.criteria.cost,
          item.criteria.ease,
          item.criteria.depth,
          item.criteria.ownership,
        ]),
      ),
      '',
    );
  } else {
    lines.push('_No eligible tools._', '');
  }

  if (excluded.length > 0) {
    lines.push('**Excluded by hard constraints**', '');
    excluded.forEach((item) => {
      lines.push(`- **${item.tool.name}** — ${item.blockers.join('; ')}`);
    });
    lines.push('');
  }

  lines.push('**Weights in force:** ' + CRITERIA.map((criterion) => `${criterion.label} ${weights[criterion.id]}%`).join(' · '), '');
  lines.push('_Score = weighted average of six 0–100 criteria. Hard constraints are applied before scoring._', '');

  lines.push(`## 4. Rollout plan — ${planTool.name}`, '');
  lines.push(
    `**Estimated annual cost:** ${plan.cost.display}/yr (${confidenceLabel(plan.cost.confidence)})  `,
            `**Budget:** ${formatMoneyFull(profile.budget)} → ${plan.budgetOver ? `${formatMoneyFull(Math.abs(plan.budgetDelta))}/yr over` : 'inside budget'}`,
    '',
  );
  if (plan.blockers.length > 0) {
    lines.push(`> **Constraint warning:** ${plan.blockers.join('; ')}. Resolve this before approving the plan.`, '');
  }

  for (const phase of plan.phases) {
    lines.push(`### Phase ${phase.number} — ${phase.title} (${phase.time})`, '');
    lines.push(phase.intro, '');
    phase.tasks.forEach((task) => lines.push(`- [ ] ${task.task} — _${task.owner}_`));
    lines.push('', `**Exit criteria:** ${phase.exit}`, '');
  }

  lines.push('**Risks and mitigations**', '');
  lines.push(
    ...table(
      ['Risk', 'Likelihood', 'Impact', 'Mitigation'],
      plan.risks.map((risk) => [risk.title, risk.likelihood, risk.impact, risk.mitigation]),
    ),
    '',
  );

  lines.push('## 5. Assumptions and data quality', '');
  lines.push(`- Costs are indicative annual INR planning estimates, converted from USD list prices at the ${rateLabel()} and based on public list prices and stated scenarios. Taxes, implementation partners, staffing, hosting, and add-ons are excluded. Quote-based vendors require a written quote.`);
  lines.push(`- Pricing and packaging change frequently. Prices and compliance notes were reviewed on ${DATA_SNAPSHOT}; the next review is due ${freshness.nextReviewLabel}.`);
  lines.push('- Scores are an opinionated decision aid based on the supplied research brief and published vendor documentation. They are not a benchmark or a vendor rating.');
  lines.push('- Compliance statements summarise vendor documentation and are not legal advice. Validate DPA, BAA, residency, and consent duties with counsel.');
  lines.push(`- ${FACT_CHECKS.length} data-quality corrections and clarifications were applied to the supplied brief. Full detail and sources are on the Research brief screen.`, '');
  lines.push('**Selected corrections**', '');
  FACT_CHECKS.forEach((item) => lines.push(`- **${item.topic}:** ${item.finding}`));
  lines.push('');
  lines.push('---');
  lines.push('Generated by Signal — Analytics Stack Advisor. Use the web app to change the profile or weights and regenerate this brief.', '');

  return lines.join('\n');
}
