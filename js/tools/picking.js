(function (CAD) {
  'use strict';

  function tol() {
    return 10 / CAD.View.camera.zoom;
  }

  function pickPoint(x, y) {
    let best = null;
    let bestD = tol();
    for (const id of CAD.App.world.query('geometry')) {
      if (!CAD.Layers.isVisible(CAD.App.world.get(id))) continue;
      const g = CAD.App.world.getComponent(id, 'geometry');
      for (const p of ['start', 'end', 'center', 'mid']) {
        const pt = CAD.Geo.getRefPoint(g, p);
        if (!pt) continue;
        const d = Math.hypot(pt.x - x, pt.y - y);
        if (d <= bestD) {
          bestD = d;
          best = { id, point: p };
        }
      }
    }
    return best;
  }

  function pickBody(x, y, kinds) {
    const t = tol() + 2;
    const ids = CAD.App.world.query('geometry');
    for (let i = ids.length - 1; i >= 0; i--) {
      const id = ids[i];
      if (!CAD.Layers.isVisible(CAD.App.world.get(id))) continue;
      const g = CAD.App.world.getComponent(id, 'geometry');
      if (kinds && !kinds.includes(g.kind)) continue;
      if (CAD.Geo.hitTest(g, x, y, t)) return id;
    }
    return null;
  }

  CAD.Picking = { pickPoint, pickBody, tol };
})(window.CAD = window.CAD || {});
