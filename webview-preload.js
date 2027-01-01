// Injected into every column's page. Intercepts clicks on tweet photos and
// asks the host (deck) page to show them in a window-wide lightbox instead of
// X's own lightbox, which is confined to the column width.
const { ipcRenderer, contextBridge } = require('electron');

function findTweetPhoto(target) {
  if (!target || !target.closest) return null;
  // X renders tweet photos as <img src="https://pbs.twimg.com/media/...">,
  // sometimes wrapped in a [data-testid="tweetPhoto"] container with overlays.
  const photo = target.closest('[data-testid="tweetPhoto"]');
  const img = photo ? photo.querySelector('img') : target.closest('img');
  // Only real tweet photos (/media/). This leaves avatars, link-card previews
  // and video/GIF thumbnails (ext_tw_video_thumb, tweet_video_thumb) alone.
  if (img && img.src && img.src.includes('pbs.twimg.com/media/')) return img;
  return null;
}

window.addEventListener('click', (e) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const img = findTweetPhoto(e.target);
  if (!img) return;
  e.preventDefault();
  e.stopPropagation();
  ipcRenderer.sendToHost('open-image', img.src);
}, true);

// ---- Keep the feed in place across video fullscreen ----
// When a video goes fullscreen the host stretches this webview over the whole
// window and shrinks it back on exit. X re-lays out its timeline at each size
// change and the page comes back scrolled somewhere else (often to the top or
// with the video pushed to the bottom). Remember where the tweet sat on screen
// when the user pressed the fullscreen control, and put it back there on exit.
let lastGesture = null; // { el, top, y, t } captured at the click / key press
let saved = null;       // snapshot for the fullscreen session in progress
let restoreToken = 0;

function noteGesture(target) {
  const el = target && target.closest ? target.closest('article') : null;
  lastGesture = el ? { el, top: el.getBoundingClientRect().top, y: window.scrollY, t: Date.now() } : null;
}
window.addEventListener('pointerdown', (e) => noteGesture(e.target), true);
window.addEventListener('keydown', (e) => {
  if (!document.fullscreenElement && (e.key === 'f' || e.key === 'F' || e.key === 'Enter' || e.key === ' ')) {
    noteGesture(document.activeElement);
  }
}, true);

function restoreScroll(s) {
  const token = ++restoreToken;
  let cancelled = false;
  const cancel = () => { cancelled = true; };
  const userInput = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  userInput.forEach((t) => window.addEventListener(t, cancel, { capture: true, passive: true }));
  const fix = () => {
    if (cancelled || token !== restoreToken || document.fullscreenElement) return;
    if (s.el && s.el.isConnected && s.top != null) {
      const d = s.el.getBoundingClientRect().top - s.top;
      if (Math.abs(d) > 1) window.scrollTo({ top: window.scrollY + d, behavior: 'instant' });
    } else if (Math.abs(window.scrollY - s.y) > 1) {
      window.scrollTo({ top: s.y, behavior: 'instant' });
    }
  };
  // The webview shrinks back and X re-renders over several frames, so re-pin a
  // few times; any wheel / touch / click / key from the user stops it at once.
  const delays = [0, 50, 120, 250, 400, 700, 1000];
  delays.forEach((ms) => setTimeout(() => requestAnimationFrame(fix), ms));
  setTimeout(() => userInput.forEach((t) => window.removeEventListener(t, cancel, { capture: true })), 1200);
}

document.addEventListener('fullscreenchange', () => {
  const fs = document.fullscreenElement;
  if (fs) {
    if (saved) return; // fullscreen element swapped while still fullscreen
    const g = lastGesture;
    if (g && Date.now() - g.t < 5000 && g.el.isConnected && (g.el.contains(fs) || fs.contains(g.el))) {
      saved = { el: g.el, top: g.top, y: g.y };
    } else {
      saved = { el: null, top: null, y: window.scrollY };
    }
    restoreToken++; // stop any restore still running from a previous exit
  } else if (saved) {
    const s = saved;
    saved = null;
    restoreScroll(s);
  }
}, true);

// ---- Mouse side buttons: back / forward ----
window.addEventListener('mousedown', (e) => {
  if (e.button === 3) { e.preventDefault(); ipcRenderer.sendToHost('xdeck-back'); }
  else if (e.button === 4) { e.preventDefault(); history.forward(); }
});

