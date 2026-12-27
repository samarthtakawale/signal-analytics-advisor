import { CRITERIA, setExchangeRate } from './data.js';
import {
  MAX_SCENARIOS,
  createDefaultProfile,
  sanitiseProfile,
  sanitiseWeights,
  sanitiseScenarios,
  encodeShareState,
  decodeShareState,
  hasLegacyShareBudget,
  hasExplicitShareBudget,
  scoreTools,
  getTool,
  getNeed,
  getDefaultBudget,
  formatCurrency,
} from './engine.js';
import { initExchangeRate, refreshExchangeRate } from './currency.js';
import { buildMarkdownBrief } from './report.js';
import {
  renderHeader,
  renderFooter,
  renderOverview,
  renderHowToPage,
  renderAdvisorPage,
  renderAdvisorResults,
  renderComparePage,
  profilePills,
} from './views-core.js';
import {
  renderLabPage,
  renderLabRanking,
  renderRolloutPage,
  renderBriefPage,
  renderToolDialog,
} from './views-tools.js';
import { initLandingMotion } from './landing-motion.js';

const STORAGE_KEY = 'signal-analytics-advisor-v1';
const VALID_ROUTES = ['overview', 'how-to', 'advisor', 'compare', 'lab', 'rollout', 'brief'];
const DEFAULT_COMPARE = ['ga4', 'matomo', 'piwikpro'];
const ROUTE_TITLES = {
  overview: 'Analytics Stack Advisor',
  'how-to': 'How to use',
  advisor: 'Advisor',
  compare: 'Compare tools',
  lab: 'Decision lab',
  rollout: 'Rollout plan',
  brief: 'Research brief',
};

const appEl = document.getElementById('app');
const dialogEl = document.getElementById('tool-dialog');
const toastEl = document.getElementById('toast');

// Use a cached or pinned rate before the first render; the live fetch runs after it.
const initialRate = initExchangeRate();
setExchangeRate(initialRate.rate, initialRate);

let toastTimer = null;
let motionCleanup = null;
let pendingNotice = '';
let storageNeedsPersist = false;
let budgetIsDefault = false;
let state = loadState();
if (storageNeedsPersist) persist();

function freshState() {
  return {
    profile: createDefaultProfile(),
    weights: null,
    compare: [...DEFAULT_COMPARE],
    planTool: null,
    scenarios: [],
  };
}

function loadStoredState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!parsed) {
      budgetIsDefault = true;
      return freshState();
    }
    // Data saved before this marker may hold USD budgets. Reset those budgets
    // to the current default instead of showing the old number as rupees.
    const legacyCurrency = parsed.currency !== 'INR';
    // A saved modern budget is the user's choice, even when it matches a default.
    // This uses the same Number() check as sanitiseProfile, so null or '' stays 0.
    budgetIsDefault = !legacyCurrency && !Number.isFinite(Number(parsed.profile?.budget));
    const withoutBudget = (value) => (value && typeof value === 'object' ? { ...value, budget: undefined } : value);
    const compare = Array.isArray(parsed.compare)
      ? [...new Set(parsed.compare.filter((id) => getTool(id)))].slice(0, 3)
      : [...DEFAULT_COMPARE];
    if (legacyCurrency) {
      storageNeedsPersist = true;
      pendingNotice = `Saved budgets were reset to the default (${formatCurrency(getDefaultBudget())}/yr) because this browser data was saved before currency labels. Other settings were kept.`;
    }
    return {
      profile: sanitiseProfile(legacyCurrency ? withoutBudget(parsed.profile) : parsed.profile),
      weights: sanitiseWeights(parsed.weights),
      compare,
      planTool: getTool(parsed.planTool) ? parsed.planTool : null,
      scenarios: sanitiseScenarios(
        legacyCurrency && Array.isArray(parsed.scenarios)
          ? parsed.scenarios.map((item) =>
              item && typeof item === 'object' ? { ...item, profile: withoutBudget(item.profile) } : item,
            )
          : parsed.scenarios,
      ),
    };
  } catch {
    budgetIsDefault = true;
    return freshState();
  }
}

