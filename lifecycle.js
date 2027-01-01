// Which columns hold a live X page, and when a page is let go.
//
// A live X page costs memory, network and CPU whether or not anyone looks at
// it, so a column only gets one when it is on screen (or about to be), and
// gives it back after it has been out of sight for a while. Pure functions, no
// DOM: the renderer feeds in the facts and carries out the answer.
(function (root) {
  const MIN = 60 * 1000;
  // How long a page outlives being seen. "deep" = the user had scrolled well
  // into the feed, so throwing it away would lose their place.
  const LIMITS = {
    normal:   { off: 10 * MIN, offDeep: 60 * MIN, hidden: 30 * MIN, hiddenDeep: 180 * MIN },
    lowPower: { off: 15 * 1000, offDeep: 2 * MIN, hidden: 1 * MIN, hiddenDeep: 10 * MIN },
  };
  const DEEP_SCROLL_PX = 1500;

  // cols: [{ onScreen, wanted, loaded, leftAt, deep, holdUntil }]
  //   leftAt  ms timestamp of when it stopped being on screen
  //   wanted  asked for ahead of time (hovering its rail icon, jumping to it)
  //   stopped kept crashing: only the user's own retry loads it again
  // env: { now, hidden, hiddenAt, lowPower }
  // -> { load: [i], release: [i], nextCheck: ms | null }
  function plan(cols, env) {
    const lim = env.lowPower ? LIMITS.lowPower : LIMITS.normal;
    const load = [], release = [];
    let next = Infinity;
    cols.forEach((c, i) => {
      if (!c.loaded) {
        if (!env.hidden && !c.stopped && (c.onScreen || c.wanted)) load.push(i);
        return;
      }
      let dueAt = Infinity;
      if (!c.onScreen && Number.isFinite(c.leftAt)) dueAt = c.leftAt + (c.deep ? lim.offDeep : lim.off);
      if (env.hidden && Number.isFinite(env.hiddenAt)) dueAt = Math.min(dueAt, env.hiddenAt + (c.deep ? lim.hiddenDeep : lim.hidden));
      if (c.holdUntil > dueAt) dueAt = c.holdUntil; // in use when we last asked
      if (dueAt <= env.now) release.push(i);
      else next = Math.min(next, dueAt - env.now);
    });
    return { load, release, nextCheck: Number.isFinite(next) ? next : null };
  }

  // Retry delay after the n-th failure in a row (1-based); null = stop trying.
  const RETRY = [5000, 15000, 45000, 120000];
  function retryDelay(failures, httpCode) {
    if (httpCode === 429) return failures <= 4 ? 60000 * failures : null; // X asks us to slow down
    return failures >= 1 && failures <= RETRY.length ? RETRY[failures - 1] : null;
  }

  // At most `max` automatic revivals of a crashed page per window.
  function crashGuard(max = 3, windowMs = 5 * MIN) {
    const times = [];
    return (now) => {
      while (times.length && now - times[0] > windowMs) times.shift();
      if (times.length >= max) return false;
      times.push(now);
      return true;
    };
  }

  const api = { plan, retryDelay, crashGuard, LIMITS, DEEP_SCROLL_PX };
  root.XDeckLifecycle = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
