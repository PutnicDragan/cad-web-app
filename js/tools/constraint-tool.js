(function (CAD) {
  'use strict';

  let pendingType = null;
  let first = null;

  CAD.ConstraintTool = {
    pick(type) {
      CAD.Tools.set('constrain');
      pendingType = type;
      first = null;
      CAD.StatusBar.flash(type === 'coincident' ? 'Select first point' : 'Select first line');
    },
  };

  CAD.Tools.register('constrain', {
    cursor: 'crosshair',

    deactivate() {
      pendingType = null;
      first = null;
    },

    onMouseDown(pos) {
      if (!pendingType) return;
      if (pendingType === 'coincident') {
        const p = CAD.Picking.pickPoint(pos.world.x, pos.world.y);
        if (!p) {
          CAD.StatusBar.flash('No key point here');
          return;
        }
        if (!first) {
          first = p;
          CAD.StatusBar.flash('Select second point');
          return;
        }
        CAD.History.run('coincident constraint', () => CAD.Constraints.add('coincident', [first, p]));
      } else {
        const id = CAD.Picking.pickBody(pos.world.x, pos.world.y, ['line']);
        if (id == null) {
          CAD.StatusBar.flash('Select a line');
          return;
        }
        if (!first) {
          first = { id };
          CAD.StatusBar.flash('Select second line');
          return;
        }
        CAD.History.run(pendingType + ' constraint', () => CAD.Constraints.add(pendingType, [first, { id }]));
      }
      CAD.StatusBar.flash('Constraint added');
      CAD.Tools.set('select');
    },

    onEscape() {
      pendingType = null;
      first = null;
      CAD.Tools.set('select');
    },
  });
})(window.CAD = window.CAD || {});
