function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function isTextField(target) {
  return target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable="true"]');
}

export function mountTopbar(el, store, { onExport }) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Lista activa');
  select.addEventListener('change', () => store.setActive(select.value));

  const undoButton = button('Deshacer', () => store.undo());

  el.replaceChildren(
    select,
    button('Nueva', () => {
      const n = store.getState().roles.length + 1;
      const name = window.prompt('Nombre de la nueva lista:', `Rol ${n}`);
      if (name === null) return;
      store.addRole(name.trim() || `Rol ${n}`);
    }),
    button('Renombrar', () => {
      const role = store.activeRole();
      const name = window.prompt('Nuevo nombre de la lista:', role.name);
      if (name === null || !name.trim()) return;
      store.renameRole(role.id, name.trim());
    }),
    button('Borrar', () => {
      const role = store.activeRole();
      if (window.confirm(`¿Borrar la lista "${role.name}" y todos sus personajes?`)) store.deleteRole(role.id);
    }),
    undoButton,
    button('Exportar PNG', onExport),
  );

  function render() {
    const { roles, activeId } = store.getState();
    select.replaceChildren(
      ...roles.map((r) => {
        const o = document.createElement('option');
        o.value = r.id;
        o.textContent = r.name;
        return o;
      }),
    );
    select.value = activeId;
    undoButton.disabled = !store.canUndo();
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
      if (isTextField(e.target)) return;
      e.preventDefault();
      store.undo();
    }
  });

  store.subscribe(render);
  render();
}
