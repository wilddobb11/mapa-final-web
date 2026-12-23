// Light and dark theme. UI colors are CSS custom properties in styles.css; the canvas colors are here.
// index.html has a small copy of the resolution that runs before the first paint.
const KEY = 'friends:theme';

export const MAP_PALETTE = {
  light: {
    positive: '#2563eb',
    negative: '#dc2626',
    neutral: '#888888',
    text: '#222222',
    halo: '#ffffff',
    outline: 'rgba(0, 0, 0, 0.5)',
    selected: '#111111',
    change: '#b45309',
    labelBg: '#ffffff',
    labelBorder: '#cccccc',
    fog: '#3a3a40',
  },
  dark: {
    positive: '#60a5fa',
    negative: '#f87171',
    neutral: '#77777d',
    text: '#ececec',
    halo: '#1e1e21',
    outline: 'rgba(255, 255, 255, 0.7)',
    selected: '#ffffff',
    change: '#fbbf24',
    labelBg: '#2c2c31',
    fog: '#6a6a72',
    labelBorder: '#55555c',
  },
};

// `choice` is the stored value; anything but 'light' or 'dark' means "follow the system".
export function resolveTheme(choice, systemDark) {
  if (choice === 'light' || choice === 'dark') return choice;
  return systemDark ? 'dark' : 'light';
}

export function readChoice() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveChoice(theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Blocked storage: the choice lasts until the page is closed.
  }
}

// Button that switches the theme. `onChange` runs after every change, to redraw the canvas.
export function createThemeButton(onChange) {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  let choice = readChoice();
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'theme-toggle';
  const current = () => resolveTheme(choice, system.matches);

  function apply() {
    document.documentElement.dataset.theme = current();
    button.textContent = current() === 'dark' ? 'Modo claro' : 'Modo oscuro';
  }

  button.addEventListener('click', () => {
    choice = current() === 'dark' ? 'light' : 'dark';
    saveChoice(choice);
    apply();
    onChange();
  });
  system.addEventListener('change', () => {
    apply();
    onChange();
  });
  // Another tab changed the choice (key is null when the storage is cleared).
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    choice = readChoice();
    apply();
    onChange();
  });
  apply();
  return button;
}
