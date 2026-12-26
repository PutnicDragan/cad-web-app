(function (CAD) {
  'use strict';

  const STORAGE_KEY = 'cad-studio-grid';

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
    snapTarget: 'sub',

    config(system) {
      return configs[system || CAD.Units.system];
    },

    subStep() {
      return this.config().sub;
    },

    mainStep() {
      return Math.max(this.config().main, this.config().sub * 2);
    },

    snapStep() {
      return this.snapTarget === 'main' ? this.mainStep() : this.subStep();
    },

    setSnapTarget(target) {
      if (target !== 'sub' && target !== 'main') return;
      this.snapTarget = target;
      this.savePreferences();
      this.events.emit('changed');
    },

    setSub(valueMM) {
      if (!(valueMM > 0)) return;
      this.config().sub = valueMM;
      this.savePreferences();
      this.events.emit('changed');
    },

    setMain(valueMM) {
      if (!(valueMM > 0)) return;
      this.config().main = valueMM;
      this.savePreferences();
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

    savePreferences() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...configs, snapTarget: this.snapTarget }));
      } catch (err) { /* storage unavailable */ }
    },

    loadPreferences() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        for (const system of Object.keys(configs)) {
          const saved = data[system];
          if (saved && saved.sub > 0 && saved.main > 0) {
            configs[system] = { sub: saved.sub, main: saved.main };
          }
        }
        if (data.snapTarget === 'main' || data.snapTarget === 'sub') {
          this.snapTarget = data.snapTarget;
        }
      } catch (err) { /* ignore corrupt prefs */ }
      this.events.emit('changed');
    },
  };
})(window.CAD = window.CAD || {});
