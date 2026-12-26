(function (CAD) {
  'use strict';

  function drawDimensionLabel(ctx, text) {
    const mouse = CAD.View.mouse;
    const x = mouse.x + 16;
    const y = mouse.y + 16;
    ctx.font = '12px Inter, sans-serif';
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = 'rgba(17, 24, 39, 0.9)';
    ctx.fillRect(x, y - 14, w, 20);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y - 14, w, 20);
    ctx.fillStyle = '#f3f4f6';
    ctx.fillText(text, x + 6, y);
  }

  function createDragTool(kind, defs) {
    let draft = null;
    let removeOverlay = null;

    function drawOverlay(ctx) {
      if (!draft) return;
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = CAD.DraftStyle.strokeColor;
      ctx.fillStyle = CAD.DraftStyle.fillColor || 'transparent';
      ctx.lineWidth = CAD.DraftStyle.strokeWidth * CAD.View.camera.zoom;
      CAD.Geo.trace(ctx, draft);
      if (CAD.DraftStyle.fillColor && kind !== 'line') ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawDimensionLabel(ctx, defs.dimension(draft));
    }

    CAD.Tools.register(kind, {
      cursor: 'crosshair',

      activate() {
        removeOverlay = CAD.View.addOverlay(drawOverlay);
      },

      deactivate() {
        if (removeOverlay) removeOverlay();
        removeOverlay = null;
        draft = null;
      },

      onMouseDown(pos) {
        draft = defs.create(CAD.Units.snap(pos.world.x), CAD.Units.snap(pos.world.y));
        CAD.View.requestRender();
      },

      onMouseMove(pos) {
        if (!draft) return;
        defs.update(draft, CAD.Units.snap(pos.world.x), CAD.Units.snap(pos.world.y));
        CAD.View.requestRender();
      },

      onMouseUp() {
        if (!draft) return;
        const geometry = draft;
        draft = null;
        if (defs.isValid(geometry)) {
          CAD.History.run('add ' + kind, () => {
            CAD.App.world.create({ geometry, style: CAD.Style.fromDraft() });
          });
        }
        CAD.View.requestRender();
      },

      onEscape() {
        draft = null;
        CAD.View.requestRender();
      },
    });
  }

  const f = (v) => CAD.Units.formatLength(v);

  createDragTool('line', {
    create: (x, y) => CAD.Geometry.line(x, y, x, y),
    update: (g, x, y) => {
      g.x2 = x;
      g.y2 = y;
    },
    isValid: (g) => Math.hypot(g.x2 - g.x1, g.y2 - g.y1) > 1,
    dimension: (g) => f(Math.hypot(g.x2 - g.x1, g.y2 - g.y1)),
  });

  createDragTool('rect', {
    create: (x, y) => CAD.Geometry.rect(x, y, 0, 0),
    update: (g, x, y) => {
      const startX = g.x;
      const startY = g.y;
      g.x = Math.min(startX, x);
      g.y = Math.min(startY, y);
      g.width = Math.abs(x - startX);
      g.height = Math.abs(y - startY);
    },
    isValid: (g) => g.width > 1 && g.height > 1,
    dimension: (g) => `${f(g.width)} × ${f(g.height)}`,
  });

  createDragTool('circle', {
    create: (x, y) => CAD.Geometry.circle(x, y, 0),
    update: (g, x, y) => {
      g.radius = Math.hypot(x - g.cx, y - g.cy);
    },
    isValid: (g) => g.radius > 1,
    dimension: (g) => `R ${f(g.radius)}`,
  });
})(window.CAD = window.CAD || {});