function legacyShareNotice() {
  return `This link was saved before currency labels. Its budget was reset to the default (${formatCurrency(getDefaultBudget())}/yr). Check it before sharing.`;
}

// Only a numeric INR budget in the link is explicit. Otherwise the budget is a
// default and should follow the live rate when it arrives.
function setShareBudgetMode(query) {
  const legacyBudget = hasLegacyShareBudget(query);
  budgetIsDefault = !legacyBudget && !hasExplicitShareBudget(query);
  return legacyBudget;
}

function loadState() {
  const stored = loadStoredState();
  const query = getHashParts().query;
  const shared = decodeShareState(query);
  if (shared) {
    if (setShareBudgetMode(query)) pendingNotice = legacyShareNotice();
    return { ...shared, scenarios: stored.scenarios };
  }
  return stored;
}

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        currency: 'INR',
        profile: state.profile,
        weights: state.weights,
        compare: state.compare,
        planTool: state.planTool,
        scenarios: state.scenarios,
      }),
    );
  } catch {
    // Storage can be blocked in private modes. The app still works in memory.
  }
}

function getHashParts() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const split = raw.indexOf('?');
  const pathPart = split >= 0 ? raw.slice(0, split) : raw;
  const query = split >= 0 ? raw.slice(split + 1) : '';
  const route = pathPart.split('/')[0];
  return { route: VALID_ROUTES.includes(route) ? route : 'overview', query };
}

function getRoute() {
  return getHashParts().route;
}

function shareHash(route, nextState = state) {
  const query = encodeShareState(nextState);
  return `#/${route}${query ? `?${query}` : ''}`;
}

function syncHash(route = getRoute()) {
  const next = shareHash(route);
  if (window.location.hash !== next) window.history.replaceState(null, '', next);
}

function applyHashState() {
  const query = getHashParts().query;
  const shared = decodeShareState(query);
  if (!shared) return '';
  state = { ...shared, scenarios: state.scenarios };
  return setShareBudgetMode(query) ? legacyShareNotice() : '';
}

function navigate(route) {
  const next = VALID_ROUTES.includes(route) ? route : 'overview';
  if (getRoute() === next) {
    renderApp({ scrollTop: true, focusMain: true });
  } else {
    window.location.hash = shareHash(next);
  }
}

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 3000);
}

function currentEvaluation() {
  return scoreTools(state.profile, state.weights);
}

function resolvedPlanTool(evaluation) {
  return getTool(state.planTool) || evaluation.top?.tool || getTool('ga4');
}

function resolveScrollOffset() {
  const header = document.querySelector('.site-header');
  return (header?.getBoundingClientRect().height || 72) + 18;
}

function scrollToTarget(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const top = target.getBoundingClientRect().top + window.scrollY - resolveScrollOffset();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? 'auto' : 'smooth' });
}

// ── Render ───────────────────────────────────────────────────────────────────

function renderApp({ scrollTop = false, focusMain = false } = {}) {
  // Stop old landing motion before the page DOM is replaced.
  if (motionCleanup) {
    motionCleanup();
    motionCleanup = null;
  }

  const route = getRoute();
  const evaluation = currentEvaluation();
  let pageHtml = '';
  switch (route) {
    case 'how-to':
      pageHtml = renderHowToPage();
      break;
    case 'advisor':
      pageHtml = renderAdvisorPage(evaluation, state);
      break;
    case 'compare':
      pageHtml = renderComparePage(evaluation, state);
      break;
    case 'lab':
      pageHtml = renderLabPage(evaluation, state);
      break;
    case 'rollout':
      pageHtml = renderRolloutPage(evaluation, state.planTool);
      break;
    case 'brief':
      pageHtml = renderBriefPage();
      break;
    default:
      pageHtml = renderOverview();
  }

  document.title = `${ROUTE_TITLES[route]} · Signal`;
  appEl.innerHTML = `${renderHeader(route)}<main id="main" class="site-main" tabindex="-1">${pageHtml}</main>${renderFooter()}`;

  revealActiveNav();
  bindPage(route, evaluation);
  syncHash(route);

  if (scrollTop) window.scrollTo(0, 0);
  if (focusMain) {
    const main = document.getElementById('main');
    if (main) main.focus({ preventScroll: true });
  }

  // Landing motion is visual only and starts after the new page is in place.
  if (route === 'overview') motionCleanup = initLandingMotion(appEl);
}

