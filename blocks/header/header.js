/*
 * Header: reads every label, link and image from the nav fragment (nav.plain.html) and builds
 * the behaviour around it. The fragment is flat and semantic; this file never invents copy.
 *
 * Fragment sections are recognised by their content, not their order:
 *  - brand:   the section that holds an image (logo link + text lines)
 *  - menus:   the section whose list nests three levels (trigger > columns > links)
 *  - search:  a section whose only link is "Search" (its href is the results page)
 *  - utility: any other section with a label paragraph and a list of links (dropdown)
 */

const DESKTOP = window.matchMedia('(width >= 900px)');
let openToggle = null;

async function fetchNavFragment() {
  // metadata-independent: /content first (local preview), then the site root (DA/EDS)
  let resp = await fetch('/content/nav.plain.html');
  if (!resp.ok) resp = await fetch('/nav.plain.html');
  if (!resp.ok) return null;
  const html = await resp.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  // image paths in the fragment are relative to the fragment, not to the current page
  doc.querySelectorAll('img[src]').forEach((img) => {
    img.setAttribute('src', new URL(img.getAttribute('src'), resp.url).href);
  });
  return doc.body;
}

function textOf(node) {
  return [...node.childNodes]
    .filter((n) => n.nodeType === Node.TEXT_NODE)
    .map((n) => n.textContent)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* menu links that leave the site open in a new tab, as on the source; site pages open in place */
function panelLink(a) {
  const link = a.cloneNode(true);
  const href = a.getAttribute('href') || '';
  if (/^https?:\/\//i.test(href) && new URL(href).origin !== window.location.origin) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  return link;
}

function el(tag, className, attrs = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

/* ---------- open / close ---------- */

function closeOpen(returnFocus = false) {
  if (!openToggle) return;
  const toggle = openToggle;
  toggle.setAttribute('aria-expanded', 'false');
  toggle.closest('.nav-dropdown, .nav-utility, .nav-search')?.classList.remove('is-open');
  openToggle = null;
  if (returnFocus) toggle.focus();
}

function toggleDrop(toggle) {
  // the header's own state decides, not the attribute (other scripts may set it)
  const isOpen = openToggle === toggle;
  closeOpen();
  if (isOpen) return;
  toggle.setAttribute('aria-expanded', 'true');
  toggle.closest('.nav-dropdown, .nav-utility, .nav-search')?.classList.add('is-open');
  openToggle = toggle;
  if (toggle.closest('.nav-search')) {
    toggle.closest('.nav-search').querySelector('input')?.focus();
  }
}

function makeToggle(label, panelId, className) {
  const button = el('button', className, {
    type: 'button',
    'aria-expanded': 'false',
    'aria-controls': panelId,
  });
  button.textContent = label;
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDrop(button);
  });
  return button;
}

/* ---------- builders (generic: read structure from the fragment) ---------- */

let uid = 0;
const nextId = (prefix) => {
  uid += 1;
  return `${prefix}-${uid}`;
};

function buildUtility(section) {
  const label = section.querySelector('p')?.textContent.trim();
  const list = section.querySelector('ul');
  if (!label || !list) return null;
  const wrap = el('div', 'nav-utility');
  const inner = el('div', 'nav-inner');
  const id = nextId('nav-utility-menu');
  const drop = el('div', 'nav-utility-drop');
  const menu = el('ul', 'nav-utility-menu', { id });
  [...list.children].forEach((li) => {
    const a = li.querySelector('a');
    if (!a) return;
    const item = el('li');
    item.append(a.cloneNode(true));
    menu.append(item);
  });
  drop.append(makeToggle(label, id, 'nav-utility-toggle'), menu);
  inner.append(drop);
  wrap.append(inner);
  return wrap;
}

function buildBrand(section) {
  const wrap = el('div', 'nav-brand');
  const inner = el('div', 'nav-inner');
  const logoLink = section.querySelector('a:has(img)') || section.querySelector('a');
  const text = el('div', 'nav-brand-text');
  [...section.querySelectorAll(':scope > p')].forEach((p) => {
    if (p.querySelector('img')) return;
    const line = el('p', p.querySelector('strong') ? 'nav-brand-title' : 'nav-brand-eyebrow');
    line.textContent = p.textContent.trim();
    text.append(line);
  });
  if (logoLink) {
    const a = logoLink.cloneNode(true);
    a.className = 'nav-brand-logo';
    const img = a.querySelector('img');
    if (img) {
      img.setAttribute('width', '95');
      img.setAttribute('height', '95');
      // the agency name sits next to the seal, so the link is named by it
      a.setAttribute('aria-label', `${text.textContent.trim() || img.alt} home`);
    }
    inner.append(a);
  }
  inner.append(text);
  wrap.append(inner);
  return wrap;
}

function buildPanelColumn(colLi) {
  const col = el('div', 'nav-panel-column');
  const title = colLi.querySelector(':scope > strong, :scope > p');
  if (title) {
    const h = el('h2', 'nav-panel-title');
    h.textContent = title.textContent.trim();
    col.append(h);
  }
  const list = colLi.querySelector(':scope > ul');
  if (!list) return col;
  let current = el('ul', 'nav-panel-links');
  col.append(current);
  [...list.children].forEach((li) => {
    const sub = li.querySelector(':scope > ul');
    if (sub) {
      // a group: its label, then its links
      const label = el('h3', 'nav-panel-group');
      label.textContent = textOf(li);
      col.append(label);
      current = el('ul', 'nav-panel-links');
      [...sub.children].forEach((s) => {
        const a = s.querySelector('a');
        if (!a) return;
        const item = el('li');
        item.append(panelLink(a));
        current.append(item);
      });
      col.append(current);
      return;
    }
    const a = li.querySelector('a');
    if (!a) return;
    const item = el('li');
    item.append(panelLink(a));
    current.append(item);
  });
  col.querySelectorAll('ul.nav-panel-links:empty').forEach((u) => u.remove());
  return col;
}

function buildMenus(section) {
  const top = section.querySelector('ul');
  const sections = el('ul', 'nav-sections');
  [...top.children].forEach((li) => {
    const label = textOf(li);
    const cols = li.querySelector(':scope > ul');
    const item = el('li', 'nav-dropdown');
    if (!cols) {
      const a = li.querySelector('a');
      if (a) item.append(a.cloneNode(true));
      sections.append(item);
      return;
    }
    const id = nextId('nav-panel');
    const panel = el('div', 'nav-panel', { id });
    const grid = el('div', 'nav-panel-grid');
    [...cols.children].forEach((colLi) => grid.append(buildPanelColumn(colLi)));
    panel.append(grid);
    item.append(makeToggle(label, id, 'nav-drop-toggle'), panel);
    sections.append(item);
  });
  return sections;
}

function buildSearch(section) {
  const link = section.querySelector('a');
  if (!link) return null;
  const wrap = el('div', 'nav-search');
  const id = nextId('nav-search-panel');
  const toggle = makeToggle('', id, 'nav-search-toggle');
  toggle.setAttribute('aria-label', link.textContent.trim());
  toggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 16 16" width="22" height="22" fill="currentColor"><path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001q.044.06.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1 1 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0"/></svg>';
  const panel = el('div', 'nav-search-panel', { id });
  const form = el('form', 'nav-search-form', { role: 'search', action: link.href, method: 'get' });
  const inputId = nextId('nav-search-input');
  const label = el('label', 'nav-visually-hidden', { for: inputId });
  label.textContent = link.textContent.trim();
  const input = el('input', '', {
    id: inputId, type: 'search', name: 'q', placeholder: link.textContent.trim(), autocomplete: 'off',
  });
  const submit = el('button', 'nav-search-submit', { type: 'submit' });
  submit.textContent = link.textContent.trim();
  form.append(label, input, submit);
  panel.append(form);
  panel.addEventListener('click', (e) => e.stopPropagation());
  wrap.append(toggle, panel);
  return wrap;
}

function classify(section) {
  if (section.querySelector('img')) return 'brand';
  const links = section.querySelectorAll('a');
  if (links.length === 1 && /search/i.test(links[0].textContent) && !section.querySelector('ul')) return 'search';
  if (section.querySelector('ul ul ul')) return 'menus';
  if (section.querySelector(':scope > p') && section.querySelector(':scope > ul')) return 'utility';
  return 'other';
}

/* ---------- mobile menu ---------- */

function setMenuOpen(nav, open) {
  nav.classList.toggle('is-menu-open', open);
  const burger = nav.querySelector('.nav-hamburger');
  burger?.setAttribute('aria-expanded', String(open));
  burger?.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  if (!open) closeOpen();
}

export default async function decorate(block) {
  const fragment = await fetchNavFragment();
  block.textContent = '';
  if (!fragment) return;

  const parts = {};
  [...fragment.children].forEach((section) => {
    const kind = classify(section);
    if (!parts[kind]) parts[kind] = section;
  });

  const nav = el('nav', '', { id: 'nav', 'aria-label': 'Main' });
  if (parts.utility) {
    const utility = buildUtility(parts.utility);
    if (utility) nav.append(utility);
  }
  if (parts.brand) nav.append(buildBrand(parts.brand));

  const bar = el('div', 'nav-bar');
  const barInner = el('div', 'nav-inner');
  const burger = el('button', 'nav-hamburger', {
    type: 'button', 'aria-expanded': 'false', 'aria-controls': 'nav-menu', 'aria-label': 'Open navigation',
  });
  // ☰ icon (the source's Bootstrap toggler keeps the same icon when open)
  burger.innerHTML = '<svg aria-hidden="true" viewBox="0 0 16 16" width="20" height="20" fill="currentColor"><path fill-rule="evenodd" d="M2.5 12a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5"/></svg>';
  burger.addEventListener('click', () => setMenuOpen(nav, !nav.classList.contains('is-menu-open')));
  const menu = el('div', 'nav-menu', { id: 'nav-menu' });
  if (parts.menus) menu.append(buildMenus(parts.menus));
  barInner.append(burger, menu);
  if (parts.search) {
    const search = buildSearch(parts.search);
    if (search) barInner.append(search);
  }
  bar.append(barInner);
  nav.append(bar);

  // close on outside click and Escape
  document.addEventListener('click', (e) => {
    if (openToggle && !openToggle.closest('.nav-dropdown, .nav-utility, .nav-search').contains(e.target)) closeOpen();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (openToggle) closeOpen(true);
    else if (nav.classList.contains('is-menu-open')) {
      setMenuOpen(nav, false);
      burger.focus();
    }
  });

  // resizing across the breakpoint resets the menu and any open panel
  DESKTOP.addEventListener('change', () => {
    setMenuOpen(nav, false);
    closeOpen();
  });

  const wrapper = el('div', 'nav-wrapper');
  wrapper.append(nav);
  block.append(wrapper);
}
