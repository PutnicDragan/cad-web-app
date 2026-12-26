(function (CAD) {
  'use strict';

  const DEFAULTS = {
    unitless: { sub: 10, main: 100 },
    metric: { sub: 10, main: 100 },
    imperial: { sub: 25.4, main: 304.8 },
  };

  const configs = JSON.parse(JSON.stringify(DEFAULTS));

  function activeUnit() {
    const sys = CAD.Units.SYSTEMS[CAD.Units.system];
    return sys.units[CAD.Units.unit] || sys.units[sys.defaultUnit];
  }

  CAD.Grid = {
    events: new CAD.Emitter(),

    config(system) {
      return configs[system || CAD.Units.system];
    },

    subStep() {
      return this.config().sub;
    },

    mainStep() {
      return Math.max(this.config().main, this.config().sub * 2);
    },

    setSub(valueMM) {
      if (!(valueMM > 0)) return;
      this.config().sub = valueMM;
      this.events.emit('changed');
    },

    setMain(valueMM) {
      if (!(valueMM > 0)) return;
      this.config().main = valueMM;
      this.events.emit('changed');
    },

    toDisplay(mm) {
      return mm / activeUnit().factor;
    },

    fromDisplay(value) {
      return value * activeUnit().factor;
    },

    unitLabel() {
      return activeUnit().label || 'units';
    },
  };
})(window.CAD = window.CAD || {});
