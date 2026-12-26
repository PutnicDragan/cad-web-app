(function (CAD) {
  'use strict';

  /**
   * Entity Component System world. Entities are plain objects holding a map of
   * named components (geometry, style, dimension, constraint, ...). All component
   * data must be JSON-serializable so the world can be snapshotted for history
   * and persistence.
   */
  class World {
    constructor() {
      this._entities = new Map();
      this.nextId = 1;
      this.events = new CAD.Emitter();
    }

    create(components) {
      const id = this.nextId++;
      const comps = Object.assign({}, components);
      if (CAD.Layers && !comps.layer) comps.layer = { layerId: CAD.Layers.currentId };
      this._entities.set(id, { components: comps });
      this.events.emit('entity:added', { id });
      return id;
    }

    has(id) {
      return this._entities.has(id);
    }

    get(id) {
      const entity = this._entities.get(id);
      return entity ? entity.components : undefined;
    }

    getComponent(id, type) {
      const entity = this._entities.get(id);
      return entity ? entity.components[type] : undefined;
    }

    setComponent(id, type, data) {
      const entity = this._entities.get(id);
      if (!entity) return;
      entity.components[type] = data;
      this.events.emit('entity:changed', { id, component: type });
    }

    updateComponent(id, type, fn) {
      const component = this.getComponent(id, type);
      if (!component) return;
      fn(component);
      this.events.emit('entity:changed', { id, component: type });
    }

    remove(id) {
      if (!this._entities.has(id)) return;
      this._entities.delete(id);
      this.events.emit('entity:removed', { id });
    }

    query(...types) {
      const result = [];
      for (const [id, entity] of this._entities) {
        if (types.every((type) => entity.components[type])) result.push(id);
      }
      return result;
    }

    serialize() {
      return {
        nextId: this.nextId,
        entities: [...this._entities].map(([id, entity]) => ({ id, components: entity.components })),
      };
    }

    deserialize(data) {
      this._entities.clear();
      this.nextId = 1;
      for (const entry of data.entities) {
        this._entities.set(entry.id, { components: entry.components });
        this.nextId = Math.max(this.nextId, entry.id + 1);
      }
      if (data.nextId) this.nextId = Math.max(this.nextId, data.nextId);
      this.events.emit('world:replaced', {});
    }
  }

  CAD.World = World;
})(window.CAD = window.CAD || {});
