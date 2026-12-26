(function (CAD) {
  'use strict';

  let counter = 1;

  CAD.Layers = {
    events: new CAD.Emitter(),
    layers: [{ id: '0', name: 'Layer 1', visible: true }],
    currentId: '0',

    add(name) {
      const id = String(counter++);
      this.layers.push({ id, name: name || `Layer ${this.layers.length + 1}`, visible: true });
      this.events.emit('changed');
      return id;
    },

    remove(id) {
      if (this.layers.length <= 1) return;
      this.layers = this.layers.filter((l) => l.id !== id);
      if (this.currentId === id) this.currentId = this.layers[0].id;
      for (const entityId of CAD.App.world.query()) {
        const components = CAD.App.world.get(entityId);
        if (components.layer && components.layer.layerId === id) {
          CAD.App.world.setComponent(entityId, 'layer', { layerId: this.currentId });
        }
      }
      this.events.emit('changed');
      CAD.View.requestRender();
    },

    setVisible(id, visible) {
      const layer = this.get(id);
      if (!layer) return;
      layer.visible = visible;
      this.events.emit('changed');
      CAD.View.requestRender();
    },

    setCurrent(id) {
      if (!this.get(id)) return;
      this.currentId = id;
      this.events.emit('changed');
    },

    get(id) {
      return this.layers.find((l) => l.id === id);
    },

    isVisible(components) {
      if (!components || !components.layer) return true;
      const layer = this.get(components.layer.layerId);
      return layer ? layer.visible : true;
    },

    serialize() {
      return {
        counter,
        currentId: this.currentId,
        layers: this.layers.map((l) => ({ ...l })),
      };
    },

    deserialize(data) {
      if (!data || !Array.isArray(data.layers) || data.layers.length === 0) return;
      this.layers = data.layers;
      counter = data.counter || data.layers.length + 1;
      this.currentId = data.currentId || data.layers[0].id;
      this.events.emit('changed');
      CAD.View.requestRender();
    },
  };
})(window.CAD = window.CAD || {});
