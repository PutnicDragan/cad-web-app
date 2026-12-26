// ── State ──
const APP_VERSION = '1.1.0';

const state = {
  tool: 'select',
  elements: [],
  selectedId: null,
  camera: { x: 0, y: 0, zoom: 1 },
  drawing: null,
  drawingBefore: null,
  polyline: null,
  units: { system: 'unitless', unit: 'unit' },
  draft: {
    strokeColor: '#e8e8e8',
    fillColor: null,
    strokeWidth: 2,
  },
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
};

let nextId = 1;

// ── Units ──
// Geometry is stored internally in millimeters. Unit settings only affect
// display formatting and grid snapping — switching units never rescales geometry.
const UNIT_SYSTEMS = {
  unitless: {
    defaultUnit: 'unit',
    gridStep: 10,
    units: { unit: { label: '', factor: 1, decimals: 0 } },
  },
  metric: {
    defaultUnit: 'mm',
    gridStep: 10,
    units: {
      mm: { label: 'mm', factor: 1, decimals: 1 },
      cm: { label: 'cm', factor: 10, decimals: 2 },
      m: { label: 'm', factor: 1000, decimals: 3 },
    },
  },
  imperial: {
    defaultUnit: 'in',
    gridStep: 25.4,
    units: {
      in: { label: 'in', factor: 25.4, decimals: 2 },
      ft: { label: 'ft', factor: 304.8, decimals: 3 },
    },
  },
};

const PREFS_KEY = 'cad-studio-preferences';

function currentGridStep() {
  return UNIT_SYSTEMS[state.units.system].gridStep;
}

function formatLength(mm) {
  const sys = UNIT_SYSTEMS[state.units.system];
  const u = sys.units[state.units.unit] || sys.units[sys.defaultUnit];
  const value = parseFloat((mm / u.factor).toFixed(u.decimals));
  return u.label ? `${value} ${u.label}` : `${value}`;
}

function savePreferences() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ units: state.units }));
  } catch (err) { /* storage unavailable */ }
}

function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return;
    const prefs = JSON.parse(raw);
    if (prefs.units && UNIT_SYSTEMS[prefs.units.system]) {
      state.units = { system: prefs.units.system, unit: prefs.units.unit };
    }
  } catch (err) { /* ignore corrupt prefs */ }
}

function applyUnits(units) {
  if (units && UNIT_SYSTEMS[units.system]) {
    state.units = { system: units.system, unit: units.unit };
    syncUnitsUI();
  }
}

// ── History ──
const history = { undo: [], redo: [] };
const MAX_HISTORY = 100;

function snapshot() {
  return JSON.stringify(state.elements);
}

function pushUndo(snap) {
  history.undo.push(snap !== undefined ? snap : snapshot());
  if (history.undo.length > MAX_HISTORY) history.undo.shift();
  history.redo.length = 0;
  updateHistoryButtons();
}

function undo() {
  if (!history.undo.length) return;
  history.redo.push(snapshot());
  state.elements = JSON.parse(history.undo.pop());
  state.selectedId = null;
  afterStructureChange();
}

function redo() {
  if (!history.redo.length) return;
  history.undo.push(snapshot());
  state.elements = JSON.parse(history.redo.pop());
  state.selectedId = null;
  afterStructureChange();
}

function updateHistoryButtons() {
  document.getElementById('undo-btn').disabled = history.undo.length === 0;
  document.getElementById('redo-btn').disabled = history.redo.length === 0;
}

// ── Clipboard ──
let clipboard = null;

function getSelected() {
  return state.elements.find((e) => e.id === state.selectedId) || null;
}

function copySelected() {
  const el = getSelected();
  if (el) clipboard = JSON.parse(JSON.stringify(el));
}

