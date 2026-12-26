(function (CAD) {
  'use strict';

  function initToolbar() {
    document.querySelectorAll('.tool-btn[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => CAD.Tools.set(btn.dataset.tool));
    });
    CAD.Tools.events.on('changed', ({ name }) => {
      document.querySelectorAll('.tool-btn[data-tool]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tool === name);
      });
    });

    document.getElementById('undo-btn').addEventListener('click', () => CAD.History.undo());
    document.getElementById('redo-btn').addEventListener('click', () => CAD.History.redo());
    const syncHistoryButtons = () => {
      document.getElementById('undo-btn').disabled = !CAD.History.canUndo();
      document.getElementById('redo-btn').disabled = !CAD.History.canRedo();
    };
    CAD.History.events.on('changed', syncHistoryButtons);
    syncHistoryButtons();

    document.getElementById('zoom-in').addEventListener('click', () => CAD.View.zoomBy(1.2));
    document.getElementById('zoom-out').addEventListener('click', () => CAD.View.zoomBy(1 / 1.2));
    document.getElementById('zoom-fit').addEventListener('click', () => CAD.View.zoomToFit());
    const syncZoomLabel = () => {
      document.getElementById('zoom-label').textContent = `${Math.round(CAD.View.camera.zoom * 100)}%`;
    };
    CAD.View.events.on('camera:changed', syncZoomLabel);
    syncZoomLabel();
  }

  let pendingTx = null;

  function beginEdit() {
    if (!pendingTx) pendingTx = CAD.History.begin('style');
  }

  function endEdit() {
    if (pendingTx) {
      pendingTx.commit();
      pendingTx = null;
    }
  }

  function applyStyleToSelection(patch) {
    const id = CAD.Selection.id;
    if (id === null || !CAD.App.world.has(id)) return;
    CAD.App.world.updateComponent(id, 'style', (style) => Object.assign(style, patch));
  }

  function initProperties() {
    const strokeColorInput = document.getElementById('stroke-color');
    const fillColorInput = document.getElementById('fill-color');
    const strokeWidthInput = document.getElementById('stroke-width');
    const strokeWidthValue = document.getElementById('stroke-width-value');

    strokeColorInput.addEventListener('input', () => {
      beginEdit();
      const patch = { strokeColor: strokeColorInput.value };
      CAD.DraftStyle.set(patch);
      applyStyleToSelection(patch);
    });
    strokeColorInput.addEventListener('change', endEdit);

    fillColorInput.addEventListener('input', () => {
      beginEdit();
      const patch = { fillColor: fillColorInput.value === '#000000' ? null : fillColorInput.value };
      CAD.DraftStyle.set(patch);
      applyStyleToSelection(patch);
    });
    fillColorInput.addEventListener('change', endEdit);

    document.getElementById('clear-fill').addEventListener('click', () => {
      beginEdit();
      CAD.DraftStyle.set({ fillColor: null });
      fillColorInput.value = '#000000';
      applyStyleToSelection({ fillColor: null });
      endEdit();
    });

    strokeWidthInput.addEventListener('input', () => {
      beginEdit();
      const patch = { strokeWidth: parseInt(strokeWidthInput.value) };
      CAD.DraftStyle.set(patch);
      strokeWidthValue.textContent = `${strokeWidthInput.value}px`;
      applyStyleToSelection(patch);
    });
    strokeWidthInput.addEventListener('change', endEdit);
  }

  function initUnits() {
    const systemSelect = document.getElementById('unit-system');
    const unitSelect = document.getElementById('unit-value');

    const sync = () => {
      systemSelect.value = CAD.Units.system;
      const sys = CAD.Units.SYSTEMS[CAD.Units.system];
      unitSelect.innerHTML = Object.entries(sys.units)
        .map(([key, u]) => `<option value="${key}">${u.label || 'units'}</option>`)
        .join('');
      unitSelect.value = CAD.Units.unit;
    };

    systemSelect.addEventListener('change', () => CAD.Units.setSystem(systemSelect.value));
    unitSelect.addEventListener('change', () => CAD.Units.setUnit(unitSelect.value));
    CAD.Units.events.on('changed', sync);
    sync();
  }

  function initSelectionPanel() {
    const info = document.getElementById('selection-info');
    const deleteBtn = document.getElementById('delete-btn');
    deleteBtn.addEventListener('click', () => CAD.Editing.deleteSelected());

    const labels = { line: 'Line', rect: 'Rectangle', circle: 'Circle', polyline: 'Polyline' };

    const sync = () => {
      const components = CAD.Selection.get();
      deleteBtn.disabled = !components;
      if (!components) {
        info.innerHTML = '<p class="muted">Nothing selected</p>';
        return;
      }
      const g = components.geometry;
      const style = components.style || {};
      let details = '';
      if (g.kind === 'line') details = `Length: ${CAD.Units.formatLength(Math.hypot(g.x2 - g.x1, g.y2 - g.y1))}`;
      else if (g.kind === 'rect') details = `${CAD.Units.formatLength(g.width)} × ${CAD.Units.formatLength(g.height)}`;
      else if (g.kind === 'circle') details = `R: ${CAD.Units.formatLength(g.radius)}`;
      else if (g.kind === 'polyline') details = `${g.points.length} points`;
      info.innerHTML = `
        <div class="sel-item"><span>Type</span><strong>${labels[g.kind]}</strong></div>
        <div class="sel-item"><span>Size</span><strong>${details}</strong></div>
        <div class="sel-item"><span>Stroke</span><strong>${style.strokeColor || ''}</strong></div>
      `;
    };

    CAD.Selection.events.on('changed', sync);
    CAD.App.world.events.on('entity:changed', sync);
    CAD.App.world.events.on('world:replaced', sync);
    CAD.Units.events.on('changed', sync);
    sync();
  }

  function initProject() {
    document.getElementById('save-btn').addEventListener('click', () => CAD.Persistence.saveLocal());
    document.getElementById('load-btn').addEventListener('click', () => {
      if (!CAD.Persistence.loadLocal()) CAD.StatusBar.flash('No saved project');
    });
    document.getElementById('export-json-btn').addEventListener('click', () => CAD.Persistence.exportJSON());
    document.getElementById('export-png-btn').addEventListener('click', () => CAD.Persistence.exportPNG());
    document.getElementById('import-json-btn').addEventListener('click', () => {
      document.getElementById('import-file').click();
    });
    document.getElementById('import-file').addEventListener('change', (e) => {
      if (e.target.files[0]) CAD.Persistence.importJSON(e.target.files[0]);
      e.target.value = '';
    });
  }

  CAD.Panels = {
    init() {
      initToolbar();
      initProperties();
      initUnits();
      initSelectionPanel();
      initProject();
    },
  };
})(window.CAD = window.CAD || {});