function revealActiveNav() {
  const nav = document.querySelector('.main-nav');
  const track = nav?.querySelector('.nav-track');
  const active = track?.querySelector('.nav-link.is-active');
  if (!nav || !track || !active || track.scrollWidth <= track.clientWidth + 1) return;
  const navRect = nav.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  if (activeRect.left >= navRect.left && activeRect.right <= navRect.right) return;
  const target =
    track.scrollLeft +
    (activeRect.left - navRect.left) -
    (nav.clientWidth - activeRect.width) / 2;
  track.scrollLeft = Math.max(0, Math.min(target, track.scrollWidth - track.clientWidth));
}

function bindPage(route, evaluation) {
  if (route === 'advisor') bindAdvisorForm();
  if (route === 'lab') bindLab(evaluation);
  if (route === 'rollout') bindRollout();
}

// ── Advisor behaviour ────────────────────────────────────────────────────────

function announceAdvisor(message) {
  const status = document.getElementById('advisor-status');
  if (status) status.textContent = message;
}

function refreshAdvisorResults() {
  const evaluation = currentEvaluation();
  const container = document.getElementById('advisor-results');
  if (container) container.innerHTML = renderAdvisorResults(evaluation, state.compare);
  syncAdvisorFormState();
  const scenarioProfile = document.getElementById('scenario-current-profile');
  if (scenarioProfile) scenarioProfile.innerHTML = profilePills(state.profile);
  syncHash();
  if (evaluation.top) {
    announceAdvisor(`Shortlist updated. Best fit: ${evaluation.top.tool.name}, score ${evaluation.top.score} out of 100.`);
  } else {
    announceAdvisor('Shortlist updated. No tools meet all current must-haves.');
  }
}

function syncAdvisorFormState() {
  const form = document.getElementById('advisor-form');
  if (!form) return;
  form.querySelectorAll('.goal-option, .segment-card').forEach((label) => {
    const input = label.querySelector('input');
    label.classList.toggle('is-active', Boolean(input?.checked));
  });
  form.querySelectorAll('.switch-row').forEach((row) => {
    const input = row.querySelector('input');
    if (input) row.classList.toggle('is-on', input.checked);
  });
  form.querySelectorAll('.quick-chip').forEach((chip) => {
    const field = chip.dataset.field;
    const value = Number(chip.dataset.value);
    const active = state.profile[field] === value;
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-pressed', String(active));
  });
  const hint = document.getElementById('goal-hint');
  if (hint) hint.textContent = getNeed(state.profile.goal).description;
}

function applyProfileChange(patch, { resetWeights = true } = {}) {
  const budgetChanged = 'budget' in patch && patch.budget !== state.profile.budget;
  const next = {
    ...state.profile,
    ...patch,
    mustHaves: { ...state.profile.mustHaves, ...(patch.mustHaves || {}) },
  };
  state.profile = sanitiseProfile(next);
  if (budgetChanged) budgetIsDefault = false;
  if (resetWeights) state.weights = null;
  persist();
  refreshAdvisorResults();
}

