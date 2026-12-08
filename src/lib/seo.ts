export type SeoSnapshot = {
  token: string;
  url: string;
  title: string;
  description: string;
  canonical: string;
  robots: string;
  language: string;
  ogTitle: string;
  ogImage: string;
  headings: { level: number; text: string; index: number }[];
  images: { total: number; missingAlt: number; emptyAlt: number };
  links: { total: number; internal: number; external: number; nofollow: number; unnamed: number };
  limited: boolean;
  capturedAt: number;
};

// Serialized, isolated-world snapshot. No fetch, page-world bridge, or messages.
export function collectSeo(): SeoSnapshot {
  const scope = window as Window & {
    __markotterFontCleanup?: () => void;
    __markotterSeoHighlightCleanup?: () => void;
    __markotterSeo?: { token: string; url: string; headings: Element[] };
  };
  // Page elements with a matching id are exposed on window (DOM clobbering); only call our own functions.
  for (const name of ['__markotterFontCleanup', '__markotterSeoHighlightCleanup'] as const) {
    const previous = Object.hasOwn(scope, name) ? scope[name] : undefined;
    if (typeof previous === 'function') previous();
  }
  const text = (value: string | null | undefined, limit = 1000) =>
    (value ?? '').trim().slice(0, limit);
  const meta = (selector: string) =>
    text(document.querySelector(selector)?.getAttribute('content'));
  const headingNodes = document.querySelectorAll('h1,h2,h3,h4,h5,h6');
  const images = document.querySelectorAll('img');
  const anchors = document.querySelectorAll('a[href]');
  const headings = Array.from(
    { length: Math.min(headingNodes.length, 300) },
    (_, i) => headingNodes[i]!,
  );
  const token = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  scope.__markotterSeo = { token, url: location.href, headings };
  const linkSummary = { total: anchors.length, internal: 0, external: 0, nofollow: 0, unnamed: 0 };
  for (let i = 0; i < Math.min(anchors.length, 10000); i++) {
    const link = anchors[i]!;
    try {
      const url = new URL(link.getAttribute('href') ?? '', location.href);
      if (['http:', 'https:'].includes(url.protocol)) {
        if (url.origin === location.origin) linkSummary.internal++;
        else linkSummary.external++;
      }
    } catch {
      /* Invalid href is not a web link. */
    }
    if ((link.getAttribute('rel') ?? '').split(/\s+/).includes('nofollow')) linkSummary.nofollow++;
    const name =
      link.getAttribute('aria-label') ||
      link.getAttribute('aria-labelledby') ||
      link.textContent?.trim() ||
      link.querySelector('img[alt]')?.getAttribute('alt');
    if (!name) linkSummary.unnamed++;
  }
  const inspectedImages = Array.from(
    { length: Math.min(images.length, 5000) },
    (_, i) => images[i]!,
  );
  return {
    token,
    url: text(location.href, 8192),
    title: text(document.title),
    description: meta('meta[name="description" i]'),
    canonical: text(document.querySelector('link[rel~="canonical" i]')?.getAttribute('href')),
    robots: meta('meta[name="robots" i]'),
    language: text(document.documentElement.lang, 100),
    ogTitle: meta('meta[property="og:title" i]'),
    ogImage: meta('meta[property="og:image" i]'),
    headings: headings.map((el, index) => ({
      level: Number(el.tagName[1]),
      text: text(el.textContent, 200),
      index,
    })),
    images: {
      total: images.length,
      missingAlt: inspectedImages.filter((el) => !el.hasAttribute('alt')).length,
      emptyAlt: inspectedImages.filter((el) => el.getAttribute('alt') === '').length,
    },
    links: linkSummary,
    limited: headingNodes.length > 300 || images.length > 5000 || anchors.length > 10000,
    capturedAt: Date.now(),
  };
}
export function jumpToHeading({
  token,
  index,
  url,
}: {
  token: string;
  index: number;
  url: string;
}): boolean {
  const scope = window as Window & {
    __markotterSeo?: { token: string; url: string; headings: Element[] };
    __markotterSeoHighlightCleanup?: () => void;
  };
  const state = Object.hasOwn(scope, '__markotterSeo') ? scope.__markotterSeo : undefined;
  // The snapshot URL is capped at 8,192 characters; the stored one is the full address.
  if (
    !state ||
    state.token !== token ||
    state.url.slice(0, 8192) !== url ||
    location.href !== state.url ||
    !Number.isInteger(index)
  )
    return false;
  const heading = state.headings[index];
  if (!heading?.isConnected) return false;
  const previousHighlight = Object.hasOwn(scope, '__markotterSeoHighlightCleanup')
    ? scope.__markotterSeoHighlightCleanup
    : undefined;
  if (typeof previousHighlight === 'function') previousHighlight();
  let animation: Animation | undefined;
  const highlight = () => {
    window.removeEventListener('scrollend', highlight);
    clearTimeout(timer);
    if (!heading.isConnected) return;
    animation = heading.animate(
      [
        { outline: '3px solid #d76b26', outlineOffset: '5px', backgroundColor: '#f68a4222' },
        { outline: '3px solid transparent', outlineOffset: '5px', backgroundColor: 'transparent' },
      ],
      { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200 },
    );
  };
  const timer = setTimeout(highlight, 1000);
  scope.__markotterSeoHighlightCleanup = () => {
    window.removeEventListener('scrollend', highlight);
    clearTimeout(timer);
    animation?.cancel();
  };
  window.addEventListener('scrollend', highlight, { once: true });
  heading.scrollIntoView({
    block: 'center',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
  return true;
}
export function seoObservations(snapshot: SeoSnapshot): string[] {
  const notes: string[] = [];
  if (!snapshot.title) notes.push('Page title is missing.');
  if (!snapshot.description) notes.push('Meta description is missing.');
  if (!snapshot.canonical) notes.push('No canonical link is declared.');
  const h1s = snapshot.headings.filter((h) => h.level === 1).length;
  if (!h1s) notes.push('No H1 found.');
  else if (h1s > 1)
    notes.push(`${h1s} H1 headings found. Review whether they clarify the page structure.`);
  if (snapshot.headings.some((h, i, all) => h.level > (all[i - 1]?.level ?? 0) + 1))
    notes.push('The heading outline skips a level.');
  const labels = snapshot.headings.map((h) => h.text.toLowerCase()).filter(Boolean);
  if (new Set(labels).size < labels.length) notes.push('Some heading text is repeated.');
  if (snapshot.images.missingAlt)
    notes.push(`${snapshot.images.missingAlt} images have no alt attribute.`);
  return notes;
}

export type HeadingNode = SeoSnapshot['headings'][number] & {
  children: HeadingNode[];
  skipped: number[];
};
export function headingOutline(headings: SeoSnapshot['headings']): HeadingNode[] {
  const roots: HeadingNode[] = [];
  const stack: HeadingNode[] = [];
  for (const heading of headings) {
    while (stack.length && stack[stack.length - 1]!.level >= heading.level) stack.pop();
    const parent = stack[stack.length - 1];
    const previousLevel = parent?.level ?? 0;
    const node: HeadingNode = {
      ...heading,
      children: [],
      skipped: Array.from(
        { length: Math.max(0, heading.level - previousLevel - 1) },
        (_, i) => previousLevel + i + 1,
      ),
    };
    (parent?.children ?? roots).push(node);
    stack.push(node);
  }
  return roots;
}
