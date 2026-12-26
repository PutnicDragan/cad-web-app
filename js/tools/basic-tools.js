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
      if (id === null) return;
      const components = CAD.App.world.get(id);
      if (components.geometry) {
        drag = {
          id,
          kind: 'geometry',
          start: pos.world,
          orig: JSON.parse(JSON.stringify(components.geometry)),
          tx: CAD.History.begin('move'),
        };
      } else if (components.dimension) {
        const dim = components.dimension;
        const dragData = { id, kind: 'dimension', start: pos.world, tx: CAD.History.begin('move dimension') };
        if (dim.kind === 'linear') {
          const A = CAD.Dimensions.getRefPoint(dim.refA);
          const B = CAD.Dimensions.getRefPoint(dim.refB);
          if (A && B) {
            const dx = B.x - A.x;
            const dy = B.y - A.y;
            const len = Math.hypot(dx, dy) || 1;
            dragData.normal = { x: -dy / len, y: dx / len };
            dragData.origOffset = dim.offset ?? 30;
          }
        } else {
          const g = CAD.App.world.getComponent(dim.ref.id, 'geometry');
          if (g) dragData.center = { x: g.cx, y: g.cy };
        }
        drag = dragData;
      }
    },

    onMouseMove(pos) {
      if (!drag) return;
      const dx = pos.world.x - drag.start.x;
      const dy = pos.world.y - drag.start.y;
      if (drag.kind === 'geometry') {
        CAD.App.world.updateComponent(drag.id, 'geometry', (g) => CAD.Geo.move(g, drag.orig, dx, dy));
      } else if (drag.kind === 'dimension') {
        CAD.App.world.updateComponent(drag.id, 'dimension', (dim) => {
          if (dim.kind === 'linear' && drag.normal) {
            dim.offset = drag.origOffset + dx * drag.normal.x + dy * drag.normal.y;
          } else if (dim.kind === 'radial' && drag.center) {
            dim.angle = Math.atan2(pos.world.y - drag.center.y, pos.world.x - drag.center.x);
          }
        });
      }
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