function pasteClipboard() {
  if (!clipboard) return;
  const copy = JSON.parse(JSON.stringify(clipboard));
  moveElement(copy, { ...copy }, currentGridStep(), currentGridStep());
  copy.id = nextId++;
  pushUndo();
  state.elements.push(copy);
  state.selectedId = copy.id;
  afterStructureChange();
}

function duplicateSelected() {
  const el = getSelected();
  if (!el) return;
  clipboard = JSON.parse(JSON.stringify(el));
  pasteClipboard();
}

function nudgeSelected(dx, dy) {
  const el = getSelected();
  if (!el) return;
  pushUndo();
  moveElement(el, { ...el }, dx, dy);
  render();
  updateSelectionPanel();
}

// ── Canvas setup ──
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('canvas-container');

function resizeCanvas() {
  const rect = container.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  render();
}
window.addEventListener('resize', resizeCanvas);

// ── Coordinate transforms ──
function screenToWorld(sx, sy) {
  return {
    x: (sx - canvas.width / 2) / state.camera.zoom - state.camera.x,
    y: (sy - canvas.height / 2) / state.camera.zoom - state.camera.y,
  };
}

function worldToScreen(wx, wy) {
  return {
    x: (wx + state.camera.x) * state.camera.zoom + canvas.width / 2,
    y: (wy + state.camera.y) * state.camera.zoom + canvas.height / 2,
  };
}

function snap(v) {
  const step = currentGridStep();
  return Math.round(v / step) * step;
}

// ── Rendering ──
function render(showGrid = true) {
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (showGrid) drawGrid();

  for (const el of state.elements) {
    drawElement(el, el.id === state.selectedId);
  }

  if (state.drawing) {
    drawElement(state.drawing, false, true);
    drawDimensionLabel();
  }

  if (state.polyline) drawPolylineDraft();
}

function drawGrid() {
  const step = currentGridStep();
  const gridSize = step * state.camera.zoom;
  if (gridSize < 4) return;

  const offsetX = ((-state.camera.x * state.camera.zoom + canvas.width / 2) % gridSize + gridSize) % gridSize;
  const offsetY = ((-state.camera.y * state.camera.zoom + canvas.height / 2) % gridSize + gridSize) % gridSize;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offsetX; x < canvas.width; x += gridSize) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
  }
  for (let y = offsetY; y < canvas.height; y += gridSize) {
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
  }
  ctx.stroke();

  const majorSize = step * 10 * state.camera.zoom;
  if (majorSize >= 20) {
    const majorOffsetX = ((-state.camera.x * state.camera.zoom + canvas.width / 2) % majorSize + majorSize) % majorSize;
    const majorOffsetY = ((-state.camera.y * state.camera.zoom + canvas.height / 2) % majorSize + majorSize) % majorSize;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    for (let x = majorOffsetX; x < canvas.width; x += majorSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
    }
    for (let y = majorOffsetY; y < canvas.height; y += majorSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();
  }
}

