(function (CAD) {
  'use strict';

  class Emitter {
    constructor() {
      this._handlers = new Map();
    }

    on(event, fn) {
      if (!this._handlers.has(event)) this._handlers.set(event, new Set());
      this._handlers.get(event).add(fn);
      return () => this._handlers.get(event).delete(fn);
    }

    emit(event, payload) {
      const handlers = this._handlers.get(event);
      if (!handlers) return;
      for (const fn of [...handlers]) fn(payload);
    }
  }

  CAD.Emitter = Emitter;
})(window.CAD = window.CAD || {});
