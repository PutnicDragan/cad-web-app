# CAD Studio

A modern 2D CAD web application with an event-driven ECS (Entity Component System) core,
associative dimensions, and a geometric constraint solver.
Current version: **v4.4.0**.

## Features

- **Command console**: AutoCAD-style command line at the bottom — type commands
  (`LINE`, `CIRCLE`, `UNDO`, `ROTATE 90`, `UNITS METRIC`, `HELP`…), navigate history
  with ↑/↓, focus with `` ` ``
- **Rich ribbon tooltips**: hover any ribbon button or status toggle for a themed
  tooltip with title, description, usage, and keyboard shortcut
- **Configurable grid**: sub-grid and main-grid sizes, configured per unit system
  (unitless / metric / imperial) and displayed in the active units; grid lines are
  drawn in world coordinates (always aligned with geometry when panning), with
  origin axes and persisted configuration
- **Smart snapping (candidate-based)**: endpoint, midpoint, center, quadrant,
  intersection, and nearest object snaps with priorities (intersection >
  endpoint > center > midpoint > quadrant > nearest) and distinct markers per
  type; each mode can be toggled individually from the console
  (`ENDPOINT OFF`, `CENTER ON`, …), groups from the status bar
- **Grid snapping**: snap to the sub-grid or main-grid (Grid panel, persisted),
  with grid marker feedback
- **Layers**: add/delete layers, toggle visibility, set the current layer; new entities
  are auto-assigned, hidden layers are excluded from rendering and picking
- **History timeline**: every change is labeled and listed in the History panel —
  click any past entry to jump back to that state
- **Dynamic UI motion**: hover lift/press animations, click ripples, animated
  ribbon tab indicator, fading tooltips and console output
- **Movable layout**: the side panel can be dragged — dock left, dock right, or
  float anywhere; collapse the whole panel or individual sections; collapse the
  console output. Layout state is persisted
- **AutoCAD-style ribbon UI**: tabbed Home / Modify / Dimensions / View ribbon with grouped commands and large/small buttons, plus Grid and Snap toggles in the status bar

- **Units**: Unitless, Metric (mm/cm/m), and Imperial (in/ft) systems with a settings panel
  - Geometry is stored in millimeters internally; switching units never rescales drawings
  - Grid snapping and all readouts (status bar, live dimensions, selection info) follow the active units
- **Drawing tools**: Line, Rectangle, Circle, Polyline, Arc (3-click), Dimension
- **Dimensions (SolidWorks-inspired)**
  - Linear dimensions (line length or point-to-point distance) and radial dimensions (circle/arc radius)
  - **AutoCAD-style workflow**: pick first point → second point → move to position the dimension line
    (side and offset follow the cursor) → click to place; Esc cancels
  - Placed dimensions can be **dragged** to adjust offset (linear) or leader angle (radial)
  - AutoCAD-like visuals: extension lines with overrun, filled arrowheads, text above the dimension line
  - **Associative**: dimension values update automatically when referenced geometry changes
  - **Driving**: select a dimension and edit its value in the panel — the geometry adjusts to match
  - Dimensions are removed automatically when a referenced entity is deleted
- **Constraints**
  - Horizontal, vertical, parallel, perpendicular, coincident, and fixed
  - An iterative solver reacts to edits: lines stay level/aligned, coincident points stay joined, fixed entities are locked
  - Manage constraints from the Constraints panel; pick-mode tools for multi-reference constraints
- **Modify**: rotate (degrees) and scale (factor) around the selection's center; rects convert to polylines on rotation
- **Select & move**: Click to select, drag to move elements; dimensions are selectable too
- **Editing suite**: Undo/redo, copy/paste, duplicate, delete, arrow-key nudge
- **Pan & zoom**: Pan with H key, middle mouse, or Alt+drag; zoom with scroll wheel
- **Grid snapping**: Unit-aware grid with major lines every 10 steps
- **Live dimensions**: See length, size, or radius while drawing
- **Properties panel**: Edit stroke color, fill color, and stroke width
- **Selection info**: View dimensions of selected elements
- **Project I/O**: Autosave to browser storage, Save/Load, JSON import/export, PNG export

## Architecture (v2.0.0+, typed with JSDoc)

Plain-script modules under a `CAD` namespace — no build step, works from `file://`.
`jsconfig.json` enables `checkJs` type checking in editors and via `tsc -p jsconfig.json`;
core modules carry JSDoc typedefs (`Geometry`, `Point`, `DimRef`).

