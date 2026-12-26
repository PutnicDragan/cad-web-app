(function (CAD) {
  'use strict';

  /**
   * @typedef {{id?: number, point?: string, x?: number, y?: number}} DimRef
   */

  function refPoint(ref) {
    if (ref.id == null) return { x: ref.x, y: ref.y };
    const g = CAD.App.world.getComponent(ref.id, 'geometry');
    return g ? CAD.Geo.getRefPoint(g, ref.point) : null;
  }

  const Dimensions = {
    color: '#f59e0b',

    linear(refA, refB) {
      return { kind: 'linear', refA, refB, offset: 30 };
    },

    radial(ref) {
      return { kind: 'radial', ref, angle: -Math.PI / 4 };
    },

    refs(dim) {
      if (dim.kind === 'linear') {
        return [dim.refA, dim.refB].filter((r) => r.id != null).map((r) => r.id);
      }
      return dim.ref.id != null ? [dim.ref.id] : [];
    },

    value(dim) {
      const info = this.drawInfo(dim);
      return info ? info.value : null;
    },

    canDrive(dim) {
      if (dim.kind === 'linear') return this.drawInfo(dim) !== null;
      const g = CAD.App.world.getComponent(dim.ref.id, 'geometry');
      return !!g && (g.kind === 'circle' || g.kind === 'arc');
    },

    applyValue(dim, value) {
      if (!(value > 0)) return false;
      if (dim.kind === 'radial') {
        const g = CAD.App.world.getComponent(dim.ref.id, 'geometry');
        if (!g || (g.kind !== 'circle' && g.kind !== 'arc')) return false;
        g.radius = value;
        CAD.App.world.setComponent(dim.ref.id, 'geometry', g);
        return true;
      }
      const A = refPoint(dim.refA);
      const B = refPoint(dim.refB);
      if (!A || !B) return false;
      const dist = Math.hypot(B.x - A.x, B.y - A.y);
      if (dist < 1e-6) return false;
      const tx = A.x + ((B.x - A.x) / dist) * value;
      const ty = A.y + ((B.y - A.y) / dist) * value;
      if (dim.refB.id == null) {
        dim.refB.x = tx;
        dim.refB.y = ty;
        CAD.App.world.events.emit('world:replaced', {});
        return true;
      }
      const gB = CAD.App.world.getComponent(dim.refB.id, 'geometry');
      if (!gB || !CAD.Geo.setRefPoint(gB, dim.refB.point, tx, ty)) return false;
      CAD.App.world.setComponent(dim.refB.id, 'geometry', gB);
      return true;
    },

    getRefPoint(ref) {
      return refPoint(ref);
    },

    drawInfo(dim) {
      if (dim.kind === 'linear') {
        const A = refPoint(dim.refA);
        const B = refPoint(dim.refB);
        if (!A || !B) return null;
        const value = Math.hypot(B.x - A.x, B.y - A.y);
        let dx = B.x - A.x;
        let dy = B.y - A.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        const nx = -dy;
        const ny = dx;
        const off = dim.offset ?? 30;
        const a = { x: A.x + nx * off, y: A.y + ny * off };
        const b = { x: B.x + nx * off, y: B.y + ny * off };
        return {
          type: 'linear',
          value,
          a,
          b,
          extA: { from: A, to: a },
          extB: { from: B, to: b },
          text: CAD.Units.formatLength(value),
          textPos: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        };
      }
      const g = CAD.App.world.getComponent(dim.ref.id, 'geometry');
      if (!g || (g.kind !== 'circle' && g.kind !== 'arc')) return null;
      const C = { x: g.cx, y: g.cy };
      const ang = dim.angle ?? -Math.PI / 4;
      const E = { x: g.cx + g.radius * Math.cos(ang), y: g.cy + g.radius * Math.sin(ang) };
      return {
        type: 'radial',
        value: g.radius,
        a: C,
        b: E,
        text: `R ${CAD.Units.formatLength(g.radius)}`,
        textPos: { x: (C.x + E.x) / 2, y: (C.y + E.y) / 2 },
      };
    },

    hitTest(dim, px, py, tol) {
      const info = this.drawInfo(dim);
      if (!info) return false;
      return CAD.Geo.distToSegment(px, py, info.a.x, info.a.y, info.b.x, info.b.y) <= tol + 2;
    },

    removeDependents(id) {
      for (const dimId of CAD.App.world.query('dimension')) {
        const dim = CAD.App.world.getComponent(dimId, 'dimension');
        if (this.refs(dim).includes(id)) CAD.App.world.remove(dimId);
      }
    },
  };

  CAD.Dimensions = Dimensions;
})(window.CAD = window.CAD || {});