function drawElement(el, selected = false, isDraft = false) {
  ctx.save();
  ctx.strokeStyle = el.strokeColor;
  ctx.fillStyle = el.fillColor || 'transparent';
  ctx.lineWidth = el.strokeWidth * state.camera.zoom;
  ctx.globalAlpha = isDraft ? 0.6 : 1;

  if (selected) {
    ctx.shadowColor = '#3b82f6';
    ctx.shadowBlur = 8;
  }

  ctx.beginPath();
  switch (el.type) {
    case 'line': {
      const a = worldToScreen(el.x1, el.y1);
      const b = worldToScreen(el.x2, el.y2);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      break;
    }
    case 'rect': {
      const p = worldToScreen(el.x, el.y);
      const w = el.width * state.camera.zoom;
      const h = el.height * state.camera.zoom;
      ctx.rect(p.x, p.y, w, h);
      break;
    }
    case 'circle': {
      const c = worldToScreen(el.cx, el.cy);
      ctx.arc(c.x, c.y, el.radius * state.camera.zoom, 0, Math.PI * 2);
      break;
    }
    case 'polyline': {
      el.points.forEach((pt, i) => {
        const s = worldToScreen(pt.x, pt.y);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      break;
    }
  }

  if (el.fillColor && el.type !== 'line' && el.type !== 'polyline') ctx.fill();
  ctx.stroke();

  if (selected) {
    drawSelectionHandles(el);
  }
  ctx.restore();
}

function drawSelectionHandles(el) {
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#3b82f6';
  const points = getHandlePoints(el);
  for (const p of points) {
    const s = worldToScreen(p.x, p.y);
    ctx.beginPath();
    ctx.rect(s.x - 4, s.y - 4, 8, 8);
    ctx.fill();
  }
}

function getHandlePoints(el) {
  switch (el.type) {
    case 'line':
      return [{ x: el.x1, y: el.y1 }, { x: el.x2, y: el.y2 }];
    case 'rect':
      return [
        { x: el.x, y: el.y },
        { x: el.x + el.width, y: el.y },
        { x: el.x + el.width, y: el.y + el.height },
        { x: el.x, y: el.y + el.height },
      ];
    case 'circle':
      return [{ x: el.cx + el.radius, y: el.cy }];
    case 'polyline':
      return el.points;
    default:
      return [];
  }
}

function drawDimensionLabel() {
  const el = state.drawing;
  let text = '';
  if (el.type === 'line') text = formatLength(Math.hypot(el.x2 - el.x1, el.y2 - el.y1));
  else if (el.type === 'rect') text = `${formatLength(el.width)} × ${formatLength(el.height)}`;
  else if (el.type === 'circle') text = `R ${formatLength(el.radius)}`;
  if (!text) return;

  const x = state.mouse.x + 16;
  const y = state.mouse.y + 16;
  ctx.font = '12px Inter, sans-serif';
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = 'rgba(17, 24, 39, 0.9)';
  ctx.fillRect(x, y - 14, w, 20);
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y - 14, w, 20);
  ctx.fillStyle = '#f3f4f6';
  ctx.fillText(text, x + 6, y);
}

function drawPolylineDraft() {
  const pl = state.polyline;
  if (!pl.points.length) return;

  ctx.save();
  ctx.strokeStyle = state.draft.strokeColor;
  ctx.lineWidth = state.draft.strokeWidth * state.camera.zoom;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  const first = worldToScreen(pl.points[0].x, pl.points[0].y);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < pl.points.length; i++) {
    const p = worldToScreen(pl.points[i].x, pl.points[i].y);
    ctx.lineTo(p.x, p.y);
  }
  const m = worldToScreen(snap(state.mouse.worldX), snap(state.mouse.worldY));
  ctx.lineTo(m.x, m.y);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#3b82f6';
  for (const pt of pl.points) {
    const s = worldToScreen(pt.x, pt.y);
    ctx.beginPath();
    ctx.rect(s.x - 3, s.y - 3, 6, 6);
    ctx.fill();
  }
  ctx.restore();
}

function finishPolyline() {
  const pl = state.polyline;
  if (!pl) return;
  if (pl.points.length < 2) {
    pl.points = [];
    render();
    return;
  }
  pushUndo();
  state.elements.push({
    id: nextId++,
    type: 'polyline',
    points: pl.points.map((p) => ({ ...p })),
    strokeColor: state.draft.strokeColor,
    fillColor: null,
    strokeWidth: state.draft.strokeWidth,
  });
  pl.points = [];
  afterStructureChange();
}

// ── Hit testing ──
function hitTest(worldX, worldY) {
  const tolerance = 5 / state.camera.zoom;
  for (let i = state.elements.length - 1; i >= 0; i--) {
    const el = state.elements[i];
    if (isPointNearElement(el, worldX, worldY, tolerance)) {
      return el;
    }
  }
  return null;
}

