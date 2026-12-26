# CAD Studio

A modern 2D CAD web application with an event-driven ECS (Entity Component System) core.
Current version: **v2.0.0**.

## Features

- **Units**: Unitless, Metric (mm/cm/m), and Imperial (in/ft) systems with a settings panel
  - Geometry is stored in millimeters internally; switching units never rescales drawings
  - Grid snapping and all readouts (status bar, live dimensions, selection info) follow the active units
  - Unit preference persists across sessions and is included in project save/export files
- **Drawing tools**: Line, Rectangle, Circle, Polyline
- **Select & move**: Click to select, drag to move elements
- **Editing suite**: Undo/redo, copy/paste, duplicate, delete, arrow-key nudge
- **Pan & zoom**: Pan with H key, middle mouse, or Alt+drag; zoom with scroll wheel
- **Grid snapping**: Unit-aware grid with major lines every 10 steps
- **Live dimensions**: See length, size, or radius while drawing
- **Properties panel**: Edit stroke color, fill color, and stroke width
- **Selection info**: View dimensions of selected elements
- **Project I/O**: Autosave to browser storage, Save/Load, JSON import/export, PNG export

## Architecture (v2.0.0)

The codebase is a set of plain-script modules under a `CAD` namespace — no build step,
and it still works when opened directly from `file://`.

```
js/
├── core/           # Robust kernel
│   ├── events.js   #   Emitter — pub/sub used by every module
│   ├── ecs.js      #   World — entities, components, queries, serialization
│   └── view.js     #   Camera, coordinate transforms, render scheduler, overlays
├── components/     # Data shapes stored on entities
│   ├── geometry.js #   Geometry component factories + pure ops (move/bounds/hit-test/trace)
│   └── style.js    #   Style component + draft style state
├── systems/        # Cross-cutting logic reacting to world events
│   ├── history.js  #   Undo/redo with transactional commands (run/begin/commit/rollback)
│   └── render.js   #   Grid + entity rendering, selection highlights
├── services/       # Application services
│   ├── units.js        # Unit systems, formatting, snapping, preferences
│   ├── selection.js    # Current selection + events
│   ├── editing.js      # Copy/paste/duplicate/delete/nudge actions
│   └── persistence.js  # Autosave, localStorage, JSON import/export, PNG export
├── tools/          # Pluggable interaction tools
│   ├── registry.js     # Tool registry, mouse/keyboard routing, global shortcuts
│   ├── basic-tools.js  # Pan and select/move tools
│   ├── draw-tools.js   # Factory producing line/rect/circle drag tools
│   └── polyline.js     # Click-to-place polyline tool
├── ui/             # DOM bindings
│   ├── panels.js   # Toolbar, properties, units, selection, project panels
│   └── statusbar.js    # Coordinates, element count, version, notifications
└── app.js          # Bootstrap: wires modules together
```

### How to extend it

- **New shape/tool**: add a file in `tools/` that calls `CAD.Tools.register(...)` and include it in `index.html`.
  Drag-based shapes can reuse the factory in `tools/draw-tools.js`.
- **New component** (e.g. text, layer): add a component factory in `components/`, create entities with it,
  and let a new system in `systems/` react to `entity:changed` events.
- All mutations that should be undoable go through `CAD.History.run(...)` or `CAD.History.begin(...)`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| V | Select tool |
| H | Pan tool |
| L | Line tool |
| R | Rectangle tool |
| C | Circle tool |
| P | Polyline tool |
| Enter | Finish polyline |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo |
| Ctrl+C / Ctrl+V | Copy / paste |
| Ctrl+D | Duplicate |
| Ctrl+S | Save to browser storage |
| Arrows (Shift = fine) | Nudge selection |
| Delete | Delete selection |
| Esc | Deselect / cancel |

## Changelog

- **v2.0.0** — ECS architecture rework: modular core (world, events, view), systems, services, and pluggable tools
- **v1.1.0** — Unit systems: Unitless, Metric (mm/cm/m), Imperial (in/ft), with unit-aware grid snapping and readouts
- **v1.0.0** — Polyline tool: click to place points, Enter or double-click to finish
- **v0.3.0** — Project I/O: localStorage autosave, Save/Load, JSON import/export, PNG export
- **v0.2.0** — Editing suite: undo/redo, copy/paste/duplicate, nudge, live dimensions
- **v0.1.0** — Initial release: line, rectangle, circle, select/move, pan/zoom, grid

## Getting Started

Open `index.html` in any modern browser. No build step or dependencies required.
