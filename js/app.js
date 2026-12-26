(function (CAD) {
  'use strict';

  const world = new CAD.World();
  CAD.App = { world, version: '2.0.0' };

  CAD.View.init(
    document.getElementById('canvas-container'),
    document.getElementById('canvas')
  );
  CAD.Units.loadPreferences();
  CAD.History.init(world);
  CAD.Render.init();
  CAD.Persistence.init(world);
  CAD.Tools.init();
  CAD.Panels.init();
  CAD.StatusBar.init();

  world.events.on('world:replaced', () => {
    if (CAD.Selection.id !== null && !world.has(CAD.Selection.id)) CAD.Selection.select(null);
  });

  CAD.Persistence.loadLocal(true);
  CAD.Tools.set('select');
})(window.CAD = window.CAD || {});