function isPointNearElement(el, px, py, tol) {
  switch (el.type) {
    case 'line': {
      const d = distToSegment(px, py, el.x1, el.y1, el.x2, el.y2);
      return d <= tol + el.strokeWidth / 2;
    }
    case 'rect': {
      const inOuter = px >= el.x - tol && px <= el.x + el.width + tol && py >= el.y - tol && py <= el.y + el.height + tol;
      const inInner = px > el.x + tol && px < el.x + el.width - tol && py > el.y + tol && py < el.y + el.height - tol;
      if (el.fillColor) return inOuter;
      return inOuter && !inInner;
    }
    case 'circle': {
      const d = Math.hypot(px - el.cx, py - el.cy);
      if (el.fillColor) return d <= el.radius + tol;
      return Math.abs(d - el.radius) <= tol + el.strokeWidth / 2;
    }
    case 'polyline': {
      for (let i = 0; i < el.points.length - 1; i++) {
        const a = el.points[i];
        const b = el.points[i + 1];
        if (distToSegment(px, py, a.x, a.y, b.x, b.y) <= tol + el.strokeWidth / 2) return true;
      }
      return false;
    }
    default:
      return false;
  }
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// ── Mouse interaction ──
let isPanning = false;
let panStart = { x: 0, y: 0, camX: 0, camY: 0 };
let dragStart = null;

canvas.addEventListener('mousedown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const world = screenToWorld(sx, sy);

  if (state.tool === 'pan' || e.button === 1 || (e.button === 0 && e.altKey)) {
    isPanning = true;
    panStart = { x: sx, y: sy, camX: state.camera.x, camY: state.camera.y };
    canvas.style.cursor = 'grabbing';
    return;
  }

  if (state.tool === 'select') {
    const hit = hitTest(world.x, world.y);
    state.selectedId = hit ? hit.id : null;
    dragStart = hit ? { id: hit.id, startWorld: world, orig: { ...hit }, before: snapshot() } : null;
    updateSelectionPanel();
    render();
    return;
  }

  if (state.tool === 'polyline') {
    const x = snap(world.x);
    const y = snap(world.y);
    const pts = state.polyline.points;
    const last = pts[pts.length - 1];
    if (!last || last.x !== x || last.y !== y) pts.push({ x, y });
    hideHint();
    render();
    return;
  }

  const x = snap(world.x);
  const y = snap(world.y);
  state.drawingBefore = snapshot();
  state.drawing = createDraftElement(state.tool, x, y);
  hideHint();
});

canvas.addEventListener('dblclick', () => {
  if (state.tool === 'polyline') finishPolyline();
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const world = screenToWorld(sx, sy);

  state.mouse = { x: sx, y: sy, worldX: world.x, worldY: world.y };
  updateStatusBar();

  if (isPanning) {
    state.camera.x = panStart.camX - (sx - panStart.x) / state.camera.zoom;
    state.camera.y = panStart.camY - (sy - panStart.y) / state.camera.zoom;
    render();
    return;
  }

  if (dragStart) {
    const el = state.elements.find((el) => el.id === dragStart.id);
    if (el) {
      const dx = world.x - dragStart.startWorld.x;
      const dy = world.y - dragStart.startWorld.y;
      moveElement(el, dragStart.orig, dx, dy);
      render();
    }
    return;
  }

  if (state.polyline && state.tool === 'polyline') {
    render();
    return;
  }

  if (state.drawing) {
    updateDraftElement(state.drawing, snap(world.x), snap(world.y));
    render();
  }
});

