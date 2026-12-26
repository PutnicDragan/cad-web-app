(function (CAD) {
  'use strict';

  /**
   * @typedef {{x: number, y: number}} Point
   */

  /**
   * @typedef {{kind: 'line', x1: number, y1: number, x2: number, y2: number}
   *   | {kind: 'rect', x: number, y: number, width: number, height: number}
   *   | {kind: 'circle', cx: number, cy: number, radius: number}
   *   | {kind: 'arc', cx: number, cy: number, radius: number, startAngle: number, endAngle: number}
   *   | {kind: 'polyline', points: Point[]}} Geometry
   */

  const Geometry = {
    line(x1, y1, x2, y2) {
      return { kind: 'line', x1, y1, x2, y2 };
    },
    rect(x, y, width, height) {
      return { kind: 'rect', x, y, width, height };
    },
    circle(cx, cy, radius) {
      return { kind: 'circle', cx, cy, radius };
    },
    arc(cx, cy, radius, startAngle, endAngle) {
      return { kind: 'arc', cx, cy, radius, startAngle, endAngle };
    },
    polyline(points) {
      return { kind: 'polyline', points };
    },
  };

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function normAngle(a) {
    return ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  }

  const Geo = {
    distToSegment,

    move(g, orig, dx, dy) {
      switch (g.kind) {
        case 'line':
          g.x1 = orig.x1 + dx;
          g.y1 = orig.y1 + dy;
          g.x2 = orig.x2 + dx;
          g.y2 = orig.y2 + dy;
          break;
        case 'rect':
          g.x = orig.x + dx;
          g.y = orig.y + dy;
          break;
        case 'circle':
        case 'arc':
          g.cx = orig.cx + dx;
          g.cy = orig.cy + dy;
          break;
        case 'polyline':
          g.points = orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
          break;
      }
    },

    bounds(g) {
      switch (g.kind) {
        case 'line':
          return {
            minX: Math.min(g.x1, g.x2), minY: Math.min(g.y1, g.y2),
            maxX: Math.max(g.x1, g.x2), maxY: Math.max(g.y1, g.y2),
          };
        case 'rect':
          return { minX: g.x, minY: g.y, maxX: g.x + g.width, maxY: g.y + g.height };
        case 'circle':
          return { minX: g.cx - g.radius, minY: g.cy - g.radius, maxX: g.cx + g.radius, maxY: g.cy + g.radius };
        case 'arc': {
          const pts = [this.getRefPoint(g, 'start'), this.getRefPoint(g, 'end')];
          for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
            if (this.angleOnSweep(a, g.startAngle, g.endAngle)) {
              pts.push({ x: g.cx + g.radius * Math.cos(a), y: g.cy + g.radius * Math.sin(a) });
            }
          }
          return {
            minX: Math.min(...pts.map((p) => p.x)), minY: Math.min(...pts.map((p) => p.y)),
            maxX: Math.max(...pts.map((p) => p.x)), maxY: Math.max(...pts.map((p) => p.y)),
          };
        }
        case 'polyline': {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const p of g.points) {
            minX = Math.min(minX, p.x);
            minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x);
            maxY = Math.max(maxY, p.y);
          }
          return { minX, minY, maxX, maxY };
        }
        default:
          return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
      }
    },

    hitTest(g, px, py, tol, filled) {
      switch (g.kind) {
        case 'line':
          return distToSegment(px, py, g.x1, g.y1, g.x2, g.y2) <= tol;
        case 'rect': {
          const inOuter = px >= g.x - tol && px <= g.x + g.width + tol && py >= g.y - tol && py <= g.y + g.height + tol;
          if (filled) return inOuter;
          const inInner = px > g.x + tol && px < g.x + g.width - tol && py > g.y + tol && py < g.y + g.height - tol;
          return inOuter && !inInner;
        }
        case 'circle': {
          const d = Math.hypot(px - g.cx, py - g.cy);
          if (filled) return d <= g.radius + tol;
          return Math.abs(d - g.radius) <= tol;
        }
        case 'arc': {
          const d = Math.hypot(px - g.cx, py - g.cy);
          if (Math.abs(d - g.radius) > tol) return false;
          return this.angleOnSweep(Math.atan2(py - g.cy, px - g.cx), g.startAngle, g.endAngle);
        }
        case 'polyline': {
          for (let i = 0; i < g.points.length - 1; i++) {
            const a = g.points[i];
            const b = g.points[i + 1];
            if (distToSegment(px, py, a.x, a.y, b.x, b.y) <= tol) return true;
          }
          return false;
        }
        default:
          return false;
      }
    },

    handlePoints(g) {
      switch (g.kind) {
        case 'line':
          return [{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }];
        case 'rect':
          return [
            { x: g.x, y: g.y },
            { x: g.x + g.width, y: g.y },
            { x: g.x + g.width, y: g.y + g.height },
            { x: g.x, y: g.y + g.height },
          ];
        case 'circle':
          return [{ x: g.cx + g.radius, y: g.cy }];
        case 'arc':
          return [this.getRefPoint(g, 'start'), this.getRefPoint(g, 'end'), { x: g.cx, y: g.cy }];
        case 'polyline':
          return g.points;
        default:
          return [];
      }
    },

    trace(ctx, g) {
      const view = CAD.View;
      ctx.beginPath();
      switch (g.kind) {
        case 'line': {
          const a = view.worldToScreen(g.x1, g.y1);
          const b = view.worldToScreen(g.x2, g.y2);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          break;
        }
        case 'rect': {
          const p = view.worldToScreen(g.x, g.y);
          ctx.rect(p.x, p.y, g.width * view.camera.zoom, g.height * view.camera.zoom);
          break;
        }
        case 'circle': {
          const c = view.worldToScreen(g.cx, g.cy);
          ctx.arc(c.x, c.y, g.radius * view.camera.zoom, 0, Math.PI * 2);
          break;
        }
        case 'arc': {
          const c = view.worldToScreen(g.cx, g.cy);
          ctx.arc(c.x, c.y, g.radius * view.camera.zoom, g.startAngle, g.endAngle);
          break;
        }
        case 'polyline':
          g.points.forEach((pt, i) => {
            const s = view.worldToScreen(pt.x, pt.y);
            if (i === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          break;
      }
    },

    getRefPoint(g, point) {
      switch (g.kind) {
        case 'line':
          if (point === 'start') return { x: g.x1, y: g.y1 };
          if (point === 'end') return { x: g.x2, y: g.y2 };
          if (point === 'mid') return { x: (g.x1 + g.x2) / 2, y: (g.y1 + g.y2) / 2 };
          return null;
        case 'rect':
          if (point === 'start') return { x: g.x, y: g.y };
          if (point === 'end') return { x: g.x + g.width, y: g.y + g.height };
          if (point === 'mid') return { x: g.x + g.width / 2, y: g.y + g.height / 2 };
          return null;
        case 'circle':
          return point === 'center' ? { x: g.cx, y: g.cy } : null;
        case 'arc':
          if (point === 'center') return { x: g.cx, y: g.cy };
          if (point === 'start') return { x: g.cx + g.radius * Math.cos(g.startAngle), y: g.cy + g.radius * Math.sin(g.startAngle) };
          if (point === 'end') return { x: g.cx + g.radius * Math.cos(g.endAngle), y: g.cy + g.radius * Math.sin(g.endAngle) };
          return null;
        case 'polyline': {
          if (g.points.length === 0) return null;
          if (point === 'start') return { ...g.points[0] };
          if (point === 'end') return { ...g.points[g.points.length - 1] };
          if (point === 'mid') return { ...g.points[Math.floor(g.points.length / 2)] };
          return null;
        }
        default:
          return null;
      }
    },

    setRefPoint(g, point, x, y) {
      switch (g.kind) {
        case 'line':
          if (point === 'start') { g.x1 = x; g.y1 = y; return true; }
          if (point === 'end') { g.x2 = x; g.y2 = y; return true; }
          if (point === 'mid') {
            const dx = x - (g.x1 + g.x2) / 2;
            const dy = y - (g.y1 + g.y2) / 2;
            g.x1 += dx; g.y1 += dy; g.x2 += dx; g.y2 += dy;
            return true;
          }
          return false;
        case 'rect': {
          if (point === 'start') {
            const x2 = g.x + g.width;
            const y2 = g.y + g.height;
            g.x = Math.min(x, x2);
            g.y = Math.min(y, y2);
            g.width = Math.abs(x2 - x);
            g.height = Math.abs(y2 - y);
            return true;
          }
          if (point === 'end') {
            const x1 = g.x;
            const y1 = g.y;
            g.x = Math.min(x1, x);
            g.y = Math.min(y1, y);
            g.width = Math.abs(x - x1);
            g.height = Math.abs(y - y1);
            return true;
          }
          if (point === 'mid') {
            const dx = x - (g.x + g.width / 2);
            const dy = y - (g.y + g.height / 2);
            g.x += dx; g.y += dy;
            return true;
          }
          return false;
        }
        case 'circle':
          if (point === 'center') { g.cx = x; g.cy = y; return true; }
          return false;
        case 'arc':
          if (point === 'center') { g.cx = x; g.cy = y; return true; }
          return false;
        case 'polyline':
          if (point === 'start' && g.points.length) { g.points[0] = { x, y }; return true; }
          if (point === 'end' && g.points.length) { g.points[g.points.length - 1] = { x, y }; return true; }
          if (point === 'mid' && g.points.length) {
            const target = g.points[Math.floor(g.points.length / 2)];
            const dx = x - target.x;
            const dy = y - target.y;
            g.points = g.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
            return true;
          }
          return false;
        default:
          return false;
      }
    },

    rotate(g, cx, cy, angle) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const rot = (p) => ({
        x: cx + (p.x - cx) * cos - (p.y - cy) * sin,
        y: cy + (p.x - cx) * sin + (p.y - cy) * cos,
      });
      switch (g.kind) {
        case 'line': {
          const a = rot({ x: g.x1, y: g.y1 });
          const b = rot({ x: g.x2, y: g.y2 });
          return { kind: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
        }
        case 'rect': {
          const corners = this.handlePoints(g).map(rot);
          corners.push({ ...corners[0] });
          return { kind: 'polyline', points: corners };
        }
        case 'circle': {
          const c = rot({ x: g.cx, y: g.cy });
          return { ...g, cx: c.x, cy: c.y };
        }
        case 'arc': {
          const c = rot({ x: g.cx, y: g.cy });
          return { ...g, cx: c.x, cy: c.y, startAngle: g.startAngle + angle, endAngle: g.endAngle + angle };
        }
        case 'polyline':
          return { kind: 'polyline', points: g.points.map(rot) };
        default:
          return g;
      }
    },

    scale(g, cx, cy, factor) {
      const sc = (p) => ({ x: cx + (p.x - cx) * factor, y: cy + (p.y - cy) * factor });
      switch (g.kind) {
        case 'line': {
          const a = sc({ x: g.x1, y: g.y1 });
          const b = sc({ x: g.x2, y: g.y2 });
          return { kind: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
        }
        case 'rect':
          return { kind: 'rect', x: cx + (g.x - cx) * factor, y: cy + (g.y - cy) * factor, width: g.width * factor, height: g.height * factor };
        case 'circle':
        case 'arc': {
          const c = sc({ x: g.cx, y: g.cy });
          return { ...g, cx: c.x, cy: c.y, radius: g.radius * Math.abs(factor) };
        }
        case 'polyline':
          return { kind: 'polyline', points: g.points.map(sc) };
        default:
          return g;
      }
    },

    segments(g) {
      switch (g.kind) {
        case 'line':
          return [[{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }]];
        case 'rect': {
          const pts = this.handlePoints(g);
          return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
        }
        case 'polyline':
          return g.points.slice(0, -1).map((p, i) => [p, g.points[i + 1]]);
        default:
          return [];
      }
    },

    endpoints(g) {
      switch (g.kind) {
        case 'line':
          return [{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }];
        case 'rect':
          return this.handlePoints(g);
        case 'polyline':
          return g.points;
        case 'arc':
          return [this.getRefPoint(g, 'start'), this.getRefPoint(g, 'end')];
        default:
          return [];
      }
    },

    midpoints(g) {
      return this.segments(g).map(([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
    },

    centers(g) {
      return g.kind === 'circle' || g.kind === 'arc' ? [{ x: g.cx, y: g.cy }] : [];
    },

    quadrants(g) {
      if (g.kind !== 'circle' && g.kind !== 'arc') return [];
      const out = [];
      for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
        if (g.kind === 'arc' && !this.angleOnSweep(a, g.startAngle, g.endAngle)) continue;
        out.push({ x: g.cx + g.radius * Math.cos(a), y: g.cy + g.radius * Math.sin(a) });
      }
      return out;
    },

    angleOnSweep(angle, start, end) {
      const sweep = normAngle(end - start);
      const off = normAngle(angle - start);
      return off <= sweep;
    },

    circumcenter(a, b, c) {
      const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
      if (Math.abs(d) < 1e-9) return null;
      const aSq = a.x * a.x + a.y * a.y;
      const bSq = b.x * b.x + b.y * b.y;
      const cSq = c.x * c.x + c.y * c.y;
      const cx = (aSq * (b.y - c.y) + bSq * (c.y - a.y) + cSq * (a.y - b.y)) / d;
      const cy = (aSq * (c.x - b.x) + bSq * (a.x - c.x) + cSq * (b.x - a.x)) / d;
      return { cx, cy, radius: Math.hypot(a.x - cx, a.y - cy) };
    },
  };

  CAD.Geometry = Geometry;
  CAD.Geo = Geo;
})(window.CAD = window.CAD || {});