// ---- Autoplay guard ----
// mode 0 = leave videos alone, 1 = pause anything that starts by itself
// (column out of sight, window hidden, low-power mode). What the user started
// or listens to is never paused.
let guardMode = 0;
// Last click or play key: { t, href, el (key) or x, y (click), onVideo }
let gesture = null;
const userStarted = new WeakSet();
const videos = () => [...document.querySelectorAll('video')];
const isLoud = (m) => !m.muted && m.volume > 0;
const justNow = () => !!gesture && Date.now() - gesture.t < 1500;
const under = (v, x, y) => { const r = v.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
window.addEventListener('pointerdown', (e) => {
  const hit = videos().filter((v) => under(v, e.clientX, e.clientY));
  hit.forEach((v) => userStarted.add(v));
  gesture = { t: Date.now(), href: location.href, x: e.clientX, y: e.clientY, sy: window.scrollY, onVideo: hit.length > 0 };
  ipcRenderer.sendToHost('xdeck-active'); // this column is the current one now ("refresh" means it)
}, true);
window.addEventListener('keydown', (e) => {
  const typing = e.target.isContentEditable || /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
  if (!typing && [' ', 'Enter', 'k', 'K'].includes(e.key)) gesture = { t: Date.now(), href: location.href, el: document.activeElement };
  ipcRenderer.sendToHost('xdeck-active');
}, true);
// The user's own video: clicked on, however long it then takes to load, also
// when the click opened it on a page of its own. Not one that merely starts
// by itself after a click elsewhere (a like, a link).
function startedByUser(v) {
  if (!gesture || Date.now() - gesture.t > 30000) return false;
  if (gesture.onVideo && location.href !== gesture.href) { gesture.onVideo = false; return true; }
  if (gesture.el) {
    let p = gesture.el;
    for (let i = 0; p && p !== document.body && i < 8; i++, p = p.parentElement) if (p.contains(v)) return true;
    return false;
  }
  return under(v, gesture.x, gesture.y) || under(v, gesture.x, gesture.y + gesture.sy - window.scrollY);
}
document.addEventListener('play', (e) => {
  const v = e.target;
  if (!(v instanceof HTMLMediaElement) || userStarted.has(v)) return;
  if (startedByUser(v) || (v instanceof HTMLAudioElement && justNow())) userStarted.add(v);
  else if (guardMode && !justNow() && v !== document.pictureInPictureElement) v.pause();
}, true);
document.addEventListener('volumechange', (e) => { if (e.target instanceof HTMLMediaElement && isLoud(e.target) && justNow()) userStarted.add(e.target); }, true);
ipcRenderer.on('xdeck-guard', (_e, mode) => {
  guardMode = mode;
  if (!mode) return;
  videos().forEach((v) => {
    if (v.paused || userStarted.has(v) || v === document.pictureInPictureElement) return;
    if (isLoud(v)) userStarted.add(v); else v.pause(); // with sound: someone is listening
  });
});

// ---- "Can this page be let go?" ----
// The deck asks before it releases a column nobody is looking at. Anything the
// user would lose (a half-written post, something they are playing) says no.
const typedIn = new WeakSet(); // plain inputs the user typed in, e.g. poll choices
let attached = null;           // last file picked, pasted or dropped: { t, video }
const note = (files) => { if (files && files.length) attached = { t: Date.now(), video: [...files].some((f) => f.type.startsWith('video/')) }; };
window.addEventListener('input', (e) => { if (e.target instanceof HTMLInputElement) typedIn.add(e.target); }, true);
window.addEventListener('change', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'file') note(e.target.files); }, true);
window.addEventListener('paste', (e) => note(e.clipboardData && e.clipboardData.files), true);
window.addEventListener('drop', (e) => note(e.dataTransfer && e.dataTransfer.files), true);
const isSearch = (el) => el.type === 'search' || /^(searchbox|combobox)$/.test(el.getAttribute('role') || '') || !!el.closest('[role="search"]');
function hasDraft() {
  // A picture not sent yet shows as a blob: image. A video cannot be told from
  // the ones in the feed, so it counts for half a day. The hour for the rest
  // covers what is still uploading after "Post" was pressed.
  if (attached && (Date.now() - attached.t < (attached.video ? 12 : 1) * 3600e3 || document.querySelector('img[src^="blob:"]'))) return true;
  if (document.querySelector('[data-testid="attachments"] *')) return true; // a GIF from X's own picker
  const filled = (el) => (el.value !== undefined ? el.value : el.textContent || '').trim().length > 0;
  return [...document.querySelectorAll('[contenteditable]:not([contenteditable="false"]), textarea')].some(filled)
    || [...document.querySelectorAll('input')].some((el) => typedIn.has(el) && !isSearch(el) && !/^(file|checkbox|radio)$/.test(el.type) && filled(el));
}
// Sound from an element that is not in the page (a live Space): only the page's
// own world can see it, see tunePage.
function looseAudioPlaying() {
  window.dispatchEvent(new Event('xdeck-ask-audio'));
  const yes = document.documentElement.hasAttribute('data-xdeck-audio');
  if (yes) document.documentElement.removeAttribute('data-xdeck-audio');
  return yes;
}
ipcRenderer.on('xdeck-probe', (_e, id) => {
  let busy = true, y = 0, midway = false;
  try {
    const playing = [...document.querySelectorAll('video, audio')].some((m) => !m.paused && (userStarted.has(m) || !m.muted));
    busy = hasDraft() || playing || looseAudioPlaying() || !!document.pictureInPictureElement || !!document.fullscreenElement;
    y = window.scrollY;
    midway = [...document.querySelectorAll('video')].some((v) => userStarted.has(v) && v.paused && !v.ended && v.currentTime > 1);
  } catch (_) {}
  ipcRenderer.sendToHost('xdeck-probe', { id, busy, y, midway });
});