canvas.addEventListener('mouseup', () => {
  if (isPanning) {
    isPanning = false;
    canvas.style.cursor = state.tool === 'pan' ? 'grab' : 'crosshair';
    return;
  }

  if (dragStart) {
    if (snapshot() !== dragStart.before) pushUndo(dragStart.before);
    dragStart = null;
    return;
  }

  if (state.drawing) {
    const el = state.drawing;
    state.drawing = null;
    if (isValidElement(el)) {
      el.id = nextId++;
      pushUndo(state.drawingBefore);
      state.elements.push(el);
      afterStructureChange();
    } else {
      render();
    }
    state.drawingBefore = null;
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  const zoomDelta = e.deltaY > 0 ? 0.9 : 1.1;
  const newZoom = Math.max(0.1, Math.min(5, state.camera.zoom * zoomDelta));

  const worldBefore = screenToWorld(sx, sy);
  state.camera.zoom = newZoom;
  const worldAfter = screenToWorld(sx, sy);
  state.camera.x += worldBefore.x - worldAfter.x;
  state.camera.y += worldBefore.y - worldAfter.y;

  updateZoomLabel();
  render();
}, { passive: false });

// ── Element factories ──
function createDraftElement(type, x, y) {
  const base = {
    type,
    strokeColor: state.draft.strokeColor,
    fillColor: state.draft.fillColor,
    strokeWidth: state.draft.strokeWidth,
  };
  switch (type) {
    case 'line':
      return { ...base, x1: x, y1: y, x2: x, y2: y };
    case 'rect':
      return { ...base, x, y, width: 0, height: 0 };
    case 'circle':
      return { ...base, cx: x, cy: y, radius: 0 };
    default:
      return base;
  }
}

function updateDraftElement(el, x, y) {
  switch (el.type) {
    case 'line':
      el.x2 = x;
      el.y2 = y;
      break;
    case 'rect': {
      const startX = el.x;
      const startY = el.y;
      el.x = Math.min(startX, x);
      el.y = Math.min(startY, y);
      el.width = Math.abs(x - startX);
      el.height = Math.abs(y - startY);
      break;
    }
    case 'circle': {
      el.radius = Math.hypot(x - el.cx, y - el.cy);
      break;
    }
  }
}

function isValidElement(el) {
  switch (el.type) {
    case 'line':
      return Math.hypot(el.x2 - el.x1, el.y2 - el.y1) > 1;
    case 'rect':
      return el.width > 1 && el.height > 1;
    case 'circle':
      return el.radius > 1;
    default:
      return false;
  }
}

function moveElement(el, orig, dx, dy) {
  switch (el.type) {
    case 'line':
      el.x1 = orig.x1 + dx;
      el.y1 = orig.y1 + dy;
      el.x2 = orig.x2 + dx;
      el.y2 = orig.y2 + dy;
      break;
    case 'rect':
      el.x = orig.x + dx;
      el.y = orig.y + dy;
      break;
    case 'circle':
      el.cx = orig.cx + dx;
      el.cy = orig.cy + dy;
      break;
    case 'polyline':
      el.points = orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      break;
  }
}

function afterStructureChange() {
  updateSelectionPanel();
  updateElementCount();
  updateHistoryButtons();
  saveLocal(true);
  render();
}

// ── UI wiring ──
const toolButtons = document.querySelectorAll('.tool-btn[data-tool]');
toolButtons.forEach((btn) => {
  btn.addEventListener('click', () => setTool(btn.dataset.tool));
});

function setTool(tool) {
  state.tool = tool;
  if (tool !== 'polyline' && state.polyline) state.polyline = null;
  if (tool === 'polyline' && !state.polyline) state.polyline = { points: [] };
  toolButtons.forEach((b) => b.classList.toggle('active', b.dataset.tool === tool));
  canvas.style.cursor = tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair';
  if (tool !== 'select') {
    state.selectedId = null;
    updateSelectionPanel();
  }
  render();
}

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const key = e.key.toLowerCase();

  if (e.ctrlKey || e.metaKey) {
    if (key === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    } else if (key === 'y') {
      e.preventDefault();
      redo();
    } else if (key === 'c') {
      copySelected();
    } else if (key === 'v') {
      e.preventDefault();
      pasteClipboard();
    } else if (key === 'd') {
      e.preventDefault();
      duplicateSelected();
    } else if (key === 's') {
      e.preventDefault();
      saveLocal();
    }
    return;
  }

  if (key === 'v') setTool('select');
  else if (key === 'h') setTool('pan');
  else if (key === 'l') setTool('line');
  else if (key === 'r') setTool('rect');
  else if (key === 'c') setTool('circle');
  else if (key === 'p') setTool('polyline');
  else if (key === 'enter') {
    if (state.tool === 'polyline') finishPolyline();
  }
  else if (key === 'delete' || key === 'backspace') deleteSelected();
  else if (key === 'arrowup') { e.preventDefault(); nudgeSelected(0, e.shiftKey ? -currentGridStep() : -1); }
  else if (key === 'arrowdown') { e.preventDefault(); nudgeSelected(0, e.shiftKey ? 1 : currentGridStep()); }
  else if (key === 'arrowleft') { e.preventDefault(); nudgeSelected(e.shiftKey ? -1 : -currentGridStep(), 0); }
  else if (key === 'arrowright') { e.preventDefault(); nudgeSelected(e.shiftKey ? 1 : currentGridStep(), 0); }
  else if (key === 'escape') {
    state.selectedId = null;
    state.drawing = null;
    if (state.polyline) state.polyline.points = [];
    updateSelectionPanel();
    render();
  }
});

