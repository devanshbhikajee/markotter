// This function is serialized by Chrome. Keep all page-side code inside it.
export function installFontInspector() {
  const scope = window as Window & { __markotterFontCleanup?: () => void };
  // Page elements with a matching id are exposed on window (DOM clobbering); only call our own function.
  const previousCleanup = Object.hasOwn(scope, '__markotterFontCleanup')
    ? scope.__markotterFontCleanup
    : undefined;
  if (typeof previousCleanup === 'function') previousCleanup();
  const previousFocus = document.activeElement;
  const host = document.createElement('div');
  host.dataset.markotterInspector = 'font';
  host.style.cssText =
    'all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;';
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `:host{color-scheme:light}*{box-sizing:border-box}.box{position:fixed;border:2px solid #d76b26;background:#f68a4214;pointer-events:none;border-radius:4px}.panel{position:fixed;right:16px;top:16px;width:320px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);overflow:auto;background:#faf8f5;color:#292725;border:1px solid #e7e2dc;box-shadow:0 10px 40px #0002,0 2px 8px #0001;border-radius:18px;padding:0;font:12px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;pointer-events:auto}.bar{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #e7e2dc}h2{flex:1;font-size:12px;font-weight:650;margin:0;cursor:grab;touch-action:none;user-select:none}h2:active{cursor:grabbing}h2:focus-visible{outline:2px solid #a94a19;outline-offset:3px}.state{font-size:10px;display:flex;align-items:center;gap:4px;color:#a94a19}.state:before{content:'';width:5px;height:5px;background:currentColor;border-radius:50%}.sample{height:43px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;margin:0 14px 10px;color:#6d6863;font-size:11px;line-height:18px}.instruction.error{position:static;width:auto;height:auto;clip-path:none;margin:10px 14px;color:#a33d19}.instruction{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);margin:0}dl{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:#e7e2dc;border:1px solid #e7e2dc;border-radius:9px;overflow:hidden;margin:12px 14px}.metric{background:#fff;padding:9px 11px;min-width:0}.family{grid-column:1/-1;height:75px}.color{grid-column:1/-1;display:flex;gap:9px;align-items:center;height:40px}.color dd{font-size:11px}.chip{width:16px;height:16px;border-radius:5px;border:1px solid #0002;flex:none}dt{color:#6d6863;font-size:10px}dd{margin:2px 0 0;overflow-wrap:anywhere;font-size:13px;font-weight:550;line-height:19px}.family dd{font-size:16px;font-weight:600;line-height:21px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.color dt{flex:1}.metric:not(.family):not(.color){height:55px}.foot{display:flex;gap:8px;padding:0 14px 12px}button{font:inherit;border:1px solid #e7e2dc;background:white;color:#292725;border-radius:7px;padding:7px 10px;cursor:pointer;margin:0}button:hover{background:#f1ede8}button:disabled{opacity:.45;cursor:default}button:focus-visible,summary:focus-visible{outline:2px solid #a94a19;outline-offset:2px}.copy{background:#f68a42;border-color:transparent;flex:1}.close{font-size:17px;line-height:18px;padding:0;width:23px;height:23px;border:0;background:transparent;color:#6d6863}.coverage{font-size:10px;color:#6d6863;padding:0 14px 12px}.coverage summary{cursor:pointer}.coverage p{margin:8px 0 0}@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;
  const box = document.createElement('div');
  box.className = 'box';
  box.hidden = true;
  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.setAttribute('aria-label', 'Markotter Font finder');
  const title = document.createElement('h2');
  title.textContent = 'Font finder';
  title.tabIndex = 0;
  title.setAttribute('aria-label', 'Font finder. Drag to move, or use arrow keys.');
  const instruction = document.createElement('p');
  instruction.textContent = 'Hover over text, then click to pin. Esc closes.';
  instruction.setAttribute('role', 'status');
  const sample = document.createElement('p');
  const list = document.createElement('dl');
  const again = document.createElement('button');
  again.textContent = 'Select another';
  again.hidden = true;
  const copy = document.createElement('button');
  copy.textContent = 'Copy styles';
  copy.hidden = true;
  const close = document.createElement('button');
  close.textContent = 'Close';
  instruction.className = 'instruction';
  sample.className = 'sample';
  sample.textContent = 'Point at page text to inspect its typography.';
  const bar = document.createElement('div');
  bar.className = 'bar';
  close.textContent = '×';
  close.className = 'close';
  close.setAttribute('aria-label', 'Close');
  bar.append(title, close);
  const valuesByLabel = new Map<string, HTMLElement>();
  const colorChip = document.createElement('span');
  colorChip.className = 'chip';
  for (const label of ['Family', 'Size', 'Weight', 'Line height', 'Spacing', 'Color']) {
    const wrapper = document.createElement('div');
    wrapper.className = `metric ${label === 'Family' ? 'family' : label === 'Color' ? 'color' : ''}`;
    const dt = document.createElement('dt'),
      dd = document.createElement('dd');
    dt.textContent = label === 'Family' ? 'CSS font family' : label;
    dd.textContent = '—';
    if (label === 'Color') wrapper.append(colorChip);
    wrapper.append(dt, dd);
    list.append(wrapper);
    valuesByLabel.set(label, dd);
  }
  copy.hidden = false;
  copy.disabled = true;
  copy.className = 'copy';
  again.hidden = false;
  again.disabled = true;
  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.append(copy, again);
  panel.append(bar, instruction, list, sample, foot);
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(style.textContent);
  root.adoptedStyleSheets = [sheet];
  root.append(box, panel);
  document.documentElement.append(host);
  let selected: Element | undefined,
    pinned = false,
    css = '',
    frame = 0;
  let manualPosition: { x: number; y: number } | undefined;
  let drag: { pointer: number; x: number; y: number; left: number; top: number } | undefined;
  const positionPanel = () => {
    const margin = 16;
    const width = panel.offsetWidth,
      height = panel.offsetHeight;
    const clampX = (x: number) => Math.max(margin, Math.min(x, innerWidth - width - margin));
    const clampY = (y: number) => Math.max(margin, Math.min(y, innerHeight - height - margin));
    let x = innerWidth - width - margin,
      y = margin;
    if (manualPosition) {
      x = manualPosition.x;
      y = manualPosition.y;
    }
    panel.style.left = `${clampX(x)}px`;
    panel.style.top = `${clampY(y)}px`;
    panel.style.right = 'auto';
  };
  title.onpointerdown = (event) => {
    if (event.button !== 0) return;
    const rect = panel.getBoundingClientRect();
    drag = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: rect.left,
      top: rect.top,
    };
    title.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  title.onpointermove = (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    manualPosition = {
      x: drag.left + event.clientX - drag.x,
      y: drag.top + event.clientY - drag.y,
    };
    positionPanel();
  };
  title.onpointerup = (event) => {
    if (drag?.pointer === event.pointerId) {
      drag = undefined;
      title.releasePointerCapture(event.pointerId);
    }
  };
  title.onpointercancel = () => {
    drag = undefined;
  };
  title.onkeydown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const rect = panel.getBoundingClientRect();
    manualPosition = {
      x: rect.left + (event.key === 'ArrowRight' ? 16 : event.key === 'ArrowLeft' ? -16 : 0),
      y: rect.top + (event.key === 'ArrowDown' ? 16 : event.key === 'ArrowUp' ? -16 : 0),
    };
    positionPanel();
  };
  const bounds = () => {
    positionPanel();
    if (!selected?.isConnected) {
      box.hidden = true;
      return;
    }
    const rect = selected.getBoundingClientRect();
    box.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  };
  const show = (element: Element) => {
    if (selected === element) return;
    selected = element;
    copy.textContent = 'Copy styles';
    instruction.className = 'instruction';
    const computed = getComputedStyle(element);
    const values = [
      ['Family', computed.fontFamily],
      ['Size', computed.fontSize],
      ['Weight', computed.fontWeight],
      ['Line height', computed.lineHeight],
      ['Spacing', computed.letterSpacing],
      ['Color', computed.color],
    ];
    for (const [label, value] of values) {
      const dd = valuesByLabel.get(label!)!;
      dd.textContent = value!.slice(0, 500);
      dd.title = value!.slice(0, 500);
    }
    colorChip.style.backgroundColor = computed.color;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      list.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 160 });
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let preview = '';
    for (let count = 0; count < 10 && preview.length < 100; count++) {
      const node = walker.nextNode();
      if (!node) break;
      preview += (node.textContent ?? '').slice(0, 100);
    }
    sample.textContent = preview.trim().replace(/\s+/g, ' ').slice(0, 100);
    css = `font-family: ${computed.fontFamily};\nfont-size: ${computed.fontSize};\nfont-weight: ${computed.fontWeight};\nline-height: ${computed.lineHeight};\nletter-spacing: ${computed.letterSpacing};\ncolor: ${computed.color};`;
    copy.disabled = false;
    box.hidden = false;
    bounds();
  };
  const textAtPoint = (event: MouseEvent, fallback: Element): Element => {
    const containsPoint = (node: Node) => {
      if (!node.textContent?.trim() || !node.parentElement || host.contains(node)) return false;
      const range = document.createRange();
      range.selectNodeContents(node);
      return Array.from(range.getClientRects()).some(
        (rect) =>
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom,
      );
    };
    const caret = document.caretRangeFromPoint(event.clientX, event.clientY);
    if (caret?.startContainer.nodeType === Node.TEXT_NODE && containsPoint(caret.startContainer))
      return caret.startContainer.parentElement!;
    // Layout layers and pointer-events:none text can make the event target a wrapper.
    // Check actual text rectangles, with a hard per-frame traversal budget.
    let remaining = 600;
    const scopes = [fallback, fallback.parentElement, document.body].filter(
      (el): el is Element => !!el && !host.contains(el),
    );
    for (const scope of [...new Set(scopes)]) {
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      while (remaining-- > 0) {
        const node = walker.nextNode();
        if (!node) break;
        if (containsPoint(node)) return node.parentElement!;
      }
      if (remaining <= 0) break;
    }
    return fallback;
  };
  const move = (event: PointerEvent) => {
    if (pinned || event.composedPath().includes(host)) return;
    const target = event.composedPath()[0];
    if (
      !(target instanceof Element) ||
      ['IFRAME', 'INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    )
      return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => show(textAtPoint(event, target)));
  };
  const click = (event: MouseEvent) => {
    if (!event.isTrusted || event.composedPath().includes(host) || pinned) return;
    const target = event.composedPath()[0];
    if (
      !(target instanceof Element) ||
      ['IFRAME', 'INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    )
      return;
    cancelAnimationFrame(frame);
    show(textAtPoint(event, target));
    event.preventDefault();
    event.stopImmediatePropagation();
    pinned = true;
    again.disabled = false;

    instruction.textContent = 'Styles pinned.';
    copy.focus();
  };
  const focus = (event: FocusEvent) => {
    if (!pinned && !event.composedPath().includes(host) && event.target instanceof Element)
      show(event.target);
  };
  const key = (event: KeyboardEvent) => {
    if (event.isTrusted && event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cleanup();
    }
  };
  const visibility = () => {
    if (document.hidden) cleanup();
  };
  const timer = setTimeout(() => cleanup(), 120000);
  const detachTimer = setInterval(() => {
    if (selected && !selected.isConnected) {
      selected = undefined;
      box.hidden = true;
      for (const dd of valuesByLabel.values()) dd.textContent = '—';
      sample.textContent = 'Point at page text to inspect its typography.';
      css = '';
      copy.disabled = true;
      pinned = false;
      again.disabled = true;

      instruction.textContent = 'Element removed. Hover to inspect another.';
    }
    if (!host.isConnected) cleanup();
    try {
      if (typeof chrome !== 'undefined' && !chrome.runtime?.id) cleanup();
    } catch {
      cleanup();
    }
  }, 1000);
  const cleanup = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    clearInterval(detachTimer);
    document.removeEventListener('focusin', focus, true);
    document.removeEventListener('pointermove', move, true);
    document.removeEventListener('click', click, true);
    document.removeEventListener('keydown', key, true);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', cleanup);
    window.removeEventListener('scroll', bounds, true);
    window.removeEventListener('resize', bounds);
    host.remove();
    selected = undefined;
    delete scope.__markotterFontCleanup;
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected)
      previousFocus.focus({ preventScroll: true });
  };
  scope.__markotterFontCleanup = cleanup;
  // Ignore synthetic clicks: page script can reach the overlay and call .click() on its controls.
  close.onclick = (event) => {
    if (event.isTrusted) cleanup();
  };
  again.onclick = (event) => {
    if (!event.isTrusted) return;
    pinned = false;
    selected = undefined;
    box.hidden = true;
    positionPanel();
    again.disabled = true;

    css = '';
    copy.disabled = true;
    copy.textContent = 'Copy styles';
    instruction.className = 'instruction';
    instruction.textContent = 'Hover over text, then click to pin. Esc closes.';
  };
  copy.onclick = (event) => {
    if (!event.isTrusted || !css) return;
    if (!navigator.clipboard?.writeText) {
      instruction.className = 'instruction error';
      instruction.textContent =
        'Clipboard unavailable on this page. Select the values above and copy manually.';
      return;
    }
    void navigator.clipboard
      .writeText(css)
      .then(() => {
        copy.textContent = 'Copied';
        instruction.className = 'instruction';
        instruction.textContent = 'Styles copied.';
      })
      .catch(() => {
        instruction.className = 'instruction error';
        instruction.textContent = 'Could not copy. Select the values above and copy manually.';
      });
  };
  document.addEventListener('focusin', focus, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('click', click, true);
  document.addEventListener('keydown', key, true);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', cleanup);
  window.addEventListener('scroll', bounds, true);
  window.addEventListener('resize', bounds);
  return { installed: true };
}

export function removeFontInspector() {
  const scope = window as Window & { __markotterFontCleanup?: () => void };
  const cleanup = Object.hasOwn(scope, '__markotterFontCleanup')
    ? scope.__markotterFontCleanup
    : undefined;
  if (typeof cleanup === 'function') cleanup();
}
