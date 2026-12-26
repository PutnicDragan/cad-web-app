(function (CAD) {
  'use strict';

  const View = {
    camera: { x: 0, y: 0, zoom: 1 },
    mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
    events: new CAD.Emitter(),
    overlays: new Set(),
    gridVisible: true,
    _panning: null,
    _scheduled: false,

    init(container, canvas) {
      this.container = container;
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => {
        this.resize();
        this.requestRender();
      });
      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        this.zoomAt(e.clientX - rect.left, e.clientY - rect.top, e.deltaY > 0 ? 0.9 : 1.1);
      }, { passive: false });
    },

    resize() {
      const rect = this.container.getBoundingClientRect();
      this.canvas.width = rect.width;
      this.canvas.height = rect.height;
    },

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.canvas.width / 2) / this.camera.zoom - this.camera.x,
        y: (sy - this.canvas.height / 2) / this.camera.zoom - this.camera.y,
      };
    },

    worldToScreen(wx, wy) {
      return {
        x: (wx + this.camera.x) * this.camera.zoom + this.canvas.width / 2,
        y: (wy + this.camera.y) * this.camera.zoom + this.canvas.height / 2,
      };
    },

    requestRender() {
      if (this._scheduled) return;
      this._scheduled = true;
      requestAnimationFrame(() => {
        this._scheduled = false;
        CAD.Render.render(true);
      });
    },

    addOverlay(fn) {
      this.overlays.add(fn);
      this.requestRender();
      return () => {
        this.overlays.delete(fn);
        this.requestRender();
      };
    },

    setGridVisible(visible) {
      this.gridVisible = visible;
      this.events.emit('grid:changed');
      this.requestRender();
    },

    zoomBy(factor) {
      this.camera.zoom = Math.max(0.1, Math.min(5, this.camera.zoom * factor));
      this.events.emit('camera:changed');
      this.requestRender();
    },

    zoomAt(sx, sy, factor) {
      const worldBefore = this.screenToWorld(sx, sy);
      this.zoomBy(factor);
      const worldAfter = this.screenToWorld(sx, sy);
      this.camera.x += worldBefore.x - worldAfter.x;
      this.camera.y += worldBefore.y - worldAfter.y;
      this.events.emit('camera:changed');
      this.requestRender();
    },

    zoomToFit() {
      const ids = CAD.App.world.query('geometry');
      if (ids.length === 0) {
        this.camera = { x: 0, y: 0, zoom: 1 };
      } else {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const id of ids) {
          const b = CAD.Geo.bounds(CAD.App.world.getComponent(id, 'geometry'));
          minX = Math.min(minX, b.minX);
          minY = Math.min(minY, b.minY);
          maxX = Math.max(maxX, b.maxX);
          maxY = Math.max(maxY, b.maxY);
        }
        const padding = 50;
        const availW = this.canvas.width - padding * 2;
        const availH = this.canvas.height - padding * 2;
        const zoomX = availW / Math.max(1, maxX - minX);
        const zoomY = availH / Math.max(1, maxY - minY);
        this.camera.zoom = Math.min(zoomX, zoomY, 2);
        this.camera.x = -((minX + maxX) / 2);
        this.camera.y = -((minY + maxY) / 2);
      }
      this.events.emit('camera:changed');
      this.requestRender();
    },

    startPan(sx, sy) {
      this._panning = { sx, sy, camX: this.camera.x, camY: this.camera.y };
      this.canvas.style.cursor = 'grabbing';
    },

    updatePan(sx, sy) {
      if (!this._panning) return;
      this.camera.x = this._panning.camX - (sx - this._panning.sx) / this.camera.zoom;
      this.camera.y = this._panning.camY - (sy - this._panning.sy) / this.camera.zoom;
      this.events.emit('camera:changed');
      this.requestRender();
    },

    endPan() {
      this._panning = null;
    },

    isPanning() {
      return this._panning !== null;
    },
  };

  CAD.View = View;
})(window.CAD = window.CAD || {});
