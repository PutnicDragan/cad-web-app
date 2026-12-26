(function (CAD) {
  'use strict';

  function drawGrid(ctx, canvas, camera) {
    const step = CAD.Units.gridStep();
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

    const majorSize = step * 10 * camera.zoom;
    if (majorSize >= 20) {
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

  CAD.Render = {
    init() {
      const world = CAD.App.world;
      for (const event of ['entity:added', 'entity:removed', 'entity:changed', 'world:replaced']) {
        world.events.on(event, () => CAD.View.requestRender());
      }
      CAD.Selection.events.on('changed', () => CAD.View.requestRender());
      CAD.Units.events.on('changed', () => CAD.View.requestRender());
      CAD.View.requestRender();
    },

    render(showGrid) {
      const view = CAD.View;
      const ctx = view.ctx;
      const canvas = view.canvas;
      if (!ctx) return;

      ctx.fillStyle = '#0d1117';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (showGrid) drawGrid(ctx, canvas, view.camera);

      for (const id of CAD.App.world.query('geometry', 'style')) {
        drawEntity(ctx, id);
      }

      for (const overlay of view.overlays) overlay(ctx);
    },
  };
})(window.CAD = window.CAD || {});