// Properties panel
const strokeColorInput = document.getElementById('stroke-color');
const fillColorInput = document.getElementById('fill-color');
const strokeWidthInput = document.getElementById('stroke-width');
const strokeWidthValue = document.getElementById('stroke-width-value');
const clearFillBtn = document.getElementById('clear-fill');

let pendingPropertySnapshot = null;

function beginPropertyEdit() {
  if (pendingPropertySnapshot === null) pendingPropertySnapshot = snapshot();
}

function commitPropertyEdit() {
  if (pendingPropertySnapshot !== null) {
    if (pendingPropertySnapshot !== snapshot()) pushUndo(pendingPropertySnapshot);
    pendingPropertySnapshot = null;
  }
}

strokeColorInput.addEventListener('input', () => {
  beginPropertyEdit();
  state.draft.strokeColor = strokeColorInput.value;
  applyToSelected('strokeColor', strokeColorInput.value);
});
strokeColorInput.addEventListener('change', commitPropertyEdit);

fillColorInput.addEventListener('input', () => {
  beginPropertyEdit();
  state.draft.fillColor = fillColorInput.value === '#000000' ? null : fillColorInput.value;
  applyToSelected('fillColor', state.draft.fillColor);
});
fillColorInput.addEventListener('change', commitPropertyEdit);

clearFillBtn.addEventListener('click', () => {
  beginPropertyEdit();
  state.draft.fillColor = null;
  fillColorInput.value = '#000000';
  applyToSelected('fillColor', null);
  commitPropertyEdit();
});

strokeWidthInput.addEventListener('input', () => {
  beginPropertyEdit();
  state.draft.strokeWidth = parseInt(strokeWidthInput.value);
  strokeWidthValue.textContent = `${strokeWidthInput.value}px`;
  applyToSelected('strokeWidth', state.draft.strokeWidth);
});
strokeWidthInput.addEventListener('change', commitPropertyEdit);

function applyToSelected(prop, value) {
  const el = getSelected();
  if (el) {
    el[prop] = value;
    render();
    updateSelectionPanel();
  }
}

// Units panel
const unitSystemSelect = document.getElementById('unit-system');
const unitValueSelect = document.getElementById('unit-value');

function populateUnitSelect() {
  const sys = UNIT_SYSTEMS[state.units.system];
  unitValueSelect.innerHTML = Object.entries(sys.units)
    .map(([key, u]) => `<option value="${key}">${u.label || 'units'}</option>`)
    .join('');
  unitValueSelect.value = state.units.unit;
}

