(function (CAD) {
  'use strict';

  const STORAGE_KEY = 'cad-studio-layout';
  const state = { mode: 'dock-right', x: 0, y: 0, collapsed: false, consoleCollapsed: false };
  let panel = null;

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) { /* storage unavailable */ }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) Object.assign(state, JSON.parse(raw));
    } catch (err) { /* ignore corrupt layout */ }
  }

  function applyLayout() {
    panel.classList.toggle('collapsed', state.collapsed);
    panel.classList.toggle('floating', state.mode === 'floating');
    panel.classList.toggle('dock-left', state.mode === 'dock-left');
    if (state.mode === 'floating') {
      panel.style.left = `${state.x}px`;
      panel.style.top = `${state.y}px`;
    } else {
      panel.style.left = '';
      panel.style.top = '';
    }
    document.getElementById('console').classList.toggle('collapsed', state.consoleCollapsed);
    document.getElementById('console-toggle').textContent = state.consoleCollapsed ? '▴' : '▾';
    save();
  }

  function initPanel() {
    const header = document.getElementById('panel-header');
    document.getElementById('panel-collapse').addEventListener('click', () => {
      state.collapsed = !state.collapsed;
      applyLayout();
    });
    header.addEventListener('dblclick', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      if (target.closest('button')) return;
      state.collapsed = !state.collapsed;
      applyLayout();
    });
    header.addEventListener('mousedown', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      if (target.closest('button')) return;
      e.preventDefault();
      const rect = panel.getBoundingClientRect();
      state.mode = 'floating';
      state.x = rect.left;
      state.y = rect.top;
      applyLayout();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;
      const onMove = (ev) => {
        state.x = Math.max(0, Math.min(ev.clientX - offsetX, window.innerWidth - 140));
        state.y = Math.max(0, Math.min(ev.clientY - offsetY, window.innerHeight - 60));
        applyLayout();
      };
      const onUp = (ev) => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (ev.clientX < 32) {
          state.mode = 'dock-left';
        } else if (ev.clientX > window.innerWidth - 32) {
          state.mode = 'dock-right';
        } else {
          state.mode = 'floating';
          state.x = Math.max(0, Math.min(ev.clientX - offsetX, window.innerWidth - panel.offsetWidth));
          state.y = Math.max(0, Math.min(ev.clientY - offsetY, window.innerHeight - 60));
        }
        applyLayout();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  function initConsoleToggle() {
    document.getElementById('console-toggle').addEventListener('click', () => {
      state.consoleCollapsed = !state.consoleCollapsed;
      applyLayout();
    });
  }

  function initCollapsibleSections() {
    document.querySelectorAll('.panel-section').forEach((section) => {
      const h3 = section.querySelector('h3');
      if (!h3) return;
      const body = document.createElement('div');
      body.className = 'panel-body';
      for (const child of [...section.children]) {
        if (child !== h3) body.appendChild(child);
      }
      section.appendChild(body);
      const chevron = document.createElement('span');
      chevron.className = 'chevron';
      chevron.textContent = '▾';
      h3.appendChild(chevron);
      h3.addEventListener('click', () => section.classList.toggle('collapsed'));
    });
  }

  function initRipples() {
    document.addEventListener('mousedown', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      const el = target.closest('.ribbon-btn, .panel-btn, .status-toggle, .ribbon-tab');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      el.appendChild(ripple);
      setTimeout(() => ripple.remove(), 500);
    });
  }

  CAD.Interactions = {
    init() {
      panel = document.getElementById('side-panel');
      load();
      initPanel();
      initConsoleToggle();
      initCollapsibleSections();
      initRipples();
      applyLayout();
    },
  };
})(window.CAD = window.CAD || {});
