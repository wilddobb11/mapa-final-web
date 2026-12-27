// The limits of the plan of an account, as the server gives them, said in Spanish.

import { RoleError } from '../model/role.js';

const MB = 1024 * 1024;
export const megas = (bytes) => `${(bytes / MB).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`;

// What each limit says. `plan` may be null before the server has ever answered; `over` is by how much a role
// passes it, when it is known.
const TEXTS = {
  limit_roles: (plan) => `Tu cuenta admite ${plan.max_roles} roles. Elimina alguno para guardar este.`,
  limit_characters: (plan, over) => `Un rol admite ${plan.max_characters} personajes${over ? `: sobran ${over}` : ''}.`,
  limit_scenes: (plan, over) => `Un rol admite ${plan.max_scenes} escenas${over ? `: sobran ${over}` : ''}.`,
  limit_maps: (plan, over) => `Un rol admite ${plan.max_maps} mapas${over ? `: sobran ${over}` : ''}.`,
  limit_role_bytes: (plan, over) => `Un rol admite ${megas(plan.max_role_bytes)} sin contar las imágenes${over ? `: sobran ${megas(Math.max(over, MB / 10))}` : ''}. Los dibujos y la niebla son lo que más ocupa.`,
  limit_text_bytes: (plan) => `Tus roles juntos admiten ${megas(plan.max_text_bytes)} sin contar las imágenes. Elimina alguno o quita dibujos.`,
  limit_account_bytes: (plan) => `Tu cuenta está llena: admite ${megas(plan.max_account_bytes)}. Elimina algún rol o quita imágenes.`,
  limit_image_bytes: (plan) => `Una imagen admite ${megas(plan.max_image_bytes)}.`,
};

export const isLimit = (code) => Object.hasOwn(TEXTS, code);
export const limitText = (code, plan, over) => (plan ? TEXTS[code](plan, over) : 'Se ha llegado a un límite de tu cuenta.');

const COUNTS = [['limit_characters', 'max_characters', 'characters'], ['limit_scenes', 'max_scenes', 'scenes'], ['limit_maps', 'max_maps', 'maps']];

// What an edit may not pass: remembers a role before it, and `check` throws if the edit adds over a limit.
export function watchLimits(plan, role) {
  const before = COUNTS.map(([, , list]) => role[list].length);
  return function check() {
    COUNTS.forEach(([code, max, list], i) => {
      if (role[list].length > plan[max] && role[list].length > before[i]) throw new RoleError(limitText(code, plan));
    });
  };
}

// By how much a role passes the limit of a code, or 0.
export function overBy(code, plan, role, bytes = 0) {
  if (!plan) return 0;
  if (code === 'limit_role_bytes') return Math.max(0, bytes - plan.max_role_bytes);
  const [, max, list] = COUNTS.find(([c]) => c === code) ?? [];
  return max ? Math.max(0, role[list].length - plan[max]) : 0;
}