function syncUnitsUI() {
  unitSystemSelect.value = state.units.system;
  populateUnitSelect();
}

function onUnitsChanged() {
  savePreferences();
  populateUnitSelect();
  updateStatusBar();
  updateSelectionPanel();
  render();
}

unitSystemSelect.addEventListener('change', () => {
  state.units.system = unitSystemSelect.value;
  state.units.unit = UNIT_SYSTEMS[state.units.system].defaultUnit;
  onUnitsChanged();
});

unitValueSelect.addEventListener('change', () => {
  state.units.unit = unitValueSelect.value;
  onUnitsChanged();
});

// Zoom controls
document.getElementById('zoom-in').addEventListener('click', () => zoomBy(1.2));
document.getElementById('zoom-out').addEventListener('click', () => zoomBy(1 / 1.2));
document.getElementById('zoom-fit').addEventListener('click', zoomToFit);
document.getElementById('undo-btn').addEventListener('click', undo);
document.getElementById('redo-btn').addEventListener('click', redo);

function zoomBy(factor) {
  state.camera.zoom = Math.max(0.1, Math.min(5, state.camera.zoom * factor));
  updateZoomLabel();
  render();
}

function zoomToFit() {
  if (state.elements.length === 0) {
    state.camera = { x: 0, y: 0, zoom: 1 };
  } else {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const el of state.elements) {
      const pts = getElementBounds(el);
      minX = Math.min(minX, pts.minX);
      minY = Math.min(minY, pts.minY);
      maxX = Math.max(maxX, pts.maxX);
      maxY = Math.max(maxY, pts.maxY);
    }
    const padding = 50;
    const availW = canvas.width - padding * 2;
    const availH = canvas.height - padding * 2;
    const zoomX = availW / Math.max(1, maxX - minX);
    const zoomY = availH / Math.max(1, maxY - minY);
    state.camera.zoom = Math.min(zoomX, zoomY, 2);
    state.camera.x = -((minX + maxX) / 2);
    state.camera.y = -((minY + maxY) / 2);
  }
  updateZoomLabel();
  render();
}

function getElementBounds(el) {
  switch (el.type) {
    case 'line':
      return { minX: Math.min(el.x1, el.x2), minY: Math.min(el.y1, el.y2), maxX: Math.max(el.x1, el.x2), maxY: Math.max(el.y1, el.y2) };
    case 'rect':
      return { minX: el.x, minY: el.y, maxX: el.x + el.width, maxY: el.y + el.height };
    case 'circle':
      return { minX: el.cx - el.radius, minY: el.cy - el.radius, maxX: el.cx + el.radius, maxY: el.cy + el.radius };
    case 'polyline': {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of el.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      return { minX, minY, maxX, maxY };
    }
    default:
      return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
}

function updateZoomLabel() {
  document.getElementById('zoom-label').textContent = `${Math.round(state.camera.zoom * 100)}%`;
}

// Selection panel
const selectionInfo = document.getElementById('selection-info');
const deleteBtn = document.getElementById('delete-btn');

deleteBtn.addEventListener('click', deleteSelected);

function deleteSelected() {
  if (state.selectedId != null) {
    pushUndo();
    state.elements = state.elements.filter((e) => e.id !== state.selectedId);
    state.selectedId = null;
    afterStructureChange();
  }
}

function updateSelectionPanel() {
  const el = getSelected();
  deleteBtn.disabled = !el;
  if (!el) {
    selectionInfo.innerHTML = '<p class="muted">Nothing selected</p>';
    return;
  }
  const labels = { line: 'Line', rect: 'Rectangle', circle: 'Circle', polyline: 'Polyline' };
  let details = '';
  if (el.type === 'line') {
    details = `Length: ${formatLength(Math.hypot(el.x2 - el.x1, el.y2 - el.y1))}`;
  } else if (el.type === 'rect') {
    details = `${formatLength(el.width)} × ${formatLength(el.height)}`;
  } else if (el.type === 'circle') {
    details = `R: ${formatLength(el.radius)}`;
  } else if (el.type === 'polyline') {
    details = `${el.points.length} points`;
  }
  selectionInfo.innerHTML = `
    <div class="sel-item"><span>Type</span><strong>${labels[el.type]}</strong></div>
    <div class="sel-item"><span>Size</span><strong>${details}</strong></div>
    <div class="sel-item"><span>Stroke</span><strong>${el.strokeColor}</strong></div>
  `;
}

// Status bar
const statusCoords = document.getElementById('status-coords');
const statusCount = document.getElementById('status-count');
const canvasHint = document.getElementById('canvas-hint');

function updateStatusBar() {
  statusCoords.textContent = `X: ${formatLength(state.mouse.worldX)}, Y: ${formatLength(state.mouse.worldY)}`;
}

function updateElementCount() {
  const n = state.elements.length;
  statusCount.textContent = `${n} element${n !== 1 ? 's' : ''}`;
}

function hideHint() {
  canvasHint.classList.add('hidden');
}

// ── Project I/O ──
const STORAGE_KEY = 'cad-studio-project';
let statusFlashTimer = null;

function flashStatus(text) {
  const el = document.getElementById('status-flash');
  el.textContent = text;
  clearTimeout(statusFlashTimer);
  statusFlashTimer = setTimeout(() => { el.textContent = ''; }, 2500);
}

function saveLocal(quiet = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: APP_VERSION, units: state.units, elements: state.elements, nextId }));
    if (!quiet) flashStatus('Saved locally');
  } catch (err) {
    if (!quiet) flashStatus('Save failed');
  }
}

