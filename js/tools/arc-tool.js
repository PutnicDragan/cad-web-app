(function (CAD) {
  'use strict';

  let stage = 0;
  let p1 = null;
  let p2 = null;
  let removeOverlay = null;

  function currentArc(third) {
    const cc = CAD.Geo.circumcenter(p1, p2, third);
    if (!cc) return null;
    let start = Math.atan2(p1.y - cc.cy, p1.x - cc.cx);
    let end = Math.atan2(p2.y - cc.cy, p2.x - cc.cx);
    const mid = Math.atan2(third.y - cc.cy, third.x - cc.cx);
    if (!CAD.Geo.angleOnSweep(mid, start, end)) {
      const t = start;
      start = end;
      end = t;
    }
    return { cx: cc.cx, cy: cc.cy, radius: cc.radius, startAngle: start, endAngle: end };
  }

  function drawOverlay(ctx) {
    if (stage === 0) return;
    const view = CAD.View;
    const m = { x: CAD.Units.snap(view.mouse.worldX), y: CAD.Units.snap(view.mouse.worldY) };
    ctx.save();
    ctx.strokeStyle = CAD.DraftStyle.strokeColor;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = CAD.DraftStyle.strokeWidth * view.camera.zoom;
    if (stage === 1) {
      const a = view.worldToScreen(p1.x, p1.y);
      const b = view.worldToScreen(m.x, m.y);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      const arc = currentArc(m);
      if (arc) {
        CAD.Geo.trace(ctx, CAD.Geometry.arc(arc.cx, arc.cy, arc.radius, arc.startAngle, arc.endAngle));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3b82f6';
    for (const p of [p1, p2].filter(Boolean)) {
      const s = view.worldToScreen(p.x, p.y);
      ctx.beginPath();
      ctx.rect(s.x - 3, s.y - 3, 6, 6);
      ctx.fill();
    }
    ctx.restore();
  }

  CAD.Tools.register('arc', {
    cursor: 'crosshair',

    activate() {
      removeOverlay = CAD.View.addOverlay(drawOverlay);
    },

    deactivate() {
      if (removeOverlay) removeOverlay();
      removeOverlay = null;
      stage = 0;
      p1 = null;
      p2 = null;
    },

    onMouseDown(pos) {
      const x = CAD.Units.snap(pos.world.x);
      const y = CAD.Units.snap(pos.world.y);
      if (stage === 0) {
        p1 = { x, y };
        stage = 1;
      } else if (stage === 1) {
        p2 = { x, y };
        stage = 2;
      } else {
        const arc = currentArc({ x, y });
        if (arc) {
          CAD.History.run('add arc', () => {
            CAD.App.world.create({
              geometry: CAD.Geometry.arc(arc.cx, arc.cy, arc.radius, arc.startAngle, arc.endAngle),
              style: CAD.Style.fromDraft(),
            });
          });
        }
        stage = 0;
        p1 = null;
        p2 = null;
      }
      CAD.View.requestRender();
    },

    onEscape() {
      stage = 0;
      p1 = null;
      p2 = null;
      CAD.View.requestRender();
    },
  });
})(window.CAD = window.CAD || {});
