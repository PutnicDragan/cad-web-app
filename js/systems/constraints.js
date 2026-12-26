(function (CAD) {
  'use strict';

  let world = null;
  let solving = false;

  function editGeometry(id, fn) {
    const g = world.getComponent(id, 'geometry');
    if (!g) return false;
    const before = JSON.stringify(g);
    if (!fn(g)) return false;
    if (JSON.stringify(g) === before) return false;
    world.setComponent(id, 'geometry', g);
    return true;
  }

  function alignLine(g, angle) {
    if (g.kind !== 'line') return false;
    const len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
    const mx = (g.x1 + g.x2) / 2;
    const my = (g.y1 + g.y2) / 2;
    const dx = (Math.cos(angle) * len) / 2;
    const dy = (Math.sin(angle) * len) / 2;
    g.x1 = mx - dx;
    g.y1 = my - dy;
    g.x2 = mx + dx;
    g.y2 = my + dy;
    return true;
  }

  function applyConstraint(c) {
    switch (c.type) {
      case 'fixed': {
        const id = c.refs[0].id;
        const g = world.getComponent(id, 'geometry');
        if (g && c.saved && JSON.stringify(g) !== JSON.stringify(c.saved)) {
          world.setComponent(id, 'geometry', JSON.parse(JSON.stringify(c.saved)));
          return true;
        }
        return false;
      }
      case 'horizontal':
      case 'vertical':
        return editGeometry(c.refs[0].id, (g) => {
          if (g.kind !== 'line') return false;
          if (c.type === 'horizontal') {
            const my = (g.y1 + g.y2) / 2;
            g.y1 = my;
            g.y2 = my;
          } else {
            const mx = (g.x1 + g.x2) / 2;
            g.x1 = mx;
            g.x2 = mx;
          }
          return true;
        });
      case 'parallel':
      case 'perpendicular': {
        const gA = world.getComponent(c.refs[0].id, 'geometry');
        const gB = world.getComponent(c.refs[1].id, 'geometry');
        if (!gA || !gB || gA.kind !== 'line' || gB.kind !== 'line') return false;
        let angle = Math.atan2(gA.y2 - gA.y1, gA.x2 - gA.x1);
        if (c.type === 'perpendicular') angle += Math.PI / 2;
        return editGeometry(c.refs[1].id, (g) => alignLine(g, angle));
      }
      case 'coincident': {
        const gA = world.getComponent(c.refs[0].id, 'geometry');
        if (!gA) return false;
        const A = CAD.Geo.getRefPoint(gA, c.refs[0].point);
        if (!A) return false;
        return editGeometry(c.refs[1].id, (g) => CAD.Geo.setRefPoint(g, c.refs[1].point, A.x, A.y));
      }
      default:
        return false;
    }
  }

  function solve() {
    if (solving || !world) return;
    solving = true;
    try {
      for (let pass = 0; pass < 8; pass++) {
        let changed = false;
        for (const id of world.query('constraint')) {
          if (applyConstraint(world.getComponent(id, 'constraint'))) changed = true;
        }
        if (!changed) break;
      }
    } finally {
      solving = false;
    }
  }

  CAD.Constraints = {
    init(w) {
      world = w;
      w.events.on('entity:changed', solve);
      w.events.on('world:replaced', solve);
    },

    add(type, refs) {
      const c = { type, refs };
      if (type === 'fixed') {
        const g = world.getComponent(refs[0].id, 'geometry');
        if (g) c.saved = JSON.parse(JSON.stringify(g));
      }
      const id = world.create({ constraint: c });
      solve();
      return id;
    },

    remove(id) {
      world.remove(id);
    },

    list() {
      return world.query('constraint').map((id) => ({ id, data: world.getComponent(id, 'constraint') }));
    },

    removeDependents(id) {
      for (const cid of world.query('constraint')) {
        const c = world.getComponent(cid, 'constraint');
        if (c.refs.some((r) => r.id === id)) world.remove(cid);
      }
    },

    solve,
  };
})(window.CAD = window.CAD || {});
