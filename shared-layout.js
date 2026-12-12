(function (root) {
  const DEFAULT_VISIBLE_COLUMNS = 3;
  const MIN_FITTED_COLUMN_WIDTH = 120;
  const ZOOM_BASE_COLUMN_WIDTH = 380;
  const MIN_PAGE_WIDTH = 290;
  // Electron's accepted zoom-factor range.
  const MIN_ZOOM_FACTOR = 0.25;
  const MAX_ZOOM_FACTOR = 5;

  function computeFittedColumnWidth(availableWidth, visibleColumns, minWidth) {
    const cols = Number.isFinite(visibleColumns) && visibleColumns > 0
      ? Math.floor(visibleColumns)
      : DEFAULT_VISIBLE_COLUMNS;
    const floor = Number.isFinite(minWidth) && minWidth > 0
      ? Math.floor(minWidth)
      : MIN_FITTED_COLUMN_WIDTH;
    const width = Number.isFinite(availableWidth) && availableWidth > 0
      ? Math.floor(availableWidth / cols)
      : 0;
    return Math.max(floor, width);
  }

  // Column zoom = the user's text size. It used to scale with column width,
  // so the same setting gave ~30% bigger text on a wide external monitor than
  // on a laptop screen. Now it is the same everywhere, except that a column is
  // never zoomed so far that X's page gets narrower than MIN_PAGE_WIDTH CSS px
  // (below ~290 its action bar starts to overlap); such a column shrinks the
  // text just enough to fit.
  function computeColumnZoom(columnWidth, textScale) {
    const scale = Number.isFinite(textScale) && textScale > 0 ? textScale : 1;
    const fit = Number.isFinite(columnWidth) && columnWidth > 0 ? columnWidth / MIN_PAGE_WIDTH : Infinity;
    return Math.min(MAX_ZOOM_FACTOR, Math.max(MIN_ZOOM_FACTOR, Math.min(scale, fit)));
  }

  // One-time carry-over of a v1 text scale (which was multiplied by
  // columnWidth/380): ~1.2 is the width factor of a 4-column window on a
  // 1920-wide monitor, where the old size looked right. Rounded to the 0.1 step.
  function migrateTextScale(oldScale) {
    const s = Number.isFinite(oldScale) && oldScale > 0 ? oldScale : 1;
    return Math.round(s * 1.2 * 10) / 10;
  }

  const api = {
    DEFAULT_VISIBLE_COLUMNS,
    MIN_FITTED_COLUMN_WIDTH,
    ZOOM_BASE_COLUMN_WIDTH,
    MIN_PAGE_WIDTH,
    computeFittedColumnWidth,
    computeColumnZoom,
    migrateTextScale,
  };

  root.XDeckLayout = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
