(function (CAD) {
  'use strict';

  function segmentsOf(g) {
    switch (g.kind) {
      case 'line':
        return [[{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }]];
      case 'rect': {
        const pts = CAD.Geo.handlePoints(g);
        return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
      }
      case 'polyline':
        return g.points.slice(0, -1).map((p, i) => [p, g.points[i + 1]]);
      default:
        return [];
    }
  }

  function closestOnSegment(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return { x: a.x, y: a.y };
    let t = ((px - a.x) * dx + (py - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  CAD.Snapping = {
    pointSnap: true,
    lineSnap: true,
    current: { x: 0, y: 0, marker: null },
    events: new CAD.Emitter(),

    init() {
      CAD.View.addOverlay((ctx) => this.drawMarker(ctx));
    },

    setPointSnap(enabled) {
      this.pointSnap = enabled;
      this.events.emit('changed');
    },

    setLineSnap(enabled) {
      this.lineSnap = enabled;
      this.events.emit('changed');
    },

    update(x, y) {
      const tol = 10 / CAD.View.camera.zoom;
      let result = { x, y, marker: null };

      if (this.pointSnap) {
        const ref = CAD.Picking.pickPoint(x, y);
        if (ref) {
          const g = CAD.App.world.getComponent(ref.id, 'geometry');
          const pt = g && CAD.Geo.getRefPoint(g, ref.point);
          if (pt) result = { x: pt.x, y: pt.y, marker: { x: pt.x, y: pt.y, type: 'point' } };
        }
      }

      if (!result.marker && this.lineSnap) {
        const hit = this.nearestOnLines(x, y, tol);
        if (hit) result = { x: hit.x, y: hit.y, marker: { x: hit.x, y: hit.y, type: 'line' } };
      }

      if (!result.marker && CAD.Units.snapping) {
        result.x = CAD.Units.snap(x);
        result.y = CAD.Units.snap(y);
      }

      this.current = result;
    },

    nearestOnLines(px, py, tol) {
      let best = null;
      let bestD = tol;
      for (const id of CAD.App.world.query('geometry')) {
        const components = CAD.App.world.get(id);
        if (!CAD.Layers.isVisible(components)) continue;
        const g = components.geometry;
        for (const [a, b] of segmentsOf(g)) {
          const q = closestOnSegment(px, py, a, b);
          const d = Math.hypot(q.x - px, q.y - py);
          if (d <= bestD) {
            bestD = d;
            best = q;
          }
        }
        if (g.kind === 'circle' || g.kind === 'arc') {
          const dx = px - g.cx;
          const dy = py - g.cy;
          const d = Math.hypot(dx, dy);
          if (d > 1e-6 && Math.abs(d - g.radius) <= bestD) {
            const onSweep = g.kind === 'circle'
              || CAD.Geo.angleOnSweep(Math.atan2(dy, dx), g.startAngle, g.endAngle);
            if (onSweep) {
              bestD = Math.abs(d - g.radius);
              best = { x: g.cx + (dx / d) * g.radius, y: g.cy + (dy / d) * g.radius };
            }
          }
        }
      }
      return best;
    },

    drawMarker(ctx) {
      const marker = this.current.marker;
      if (!marker) return;
      const s = CAD.View.worldToScreen(marker.x, marker.y);
      ctx.save();
      ctx.strokeStyle = '#3d7eff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (marker.type === 'point') ctx.rect(s.x - 5, s.y - 5, 10, 10);
      else ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
  };
})(window.CAD = window.CAD || {});
