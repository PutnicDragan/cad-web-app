(function (CAD) {
  'use strict';

  let points = [];
  let removeOverlay = null;

  function finish() {
    if (points.length < 2) {
      points = [];
      CAD.View.requestRender();
      return;
    }
    const pts = points.map((p) => ({ ...p }));
    points = [];
    CAD.History.run('add polyline', () => {
      CAD.App.world.create({
        geometry: CAD.Geometry.polyline(pts),
        style: CAD.Style.fromDraft(),
      });
    });
  }

  function drawOverlay(ctx) {
    if (points.length === 0) return;
    const view = CAD.View;

    ctx.save();
    ctx.strokeStyle = CAD.DraftStyle.strokeColor;
    ctx.lineWidth = CAD.DraftStyle.strokeWidth * view.camera.zoom;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    const first = view.worldToScreen(points[0].x, points[0].y);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < points.length; i++) {
      const p = view.worldToScreen(points[i].x, points[i].y);
      ctx.lineTo(p.x, p.y);
    }
    const m = view.worldToScreen(CAD.Units.snap(view.mouse.worldX), CAD.Units.snap(view.mouse.worldY));
    ctx.lineTo(m.x, m.y);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3b82f6';
    for (const pt of points) {
      const s = view.worldToScreen(pt.x, pt.y);
      ctx.beginPath();
      ctx.rect(s.x - 3, s.y - 3, 6, 6);
      ctx.fill();
    }
    ctx.restore();
  }

  CAD.Tools.register('polyline', {
    cursor: 'crosshair',

    activate() {
      removeOverlay = CAD.View.addOverlay(drawOverlay);
    },

    deactivate() {
      if (removeOverlay) removeOverlay();
      removeOverlay = null;
      points = [];
    },

    onMouseDown(pos) {
      const x = CAD.Units.snap(pos.world.x);
      const y = CAD.Units.snap(pos.world.y);
      const last = points[points.length - 1];
      if (!last || last.x !== x || last.y !== y) points.push({ x, y });
      CAD.View.requestRender();
    },

    onDoubleClick() {
      finish();
    },

    onKeyDown(e) {
      if (e.key === 'Enter') {
        finish();
        return true;
      }
      return false;
    },

    onEscape() {
      points = [];
      CAD.View.requestRender();
    },
  });
})(window.CAD = window.CAD || {});
