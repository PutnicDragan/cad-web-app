(function (CAD) {
  'use strict';

  const MAX_HISTORY = 100;
  const undoStack = [];
  const redoStack = [];
  const events = new CAD.Emitter();
  let world = null;
  let counter = 0;

  function snapshot() {
    return JSON.stringify(world.serialize());
  }

  function restore(snap) {
    world.deserialize(JSON.parse(snap));
  }

  function makeEntry(label, snap) {
    return { id: ++counter, label, snap, time: Date.now() };
  }

  function pushUndo(entry) {
    undoStack.push(entry);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    events.emit('changed');
  }

  function doUndo() {
    if (undoStack.length === 0) return;
    const entry = undoStack.pop();
    redoStack.push(makeEntry(entry.label, snapshot()));
    restore(entry.snap);
    events.emit('changed');
  }

  function doRedo() {
    if (redoStack.length === 0) return;
    const entry = redoStack.pop();
    undoStack.push(makeEntry(entry.label, snapshot()));
    restore(entry.snap);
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
      if (snapshot() !== before) pushUndo(makeEntry(label, before));
    },

    begin(label) {
      const before = snapshot();
      let settled = false;
      return {
        commit() {
          if (settled) return;
          settled = true;
          if (snapshot() !== before) pushUndo(makeEntry(label, before));
        },
        rollback() {
          if (settled) return;
          settled = true;
          restore(before);
        },
      };
    },

    undo() {
      doUndo();
    },

    redo() {
      doRedo();
    },

    goTo(id) {
      if (!undoStack.some((e) => e.id === id)) return;
      let guard = 0;
      while (undoStack.length > 0 && undoStack[undoStack.length - 1].id !== id && guard++ < 1000) {
        doUndo();
      }
      if (undoStack.length > 0 && undoStack[undoStack.length - 1].id === id) doUndo();
    },

    list() {
      return {
        past: undoStack.map((e) => ({ id: e.id, label: e.label, time: e.time })),
        future: redoStack.map((e) => ({ id: e.id, label: e.label, time: e.time })),
      };
    },

    canUndo() {
      return undoStack.length > 0;
    },

    canRedo() {
      return redoStack.length > 0;
    },
  };
})(window.CAD = window.CAD || {});
