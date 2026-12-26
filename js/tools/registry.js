(function (CAD) {
  'use strict';

  const tools = new Map();
  const events = new CAD.Emitter();
  let current = null;

  function getPos(e) {
    const rect = CAD.View.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    return { sx, sy, world: CAD.View.screenToWorld(sx, sy), event: e };
  }

  function activeTool() {
    return current ? tools.get(current) : null;
  }

  function set(name) {
    if (!tools.has(name)) return;
    const prev = activeTool();
    if (prev && prev.deactivate) prev.deactivate();
    current = name;
    const tool = tools.get(name);
    CAD.View.canvas.style.cursor = tool.cursor || 'crosshair';
    if (tool.activate) tool.activate();
    events.emit('changed', { name });
    CAD.View.requestRender();
  }

  function onKeyDown(e) {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    const tool = activeTool();
    if (tool && tool.onKeyDown && tool.onKeyDown(e)) return;

    const key = e.key.toLowerCase();

    if (e.ctrlKey || e.metaKey) {
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) CAD.History.redo(); else CAD.History.undo();
      } else if (key === 'y') {
        e.preventDefault();
        CAD.History.redo();
      } else if (key === 'c') {
        CAD.Editing.copy();
      } else if (key === 'v') {
        e.preventDefault();
        CAD.Editing.paste();
      } else if (key === 'd') {
        e.preventDefault();
        CAD.Editing.duplicate();
      } else if (key === 's') {
        e.preventDefault();
        CAD.Persistence.saveLocal();
      }
      return;
    }

    const toolKeys = { v: 'select', h: 'pan', l: 'line', r: 'rect', c: 'circle', p: 'polyline', a: 'arc', d: 'dimension' };
    if (toolKeys[key]) {
      set(toolKeys[key]);
      return;
    }

    if (key === 'delete' || key === 'backspace') {
      CAD.Editing.deleteSelected();
      return;
    }

    if (key === 'escape') {
      if (tool && tool.onEscape) tool.onEscape();
      CAD.Selection.select(null);
      return;
    }

    const step = CAD.Units.gridStep();
    if (key === 'arrowup') { e.preventDefault(); CAD.Editing.nudge(0, e.shiftKey ? -1 : -step); }
    else if (key === 'arrowdown') { e.preventDefault(); CAD.Editing.nudge(0, e.shiftKey ? 1 : step); }
    else if (key === 'arrowleft') { e.preventDefault(); CAD.Editing.nudge(e.shiftKey ? -1 : -step, 0); }
    else if (key === 'arrowright') { e.preventDefault(); CAD.Editing.nudge(e.shiftKey ? 1 : step, 0); }
  }

  CAD.Tools = {
    events,

    register(name, def) {
      tools.set(name, def);
    },

    set,

    init() {
      const canvas = CAD.View.canvas;

      canvas.addEventListener('mousedown', (e) => {
        const pos = getPos(e);
        document.getElementById('canvas-hint').classList.add('hidden');
        CAD.Snapping.update(pos.world.x, pos.world.y);
        if (e.button === 1 || (e.button === 0 && e.altKey)) {
          e.preventDefault();
          CAD.View.startPan(pos.sx, pos.sy);
          return;
        }
        const tool = activeTool();
        if (tool && tool.onMouseDown) tool.onMouseDown(pos);
      });

      canvas.addEventListener('mousemove', (e) => {
        const pos = getPos(e);
        CAD.View.mouse = { x: pos.sx, y: pos.sy, worldX: pos.world.x, worldY: pos.world.y };
        CAD.View.events.emit('mouse:moved');
        CAD.Snapping.update(pos.world.x, pos.world.y);
        CAD.View.requestRender();
        if (CAD.View.isPanning()) {
          CAD.View.updatePan(pos.sx, pos.sy);
          return;
        }
        const tool = activeTool();
        if (tool && tool.onMouseMove) tool.onMouseMove(pos);
      });

      canvas.addEventListener('mouseup', (e) => {
        const pos = getPos(e);
        if (CAD.View.isPanning()) {
          CAD.View.endPan();
          const tool = activeTool();
          canvas.style.cursor = tool && tool.cursor ? tool.cursor : 'crosshair';
          return;
        }
        const tool = activeTool();
        if (tool && tool.onMouseUp) tool.onMouseUp(pos);
      });

      canvas.addEventListener('dblclick', (e) => {
        const tool = activeTool();
        if (tool && tool.onDoubleClick) tool.onDoubleClick(getPos(e));
      });

      window.addEventListener('keydown', onKeyDown);
    },
  };
})(window.CAD = window.CAD || {});
