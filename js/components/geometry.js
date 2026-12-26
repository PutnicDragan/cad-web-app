(function (CAD) {
  'use strict';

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

  const Geo = {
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
        case 'polyline':
          g.points.forEach((pt, i) => {
            const s = view.worldToScreen(pt.x, pt.y);
            if (i === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          break;
      }
    },
  };

  CAD.Geometry = Geometry;
  CAD.Geo = Geo;
})(window.CAD = window.CAD || {});
