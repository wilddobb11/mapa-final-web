// The "Ver" and "Mapas" menus. "Ver" zooms the map on screen; what belongs to the physical maps shows
// that view first. The matrix has no zoom. `map` and `places` are read when a menu opens, after both are mounted.
export function createViewMenus({ map, places, onMaps, onMatrix, showMaps }) {
  const zoomed = () => (onMaps() ? places().menu : map());
  // An item of the physical maps; `needsMap` ones are off while the list has none.
  const onTheMaps = (label, run, { needsMap = true, ...more } = {}) => ({
    label,
    disabled: needsMap && !places().menu.hasMap(),
    run: () => {
      showMaps();
      run(places().menu);
    },
    ...more,
  });

  return {
    view: () => [
      {
        title: 'Zoom',
        items: [
          ['Acercar', () => zoomed().zoom(1.25)],
          ['Alejar', () => zoomed().zoom(0.8)],
          ['Ajustar', () => zoomed().fit()],
        ].map(([label, run]) => ({ label, run, disabled: onMatrix() || (onMaps() && !places().menu.hasMap()) })),
      },
      {
        title: 'En los mapas',
        items: [
          onTheMaps('Ver todas las relaciones', (m) => m.toggleShowAll(), { checked: places().menu.showsAll() }),
          onTheMaps('Ocultar personajes…', (m) => m.hidden()),
          onTheMaps('Panel de capas', (m) => m.togglePanel(), { needsMap: false, checked: places().menu.panelOpen() }),
        ],
      },
      { title: 'Jugadores', items: [onTheMaps('Vista de jugadores', (m) => m.players())] },
    ],
    maps: () => [
      {
        title: 'Este mapa',
        items: [
          onTheMaps('Nuevo…', (m) => m.newMap(), { needsMap: false }),
          onTheMaps('Renombrar…', (m) => m.rename()),
          onTheMaps('Borrar…', (m) => m.remove(), { danger: true }),
        ],
      },
      {
        title: 'Contenido',
        items: [
          onTheMaps('Capas…', (m) => m.layers()),
          onTheMaps('Lugares…', (m) => m.places()),
          // Missions whose map was deleted are still listed.
          onTheMaps('Misiones…', (m) => m.missions(), { needsMap: !places().menu.hasMissions() }),
        ],
      },
      { title: 'Escenas', items: [onTheMaps('Aplicar mapa a las siguientes', (m) => m.apply())] },
    ],
  };
}
