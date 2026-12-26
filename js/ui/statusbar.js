(function (CAD) {
  'use strict';

  let flashTimer = null;

  function updateCoords() {
    const mouse = CAD.View.mouse;
    document.getElementById('status-coords').textContent =
      `X: ${CAD.Units.formatLength(mouse.worldX)}, Y: ${CAD.Units.formatLength(mouse.worldY)}`;
  }

  function updateCount() {
    const n = CAD.App.world.query('geometry').length;
    document.getElementById('status-count').textContent = `${n} element${n !== 1 ? 's' : ''}`;
  }

  CAD.StatusBar = {
    init() {
      document.getElementById('status-version').textContent = `v${CAD.App.version}`;
      CAD.View.events.on('mouse:moved', updateCoords);
      CAD.Units.events.on('changed', updateCoords);
      for (const event of ['entity:added', 'entity:removed', 'world:replaced']) {
        CAD.App.world.events.on(event, updateCount);
      }
      updateCoords();
      updateCount();
    },

    flash(text) {
      const el = document.getElementById('status-flash');
      el.textContent = text;
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => { el.textContent = ''; }, 2500);
    },
  };
})(window.CAD = window.CAD || {});
