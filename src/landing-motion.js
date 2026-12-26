// Landing "pour" motion — a visual layer only.
// No app state, routing, or data flow lives here.
//
// Tune POUR_SETTINGS to adjust the feel:
// - duration: ms for one block to settle after it starts pouring in.
// - easing: CSS easing curve. The default starts quick and glides to a stop.
// - rise: px a block travels upward while it settles.
// - stagger / maxStagger: ms gap between blocks entering together, capped total.
// - triggerMargin / threshold: IntersectionObserver trigger. The negative bottom
//   margin starts a block just before its top reaches the viewport edge;
//   threshold is the share of the block that must be visible.
// - smoothing: 0..1 follow speed for the liquid scroll rail. Higher is tighter.

export const POUR_SETTINGS = {
  duration: 950,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
  rise: 36,
  stagger: 90,
  maxStagger: 360,
  triggerMargin: '0px 0px -6% 0px',
  threshold: 0.06,
  smoothing: 0.16,
};

const TARGETS = [
  '.hero-copy',
  '.hero-panel',
  '.stat-band',
  '.section-head',
  '.chart-card',
  '.insight-card',
  '.need-card',
  '.process-band',
].join(', ');

export function initLandingMotion(root) {
  if (!root) return () => {};
  const page = root.querySelector('.page-overview');
  if (!page) return () => {};

  const targets = [...page.querySelectorAll(TARGETS)];
  const trail = page.querySelector('.pour-trail');
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set();
  let observer = null;
  let railFrame = 0;
  let railProgress = 0;
  // Cache the page's document position and height. Reading them every frame
  // forced layout and caused scroll jank, so they are refreshed on init/resize.
  let pageTop = 0;
  let pageHeight = 0;
  const measurePage = () => {
    const rect = page.getBoundingClientRect();
    pageTop = rect.top + window.scrollY;
    pageHeight = rect.height;
  };

  const play = (el, delay) => {
    const anim = el.animate(
      [
        { opacity: 0, transform: `translate3d(0, ${POUR_SETTINGS.rise}px, 0) scale(0.985)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      {
        duration: POUR_SETTINGS.duration,
        delay,
        easing: POUR_SETTINGS.easing,
        fill: 'backwards',
      },
    );
    animations.add(anim);
    anim.onfinish = () => animations.delete(anim);
  };

  const onIntersect = (entries) => {
    const entering = entries
      .filter((entry) => entry.isIntersecting)
      .map((entry) => entry.target);
    entering.sort((a, b) => targets.indexOf(a) - targets.indexOf(b));
    entering.forEach((el, index) => {
      play(el, Math.min(index * POUR_SETTINGS.stagger, POUR_SETTINGS.maxStagger));
      observer?.unobserve(el);
    });
  };

  const stopPour = () => {
    observer?.disconnect();
    observer = null;
    animations.forEach((anim) => anim.cancel());
    animations.clear();
  };

  const startPour = () => {
    if (reduceQuery.matches) return;
    observer = new IntersectionObserver(onIntersect, {
      root: null,
      rootMargin: POUR_SETTINGS.triggerMargin,
      threshold: POUR_SETTINGS.threshold,
    });
    targets.forEach((el) => observer.observe(el));
  };

  // Scroll rail: a smoothed 0..1 progress value written to CSS.
  const paintRail = () => {
    railFrame = 0;
    if (!trail || reduceQuery.matches) return;
    const travel = Math.max(1, pageHeight - window.innerHeight);
    const target = Math.max(0, Math.min(1, (window.scrollY - pageTop) / travel));
    const delta = target - railProgress;
    railProgress = Math.abs(delta) < 0.001 ? target : railProgress + delta * POUR_SETTINGS.smoothing;
    trail.style.setProperty('--pour-progress', railProgress.toFixed(4));
    if (railProgress !== target) railFrame = window.requestAnimationFrame(paintRail);
  };

  const wakeRail = () => {
    if (!trail || reduceQuery.matches || railFrame) return;
    railFrame = window.requestAnimationFrame(paintRail);
  };

  const onReduceChange = () => {
    stopPour();
    startPour();
    wakeRail();
  };

  window.addEventListener('scroll', wakeRail, { passive: true });
  const onResize = () => {
    measurePage();
    wakeRail();
  };
  window.addEventListener('resize', onResize, { passive: true });
  // Keep the cached page size correct after late layout changes such as fonts.
  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(page);
  }
  reduceQuery.addEventListener?.('change', onReduceChange);
  measurePage();
  startPour();
  wakeRail();

  return () => {
    stopPour();
    resizeObserver?.disconnect();
    window.removeEventListener('scroll', wakeRail);
    window.removeEventListener('resize', onResize);
    reduceQuery.removeEventListener?.('change', onReduceChange);
    if (railFrame) window.cancelAnimationFrame(railFrame);
    trail?.style.removeProperty('--pour-progress');
  };
}
