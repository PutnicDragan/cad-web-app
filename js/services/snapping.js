(function (CAD) {
  'use strict';

  const MODES = {
    intersection: { priority: 110, group: 'points' },
    endpoint: { priority: 100, group: 'points' },
    center: { priority: 95, group: 'points' },
    midpoint: { priority: 90, group: 'points' },
    quadrant: { priority: 80, group: 'points' },
    nearest: { priority: 10, group: 'lines' },
  };

  function visibleGeometries() {
    const result = [];
    for (const id of CAD.App.world.query('geometry')) {
      const components = CAD.App.world.get(id);
      if (!CAD.Layers.isVisible(components)) continue;
      result.push(components.geometry);
    }
    return result;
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

  function segmentIntersection(a, b, c, d) {
    const denom = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
    if (Math.abs(denom) < 1e-12) return null;
    const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / denom;
    const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / denom;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  }

  function pushCandidate(out, point, type, x, y) {
    out.push({
      x: point.x,
      y: point.y,
      type,
      priority: MODES[type].priority,
      dist: Math.hypot(point.x - x, point.y - y),
    });
  }

  CAD.Snapping = {
    pointSnap: true,
    lineSnap: true,
    modeEnabled: {
      intersection: true,
      endpoint: true,
      center: true,
      midpoint: true,
      quadrant: true,
      nearest: true,
    },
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

    setMode(mode, enabled) {
      if (!(mode in this.modeEnabled)) return;
      this.modeEnabled[mode] = enabled;
      this.events.emit('changed');
    },

    isModeEnabled(mode) {
      if (!this.isGroupEnabled(mode)) return false;
      return this.modeEnabled[mode] !== false;
    },

    isGroupEnabled(mode) {
      return MODES[mode].group === 'points' ? this.pointSnap : this.lineSnap;
    },

    collect(x, y, tol) {
      const out = [];
      const geometries = visibleGeometries();
      const collectPoints = (mode, points) => {
        for (const p of points) {
          if (Math.hypot(p.x - x, p.y - y) <= tol) pushCandidate(out, p, mode, x, y);
        }
      };

      if (this.isModeEnabled('endpoint')) {
        for (const g of geometries) collectPoints('endpoint', CAD.Geo.endpoints(g));
      }
      if (this.isModeEnabled('midpoint')) {
        for (const g of geometries) collectPoints('midpoint', CAD.Geo.midpoints(g));
      }
      if (this.isModeEnabled('center')) {
        for (const g of geometries) collectPoints('center', CAD.Geo.centers(g));
      }
      if (this.isModeEnabled('quadrant')) {
        for (const g of geometries) collectPoints('quadrant', CAD.Geo.quadrants(g));
      }
      if (this.isModeEnabled('intersection')) {
        const segments = [];
        for (const g of geometries) {
          for (const s of CAD.Geo.segments(g)) segments.push(s);
        }
        if (segments.length <= 400) {
          for (let i = 0; i < segments.length; i++) {
            for (let j = i + 1; j < segments.length; j++) {
              const p = segmentIntersection(segments[i][0], segments[i][1], segments[j][0], segments[j][1]);
              if (p && Math.hypot(p.x - x, p.y - y) <= tol) pushCandidate(out, p, 'intersection', x, y);
            }
          }
        }
      }
      if (this.isModeEnabled('nearest')) {
        for (const g of geometries) {
          for (const [a, b] of CAD.Geo.segments(g)) {
            const q = closestOnSegment(x, y, a, b);
            if (Math.hypot(q.x - x, q.y - y) <= tol) pushCandidate(out, q, 'nearest', x, y);
          }
          if (g.kind === 'circle' || g.kind === 'arc') {
            const dx = x - g.cx;
            const dy = y - g.cy;
            const d = Math.hypot(dx, dy);
            if (d > 1e-6) {
              const onSweep = g.kind === 'circle'
                || CAD.Geo.angleOnSweep(Math.atan2(dy, dx), g.startAngle, g.endAngle);
              const dd = Math.abs(d - g.radius);
              if (onSweep && dd <= tol) {
                pushCandidate(out, { x: g.cx + (dx / d) * g.radius, y: g.cy + (dy / d) * g.radius }, 'nearest', x, y);
              }
            }
          }
        }
      }
      return out;
    },

    update(x, y) {
      const tol = 10 / CAD.View.camera.zoom;
      const candidates = this.collect(x, y, tol);
      let best = null;
      for (const c of candidates) {
        if (!best || c.priority > best.priority || (c.priority === best.priority && c.dist < best.dist)) {
          best = c;
        }
      }
      if (best) {
        this.current = { x: best.x, y: best.y, marker: { x: best.x, y: best.y, type: best.type } };
        return;
      }
      if (CAD.Units.snapping) {
        const step = CAD.Grid.snapStep();
        const gx = Math.round(x / step) * step;
        const gy = Math.round(y / step) * step;
        this.current = { x: gx, y: gy, marker: { x: gx, y: gy, type: 'grid' } };
        return;
      }
      this.current = { x, y, marker: null };
    },

    drawMarker(ctx) {
      const marker = this.current.marker;
      if (!marker) return;
      const s = CAD.View.worldToScreen(marker.x, marker.y);
      const color = marker.type === 'nearest'
        ? '#f59e0b'
        : marker.type === 'grid' ? '#7a7a7a' : '#3d7eff';
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      switch (marker.type) {
        case 'endpoint':
          ctx.rect(s.x - 5, s.y - 5, 10, 10);
          ctx.stroke();
          break;
        case 'midpoint':
          ctx.moveTo(s.x, s.y - 6);
          ctx.lineTo(s.x + 6, s.y + 5);
          ctx.lineTo(s.x - 6, s.y + 5);
          ctx.closePath();
          ctx.stroke();
          break;
        case 'center':
          ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(s.x, s.y, 1.5, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'quadrant':
          ctx.moveTo(s.x, s.y - 6);
          ctx.lineTo(s.x + 6, s.y);
          ctx.lineTo(s.x, s.y + 6);
          ctx.lineTo(s.x - 6, s.y);
          ctx.closePath();
          ctx.stroke();
          break;
        case 'intersection':
          ctx.moveTo(s.x - 5, s.y - 5);
          ctx.lineTo(s.x + 5, s.y + 5);
          ctx.moveTo(s.x - 5, s.y + 5);
          ctx.lineTo(s.x + 5, s.y - 5);
          ctx.stroke();
          break;
        case 'nearest':
          ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'grid':
          ctx.moveTo(s.x - 4, s.y);
          ctx.lineTo(s.x + 4, s.y);
          ctx.moveTo(s.x, s.y - 4);
          ctx.lineTo(s.x, s.y + 4);
          ctx.stroke();
          break;
      }
      ctx.restore();
    },
  };
})(window.CAD = window.CAD || {});
