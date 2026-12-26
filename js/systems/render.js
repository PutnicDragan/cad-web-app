(function (CAD) {
  'use strict';

  function drawGrid(ctx, canvas, camera) {
    const step = CAD.Grid.subStep();
    const gridSize = step * camera.zoom;
    if (gridSize < 4) return;

    const offsetX = ((-camera.x * camera.zoom + canvas.width / 2) % gridSize + gridSize) % gridSize;
    const offsetY = ((-camera.y * camera.zoom + canvas.height / 2) % gridSize + gridSize) % gridSize;

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offsetX; x < canvas.width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
    }
    for (let y = offsetY; y < canvas.height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();

    const majorSize = CAD.Grid.mainStep() * camera.zoom;
    if (majorSize >= 20 && CAD.Grid.mainStep() > step) {
      const majorOffsetX = ((-camera.x * camera.zoom + canvas.width / 2) % majorSize + majorSize) % majorSize;
      const majorOffsetY = ((-camera.y * camera.zoom + canvas.height / 2) % majorSize + majorSize) % majorSize;
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      for (let x = majorOffsetX; x < canvas.width; x += majorSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
      }
      for (let y = majorOffsetY; y < canvas.height; y += majorSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
      }
      ctx.stroke();
    }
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

  function drawDimensions(ctx) {
    const view = CAD.View;
    for (const id of CAD.App.world.query('dimension')) {
      if (!CAD.Layers.isVisible(CAD.App.world.get(id))) continue;
      const dim = CAD.App.world.getComponent(id, 'dimension');
      const info = CAD.Dimensions.drawInfo(dim);
      if (!info) continue;
      const selected = CAD.Selection.id === id;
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
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      drawArrow(ctx, a, b);
      drawArrow(ctx, b, a);

      const s = view.worldToScreen(info.textPos.x, info.textPos.y);
      ctx.font = '12px Inter, sans-serif';
      const w = ctx.measureText(info.text).width + 8;
      ctx.fillStyle = 'rgba(13, 17, 23, 0.85)';
      ctx.fillRect(s.x - w / 2, s.y - 10, w, 16);
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(info.text, s.x, s.y + 2);
      ctx.textAlign = 'start';
      ctx.restore();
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
