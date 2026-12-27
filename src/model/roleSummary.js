// What a card of "Mis roles" says about a role, and the order of the cards.

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// "24 personajes · 3 mapas · 12 escenas", of a role or of its card in the cloud, which only has the numbers.
export const countsText = ({ characters, maps, scenes }) =>
  [count(characters.length ?? characters, 'personaje', 'personajes'), count(maps.length ?? maps, 'mapa', 'mapas'), count(scenes.length ?? scenes, 'escena', 'escenas')].join(' · ');

// When it changed, seen from `now`; nothing for a role stored before there were dates.
export function modifiedText(ms, now) {
  if (!ms) return '';
  const minutes = Math.floor((now - ms) / 60000);
  if (minutes < 1) return 'Modificado hace un momento';
  if (minutes < 60) return `Modificado hace ${count(minutes, 'minuto', 'minutos')}`;
  const date = new Date(ms);
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  if (ms >= midnight) return `Modificado hace ${count(Math.floor(minutes / 60), 'hora', 'horas')}`;
  if (ms >= new Date(midnight).setDate(new Date(midnight).getDate() - 1)) return 'Modificado ayer';
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return `Modificado el ${date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(!sameYear && { year: 'numeric' }) })}`;
}

// The last one changed first; roles without a date go last, in their order.
export const byLastChange = (roles) => [...roles].sort((a, b) => (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0));
