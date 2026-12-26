(function (CAD) {
  'use strict';

  const commands = new Map();
  const aliases = new Map();
  const inputHistory = [];
  let historyIndex = -1;
  let inputEl = null;
  let outputEl = null;

  function renderOutput() {
    if (typeof document === 'undefined' || !outputEl) return;
    outputEl.innerHTML = '';
    for (const line of CAD.Console.lines.slice(-50)) {
      const div = document.createElement('div');
      div.textContent = line;
      outputEl.appendChild(div);
    }
    outputEl.scrollTop = outputEl.scrollHeight;
  }

  function register(name, def) {
    commands.set(name, def);
    for (const alias of def.aliases || []) aliases.set(alias, name);
  }

  function requireSelection() {
    const components = CAD.Selection.get();
    if (!components || !components.geometry) throw new Error('Select an entity first.');
    return { id: CAD.Selection.id, geometry: components.geometry };
  }

  function registerBuiltins() {
    const tools = [
      ['LINE', 'L', 'line', 'Draw a line'],
      ['RECTANGLE', 'R', 'rect', 'Draw a rectangle'],
      ['CIRCLE', 'C', 'circle', 'Draw a circle'],
      ['ARC', 'A', 'arc', 'Draw an arc'],
      ['POLYLINE', 'P', 'polyline', 'Draw a polyline'],
      ['DIMENSION', 'D', 'dimension', 'Add a dimension'],
      ['SELECT', 'V', 'select', 'Select tool'],
      ['PAN', 'H', 'pan', 'Pan tool'],
    ];
    for (const [name, key, tool, help] of tools) {
      register(name, {
        aliases: [key],
        help: `${help} tool`,
        run: () => {
          CAD.Tools.set(tool);
          CAD.Console.write(`Tool: ${tool}`);
        },
      });
    }

    register('UNDO', { help: 'Undo the last change', run: () => CAD.History.undo() });
    register('REDO', { help: 'Redo an undone change', run: () => CAD.History.redo() });
    register('ERASE', { aliases: ['DELETE'], help: 'Delete the selection', run: () => CAD.Editing.deleteSelected() });
    register('COPY', { help: 'Copy the selection', run: () => CAD.Editing.copy() });
    register('PASTE', { help: 'Paste the clipboard', run: () => CAD.Editing.paste() });
    register('DUPLICATE', { help: 'Duplicate the selection', run: () => CAD.Editing.duplicate() });

    register('GRID', { help: 'GRID ON|OFF — toggle grid display', run: (args) => CAD.View.setGridVisible(args[0] !== 'OFF') });
    register('SNAP', { help: 'SNAP ON|OFF — toggle grid snapping', run: (args) => CAD.Units.setSnapping(args[0] !== 'OFF') });
    register('POINTS', { help: 'POINTS ON|OFF — toggle point snapping', run: (args) => CAD.Snapping.setPointSnap(args[0] !== 'OFF') });
    register('LINES', { help: 'LINES ON|OFF — toggle line snapping', run: (args) => CAD.Snapping.setLineSnap(args[0] !== 'OFF') });

    for (const mode of ['endpoint', 'midpoint', 'center', 'quadrant', 'intersection', 'nearest']) {
      register(mode.toUpperCase(), {
        help: `${mode.toUpperCase()} ON|OFF — toggle ${mode} snapping`,
        run: (args) => CAD.Snapping.setMode(mode, args[0] !== 'OFF'),
      });
    }

    register('UNITS', {
      help: 'UNITS METRIC|IMPERIAL|UNITLESS — set unit system',
      run: (args) => {
        const system = (args[0] || '').toLowerCase();
        if (!CAD.Units.SYSTEMS[system]) throw new Error('Usage: UNITS METRIC|IMPERIAL|UNITLESS');
        CAD.Units.setSystem(system);
        CAD.Console.write(`Units: ${system}`);
      },
    });

    register('SAVE', { help: 'Save project to browser storage', run: () => CAD.Persistence.saveLocal() });
    register('LOAD', {
      help: 'Load project from browser storage',
      run: () => {
        if (!CAD.Persistence.loadLocal()) CAD.Console.write('No saved project');
      },
    });

    register('ROTATE', {
      help: 'ROTATE <degrees> — rotate the selection around its center',
      run: (args) => {
        const { id, geometry } = requireSelection();
        const angle = parseFloat(args[0]) * (Math.PI / 180);
        if (isNaN(angle)) throw new Error('Usage: ROTATE <degrees>');
        CAD.History.run('rotate', () => {
          const b = CAD.Geo.bounds(geometry);
          const rotated = CAD.Geo.rotate(geometry, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, angle);
          CAD.App.world.setComponent(id, 'geometry', rotated);
        });
      },
    });

    register('SCALE', {
      help: 'SCALE <factor> — scale the selection around its center',
      run: (args) => {
        const { id, geometry } = requireSelection();
        const factor = parseFloat(args[0]);
        if (!(factor > 0)) throw new Error('Usage: SCALE <factor>');
        CAD.History.run('scale', () => {
          const b = CAD.Geo.bounds(geometry);
          const scaled = CAD.Geo.scale(geometry, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, factor);
          CAD.App.world.setComponent(id, 'geometry', scaled);
        });
      },
    });

    for (const type of ['horizontal', 'vertical', 'fixed']) {
      register(type.toUpperCase(), {
        help: `Apply ${type} constraint to the selection`,
        run: () => {
          const { id, geometry } = requireSelection();
          if ((type === 'horizontal' || type === 'vertical') && geometry.kind !== 'line') {
            throw new Error(`Select a line for ${type} constraint.`);
          }
          CAD.History.run(`${type} constraint`, () => CAD.Constraints.add(type, [{ id }]));
          CAD.Console.write(`Constraint added: ${type}`);
        },
      });
    }

    register('LAYERS', {
      help: 'List layers',
      run: () => {
        for (const l of CAD.Layers.layers) {
          CAD.Console.write(`${l.id}: ${l.name}${l.visible ? '' : ' (hidden)'}${l.id === CAD.Layers.currentId ? ' [current]' : ''}`);
        }
      },
    });

    register('HELP', {
      help: 'List all commands',
      run: () => {
        for (const [name, def] of commands) {
          const aliasText = def.aliases && def.aliases.length ? ` (${def.aliases.join(', ')})` : '';
          CAD.Console.write(`${name}${aliasText} — ${def.help}`);
        }
      },
    });
  }

  const Console = {
    lines: [],
    register,

    write(text) {
      this.lines.push(text);
      if (this.lines.length > 200) this.lines.shift();
      renderOutput();
    },

    execute(text) {
      const trimmed = text.trim();
      if (!trimmed) return;
      inputHistory.push(trimmed);
      historyIndex = inputHistory.length;
      this.write(`> ${trimmed}`);
      const parts = trimmed.split(/\s+/);
      const name = parts[0].toUpperCase();
      const args = parts.slice(1);
      const commandName = commands.has(name) ? name : aliases.get(name);
      const def = commandName ? commands.get(commandName) : null;
      if (!def) {
        this.write(`Unknown command: ${parts[0]}. Type HELP for a list.`);
        return;
      }
      try {
        def.run(args);
      } catch (err) {
        this.write(`Error: ${err.message}`);
      }
    },

    init() {
      inputEl = document.getElementById('console-input');
      outputEl = document.getElementById('console-output');
      inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          Console.execute(inputEl.value);
          inputEl.value = '';
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (historyIndex > 0) {
            historyIndex--;
            inputEl.value = inputHistory[historyIndex] || '';
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (historyIndex < inputHistory.length - 1) {
            historyIndex++;
            inputEl.value = inputHistory[historyIndex] || '';
          } else {
            historyIndex = inputHistory.length;
            inputEl.value = '';
          }
        } else if (e.key === 'Escape') {
          inputEl.blur();
        }
      });
      window.addEventListener('keydown', (e) => {
        if (e.key !== '`') return;
        const target = /** @type {HTMLElement} */ (e.target);
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        inputEl.focus();
      });
      registerBuiltins();
      Console.write('CAD Studio console. Type HELP for commands, ` to focus.');
    },
  };

  CAD.Console = Console;
})(window.CAD = window.CAD || {});
