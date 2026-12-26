(function (CAD) {
  'use strict';

  let clipboard = null;

  function selectedGeometryId() {
    const id = CAD.Selection.id;
    if (id === null || !CAD.App.world.has(id)) return null;
    return id;
  }

  CAD.Editing = {
    copy() {
      const components = CAD.Selection.get();
      if (components) clipboard = JSON.parse(JSON.stringify(components));
    },

    paste() {
      if (!clipboard) return;
      CAD.History.run('paste', () => {
        const components = JSON.parse(JSON.stringify(clipboard));
        if (components.geometry) {
          const orig = JSON.parse(JSON.stringify(components.geometry));
          CAD.Geo.move(components.geometry, orig, CAD.Units.gridStep(), CAD.Units.gridStep());
        }
        const id = CAD.App.world.create(components);
        CAD.Selection.select(id);
      });
    },

    duplicate() {
      this.copy();
      this.paste();
    },

    deleteSelected() {
      const id = selectedGeometryId();
      if (id === null) return;
      CAD.History.run('delete', () => CAD.App.world.remove(id));
      CAD.Selection.select(null);
    },

    nudge(dx, dy) {
      const id = selectedGeometryId();
      if (id === null) return;
      CAD.History.run('nudge', () => {
        CAD.App.world.updateComponent(id, 'geometry', (g) => {
          const orig = JSON.parse(JSON.stringify(g));
          CAD.Geo.move(g, orig, dx, dy);
        });
      });
    },
  };
})(window.CAD = window.CAD || {});