function bindAdvisorForm() {
  const form = document.getElementById('advisor-form');
  if (!form) return;

  form.addEventListener('input', (event) => {
    const target = event.target;
    if (target.id !== 'volume' && target.id !== 'budget') return;
    if (target.id === 'budget') budgetIsDefault = false;
    if (target.value.trim() === '') return;
    const parsed = Number(target.value);
    if (!Number.isFinite(parsed)) return;
    const clean = sanitiseProfile({ ...state.profile, [target.id]: parsed });
    if (clean[target.id] !== state.profile[target.id]) applyProfileChange({ [target.id]: clean[target.id] });
  });

  form.addEventListener('change', (event) => {
    const target = event.target;
    if (target.id === 'volume' || target.id === 'budget') {
      const parsed = Number(target.value);
      const safe = target.value.trim() !== '' && Number.isFinite(parsed) ? parsed : state.profile[target.id];
      const clean = sanitiseProfile({ ...state.profile, [target.id]: safe });
      target.value = clean[target.id];
      applyProfileChange({ [target.id]: clean[target.id] });
      return;
    }
    if (target.name === 'goal') {
      applyProfileChange({ goal: target.value });
      return;
    }
    if (target.name === 'org') {
      applyProfileChange({ org: target.value });
      return;
    }
    if (target.name === 'deployment') {
      applyProfileChange({ deployment: target.value });
      return;
    }
    if (target.name === 'mustHaves') {
      applyProfileChange({ mustHaves: { [target.value]: target.checked } });
    }
  });

  const scenarioForm = document.getElementById('scenario-form');
  if (scenarioForm) {
    scenarioForm.addEventListener('submit', (event) => {
      event.preventDefault();
      saveScenario();
    });
  }
}

function nextScenarioId() {
  const ids = new Set(state.scenarios.map((scenario) => scenario.id));
  let n = state.scenarios.length + 1;
  let id = `sc-${n}`;
  while (ids.has(id)) {
    n += 1;
    id = `sc-${n}`;
  }
  return id;
}

function saveScenario() {
  const input = document.getElementById('scenario-name');
  const name = (input?.value || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!name) {
    showToast('Enter a scenario name first.');
    input?.focus();
    return;
  }
  if (state.scenarios.length >= MAX_SCENARIOS) {
    showToast(`Saved scenarios are full (${MAX_SCENARIOS}). Delete one before saving another.`);
    return;
  }
  if (state.scenarios.some((scenario) => scenario.name.toLowerCase() === name.toLowerCase())) {
    showToast('A scenario with this name already exists.');
    input?.select();
    return;
  }
  state.scenarios = [
    ...state.scenarios,
    {
      id: nextScenarioId(),
      name,
      profile: sanitiseProfile(state.profile),
      weights: state.weights ? { ...state.weights } : null,
    },
  ];
  persist();
  renderApp();
  showToast(`Scenario “${name}” saved.`);
}

function setProfileField(field, value) {
  if (field !== 'volume' && field !== 'budget') return;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return;
  if (field === 'budget') budgetIsDefault = false;
  const input = document.getElementById(field);
  const clean = sanitiseProfile({ ...state.profile, [field]: numeric });
  if (input) input.value = clean[field];
  applyProfileChange({ [field]: clean[field] });
}

// ── Decision lab behaviour ───────────────────────────────────────────────────

function bindLab(initialEvaluation) {
  const sliders = [...document.querySelectorAll('.weight-slider')];
  if (!sliders.length) return;
  const initialRaw = state.weights ? { ...state.weights } : { ...initialEvaluation.weights };

  sliders.forEach((slider) => {
    slider.addEventListener('input', () => {
      const key = slider.dataset.weight;
      const nextRaw = state.weights ? { ...state.weights } : { ...initialRaw };
      nextRaw[key] = Number(slider.value);
      state.weights = nextRaw;
      persist();

      const evaluation = currentEvaluation();
      CRITERIA.forEach((criterion) => {
        const share = document.querySelector(`[data-share="${criterion.id}"]`);
        if (share) share.textContent = `${evaluation.weights[criterion.id]}%`;
        const input = document.getElementById(`weight-${criterion.id}`);
        input?.setAttribute('aria-valuetext', `${evaluation.weights[criterion.id]}% effective share`);
      });
      const ranking = document.getElementById('lab-ranking');
      if (ranking) ranking.innerHTML = renderLabRanking(evaluation);
      syncHash();
    });
  });
}

// ── Rollout behaviour ────────────────────────────────────────────────────────

function bindRollout() {
  const select = document.getElementById('plan-tool-select');
  if (!select) return;
  select.addEventListener('change', () => {
    state.planTool = select.value;
    persist();
    renderApp();
    document.getElementById('plan-tool-select')?.focus({ preventScroll: true });
  });
}

// ── Compare helpers ──────────────────────────────────────────────────────────