// ---- Frame governor (runs in the page's own world) ----
// X keeps requestAnimationFrame loops running, e.g. one that moves a video's
// progress bar, so a page nobody is touching was redrawn at the display's full
// 120-144 Hz. While there has been no input for a moment, a LOOP is limited to
// IDLE_MS per round. Single requests, and everything during and right after
// input (scrolling, typing, hovering), run at full speed.
//
// Same world, same time: keep everything below 720p out of video playlists. X's
// player picks by bandwidth, up to 4K; on a slow line it now buffers for longer
// instead of showing a blurred picture (the user's choice, 2026-12-31).
function tunePage() {
  const IDLE_MS = 66, ACTIVE_MS = 1500;
  const nativeRaf = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  let queue = new Map(), nextId = 1, frame = 0, timer = 0, lastRound = -1e9, lastInput = performance.now();
  const run = (ts) => {
    frame = 0;
    lastRound = performance.now();
    const round = queue;
    queue = new Map(); // requests made by these callbacks belong to the next round
    running = round;
    for (const [id, cb] of round) {
      if (!round.delete(id)) continue; // cancelled by an earlier callback of this round
      try { cb(ts); } catch (err) { reportError(err); }
    }
    running = null;
  };
  let running = null;
  const arm = () => { timer = 0; if (!frame) frame = nativeRaf(run); };
  window.requestAnimationFrame = function requestAnimationFrame(cb) {
    if (typeof cb !== 'function') return nativeRaf(cb); // throws the standard TypeError
    const id = nextId++;
    queue.set(id, cb);
    if (!frame && !timer) {
      const now = performance.now(), wait = lastRound + IDLE_MS - now;
      if (wait > 4 && now - lastInput > ACTIVE_MS) timer = setTimeout(arm, wait); else arm();
    }
    return id;
  };
  window.cancelAnimationFrame = function cancelAnimationFrame(id) {
    if (running) running.delete(id);
    queue.delete(id);
    if (!queue.size && !running) { if (timer) { clearTimeout(timer); timer = 0; } if (frame) { nativeCancel(frame); frame = 0; } }
  };
  const wake = () => { lastInput = performance.now(); if (timer) { clearTimeout(timer); arm(); } };
  ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'touchmove', 'scroll', 'focus', 'resize', 'fullscreenchange']
    .forEach((t) => window.addEventListener(t, wake, { capture: true, passive: true }));

  // Players that never enter the page cannot be found in it later: note them.
  const loose = new Set(), nativePlay = HTMLMediaElement.prototype.play;
  const sounding = () => {
    let yes = false;
    for (const ref of loose) {
      const m = ref.deref();
      if (!m || m.paused || m.ended || m.error) loose.delete(ref);
      else if (!m.muted && m.volume > 0) yes = true;
    }
    return yes;
  };
  HTMLMediaElement.prototype.play = function play() {
    if (this instanceof HTMLMediaElement && !this.isConnected) { sounding(); loose.add(new WeakRef(this)); }
    return nativePlay.call(this);
  };
  window.addEventListener('xdeck-ask-audio', () => { if (sounding()) document.documentElement.setAttribute('data-xdeck-audio', ''); });

  // A rendition counts as what it would be at 16:9, so a wide film in 1280x536 is 720p.
  const MIN_TIER = 700; // 720 and what rounding makes of it
  const trim = (text) => {
    if (typeof text !== 'string' || !text.includes('#EXT-X-STREAM-INF')) return text;
    const lines = text.split('\n'), tiers = new Map(); // line number -> tier
    lines.forEach((l, i) => {
      const m = l.startsWith('#EXT-X-STREAM-INF') && /RESOLUTION=(\d+)x(\d+)/.exec(l);
      if (m) tiers.set(i, Math.max(Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2]) * 9 / 16));
    });
    const least = Math.min(MIN_TIER, Math.max(...tiers.values())); // filmed in less: its best one
    return lines.filter((_, i) => !(tiers.get(i) < least || tiers.get(i - 1) < least)).join('\n');
  };
  const isPlaylist = (xhr) => /^https:\/\/video\.twimg\.com\/[^?]*\.m3u8/.test(xhr.responseURL || '');
  for (const prop of ['response', 'responseText']) {
    const d = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, prop);
    Object.defineProperty(XMLHttpRequest.prototype, prop, { ...d, get() { const v = d.get.call(this); return isPlaylist(this) ? trim(v) : v; } });
  }
}
try { contextBridge.executeInMainWorld({ func: tunePage }); } catch (err) { console.warn('XDeck page tuning is off:', err.message); }

