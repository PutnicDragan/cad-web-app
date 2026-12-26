(function (CAD) {
  'use strict';

  const STORAGE_KEY = 'cad-studio-project';

  function serializeProject() {
    return {
      app: 'cad-studio',
      version: CAD.App.version,
      units: { system: CAD.Units.system, unit: CAD.Units.unit },
      layers: CAD.Layers.serialize(),
      world: CAD.App.world.serialize(),
    };
  }

  function applyProject(data) {
    if (!data || !data.world || !Array.isArray(data.world.entities)) {
      throw new Error('Invalid project file');
    }
    if (data.layers) CAD.Layers.deserialize(data.layers);
    CAD.App.world.deserialize(data.world);
    if (data.units) CAD.Units.apply(data.units);
  }

  function downloadFile(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  CAD.Persistence = {
    init(world) {
      for (const event of ['entity:added', 'entity:removed', 'entity:changed', 'world:replaced']) {
        world.events.on(event, () => this.saveLocal(true));
      }
      CAD.Units.events.on('changed', () => this.saveLocal(true));
    },

    saveLocal(quiet) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeProject()));
        if (!quiet) CAD.StatusBar.flash('Saved locally');
      } catch (err) {
        if (!quiet) CAD.StatusBar.flash('Save failed');
      }
    },

    loadLocal(silent) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        applyProject(JSON.parse(raw));
        if (!silent) CAD.StatusBar.flash('Project loaded');
        return true;
      } catch (err) {
        return false;
      }
    },

    exportJSON() {
      const data = JSON.stringify(serializeProject(), null, 2);
      downloadFile(new Blob([data], { type: 'application/json' }), 'cad-project.json');
      CAD.StatusBar.flash('JSON exported');
    },

    importJSON(file) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          applyProject(JSON.parse(/** @type {string} */ (reader.result)));
          CAD.StatusBar.flash('Project imported');
        } catch (err) {
          CAD.StatusBar.flash('Import failed');
        }
      };
      reader.readAsText(file);
    },

    exportPNG() {
      CAD.Render.render(false);
      CAD.View.canvas.toBlob((blob) => {
        downloadFile(blob, 'cad-studio.png');
        CAD.View.requestRender();
        CAD.StatusBar.flash('PNG exported');
      }, 'image/png');
    },
  };
})(window.CAD = window.CAD || {});
