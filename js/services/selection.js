(function (CAD) {
  'use strict';

  CAD.Selection = {
    id: null,
    events: new CAD.Emitter(),

    select(id) {
      if (this.id === id) return;
      this.id = id;
      this.events.emit('changed', { id });
    },

    get() {
      if (this.id === null || !CAD.App.world.has(this.id)) return null;
      return CAD.App.world.get(this.id);
    },
  };
})(window.CAD = window.CAD || {});
