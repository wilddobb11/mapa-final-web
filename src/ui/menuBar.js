// A classic menu bar (WAI-ARIA menu bar pattern). `menus` is [{ label, groups }]; `groups()` is asked
// every time a menu opens and returns [{ title?, items: [{ label, run, shortcut?, danger?, disabled?, checked? }] }].

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

const STEP = { ArrowDown: 1, ArrowUp: -1 };
const SIDE = { ArrowRight: 1, ArrowLeft: -1 };

// The menu bar, operable by mouse and keyboard. Items are read when a menu opens.
export function createMenuBar(menus) {
  let open = null; // { index, menu }

  const titles = menus.map(({ label }, index) => {
    const title = make('button', { type: 'button', textContent: label, tabIndex: index ? -1 : 0 });
    title.setAttribute('role', 'menuitem');
    title.setAttribute('aria-haspopup', 'menu');
    title.setAttribute('aria-expanded', 'false');
    title.addEventListener('click', () => (open?.index === index ? close(true) : show(index)));
    title.addEventListener('pointerenter', (e) => {
      // A tap enters and then clicks: switching here would make the click close the menu.
      if (e.pointerType !== 'touch' && open && open.index !== index) show(index);
    });
    title.addEventListener('keydown', (e) => onTitleKey(e, index));
    return title;
  });
  const el = make('div', { className: 'menu-bar' }, ...titles);
  el.setAttribute('role', 'menubar');

  // Only one title is in the Tab order, the last one used.
  function focusTitle(index) {
    titles.forEach((title, i) => (title.tabIndex = i === index ? 0 : -1));
    titles[index].focus();
  }

  const onOutside = (e) => {
    if (!open.menu.contains(e.target) && !el.contains(e.target)) close();
  };
  const onAway = () => close();
  // The page moved under the menu (not the menu's own list).
  const onScroll = (e) => {
    if (e.target !== open.menu) close();
  };
  // Held down, Enter would open a menu, run its first item and start again.
  const held = (e) => e.repeat && (e.key === 'Enter' || e.key === ' ');

  // With `focusBack`, or when the focus is inside the menu, it goes to the menu's title.
  function close(focusBack = false) {
    if (!open) return;
    const { index, menu } = open;
    const refocus = focusBack || menu.contains(document.activeElement);
    open = null;
    window.removeEventListener('pointerdown', onOutside, true);
    window.removeEventListener('blur', onAway);
    window.removeEventListener('resize', onAway);
    window.removeEventListener('scroll', onScroll, true);
    menu.remove();
    titles[index].setAttribute('aria-expanded', 'false');
    if (refocus) focusTitle(index);
  }

  function entry({ label, run, shortcut, danger, disabled, checked }) {
    const item = make('button', { type: 'button', textContent: label, className: danger ? 'danger' : '', tabIndex: -1 });
    item.setAttribute('role', checked === undefined ? 'menuitem' : 'menuitemcheckbox');
    item.setAttribute('aria-label', label);
    if (checked !== undefined) item.setAttribute('aria-checked', String(checked));
    if (disabled) item.setAttribute('aria-disabled', 'true'); // still focusable, so the arrows do not jump
    if (shortcut) {
      item.dataset.shortcut = shortcut;
      item.setAttribute('aria-keyshortcuts', shortcut.replace('Ctrl', 'Control'));
    }
    item.addEventListener('click', () => {
      if (disabled) return;
      close(true); // a dialog opened by `run` gives the focus back to the title
      run();
    });
    return item;
  }

  function show(index, last = false) {
    close();
    const menu = make(
      'div',
      { className: 'menu' },
      ...menus[index].groups().map(({ title, items }) => {
        const group = make('div', { className: 'menu-group' }, ...items.map(entry));
        group.setAttribute('role', 'group');
        if (title) {
          group.setAttribute('aria-label', title);
          const heading = make('div', { className: 'menu-title', textContent: title });
          heading.setAttribute('aria-hidden', 'true');
          group.prepend(heading);
        }
        return group;
      }),
    );
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', menus[index].label);
    menu.addEventListener('keydown', onMenuKey);
    el.append(menu);
    // Under its title and inside the window.
    const at = titles[index].getBoundingClientRect();
    menu.style.top = `${at.bottom + 2}px`;
    menu.style.maxHeight = `${window.innerHeight - at.bottom - 10}px`;
    menu.style.left = `${Math.max(0, Math.min(at.left, window.innerWidth - menu.offsetWidth))}px`;
    open = { index, menu };
    titles[index].setAttribute('aria-expanded', 'true');
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('blur', onAway);
    window.addEventListener('resize', onAway);
    window.addEventListener('scroll', onScroll, true);
    const all = [...menu.querySelectorAll('button')];
    all.at(last ? -1 : 0).focus();
  }

  const around = (index) => (index + titles.length) % titles.length;

  function onTitleKey(e, index) {
    if (held(e)) return e.preventDefault();
    const to = SIDE[e.key] ? around(index + SIDE[e.key]) : e.key === 'Home' ? 0 : e.key === 'End' ? titles.length - 1 : null;
    if (to !== null) {
      e.preventDefault();
      if (open) show(to);
      else focusTitle(to);
    } else if (STEP[e.key] || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      show(index, e.key === 'ArrowUp');
    } else if (e.key === 'Escape') close(true);
  }

  function onMenuKey(e) {
    if (held(e)) return e.preventDefault();
    const all = [...open.menu.querySelectorAll('button')];
    const at = all.indexOf(document.activeElement);
    const to = STEP[e.key] ? at + STEP[e.key] : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : null;
    if (to !== null) {
      e.preventDefault();
      all[(to + all.length) % all.length].focus();
    } else if (SIDE[e.key]) {
      e.preventDefault();
      show(around(open.index + SIDE[e.key]));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') close(true); // and the Tab moves on from the title
  }

  return { el, close };
}
