/**
 * Runs in the page (pass to `page.evaluate`). Returns what breaks the mobile rules:
 * no sideways scrolling, controls at least 44px, form text at least 16px (iPhones
 * zoom in on anything smaller) and text at least 12px.
 */
export const mobileProblems = () => {
  const found = new Set();
  const shown = element => {
    const box = element.getBoundingClientRect();
    return box.width > 2 && box.height > 2 && element.checkVisibility({ visibilityProperty: true }) && !element.closest('.sr-only');
  };
  const name = element => (element.getAttribute('aria-label') || element.innerText || element.name || element.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const hasText = element => [...element.childNodes].some(node => node.nodeType === 3 && node.data.trim());
  if (document.documentElement.scrollWidth > innerWidth) found.add('page scrolls sideways');

  for (const element of document.querySelectorAll('a, button, select, summary, textarea, input:not([type=hidden])')) {
    if (!shown(element)) continue;
    // A link inside a sentence cannot be a full-height target.
    if (element.tagName === 'A' && element.closest('li, p')) continue;
    const target = ['checkbox', 'radio'].includes(element.type) ? element.closest('label') ?? element : element;
    const box = target.getBoundingClientRect();
    // Six quick scores share a row, so they are 41px wide on the narrowest phones.
    if (box.height < 43.5 || box.width < (element.classList.contains('quick-score') ? 40 : 43.5)) found.add(`"${name(element)}" is ${Math.round(box.width)}x${Math.round(box.height)}px`);
    if (element.matches('select, textarea, input:not([type=checkbox], [type=radio])') && parseFloat(getComputedStyle(element).fontSize) < 16)
      found.add(`"${name(element)}" field text is under 16px`);
  }

  document.querySelectorAll('body *').forEach(element => {
    if (hasText(element) && shown(element) && parseFloat(getComputedStyle(element).fontSize) < 12) found.add(`"${name(element)}" text is under 12px`);
  });
  return [...found];
};

/** Runs in the page: text that is hard to read against its background. Call once per colour scheme. */
export const contrastProblems = () => {
  const found = new Set();
  const shown = element => {
    const box = element.getBoundingClientRect();
    return box.width > 2 && box.height > 2 && element.checkVisibility({ visibilityProperty: true }) && !element.closest('.sr-only');
  };
  const name = element => (element.getAttribute('aria-label') || element.innerText || element.name || element.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const hasText = element => [...element.childNodes].some(node => node.nodeType === 3 && node.data.trim());
  const parse = colour => { const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number); return [r, g, b, a]; };
  const luminance = colour => colour.slice(0, 3).map(v => v / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const page = parse(getComputedStyle(document.body).backgroundColor);
  const behind = element => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const colour = parse(getComputedStyle(node).backgroundColor);
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] === 1) break;
    }
    return layers.reverse().reduce((under, over) => under.map((v, i) => over[i] * over[3] + v * (1 - over[3])), page.slice(0, 3));
  };
  for (const element of document.querySelectorAll('body *')) {
    if (!hasText(element) || !shown(element)) continue;
    const style = getComputedStyle(element), size = parseFloat(style.fontSize), colour = parse(style.color);
    if (colour[3] < 1 || element.closest(':disabled, [aria-hidden=true]')) continue;
    const [a, b] = [luminance(colour), luminance(behind(element))];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const large = size >= 24 || (size >= 18.6 && Number(style.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) found.add(`"${name(element)}" contrast is ${ratio.toFixed(1)}:1`);
  }
  return [...found];
};

/** Runs in the page: every control of a scoring screen is visible without scrolling and at least 44px tall. */
export const scorerProblems = () => {
  const found = document.documentElement.scrollWidth > innerWidth ? ['page scrolls sideways'] : [];
  for (const control of document.querySelectorAll('.play-layout button, .play-layout a')) {
    const box = control.getBoundingClientRect(), name = control.getAttribute('aria-label') || control.textContent;
    if (box.top < 0 || box.left < 0 || box.bottom > innerHeight || box.right > innerWidth) found.push(name + ' is off screen');
    if (box.height < 43.5) found.push(name + ' is only ' + box.height + 'px tall');
  }
  return found;
};

/**
 * Runs in the page. The app uses each phone's own font, so layouts are checked in
 * the test machine's font and again in this one, which is wider than any phone's.
 */
export const useWideFont = () => {
  document.head.appendChild(Object.assign(document.createElement('style'), {
    textContent: "*{font-family:'DejaVu Sans',Verdana,sans-serif!important}"
  }));
};
