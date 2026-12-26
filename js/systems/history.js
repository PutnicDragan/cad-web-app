(function (CAD) {
  'use strict';

  const MAX_HISTORY = 100;
  const undoStack = [];
  const redoStack = [];
  const events = new CAD.Emitter();
  let world = null;

  function snapshot() {
    return JSON.stringify(world.serialize());
  }

  function restore(snap) {
    world.deserialize(JSON.parse(snap));
  }

  function pushUndo(snap) {
    undoStack.push(snap);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    events.emit('changed');
  }

  CAD.History = {
    events,

    init(w) {
      world = w;
    },

    run(label, fn) {
      const before = snapshot();
      fn();
      if (snapshot() !== before) pushUndo(before);
    },

    begin(label) {
      const before = snapshot();
      let settled = false;
      return {
        commit() {
          if (settled) return;
          settled = true;
          if (snapshot() !== before) pushUndo(before);
        },
        rollback() {
          if (settled) return;
          settled = true;
          restore(before);
        },
      };
    },

    undo() {
      if (undoStack.length === 0) return;
      redoStack.push(snapshot());
      restore(undoStack.pop());
      events.emit('changed');
    },

    redo() {
      if (redoStack.length === 0) return;
      undoStack.push(snapshot());
      restore(redoStack.pop());
      events.emit('changed');
    },

    canUndo() {
      return undoStack.length > 0;
    },

    canRedo() {
      return redoStack.length > 0;
    },
  };
})(window.CAD = window.CAD || {});
