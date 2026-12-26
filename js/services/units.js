(function (CAD) {
  'use strict';

  const SYSTEMS = {
    unitless: {
      defaultUnit: 'unit',
      gridStep: 10,
      units: { unit: { label: '', factor: 1, decimals: 0 } },
    },
    metric: {
      defaultUnit: 'mm',
      gridStep: 10,
      units: {
        mm: { label: 'mm', factor: 1, decimals: 1 },
        cm: { label: 'cm', factor: 10, decimals: 2 },
        m: { label: 'm', factor: 1000, decimals: 3 },
      },
    },
    imperial: {
      defaultUnit: 'in',
      gridStep: 25.4,
      units: {
        in: { label: 'in', factor: 25.4, decimals: 2 },
        ft: { label: 'ft', factor: 304.8, decimals: 3 },
      },
    },
  };

  const PREFS_KEY = 'cad-studio-preferences';

  const Units = {
    SYSTEMS,
    system: 'unitless',
    unit: 'unit',
    snapping: true,
    events: new CAD.Emitter(),

    gridStep() {
      return CAD.Grid ? CAD.Grid.subStep() : 10;
    },

    snap(v) {
      if (!this.snapping) return v;
      const step = this.gridStep();
      return Math.round(v / step) * step;
    },

    formatLength(mm) {
      const sys = SYSTEMS[this.system];
      const u = sys.units[this.unit] || sys.units[sys.defaultUnit];
      const value = parseFloat((mm / u.factor).toFixed(u.decimals));
      return u.label ? `${value} ${u.label}` : `${value}`;
    },

    setSystem(system) {
      if (!SYSTEMS[system]) return;
      this.system = system;
      this.unit = SYSTEMS[system].defaultUnit;
      this._changed();
    },

    setUnit(unit) {
      if (!SYSTEMS[this.system].units[unit]) return;
      this.unit = unit;
      this._changed();
    },

    apply(units) {
      if (units && SYSTEMS[units.system]) {
        this.system = units.system;
        this.unit = units.unit;
        this._changed();
      }
    },

    setSnapping(enabled) {
      this.snapping = enabled;
      this.events.emit('changed');
    },

    _changed() {
      this.savePreferences();
      this.events.emit('changed');
    },

    savePreferences() {
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify({ units: { system: this.system, unit: this.unit } }));
      } catch (err) { /* storage unavailable */ }
    },

    loadPreferences() {
      try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (!raw) return;
        const prefs = JSON.parse(raw);
        if (prefs.units && SYSTEMS[prefs.units.system]) {
          this.system = prefs.units.system;
          this.unit = prefs.units.unit;
        }
      } catch (err) { /* ignore corrupt prefs */ }
    },
  };

  CAD.Units = Units;
})(window.CAD = window.CAD || {});
