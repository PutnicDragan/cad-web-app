(function (CAD) {
  'use strict';

  CAD.Tools.register('pan', {
    cursor: 'grab',
    onMouseDown(pos) {
      CAD.View.startPan(pos.sx, pos.sy);
    },
  });

  let drag = null;

  function hitTest(x, y) {
    const ids = CAD.App.world.query('geometry');
    const tol = 5 / CAD.View.camera.zoom;
    for (let i = ids.length - 1; i >= 0; i--) {
      if (!CAD.Layers.isVisible(CAD.App.world.get(ids[i]))) continue;
      const geometry = CAD.App.world.getComponent(ids[i], 'geometry');
      const style = CAD.App.world.getComponent(ids[i], 'style');
      const padded = tol + (style ? style.strokeWidth / 2 : 0);
      if (CAD.Geo.hitTest(geometry, x, y, padded, style && !!style.fillColor)) return ids[i];
    }
    const dimIds = CAD.App.world.query('dimension');
    for (let i = dimIds.length - 1; i >= 0; i--) {
      if (!CAD.Layers.isVisible(CAD.App.world.get(dimIds[i]))) continue;
      const dim = CAD.App.world.getComponent(dimIds[i], 'dimension');
      if (CAD.Dimensions.hitTest(dim, x, y, tol)) return dimIds[i];
    }
    return null;
  }

  CAD.Tools.register('select', {
    cursor: 'default',

    onMouseDown(pos) {
      const id = hitTest(pos.world.x, pos.world.y);
      CAD.Selection.select(id);
      if (id !== null) {
        const geometry = CAD.App.world.getComponent(id, 'geometry');
        drag = {
          id,
          start: pos.world,
          orig: JSON.parse(JSON.stringify(geometry)),
          tx: CAD.History.begin('move'),
        };
      }
    },

    onMouseMove(pos) {
      if (!drag) return;
      const dx = pos.world.x - drag.start.x;
      const dy = pos.world.y - drag.start.y;
      CAD.App.world.updateComponent(drag.id, 'geometry', (g) => CAD.Geo.move(g, drag.orig, dx, dy));
    },

    onMouseUp() {
      if (!drag) return;
      drag.tx.commit();
      drag = null;
    },

    onEscape() {
      if (drag) {
        drag.tx.rollback();
        drag = null;
      }
    },
  });
})(window.CAD = window.CAD || {});
