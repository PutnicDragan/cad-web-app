(function (CAD) {
  'use strict';

  const TOOLTIPS = {
    tool: {
      select: { title: 'Select', key: 'V', description: 'Select and move entities.', usage: 'Click an entity to select, drag to move. Click empty space to deselect.' },
      pan: { title: 'Pan', key: 'H', description: 'Move the view around the canvas.', usage: 'Drag with the Pan tool, or hold middle mouse / Alt anytime.' },
      line: { title: 'Line', key: 'L', description: 'Draw a straight line.', usage: 'Drag from start point to end point. Or type LINE in the console.' },
      rect: { title: 'Rectangle', key: 'R', description: 'Draw a rectangle.', usage: 'Drag between opposite corners. Or type RECTANGLE in the console.' },
      circle: { title: 'Circle', key: 'C', description: 'Draw a circle.', usage: 'Press at the center and drag out to set the radius.' },
      arc: { title: 'Arc', key: 'A', description: 'Draw an arc through three points.', usage: 'Click start, end, then a point on the arc.' },
      polyline: { title: 'Polyline', key: 'P', description: 'Draw connected line segments.', usage: 'Click each point. Enter or double-click finishes, Esc cancels.' },
      dimension: { title: 'Dimension', key: 'D', description: 'Add associative linear or radial dimensions.', usage: 'Click a line for length, a circle/arc for radius, or pick two points.' },
    },
    id: {
      'undo-btn': { title: 'Undo', key: 'Ctrl+Z', description: 'Revert the last change.', usage: 'Past changes are also listed in the History panel.' },
      'redo-btn': { title: 'Redo', key: 'Ctrl+Shift+Z', description: 'Reapply an undone change.' },
      'zoom-in': { title: 'Zoom In', description: 'Increase zoom.', usage: 'You can also scroll the mouse wheel.' },
      'zoom-out': { title: 'Zoom Out', description: 'Decrease zoom.' },
      'zoom-fit': { title: 'Zoom Fit', description: 'Fit all entities in the view.' },
      'copy-btn': { title: 'Copy', key: 'Ctrl+C', description: 'Copy the selection to the clipboard.' },
      'paste-btn': { title: 'Paste', key: 'Ctrl+V', description: 'Paste a copy offset by one grid step.' },
      'duplicate-btn': { title: 'Duplicate', key: 'Ctrl+D', description: 'Copy and paste in one step.' },
      'delete-selected-btn': { title: 'Delete', key: 'Del', description: 'Delete the selected entity.' },
      'rotate-btn': { title: 'Rotate', description: 'Rotate the selection around its center.', usage: 'Set the angle in degrees first.' },
      'scale-btn': { title: 'Scale', description: 'Scale the selection around its center.', usage: 'Set the factor first (2 = double size).' },
      'con-horizontal': { title: 'Horizontal Constraint', description: 'Force the selected line to be horizontal.' },
      'con-vertical': { title: 'Vertical Constraint', description: 'Force the selected line to be vertical.' },
      'con-coincident': { title: 'Coincident Constraint', description: 'Join two key points together.', usage: 'Pick mode: click two points.' },
      'con-parallel': { title: 'Parallel Constraint', description: 'Make the second line parallel to the first.', usage: 'Pick mode: click two lines.' },
      'con-perpendicular': { title: 'Perpendicular Constraint', description: 'Make the second line perpendicular to the first.', usage: 'Pick mode: click two lines.' },
      'con-fixed': { title: 'Fixed Constraint', description: 'Lock the selected entity against modifications.' },
      'toggle-grid': { title: 'Grid Display', description: 'Show or hide the grid.' },
      'toggle-snap': { title: 'Grid Snap', description: 'Snap positions to the sub-grid.' },
      'toggle-points': { title: 'Point Snap', description: 'Snap to entity key points.' },
      'toggle-lines': { title: 'Line Snap', description: 'Snap to lines and edges by proximity.' },
    },
  };

  let tooltipEl = null;
  let showTimer = null;
  let currentTarget = null;

  function entryFor(el) {
    if (el.dataset.tool && TOOLTIPS.tool[el.dataset.tool]) return TOOLTIPS.tool[el.dataset.tool];
    if (el.id && TOOLTIPS.id[el.id]) return TOOLTIPS.id[el.id];
    if (el.title) return { title: el.title, description: el.title };
    return null;
  }

  function hide() {
    clearTimeout(showTimer);
    if (tooltipEl) tooltipEl.style.display = 'none';
    currentTarget = null;
  }

  /** @param {HTMLElement} el */
  function show(el) {
    const entry = entryFor(el);
    if (!entry) return;
    currentTarget = el;
    tooltipEl.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'tooltip-title';
    const titleText = document.createElement('span');
    titleText.textContent = entry.title;
    title.appendChild(titleText);
    if (entry.key) {
      const kbd = document.createElement('kbd');
      kbd.textContent = entry.key;
      title.appendChild(kbd);
    }
    tooltipEl.appendChild(title);

    if (entry.description) {
      const desc = document.createElement('div');
      desc.className = 'tooltip-desc';
      desc.textContent = entry.description;
      tooltipEl.appendChild(desc);
    }
    if (entry.usage) {
      const usage = document.createElement('div');
      usage.className = 'tooltip-usage';
      usage.textContent = `Usage: ${entry.usage}`;
      tooltipEl.appendChild(usage);
    }

    tooltipEl.style.display = 'block';
    const rect = el.getBoundingClientRect();
    const tipRect = tooltipEl.getBoundingClientRect();
    let x = rect.left + rect.width / 2 - tipRect.width / 2;
    x = Math.max(8, Math.min(x, window.innerWidth - tipRect.width - 8));
    let y = rect.bottom + 8;
    if (y + tipRect.height > window.innerHeight - 8) y = rect.top - tipRect.height - 8;
    tooltipEl.style.left = `${x}px`;
    tooltipEl.style.top = `${y}px`;
  }

  CAD.Tooltips = {
    init() {
      tooltipEl = document.createElement('div');
      tooltipEl.className = 'tooltip';
      tooltipEl.style.display = 'none';
      document.body.appendChild(tooltipEl);

      document.querySelectorAll('.ribbon-btn, .status-toggle').forEach((el) => {
        const htmlEl = /** @type {HTMLElement} */ (el);
        if (htmlEl.title) htmlEl.removeAttribute('title');
      });

      document.addEventListener('mouseover', (e) => {
        const target = /** @type {HTMLElement} */ (e.target);
        const el = /** @type {HTMLElement | null} */ (target.closest('.ribbon-btn, .status-toggle'));
        if (!el || el === currentTarget) return;
        hide();
        showTimer = setTimeout(() => show(el), 250);
      });
      document.addEventListener('mouseout', (e) => {
        const target = /** @type {HTMLElement} */ (e.target);
        if (target.closest('.ribbon-btn, .status-toggle')) hide();
      });
      document.addEventListener('mousedown', hide);
      window.addEventListener('blur', hide);
    },
  };
})(window.CAD = window.CAD || {});