function toggleCompare(id) {
  const tool = getTool(id);
  if (!tool) return 'invalid';
  const index = state.compare.indexOf(id);
  if (index >= 0) {
    state.compare.splice(index, 1);
    return 'removed';
  }
  if (state.compare.length >= 3) return 'full';
  state.compare.push(id);
  return 'added';
}

function addToCompare(id) {
  if (!getTool(id)) return 'invalid';
  if (state.compare.includes(id)) return 'exists';
  if (state.compare.length >= 3) return 'full';
  state.compare.push(id);
  return 'added';
}

// ── Dialog ───────────────────────────────────────────────────────────────────

function openTool(id) {
  const tool = getTool(id);
  if (!tool) return;
  const evaluation = currentEvaluation();
  dialogEl.innerHTML = renderToolDialog(tool, evaluation, state.compare);
  document.body.classList.add('dialog-open');
  if (typeof dialogEl.showModal === 'function') {
    if (!dialogEl.open) dialogEl.showModal();
  } else {
    dialogEl.setAttribute('open', '');
  }
}

function closeToolDialog() {
  if (dialogEl.open && typeof dialogEl.close === 'function') dialogEl.close();
  else dialogEl.removeAttribute('open');
  document.body.classList.remove('dialog-open');
}

// ── Export ───────────────────────────────────────────────────────────────────

