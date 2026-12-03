/**
 * Footer: content-first. Every word, link and image comes from the footer fragment;
 * this file only builds the layout around it.
 *
 * Fragment (one top-level <div> per footer band), read by content, not by class:
 *  - headings start a column; a band that opens with its only heading uses it as the
 *    band title, and its content is split into columns after each run of button links
 *  - a paragraph holding only a link becomes a button
 *  - a list whose items each hold one linked image becomes a row of social icons
 *  - a paragraph holding only an image with empty alt text is the band's backdrop
 *  - the paragraph with the copyright sign starts the bottom row (with what follows)
 */

const BACK_TO_TOP_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="M8 12a.5.5 0 0 0 .5-.5V5.707l2.146 2.147a.5.5 0 0 0 .708-.708l-3-3a.5.5 0 0 0-.708 0l-3 3a.5.5 0 1 0 .708.708L7.5 5.707V11.5a.5.5 0 0 0 .5.5"/></svg>';

async function fetchFragment() {
  // metadata-independent: /content first (local preview), then the site root (DA/EDS)
  let resp = await fetch('/content/footer.plain.html');
  if (!resp.ok) resp = await fetch('/footer.plain.html');
  if (!resp.ok) return null;
  const wrapper = document.createElement('div');
  wrapper.innerHTML = await resp.text();
  // image paths in the fragment are relative to the fragment, not to the page
  wrapper.querySelectorAll('img[src]').forEach((img) => {
    img.src = new URL(img.getAttribute('src'), resp.url).href;
  });
  return wrapper;
}

const onlyChild = (el, selector) => el.children.length === 1
  && el.firstElementChild.matches(selector)
  && el.textContent.trim() === el.firstElementChild.textContent.trim();

const isButtonPara = (el) => el.tagName === 'P' && onlyChild(el, 'a')
  && !el.querySelector('img') && !/^(tel|mailto):/.test(el.firstElementChild.getAttribute('href') || '');

const isBackdropPara = (el) => el.tagName === 'P' && el.querySelector('img')
  && !el.textContent.trim() && el.querySelector('img').getAttribute('alt') === '';

const isIconList = (el) => el.matches('ul, ol') && el.children.length > 0
  && [...el.children].every((li) => li.querySelector('a img') && !li.textContent.trim());

function decorateLinks(root) {
  root.querySelectorAll('a[href]').forEach((a) => {
    const url = new URL(a.href, window.location.href);
    if (/^https?:$/.test(url.protocol) && url.host !== window.location.host) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
  });
}

function decorateIconList(list) {
  list.classList.add('footer-social');
  list.querySelectorAll('a').forEach((a) => {
    const img = a.querySelector('img');
    const icon = document.createElement('span');
    icon.className = 'footer-social-icon';
    icon.setAttribute('aria-hidden', 'true');
    // a mask lets the icon take the link colour (white, gold on hover)
    icon.style.setProperty('--icon', `url("${img.src}")`);
    a.setAttribute('aria-label', img.alt || a.textContent.trim());
    img.replaceWith(icon);
  });
}

/** split a band's content into columns: at each heading, else after each button run */
function buildColumns(nodes) {
  const columns = [];
  let column = null;
  const headingCount = nodes.filter((n) => /^H[1-6]$/.test(n.tagName)).length;
  nodes.forEach((node, i) => {
    const isHeading = /^H[1-6]$/.test(node.tagName);
    const prev = nodes[i - 1];
    const startsAfterButtons = headingCount <= 1 && prev
      && isButtonPara(prev) && !isButtonPara(node);
    if (!column || (isHeading && headingCount > 1) || startsAfterButtons) {
      column = document.createElement('div');
      column.className = 'footer-column';
      columns.push(column);
    }
    column.append(node);
  });
  return columns;
}

function buildBand(section, index) {
  const band = document.createElement('div');
  band.className = `footer-band footer-band-${index + 1}`;
  const inner = document.createElement('div');
  inner.className = 'footer-inner';
  band.append(inner);

  let nodes = [...section.children];

  // bottom row: from the copyright line to the end of the band
  const legalStart = nodes.findIndex((n) => n.tagName === 'P' && n.textContent.includes('©'));
  let legal = null;
  if (legalStart >= 0) {
    legal = document.createElement('div');
    legal.className = 'footer-legal';
    legal.append(...nodes.slice(legalStart));
    nodes = nodes.slice(0, legalStart);
  }

  // decorative backdrop image
  const backdrop = nodes.find(isBackdropPara);
  if (backdrop) {
    nodes = nodes.filter((n) => n !== backdrop);
    band.style.setProperty('--footer-backdrop', `url("${backdrop.querySelector('img').src}")`);
  }

  // a single leading heading is the band title, above the columns
  const headings = nodes.filter((n) => /^H[1-6]$/.test(n.tagName));
  if (headings.length === 1 && nodes[0] === headings[0]) {
    headings[0].classList.add('footer-title');
    inner.append(headings[0]);
    nodes = nodes.slice(1);
  }

  nodes.forEach((n) => {
    if (isButtonPara(n)) n.classList.add('footer-button');
    if (isIconList(n)) decorateIconList(n);
  });

  const row = document.createElement('div');
  row.className = 'footer-row';
  if (backdrop) row.classList.add('has-backdrop');
  row.append(...buildColumns(nodes));
  inner.append(row);
  if (legal) inner.append(legal);
  return band;
}

function buildBackToTop() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'footer-back-to-top';
  button.setAttribute('aria-label', 'Back to top');
  button.title = 'Go to top';
  button.innerHTML = BACK_TO_TOP_ICON;
  button.addEventListener('click', () => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    const main = document.querySelector('main');
    if (main) {
      main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
    }
  });
  return button;
}

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const fragment = await fetchFragment();
  block.textContent = '';
  if (!fragment) return;

  const sections = [...fragment.children].filter((el) => el.tagName === 'DIV');
  const footer = document.createElement('div');
  footer.className = 'footer-bands';
  sections.forEach((section, i) => footer.append(buildBand(section, i)));
  decorateLinks(footer);

  block.append(footer, buildBackToTop());
}
