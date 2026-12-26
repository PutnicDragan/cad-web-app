# CAD Studio

A modern 2D CAD web application built with vanilla HTML5 Canvas, JavaScript, and CSS.
Current version: **v1.1.0**.

## Features

- **Units**: Unitless, Metric (mm/cm/m), and Imperial (in/ft) systems with a settings panel
  - Geometry is stored in millimeters internally; switching units never rescales drawings
  - Grid snapping and all readouts (status bar, live dimensions, selection info) follow the active units
  - Unit preference persists across sessions and is included in project save/export files

- **Drawing tools**: Line, Rectangle, Circle, Polyline
- **Select & move**: Click to select, drag to move elements
- **Editing suite**: Undo/redo, copy/paste, duplicate, delete, arrow-key nudge
- **Pan & zoom**: Pan with H key, middle mouse, or Alt+drag; zoom with scroll wheel
- **Grid snapping**: 10-unit grid with major lines every 100 units
- **Live dimensions**: See length, size, or radius while drawing
- **Properties panel**: Edit stroke color, fill color, and stroke width
- **Selection info**: View dimensions of selected elements
- **Project I/O**: Autosave to browser storage, Save/Load, JSON import/export, PNG export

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

## Project Structure

```
├── index.html      # App shell and UI layout
├── css/
│   └── styles.css  # Modern dark theme
└── js/
    └── app.js      # Canvas engine, tools, history, and project I/O
```

## Changelog

- **v1.1.0** — Unit systems: Unitless, Metric (mm/cm/m), Imperial (in/ft), with unit-aware grid snapping and readouts
- **v1.0.0** — Polyline tool: click to place points, Enter or double-click to finish
- **v0.3.0** — Project I/O: localStorage autosave, Save/Load, JSON import/export, PNG export
- **v0.2.0** — Editing suite: undo/redo, copy/paste/duplicate, nudge, live dimensions
- **v0.1.0** — Initial release: line, rectangle, circle, select/move, pan/zoom, grid

## Getting Started

Open `index.html` in any modern browser. No build step or dependencies required.