function downloadBrief() {
  const evaluation = currentEvaluation();
  const planTool = resolvedPlanTool(evaluation);
  const markdown = buildMarkdownBrief(state.profile, state.weights, planTool.id, { now: new Date() });
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `signal-analytics-brief-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast(`Decision brief for ${planTool.name} downloaded as Markdown.`);
}

// ── Global actions ───────────────────────────────────────────────────────────

function handleAction(actionEl, action, event) {
  const toolId = actionEl.dataset.tool;
  switch (action) {
    case 'export-brief':
    case 'download-plan':
      event.preventDefault();
      downloadBrief();
      break;
    case 'print':
      event.preventDefault();
      window.print();
      break;
    case 'open-tool':
      event.preventDefault();
      openTool(toolId);
      break;
    case 'close-dialog':
      event.preventDefault();
      closeToolDialog();
      break;
    case 'plan-tool': {
      event.preventDefault();
      const tool = getTool(toolId);
      if (!tool) return;
      closeToolDialog();
      state.planTool = tool.id;
      persist();
      navigate('rollout');
      break;
    }
    case 'toggle-compare': {
      event.preventDefault();
      const tool = getTool(toolId);
      if (!tool) return;
      const status = toggleCompare(toolId);
      if (status === 'full') {
        showToast(`Compare holds three tools. Remove one before adding ${tool.shortName}.`);
        return;
      }
      persist();
      if (status === 'added') showToast(`${tool.shortName} added to Compare.`);
      if (status === 'removed') showToast(`${tool.shortName} removed from Compare.`);
      if (getRoute() === 'advisor') refreshAdvisorResults();
      else renderApp();
      break;
    }
    case 'compare-and-open': {
      event.preventDefault();
      const status = addToCompare(toolId);
      if (status === 'full') {
        showToast('Compare holds three tools. Remove one before adding another.');
        return;
      }
      if (status === 'added') persist();
      closeToolDialog();
      navigate('compare');
      break;
    }
    case 'use-top-three': {
      event.preventDefault();
      const evaluation = currentEvaluation();
      const ids = evaluation.eligible.slice(0, 3).map((item) => item.tool.id);
      if (!ids.length) {
        showToast('No eligible tools to compare. Relax a constraint in the Advisor.');
        return;
      }
      state.compare = ids;
      persist();
      renderApp();
      showToast(`Loaded your top ${ids.length} into Compare.`);
      break;
    }
    case 'clear-compare':
      event.preventDefault();
      state.compare = [];
      persist();
      renderApp();
      break;
    case 'reset-all': {
      event.preventDefault();
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Storage can be blocked in private modes. The app still works in memory.
      }
      state = freshState();
      budgetIsDefault = true;
      closeToolDialog();
      renderApp({ scrollTop: true, focusMain: true });
      showToast('All saved data cleared. Profile, weights, compare set, plan tool, and scenarios are at defaults.');
      break;
    }
    case 'reset-profile':
      event.preventDefault();
      state.profile = createDefaultProfile();
      budgetIsDefault = true;
      state.weights = null;
      persist();
      renderApp();
      showToast('Profile and weights reset to defaults.');
      break;
    case 'reset-weights':
      event.preventDefault();
      state.weights = null;
      persist();
      renderApp();
      showToast('Weights reset to the defaults for this profile.');
      break;
    case 'relax-constraint': {
      event.preventDefault();
      const kind = actionEl.dataset.kind;
      const next = { ...state.profile, mustHaves: { ...state.profile.mustHaves } };
      if (kind === 'deployment') next.deployment = 'any';
      else if (kind in next.mustHaves) next.mustHaves[kind] = false;
      state.profile = sanitiseProfile(next);
      state.weights = null;
      persist();
      renderApp();
      showToast('Constraint removed. Shortlist recalculated.');
      break;
    }
    case 'set-field':
      event.preventDefault();
      if (getRoute() === 'advisor') setProfileField(actionEl.dataset.field, actionEl.dataset.value);
      break;
    case 'load-scenario': {
      event.preventDefault();
      const scenario = state.scenarios.find((item) => item.id === actionEl.dataset.scenario);
      if (!scenario) return;
      state.profile = sanitiseProfile(scenario.profile);
      budgetIsDefault = false;
      const weights = sanitiseWeights(scenario.weights);
      state.weights = weights ? { ...weights } : null;
      persist();
      renderApp();
      scrollToTarget('advisor-results');
      showToast(`Loaded scenario “${scenario.name}”.`);
      break;
    }
    case 'delete-scenario': {
      event.preventDefault();
      const scenario = state.scenarios.find((item) => item.id === actionEl.dataset.scenario);
      if (!scenario) return;
      state.scenarios = state.scenarios.filter((item) => item.id !== scenario.id);
      persist();
      renderApp();
      showToast(`Removed scenario “${scenario.name}”.`);
      break;
    }
    case 'scroll-to':
      event.preventDefault();
      scrollToTarget(actionEl.dataset.target);
      break;
    default:
      break;
  }
}

document.addEventListener('click', (event) => {
  const actionEl = event.target.closest?.('[data-action]');
  if (!actionEl) return;
  handleAction(actionEl, actionEl.dataset.action, event);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const actionEl = target.closest('[role="button"][data-action]');
  if (!actionEl) return;
  event.preventDefault();
  actionEl.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});

dialogEl.addEventListener('click', (event) => {
  if (event.target === dialogEl) closeToolDialog();
});
dialogEl.addEventListener('close', () => document.body.classList.remove('dialog-open'));

document.querySelector('.skip-link')?.addEventListener('click', (event) => {
  event.preventDefault();
  const main = document.getElementById('main');
  if (!main) return;
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: 'start' });
});

window.addEventListener('hashchange', () => {
  closeToolDialog();
  const notice = applyHashState();
  renderApp({ scrollTop: true, focusMain: true });
  if (notice) showToast(notice);
});

// ── Boot ─────────────────────────────────────────────────────────────────────

if (!window.location.hash) {
  window.history.replaceState(null, '', '#/overview');
}
renderApp({ scrollTop: false });
if (pendingNotice) {
  showToast(pendingNotice);
  pendingNotice = '';
}
if (initialRate.refresh) {
  refreshExchangeRate()
    .then((info) => {
      const changed =
        info.rate !== initialRate.rate ||
        info.live !== initialRate.live ||
        info.source !== initialRate.source ||
        info.date !== initialRate.date;
      if (!changed) return;
      setExchangeRate(info.rate, info);
      // On a first visit the default was built at the fixed rate. Rebuild it at
      // the live rate, but never replace a budget the user typed or saved.
      if (budgetIsDefault) state.profile = { ...state.profile, budget: getDefaultBudget() };
      renderApp();
    })
    .catch(() => {
      // Network failure keeps the cached or fixed planning rate.
    });
}