```
js/
├── core/           # Robust kernel
│   ├── events.js   #   Emitter — pub/sub used by every module
│   ├── ecs.js      #   World — entities, components, queries, serialization
│   └── view.js     #   Camera, coordinate transforms, render scheduler, overlays
├── components/     # Data shapes stored on entities
│   ├── geometry.js #   Geometry factories + ops (move/bounds/hit-test/refs/rotate/scale/arc math)
│   ├── style.js    #   Style component + draft style state
│   └── dimension.js    # Dimension entities: value, draw info, driving, references
├── systems/        # Cross-cutting logic reacting to world events
│   ├── history.js      #   Undo/redo with transactional commands (run/begin/commit/rollback)
│   ├── render.js       #   Grid + entity + dimension rendering, selection highlights
│   └── constraints.js  #   Constraint solver (horizontal/vertical/parallel/perpendicular/coincident/fixed)
├── services/       # Application services
│   ├── units.js        # Unit systems, formatting, snapping, preferences
│   ├── grid.js         #   Sub/main grid configuration per unit system
│   ├── snapping.js     #   Smart snapping: points, lines, grid + markers
│   ├── layers.js       #   Layers: visibility, current layer, persistence
│   ├── console.js      #   Command console: registry, parser, built-in commands
│   ├── selection.js    # Current selection + events
│   ├── editing.js      # Copy/paste/duplicate/delete/nudge actions
│   └── persistence.js  # Autosave, localStorage, JSON import/export, PNG export
├── tools/          # Pluggable interaction tools
│   ├── registry.js         # Tool registry, mouse/keyboard routing, global shortcuts
│   ├── picking.js          # Shared key-point / entity-body picking helpers
│   ├── basic-tools.js      # Pan and select/move tools
│   ├── draw-tools.js       # Factory producing line/rect/circle drag tools
│   ├── arc-tool.js         # 3-click arc tool
│   ├── polyline.js         # Click-to-place polyline tool
│   ├── dimension-tool.js   # Linear/radial dimension creation
│   └── constraint-tool.js  # Pick-mode creation for multi-reference constraints
├── ui/             # DOM bindings
│   ├── panels.js   # Toolbar, properties, units, modify, constraints, selection, project panels
│   ├── statusbar.js    # Coordinates, element count, version, notifications, toggles
│   ├── tooltips.js     # Rich themed tooltips for ribbon buttons and toggles
│   └── interactions.js # Panel docking/dragging, collapsible sections, ripples
└── app.js          # Bootstrap: wires modules together
```

### How to extend it

- **New shape/tool**: add a file in `tools/` that calls `CAD.Tools.register(...)` and include it in `index.html`.
  Drag-based shapes can reuse the factory in `tools/draw-tools.js`.
- **New component** (e.g. text, layer): add a component factory in `components/`, create entities with it,
  and let a new system in `systems/` react to `entity:changed` events.
- All mutations that should be undoable go through `CAD.History.run(...)` or `CAD.History.begin(...)`.
- New geometry kinds need ops in `components/geometry.js`: `trace`, `bounds`, `hitTest`, `getRefPoint`, `move`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| V | Select tool |
| H | Pan tool |
| L | Line tool |
| R | Rectangle tool |
| C | Circle tool |
| P | Polyline tool |
| A | Arc tool |
| D | Dimension tool |
| Enter | Finish polyline |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo |
| Ctrl+C / Ctrl+V | Copy / paste |
| Ctrl+D | Duplicate |
| Ctrl+S | Save to browser storage |
| Arrows (Shift = fine) | Nudge selection |
| Delete | Delete selection |
| Esc | Deselect / cancel |
| `` ` `` | Focus the command console |

## Changelog

- **v4.4.0** — UI motion overhaul: hover/press/ripple animations, animated tab indicator, movable dockable/floating side panel, collapsible sections and console, persisted layout
- **v4.3.0** — Snapping rework: candidate-based object snaps (endpoint/midpoint/center/quadrant/intersection/nearest) with priorities and per-type markers, grid snap target (sub/main) with persistence, per-mode console commands
- **v4.2.0** — AutoCAD-style dimension workflow (pick points → position → place, draggable dimensions), AutoCAD-like dimension visuals, grid system rework (world-coordinate alignment fix, origin axes, persistence)
- **v4.1.0** — Command console with built-in commands and history navigation, rich themed ribbon tooltips (title/description/usage/shortcut)
- **v4.0.0** — Configurable sub/main grids per unit system, smart snapping (points/lines/grid), layers system, history timeline with jump-to-state
- **v3.1.0** — AutoCAD-style ribbon UI: tabbed ribbon with command groups, restyled dark theme, Grid/Snap status bar toggles
- **v3.0.0** — Associative + driving dimensions, constraint solver (6 types), arc tool, rotate/scale, JSDoc + jsconfig type checking
- **v2.0.1** — Hit-test filled shapes by interior
- **v2.0.0** — ECS architecture rework: modular core (world, events, view), systems, services, and pluggable tools
- **v1.1.0** — Unit systems: Unitless, Metric (mm/cm/m), Imperial (in/ft), with unit-aware grid snapping and readouts
- **v1.0.0** — Polyline tool: click to place points, Enter or double-click to finish
- **v0.3.0** — Project I/O: localStorage autosave, Save/Load, JSON import/export, PNG export
- **v0.2.0** — Editing suite: undo/redo, copy/paste/duplicate, nudge, live dimensions
- **v0.1.0** — Initial release: line, rectangle, circle, select/move, pan/zoom, grid

## Getting Started

Open `index.html` in any modern browser. No build step or dependencies required.
For type checking: `tsc -p jsconfig.json` (requires TypeScript).
