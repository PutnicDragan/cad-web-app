(function (CAD) {
  'use strict';

  let flashTimer = null;

  function updateCoords() {
    const mouse = CAD.View.mouse;
    document.getElementById('status-coords').textContent =
      `X: ${CAD.Units.formatLength(mouse.worldX)}, Y: ${CAD.Units.formatLength(mouse.worldY)}`;
  }

  function updateCount() {
    const n = CAD.App.world.query().length;
    document.getElementById('status-count').textContent = `${n} element${n !== 1 ? 's' : ''}`;
  }

  function initToggles() {
    const gridBtn = document.getElementById('toggle-grid');
    const snapBtn = document.getElementById('toggle-snap');
    const sync = () => {
      gridBtn.classList.toggle('active', CAD.View.gridVisible);
      snapBtn.classList.toggle('active', CAD.Units.snapping);
    };
    gridBtn.addEventListener('click', () => {
      CAD.View.setGridVisible(!CAD.View.gridVisible);
      sync();
    });
    snapBtn.addEventListener('click', () => {
      CAD.Units.setSnapping(!CAD.Units.snapping);
      sync();
    });
    CAD.View.events.on('grid:changed', sync);
    CAD.Units.events.on('changed', sync);
    sync();
  }

  CAD.StatusBar = {
    init() {
      document.getElementById('status-version').textContent = `v${CAD.App.version}`;
      CAD.View.events.on('mouse:moved', updateCoords);
      CAD.Units.events.on('changed', updateCoords);
      for (const event of ['entity:added', 'entity:removed', 'world:replaced']) {
        CAD.App.world.events.on(event, updateCount);
      }
      initToggles();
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
