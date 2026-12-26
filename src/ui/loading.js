// Loading screen for long operations. The overlay only appears after a short delay, so quick
// operations never flash it. The DOM is built lazily, so this module can be imported without one.

const MEMORY_MESSAGE =
  'Se ha agotado la memoria. No se ha cambiado nada; usa «Guardar» para conservar tu trabajo.';
const GENERIC_MESSAGE = 'No se ha podido completar la operación.';

// How browsers word an allocation that failed. Other RangeErrors are programming errors.
const NO_MEMORY = /memory|allocation|invalid (array|string|typed array) length/i;

// Whether an error means the browser ran out of memory or space.
export function isMemoryFailure(error) {
  return error?.name === 'QuotaExceededError' || NO_MEMORY.test(String(error?.message ?? ''));
}

// The message shown for a failed operation.
export function describeFailure(error) {
  return isMemoryFailure(error) ? MEMORY_MESSAGE : GENERIC_MESSAGE;
}

// True while the overlay is visible; keyboard shortcuts on `document` check it because `inert` does not stop them.
export function isLoadingActive(body = globalThis.document?.body) {
  return body?.dataset?.loading === 'true';
}

// Calls show after delayMs unless cancel() came first; cancel() calls hide only if show ran.
export function createOverlayTimer(delayMs, { show, hide }, timers = globalThis) {
  let shown = false;
  let done = false;
  const id = timers.setTimeout(() => {
    if (done) return;
    shown = true;
    show();
  }, delayMs);
  return {
    cancel() {
      if (done) return;
      done = true;
      timers.clearTimeout(id);
      if (shown) hide();
    },
  };
}

// Anything that is not a fraction in [0, 1] shows as indeterminate instead of "NaN %".
export function normalizeFraction(fraction) {
  return Number.isFinite(fraction) && fraction >= 0 && fraction <= 1 ? fraction : null;
}

// Builds the overlay and keeps it in sync with the latest message and fraction.
function createOverlayView() {
  let root = null;
  let text = null;
  let bar = null;
  let cancelButton = null;
  let inerted = []; // [element, wasInert] for the body children we touched
  let previousFocus = null;

  function build(cancellable, onCancel) {
    root = document.createElement('div');
    root.className = 'loading-overlay';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    const box = document.createElement('div');
    box.className = 'loading-box';
    text = document.createElement('p');
    text.className = 'loading-text';
    bar = document.createElement('progress');
    bar.className = 'loading-bar';
    box.append(text, bar);
    if (cancellable) {
      cancelButton = document.createElement('button');
      cancelButton.type = 'button';
      cancelButton.textContent = 'Cancelar';
      cancelButton.addEventListener('click', onCancel);
      box.append(cancelButton);
    }
    root.append(box);
  }

  return {
    show(cancellable, onCancel) {
      if (!root) build(cancellable, onCancel);
      previousFocus = document.activeElement;
      // A modal dialog covers the page whatever its z-index: the overlay goes inside it.
      const host = document.querySelector?.('dialog[open]') ?? document.body;
      inerted = [...host.children].map((el) => [el, el.inert]);
      for (const [el] of inerted) el.inert = true;
      host.append(root);
      document.body.dataset.loading = 'true';
      cancelButton?.focus();
    },
    update(message, fraction) {
      if (!root) return;
      if (fraction === null) {
        text.textContent = message;
        bar.removeAttribute('value'); // indeterminate
      } else {
        const percent = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
        text.textContent = `${message} ${percent} %`;
        bar.max = 1;
        bar.value = percent / 100;
      }
    },
    hide() {
      if (!root) return;
      root.remove();
      for (const [el, wasInert] of inerted) el.inert = wasInert;
      inerted = [];
      delete document.body.dataset.loading;
      if (previousFocus?.isConnected) previousFocus.focus();
      previousFocus = null;
      root = null; // rebuilt on the next task so the button matches its options
      cancelButton = null;
    },
  };
}

// The loading overlay, shown only when the work takes longer than a delay.
export function createLoading() {
  let active = false;
  const view = createOverlayView();

  return {
    start({ message = 'Cargando…', cancellable = false, delay = 300 } = {}) {
      if (active) throw new Error('Loading already active');
      active = true;
      const controller = new AbortController();
      let current = { message, fraction: null };
      const timer = createOverlayTimer(delay, {
        show: () => {
          view.show(cancellable, () => controller.abort());
          view.update(current.message, current.fraction);
        },
        hide: () => view.hide(),
      });
      let finished = false;
      return {
        signal: controller.signal,
        progress(fraction, nextMessage) {
          if (finished) return;
          current = { message: nextMessage ?? current.message, fraction: normalizeFraction(fraction) };
          view.update(current.message, current.fraction);
        },
        finish() {
          if (finished) return;
          finished = true;
          timer.cancel();
          active = false;
        },
      };
    },
  };
}

// Runs work behind the loading screen. With delay 0 the overlay is already in the DOM, so wait for a painted frame
// (macrotask, rAF, macrotask) before the blocking work; otherwise one macrotask is enough. Without rAF (tests) only the macrotask.
function yieldForPaint(immediate) {
  const raf = globalThis.requestAnimationFrame;
  const macrotask = () => new Promise((resolve) => setTimeout(resolve, 0));
  if (immediate && typeof raf === 'function') {
    // The first macrotask runs the delay-0 show timer, so the frame requested afterwards is the one that paints the overlay.
    return macrotask().then(() => new Promise((resolve) => raf(() => setTimeout(resolve, 0))));
  }
  return macrotask();
}


// Runs work(task) under the overlay.
export async function withLoading(loading, options, work) {
  const task = loading.start(options);
  try {
    await yieldForPaint(options?.delay === 0);
    return await work(task);
  } catch (error) {
    if (isMemoryFailure(error)) globalThis.alert?.(describeFailure(error));
    throw error;
  } finally {
    task.finish();
  }
}
