// Injected into every column's page. Intercepts clicks on tweet photos and
// asks the host (deck) page to show them in a window-wide lightbox instead of
// X's own lightbox, which is confined to the column width.
const { ipcRenderer } = require('electron');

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