function loadLocal(silent = false) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.elements)) return false;
    if (!silent) pushUndo();
    state.elements = data.elements;
    nextId = data.nextId || state.elements.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    state.selectedId = null;
    applyUnits(data.units);
    afterStructureChange();
    if (!silent) flashStatus('Project loaded');
    return true;
  } catch (err) {
    return false;
  }
}

function downloadFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function exportJSON() {
  const data = JSON.stringify({ app: 'cad-studio', version: APP_VERSION, units: state.units, elements: state.elements, nextId }, null, 2);
  downloadFile(new Blob([data], { type: 'application/json' }), 'cad-project.json');
  flashStatus('JSON exported');
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || !Array.isArray(data.elements)) throw new Error('Invalid project file');
      pushUndo();
      state.elements = data.elements;
      nextId = data.nextId || state.elements.reduce((m, e) => Math.max(m, e.id), 0) + 1;
      state.selectedId = null;
      applyUnits(data.units);
      afterStructureChange();
      flashStatus('Project imported');
    } catch (err) {
      flashStatus('Import failed');
    }
  };
  reader.readAsText(file);
}

function exportPNG() {
  render(false);
  canvas.toBlob((blob) => {
    downloadFile(blob, 'cad-studio.png');
    render(true);
    flashStatus('PNG exported');
  }, 'image/png');
}

// ── Init ──
loadPreferences();
resizeCanvas();
setTool('select');
syncUnitsUI();
updateZoomLabel();
updateElementCount();
updateHistoryButtons();
document.getElementById('status-version').textContent = `v${APP_VERSION}`;
loadLocal(true);

document.getElementById('save-btn').addEventListener('click', () => saveLocal());
document.getElementById('load-btn').addEventListener('click', () => {
  if (!loadLocal()) flashStatus('No saved project');
});
document.getElementById('export-json-btn').addEventListener('click', exportJSON);
document.getElementById('export-png-btn').addEventListener('click', exportPNG);
document.getElementById('import-json-btn').addEventListener('click', () => {
  document.getElementById('import-file').click();
});
document.getElementById('import-file').addEventListener('change', (e) => {
  if (e.target.files[0]) importJSON(e.target.files[0]);
  e.target.value = '';
});
