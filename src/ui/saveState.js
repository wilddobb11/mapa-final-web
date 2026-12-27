// Whether the open role is in the cloud, beside its name: in place of "Sin guardar en archivo", which is for guests.

const LABELS = { saved: 'Guardado', saving: 'Guardando…', offline: 'Sin conexión', refused: 'No se ha guardado en la nube', 'signed-out': 'Sesión cerrada' };

export function mountSaveState(el, store, sync) {
  el.style.visibility = 'visible';
  function render() {
    const { kind, message } = sync.state(store.activeRole().id);
    if (el.title === message && el.dataset.kind === kind) return; // not read again by a screen reader
    el.dataset.kind = kind;
    el.title = message;
    el.textContent = LABELS[kind];
  }
  sync.subscribe(render);
  render();
}
