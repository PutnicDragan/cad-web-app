(function (CAD) {
  'use strict';

  function strokeGridLines(ctx, canvas, view, step, style) {
    const topLeft = view.screenToWorld(0, 0);
    const bottomRight = view.screenToWorld(canvas.width, canvas.height);
    const minX = Math.min(topLeft.x, bottomRight.x);
    const maxX = Math.max(topLeft.x, bottomRight.x);
    const minY = Math.min(topLeft.y, bottomRight.y);
    const maxY = Math.max(topLeft.y, bottomRight.y);

    ctx.strokeStyle = style;
    ctx.beginPath();
    const startX = Math.ceil(minX / step) * step;
    for (let wx = startX; wx <= maxX; wx += step) {
      const x = view.worldToScreen(wx, 0).x;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
    }
    const startY = Math.ceil(minY / step) * step;
    for (let wy = startY; wy <= maxY; wy += step) {
      const y = view.worldToScreen(0, wy).y;
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();
  }

  function drawGrid(ctx, canvas, camera) {
    const view = CAD.View;
    const sub = CAD.Grid.subStep();
    const main = CAD.Grid.mainStep();
    ctx.lineWidth = 1;

    if (sub * camera.zoom >= 4) {
      strokeGridLines(ctx, canvas, view, sub, 'rgba(255,255,255,0.045)');
    }
    if (main * camera.zoom >= 20 && main > sub) {
      strokeGridLines(ctx, canvas, view, main, 'rgba(255,255,255,0.09)');
    }

    const origin = view.worldToScreen(0, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    if (origin.x >= 0 && origin.x <= canvas.width) {
      ctx.moveTo(origin.x, 0);
      ctx.lineTo(origin.x, canvas.height);
    }
    if (origin.y >= 0 && origin.y <= canvas.height) {
      ctx.moveTo(0, origin.y);
      ctx.lineTo(canvas.width, origin.y);
    }
    ctx.stroke();
  }

  function drawHandles(ctx, geometry) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3b82f6';
    for (const p of CAD.Geo.handlePoints(geometry)) {
      const s = CAD.View.worldToScreen(p.x, p.y);
      ctx.beginPath();
      ctx.rect(s.x - 4, s.y - 4, 8, 8);
      ctx.fill();
    }
  }

  function drawEntity(ctx, id) {
    const world = CAD.App.world;
    const geometry = world.getComponent(id, 'geometry');
    const style = world.getComponent(id, 'style');
    const selected = CAD.Selection.id === id;

    ctx.save();
    ctx.strokeStyle = style.strokeColor;
    ctx.fillStyle = style.fillColor || 'transparent';
    ctx.lineWidth = style.strokeWidth * CAD.View.camera.zoom;
    if (selected) {
      ctx.shadowColor = '#3b82f6';
      ctx.shadowBlur = 8;
    }

    CAD.Geo.trace(ctx, geometry);
    if (style.fillColor && geometry.kind !== 'line' && geometry.kind !== 'polyline') ctx.fill();
    ctx.stroke();

    if (selected) drawHandles(ctx, geometry);
    ctx.restore();
  }

  function drawArrow(ctx, tip, from) {
    const ang = Math.atan2(tip.y - from.y, tip.x - from.x);
    const size = 8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x - size * Math.cos(ang - 0.4), tip.y - size * Math.sin(ang - 0.4));
    ctx.lineTo(tip.x - size * Math.cos(ang + 0.4), tip.y - size * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fill();
  }

  function drawDimension(ctx, dim, selected) {
    const info = CAD.Dimensions.drawInfo(dim);
    if (!info) return;
    const view = CAD.View;
    const color = selected ? '#3b82f6' : CAD.Dimensions.color;
    const a = view.worldToScreen(info.a.x, info.a.y);
    const b = view.worldToScreen(info.b.x, info.b.y);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1;
    if (selected) {
      ctx.shadowColor = '#3b82f6';
      ctx.shadowBlur = 6;
    }

    if (info.type === 'linear') {
      const ea = view.worldToScreen(info.extA.from.x, info.extA.from.y);
      const eb = view.worldToScreen(info.extB.from.x, info.extB.from.y);
      ctx.beginPath();
      ctx.moveTo(ea.x, ea.y);
      ctx.lineTo(a.x, a.y);
      ctx.moveTo(eb.x, eb.y);
      ctx.lineTo(b.x, b.y);
      for (const [from, to] of [[ea, a], [eb, b]]) {
        const ang = Math.atan2(to.y - from.y, to.x - from.x);
        ctx.moveTo(to.x, to.y);
        ctx.lineTo(to.x + 4 * Math.cos(ang), to.y + 4 * Math.sin(ang));
      }
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    drawArrow(ctx, a, b);
    drawArrow(ctx, b, a);

    const s = view.worldToScreen(info.textPos.x, info.textPos.y);
    const textY = s.y - 7;
    ctx.font = '12px Inter, sans-serif';
    const w = ctx.measureText(info.text).width + 8;
    ctx.fillStyle = 'rgba(20, 20, 20, 0.85)';
    ctx.fillRect(s.x - w / 2, textY - 10, w, 15);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(info.text, s.x, textY + 2);
    ctx.textAlign = 'start';
    ctx.restore();
  }

  function drawDimensions(ctx) {
    for (const id of CAD.App.world.query('dimension')) {
      if (!CAD.Layers.isVisible(CAD.App.world.get(id))) continue;
      drawDimension(ctx, CAD.App.world.getComponent(id, 'dimension'), CAD.Selection.id === id);
    }
  }

  CAD.Render = {
    init() {
      const world = CAD.App.world;
      for (const event of ['entity:added', 'entity:removed', 'entity:changed', 'world:replaced']) {
        world.events.on(event, () => CAD.View.requestRender());
      }
      CAD.Selection.events.on('changed', () => CAD.View.requestRender());
      CAD.Units.events.on('changed', () => CAD.View.requestRender());
      CAD.Grid.events.on('changed', () => CAD.View.requestRender());
      CAD.View.requestRender();
    },

    drawDimension,

    render(showGrid) {
      const view = CAD.View;
      const ctx = view.ctx;
      const canvas = view.canvas;
      if (!ctx) return;

      ctx.fillStyle = '#141414';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (showGrid && view.gridVisible) drawGrid(ctx, canvas, view.camera);

      for (const id of CAD.App.world.query('geometry', 'style')) {
        if (!CAD.Layers.isVisible(CAD.App.world.get(id))) continue;
        drawEntity(ctx, id);
      }

      drawDimensions(ctx);

      for (const overlay of view.overlays) overlay(ctx);
    },
  };
})(window.CAD = window.CAD || {});