// ---- Endless animations nobody can see ----
// X leaves looping shimmers running where they cannot be seen: on every avatar
// and photo below the fold that has not loaded yet, and in a "refreshing" bar
// that sits at opacity 0 on top of every timeline. Those alone kept each page
// redrawing at the full display rate around the clock. Such loops are paused
// while out of view or transparent, and run again the moment they show.
// Animations of the element itself and its ::before / ::after, not of its children.
const own = (el) => el.getAnimations({ subtree: true }).filter((a) => a.effect && a.effect.target === el);
const endless = (a) => a.effect.getTiming().iterations === Infinity;
const loopsOf = (el) => own(el).filter(endless);
const blinks = (a) => a.effect && endless(a) && a.effect.getKeyframes().some((k) => 'opacity' in k); // transparent for a moment only
const onScreenLoops = new Map(); // element -> is it inside (or near) the viewport
const veils = new Map();         // ancestor that was transparent once -> observer that tells when it changes again
// Resting is a mark that a style rule of ours reads (REST_CSS in renderer.js).
// Not Animation.pause(): after that the page's own CSS no longer controls it.
const REST = 'data-xdeck-rest';
function transparentAncestor(el) {
  for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
    if (getComputedStyle(p).opacity !== '0' || p.getAnimations().some(blinks)) continue;
    const fading = p.getAnimations().filter((a) => a.playState === 'running' && a.effect && !endless(a));
    if (!fading.length) return p;
    fading.forEach((a) => a.finished.then(() => recheckUnder(p), () => {})); // on its way in or out: look again after
  }
  return null;
}
function settleLoops(el) {
  if (!el.isConnected || !loopsOf(el).length) { el.removeAttribute(REST); loopWatcher.unobserve(el); onScreenLoops.delete(el); return; }
  const veil = onScreenLoops.get(el) ? transparentAncestor(el) : null;
  // The mark holds every animation of the element, so not while one of them has
  // an end to reach (a fade-in); 'animationend' brings us back here.
  const ending = own(el).some((a) => !endless(a) && a.playState !== 'finished');
  el.toggleAttribute(REST, !ending && (!onScreenLoops.get(el) || !!veil));
  // Kept for as long as it holds a loop: a refresh bar fades in and out again and again.
  if (veil && !veils.has(veil)) {
    const mo = new MutationObserver(() => recheckUnder(veil));
    mo.observe(veil, { attributes: true });
    veils.set(veil, mo);
  }
}
const toRecheck = new Set();
function recheckUnder(node) {
  toRecheck.add(node);
  if (toRecheck.size > 1) return;
  // One frame later, so a fade-in that just started counts as visible.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const roots = [...toRecheck];
    toRecheck.clear();
    [...onScreenLoops.keys()].filter((el) => !el.isConnected || roots.some((r) => r.contains(el))).forEach(settleLoops);
    for (const [v, mo] of veils) if (!v.isConnected || ![...onScreenLoops.keys()].some((el) => v.contains(el))) { mo.disconnect(); veils.delete(v); }
  }));
}
const loopWatcher = new IntersectionObserver((entries) => entries.forEach((e) => {
  onScreenLoops.set(e.target, e.isIntersecting);
  settleLoops(e.target);
}), { rootMargin: '200px' });
document.addEventListener('animationstart', (e) => {
  if (!(e.target instanceof Element) || e.target.ownerSVGElement) return; // parts of an SVG have no box to watch
  if (!loopsOf(e.target).length) { e.target.removeAttribute(REST); return; } // now plays something that ends
  if (onScreenLoops.has(e.target)) settleLoops(e.target); else loopWatcher.observe(e.target);
}, true);
document.addEventListener('animationend', (e) => { if (onScreenLoops.has(e.target)) settleLoops(e.target); }, true);
const holdsLoop = (node) => { for (const el of onScreenLoops.keys()) if (node.contains(el)) return true; return false; };
['transitionrun', 'transitionend', 'transitioncancel'].forEach((t) => document.addEventListener(t, (e) => { if (e.propertyName === 'opacity' && onScreenLoops.size && holdsLoop(e.target)) recheckUnder(e.target); }, true));
