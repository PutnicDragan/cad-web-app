(function (CAD) {
  'use strict';

  let pendingA = null;
  let removeOverlay = null;

  function createDim(dim, label) {
    CAD.History.run(label, () => CAD.App.world.create({ dimension: dim }));
  }

  function handlePoint(ref) {
    if (!pendingA) {
      pendingA = ref;
      CAD.StatusBar.flash('Select second point');
    } else {
      createDim(CAD.Dimensions.linear(pendingA, ref), 'add dimension');
      pendingA = null;
    }
    CAD.View.requestRender();
  }

  function drawOverlay(ctx) {
    if (!pendingA) return;
    const view = CAD.View;
    const p = pendingA.id != null
      ? CAD.Geo.getRefPoint(CAD.App.world.getComponent(pendingA.id, 'geometry'), pendingA.point)
      : pendingA;
    if (!p) return;
    const m = { x: CAD.Units.snap(view.mouse.worldX), y: CAD.Units.snap(view.mouse.worldY) };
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

  CAD.Tools.register('dimension', {
    cursor: 'crosshair',

    activate() {
      removeOverlay = CAD.View.addOverlay(drawOverlay);
    },

    deactivate() {
      if (removeOverlay) removeOverlay();
      removeOverlay = null;
      pendingA = null;
    },

    onMouseDown(pos) {
      const x = pos.world.x;
      const y = pos.world.y;
      const point = CAD.Picking.pickPoint(x, y);
      if (point) {
        handlePoint(point);
        return;
      }
      const radialId = CAD.Picking.pickBody(x, y, ['circle', 'arc']);
      if (radialId != null) {
        createDim(CAD.Dimensions.radial({ id: radialId }), 'add radial dimension');
        return;
      }
      const lineId = CAD.Picking.pickBody(x, y, ['line']);
      if (lineId != null) {
        createDim(
          CAD.Dimensions.linear({ id: lineId, point: 'start' }, { id: lineId, point: 'end' }),
          'add linear dimension'
        );
        return;
      }
      handlePoint({ x: CAD.Units.snap(x), y: CAD.Units.snap(y) });
    },

    onEscape() {
      pendingA = null;
      CAD.View.requestRender();
    },
  });
})(window.CAD = window.CAD || {});
