// A one-off menu at a point of the window, with keyboard support.
export function openContextMenu({ x, y, items, returnFocus }) {
  const menu = document.createElement('div');
  menu.className = 'context-menu';
  menu.setAttribute('role', 'menu');

  let open = true;
  function close(focusBack = false) {
    if (!open) return;
    open = false;
    window.removeEventListener('pointerdown', onOutside, true);
    window.removeEventListener('scroll', onAway, true);
    window.removeEventListener('blur', onAway);
    window.removeEventListener('resize', onAway);
    menu.remove();
    if (focusBack) returnFocus?.focus();
  }
  const onOutside = (e) => {
    if (!menu.contains(e.target)) close();
  };
  const onAway = () => close();

  for (const { label, run, disabled } of items) {
    const item = document.createElement('button');
    item.type = 'button';
    item.setAttribute('role', 'menuitem');
    item.textContent = label;
    if (disabled) item.setAttribute('aria-disabled', 'true'); // still focusable, so the arrows do not jump
    item.addEventListener('click', () => {
      if (disabled) return;
      close(true);
      run();
    });
    menu.append(item);
  }
  menu.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      const all = [...menu.children];
      all[(all.indexOf(document.activeElement) + step + all.length) % all.length].focus();
      return;
    }
    if (e.key !== 'Escape' && e.key !== 'Tab') return;
    e.preventDefault();
    close(true);
  });
  menu.addEventListener('contextmenu', (e) => e.preventDefault());

  document.body.append(menu);
  // Kept inside the window.
  const { width, height } = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(0, Math.min(x, window.innerWidth - width))}px`;
  menu.style.top = `${Math.max(0, Math.min(y, window.innerHeight - height))}px`;
  window.addEventListener('pointerdown', onOutside, true);
  window.addEventListener('scroll', onAway, true);
  window.addEventListener('blur', onAway);
  window.addEventListener('resize', onAway);
  menu.querySelector('button').focus({ preventScroll: true });
  return close;
}
