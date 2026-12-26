(function (CAD) {
  'use strict';

  function initToolbar() {
    document.querySelectorAll('.ribbon-btn[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => CAD.Tools.set(/** @type {HTMLElement} */ (btn).dataset.tool));
    });
    CAD.Tools.events.on('changed', ({ name }) => {
      document.querySelectorAll('.ribbon-btn[data-tool]').forEach((btn) => {
        btn.classList.toggle('active', /** @type {HTMLElement} */ (btn).dataset.tool === name);
      });
    });

    document.querySelectorAll('.ribbon-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const page = /** @type {HTMLElement} */ (tab).dataset.tab;
        document.querySelectorAll('.ribbon-tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.ribbon-page').forEach((p) => {
          p.classList.toggle('active', /** @type {HTMLElement} */ (p).dataset.page === page);
        });
      });
    });

    document.getElementById('copy-btn').addEventListener('click', () => CAD.Editing.copy());
    document.getElementById('paste-btn').addEventListener('click', () => CAD.Editing.paste());
    document.getElementById('duplicate-btn').addEventListener('click', () => CAD.Editing.duplicate());
    document.getElementById('delete-selected-btn').addEventListener('click', () => CAD.Editing.deleteSelected());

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

  function selectedGeometryId() {
    const components = CAD.Selection.get();
    return components && components.geometry ? CAD.Selection.id : null;
  }

  function initModify() {
    document.getElementById('rotate-btn').addEventListener('click', () => {
      const id = selectedGeometryId();
      if (id === null) {
        CAD.StatusBar.flash('Select an entity');
        return;
      }
      const angle = parseFloat(document.getElementById('rotate-angle').value) * (Math.PI / 180);
      CAD.History.run('rotate', () => {
        const g = CAD.App.world.getComponent(id, 'geometry');
        const b = CAD.Geo.bounds(g);
        const rotated = CAD.Geo.rotate(g, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, angle);
        CAD.App.world.setComponent(id, 'geometry', rotated);
      });
    });

    document.getElementById('scale-btn').addEventListener('click', () => {
      const id = selectedGeometryId();
      if (id === null) {
        CAD.StatusBar.flash('Select an entity');
        return;
      }
      const factor = parseFloat(document.getElementById('scale-factor').value);
      if (!(factor > 0)) {
        CAD.StatusBar.flash('Invalid scale factor');
        return;
      }
      CAD.History.run('scale', () => {
        const g = CAD.App.world.getComponent(id, 'geometry');
        const b = CAD.Geo.bounds(g);
        const scaled = CAD.Geo.scale(g, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, factor);
        CAD.App.world.setComponent(id, 'geometry', scaled);
      });
    });
  }

  function initConstraints() {
    const simple = (type, needsLine) => {
      document.getElementById(`con-${type}`).addEventListener('click', () => {
        const id = selectedGeometryId();
        if (id === null) {
          CAD.StatusBar.flash('Select an entity');
          return;
        }
        if (needsLine && CAD.App.world.getComponent(id, 'geometry').kind !== 'line') {
          CAD.StatusBar.flash('Select a line');
          return;
        }
        CAD.History.run(type + ' constraint', () => CAD.Constraints.add(type, [{ id }]));
      });
    };
    simple('horizontal', true);
    simple('vertical', true);
    simple('fixed', false);

    document.getElementById('con-coincident').addEventListener('click', () => CAD.ConstraintTool.pick('coincident'));
    document.getElementById('con-parallel').addEventListener('click', () => CAD.ConstraintTool.pick('parallel'));
    document.getElementById('con-perpendicular').addEventListener('click', () => CAD.ConstraintTool.pick('perpendicular'));

    const list = document.getElementById('constraint-list');
    const sync = () => {
      list.innerHTML = '';
      for (const { id, data } of CAD.Constraints.list()) {
        const row = document.createElement('div');
        row.className = 'constraint-item';
        const refs = data.refs.map((r) => `#${r.id}${r.point ? '.' + r.point : ''}`).join(' ↔ ');
        const label = document.createElement('span');
        label.textContent = `${data.type} ${refs}`;
        const remove = document.createElement('button');
        remove.textContent = '✕';
        remove.title = 'Remove constraint';
        remove.addEventListener('click', () => CAD.History.run('remove constraint', () => CAD.Constraints.remove(id)));
        row.appendChild(label);
        row.appendChild(remove);
        list.appendChild(row);
      }
    };
    for (const event of ['entity:added', 'entity:removed', 'world:replaced']) {
      CAD.App.world.events.on(event, sync);
    }
    sync();
  }

  function initSelectionPanel() {
    const info = document.getElementById('selection-info');
    const deleteBtn = document.getElementById('delete-btn');
    deleteBtn.addEventListener('click', () => CAD.Editing.deleteSelected());

    info.addEventListener('click', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      if (target.id !== 'dim-apply') return;
      const id = CAD.Selection.id;
      if (id === null) return;
      const value = parseFloat(document.getElementById('dim-value').value);
      CAD.History.run('drive dimension', () => {
        const dim = CAD.App.world.getComponent(id, 'dimension');
        if (dim && !CAD.Dimensions.applyValue(dim, value)) CAD.StatusBar.flash('Cannot drive this dimension');
      });
    });

    const labels = { line: 'Line', rect: 'Rectangle', circle: 'Circle', arc: 'Arc', polyline: 'Polyline' };

    const sync = () => {
      const components = CAD.Selection.get();
      deleteBtn.disabled = !components;
      if (!components) {
        info.innerHTML = '<p class="muted">Nothing selected</p>';
        return;
      }
      if (components.dimension) {
        const dim = components.dimension;
        const value = CAD.Dimensions.value(dim);
        const typeLabel = dim.kind === 'linear' ? 'Linear dimension' : 'Radial dimension';
        const drive = CAD.Dimensions.canDrive(dim)
          ? `<div class="property-row"><input type="number" id="dim-value" step="any" value="${value != null ? value.toFixed(2) : ''}"><button class="panel-btn" id="dim-apply">Apply</button></div>`
          : '<p class="muted">Driven by geometry</p>';
        info.innerHTML = `
          <div class="sel-item"><span>Type</span><strong>${typeLabel}</strong></div>
          <div class="sel-item"><span>Value</span><strong>${value != null ? CAD.Units.formatLength(value) : 'Broken reference'}</strong></div>
          ${drive}
        `;
        return;
      }
      const g = components.geometry;
      const style = components.style || {};
      let details = '';
      if (g.kind === 'line') details = `Length: ${CAD.Units.formatLength(Math.hypot(g.x2 - g.x1, g.y2 - g.y1))}`;
      else if (g.kind === 'rect') details = `${CAD.Units.formatLength(g.width)} × ${CAD.Units.formatLength(g.height)}`;
      else if (g.kind === 'circle') details = `R: ${CAD.Units.formatLength(g.radius)}`;
      else if (g.kind === 'arc') details = `R: ${CAD.Units.formatLength(g.radius)}`;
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
      const input = /** @type {HTMLInputElement} */ (e.target);
      if (input.files[0]) CAD.Persistence.importJSON(input.files[0]);
      input.value = '';
    });
  }

  function initGrid() {
    const sub = document.getElementById('grid-sub');
    const main = document.getElementById('grid-main');
    const snapTarget = document.getElementById('grid-snap-target');
    const sync = () => {
      sub.value = parseFloat(CAD.Grid.toDisplay(CAD.Grid.config().sub).toFixed(3));
      main.value = parseFloat(CAD.Grid.toDisplay(CAD.Grid.config().main).toFixed(3));
      document.getElementById('grid-unit').textContent = CAD.Grid.unitLabel();
      document.getElementById('grid-unit-main').textContent = CAD.Grid.unitLabel();
      snapTarget.value = CAD.Grid.snapTarget;
    };
    sub.addEventListener('change', () => {
      const v = parseFloat(sub.value);
      if (v > 0) CAD.Grid.setSub(CAD.Grid.fromDisplay(v));
      sync();
    });
    main.addEventListener('change', () => {
      const v = parseFloat(main.value);
      if (v > 0) CAD.Grid.setMain(CAD.Grid.fromDisplay(v));
      sync();
    });
    snapTarget.addEventListener('change', () => CAD.Grid.setSnapTarget(snapTarget.value));
    CAD.Grid.events.on('changed', sync);
    CAD.Units.events.on('changed', sync);
    sync();
  }

  function initLayers() {
    const list = document.getElementById('layer-list');
    const sync = () => {
      list.innerHTML = '';
      for (const layer of CAD.Layers.layers) {
        const row = document.createElement('div');
        row.className = 'layer-row' + (layer.id === CAD.Layers.currentId ? ' current' : '');
        const vis = document.createElement('input');
        vis.type = 'checkbox';
        vis.checked = layer.visible;
        vis.title = 'Toggle visibility';
        vis.addEventListener('change', () => CAD.Layers.setVisible(layer.id, vis.checked));
        const name = document.createElement('span');
        name.className = 'layer-name';
        name.textContent = layer.name;
        row.addEventListener('click', (e) => {
          if (e.target === vis) return;
          CAD.Layers.setCurrent(layer.id);
        });
        const del = document.createElement('button');
        del.textContent = '✕';
        del.className = 'layer-del';
        del.title = 'Delete layer (entities move to first layer)';
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          CAD.Layers.remove(layer.id);
        });
        row.appendChild(vis);
        row.appendChild(name);
        row.appendChild(del);
        list.appendChild(row);
      }
    };
    document.getElementById('add-layer-btn').addEventListener('click', () => CAD.Layers.add());
    CAD.Layers.events.on('changed', sync);
    sync();
  }

  function initHistory() {
    const list = document.getElementById('history-list');
    const sync = () => {
      list.innerHTML = '';
      const { past, future } = CAD.History.list();
      for (const entry of past) {
        const row = document.createElement('div');
        row.className = 'history-item';
        row.title = 'Jump back to before this change';
        const label = document.createElement('span');
        label.textContent = entry.label;
        const time = document.createElement('span');
        time.className = 'history-time';
        time.textContent = new Date(entry.time).toLocaleTimeString();
        row.appendChild(label);
        row.appendChild(time);
        row.addEventListener('click', () => CAD.History.goTo(entry.id));
        list.appendChild(row);
      }
      const current = document.createElement('div');
      current.className = 'history-item current';
      current.textContent = 'Current state';
      list.appendChild(current);
      for (const entry of future) {
        const row = document.createElement('div');
        row.className = 'history-item undone';
        row.textContent = `${entry.label} (undone)`;
        list.appendChild(row);
      }
    };
    CAD.History.events.on('changed', sync);
    sync();
  }

  CAD.Panels = {
    init() {
      initToolbar();
      initProperties();
      initUnits();
      initGrid();
      initModify();
      initConstraints();
      initSelectionPanel();
      initLayers();
      initHistory();
      initProject();
    },
  };
})(window.CAD = window.CAD || {});
