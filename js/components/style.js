(function (CAD) {
  'use strict';

  const DEFAULTS = { strokeColor: '#e8e8e8', fillColor: null, strokeWidth: 2 };

  const Style = {
    create(partial) {
      return Object.assign({}, DEFAULTS, partial || {});
    },
    fromDraft() {
      return Style.create({
        strokeColor: CAD.DraftStyle.strokeColor,
        fillColor: CAD.DraftStyle.fillColor,
        strokeWidth: CAD.DraftStyle.strokeWidth,
      });
    },
  };

  const DraftStyle = Object.assign({
    events: new CAD.Emitter(),
    set(patch) {
      Object.assign(this, patch);
      this.events.emit('changed');
    },
  }, Style.create());

  CAD.Style = Style;
  CAD.DraftStyle = DraftStyle;
})(window.CAD = window.CAD || {});
