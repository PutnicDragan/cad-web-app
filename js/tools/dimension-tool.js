(function (CAD) {
  'use strict';

  let phase = 'points';
  let pendingA = null;
  let pendingDim = null;
  let removeOverlay = null;

  function reset() {
    phase = 'points';
    pendingA = null;
    pendingDim = null;
  }

  function updatePlacement() {
    if (!pendingDim) return;
    const mouse = { x: CAD.View.mouse.worldX, y: CAD.View.mouse.worldY };
    if (pendingDim.kind === 'linear') {
      const A = CAD.Dimensions.getRefPoint(pendingDim.refA);
      const B = CAD.Dimensions.getRefPoint(pendingDim.refB);
      if (!A || !B) return;
      let dx = B.x - A.x;
      let dy = B.y - A.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      const nx = -dy;
      const ny = dx;
      pendingDim.offset = (mouse.x - A.x) * nx + (mouse.y - A.y) * ny;
    } else {
      const g = CAD.App.world.getComponent(pendingDim.ref.id, 'geometry');
      if (!g) return;
      pendingDim.angle = Math.atan2(mouse.y - g.cy, mouse.x - g.cx);
    }
  }

  function startPlacement(dim) {
    pendingDim = dim;
    phase = 'place';
    updatePlacement();
    CAD.StatusBar.flash('Move to position the dimension, click to place, Esc to cancel');
    CAD.View.requestRender();
  }

  function handlePoint(ref) {
    if (!pendingA) {
      pendingA = ref;
      CAD.StatusBar.flash('Select second point');
      CAD.View.requestRender();
      return;
    }
    const refA = pendingA;
    pendingA = null;
    startPlacement(CAD.Dimensions.linear(refA, ref));
  }

  function confirmPlacement() {
    if (!pendingDim) return;
    const dim = pendingDim;
    CAD.History.run('add dimension', () => CAD.App.world.create({ dimension: dim }));
    reset();
    CAD.View.requestRender();
  }

  function drawOverlay(ctx) {
    if (phase === 'place' && pendingDim) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      CAD.Render.drawDimension(ctx, pendingDim, false);
      ctx.restore();
      return;
    }
    if (phase === 'points' && pendingA) {
      const view = CAD.View;
      const p = pendingA.id != null
        ? CAD.Dimensions.getRefPoint(pendingA)
        : pendingA;
      if (!p) return;
      const m = { x: CAD.Snapping.current.x, y: CAD.Snapping.current.y };
      const a = view.worldToScreen(p.x, p.y);
      const b = view.worldToScreen(m.x, m.y);
      ctx.save();
      ctx.strokeStyle = CAD.Dimensions.color;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = CAD.Dimensions.color;
      ctx.beginPath();
      ctx.rect(a.x - 3, a.y - 3, 6, 6);
      ctx.fill();
      ctx.restore();
    }
  }

  CAD.Tools.register('dimension', {
    cursor: 'crosshair',

    activate() {
      removeOverlay = CAD.View.addOverlay(drawOverlay);
    },

    deactivate() {
      if (removeOverlay) removeOverlay();
      removeOverlay = null;
      reset();
    },

    onMouseDown(pos) {
      if (phase === 'place') {
        confirmPlacement();
        return;
      }
      const x = pos.world.x;
      const y = pos.world.y;
      const point = CAD.Picking.pickPoint(x, y);
      if (point) {
        handlePoint(point);
        return;
      }
      const radialId = CAD.Picking.pickBody(x, y, ['circle', 'arc']);
      if (radialId != null) {
        startPlacement(CAD.Dimensions.radial({ id: radialId }));
        return;
      }
      const lineId = CAD.Picking.pickBody(x, y, ['line']);
      if (lineId != null) {
        startPlacement(CAD.Dimensions.linear({ id: lineId, point: 'start' }, { id: lineId, point: 'end' }));
        return;
      }
      handlePoint({ x: CAD.Snapping.current.x, y: CAD.Snapping.current.y });
    },

    onMouseMove() {
      if (phase === 'place') {
        updatePlacement();
        CAD.View.requestRender();
      }
    },

    onEscape() {
      if (phase === 'place') {
        pendingDim = null;
        phase = 'points';
      }
      pendingA = null;
      CAD.View.requestRender();
    },
  });
})(window.CAD = window.CAD || {});
