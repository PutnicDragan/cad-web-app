(function (CAD) {
  'use strict';

  const world = new CAD.World();
  CAD.App = { world, version: '4.4.0' };

  CAD.View.init(
    document.getElementById('canvas-container'),
    document.getElementById('canvas')
  );
  CAD.Units.loadPreferences();
  CAD.Grid.loadPreferences();
  CAD.History.init(world);
  CAD.Render.init();
  CAD.Snapping.init();
  CAD.Constraints.init(world);
  CAD.Persistence.init(world);
  CAD.Tools.init();
  CAD.Panels.init();
  CAD.StatusBar.init();
  CAD.Console.init();
  CAD.Tooltips.init();
  CAD.Interactions.init();

  world.events.on('entity:removed', ({ id }) => {
    CAD.Dimensions.removeDependents(id);
    CAD.Constraints.removeDependents(id);
  });

  world.events.on('world:replaced', () => {
    if (CAD.Selection.id !== null && !world.has(CAD.Selection.id)) CAD.Selection.select(null);
  });

  CAD.Persistence.loadLocal(true);
  CAD.Tools.set('select');
})(window.CAD = window.CAD || {});
