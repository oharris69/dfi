/*
 * News Releases
 * A media-contact panel beside a year-grouped, month-by-month disclosure list
 * of dated release links.
 *
 * Authored rows (all optional, any order is tolerated):
 *  - one-cell row with ordinary content  -> media contact panel (first one wins,
 *                                           later ones are appended to it)
 *  - one-cell row whose text is a year   -> year heading ("2026")
 *  - two-cell row                        -> month panel:
 *        cell 1 = month label ("November" or "November 2026")
 *        cell 2 = list of releases; each item = date text + link
 * The first month panel starts expanded.
 */

const YEAR_ONLY = /^\s*(\d{4})\s*$/;
const TRAILING_YEAR = /^(.*?\S)\s*,?\s+(\d{4})\s*$/;

function cellText(cell) {
  return (cell?.textContent || '').replace(/\u200B/g, '').trim();
}

/** Unwrap a lone paragraph/heading so a summary holds inline content only. */
function inlineContent(cell) {
  const only = cell.children.length === 1 ? cell.firstElementChild : null;
  if (only && /^(P|H[1-6])$/.test(only.tagName)) return [...only.childNodes];
  return [...cell.childNodes];
}

/** Split one release item into a date line and its link. */
function buildRelease(source) {
  const li = document.createElement('li');
  li.className = 'news-releases-release';
  const link = source.querySelector('a');
  if (!link) {
    // no link: keep authored content as-is
    li.append(...source.childNodes);
    return li.textContent.trim() ? li : null;
  }
  link.remove();
  const date = source.textContent.replace(/\u200B/g, '').replace(/[\s\-–—:|]+$/, '').trim();
  if (date) {
    const dateEl = document.createElement('span');
    dateEl.className = 'news-releases-date';
    dateEl.textContent = date;
    li.append(dateEl);
  }
  const title = document.createElement('span');
  title.className = 'news-releases-title';
  title.append(link);
  li.append(title);
  return li;
}

/** Turn a month body cell into a normalized list of releases. */
function buildReleaseList(cells) {
  const list = document.createElement('ul');
  list.className = 'news-releases-list';
  cells.forEach((cell) => {
    const items = cell.querySelectorAll(':scope > ul > li, :scope > ol > li');
    let sources;
    if (items.length) sources = [...items];
    else if (cell.querySelector(':scope > p')) sources = [...cell.querySelectorAll(':scope > p')];
    else sources = [cell];
    sources.forEach((src) => {
      const li = buildRelease(src);
      if (li) list.append(li);
    });
  });
  return list;
}

export default function decorate(block) {
  const contact = document.createElement('div');
  contact.className = 'news-releases-contact';
  const archive = document.createElement('div');
  archive.className = 'news-releases-archive';

  let currentYear = null;
  let currentGroup = null;
  let monthCount = 0;

  const startYear = (year, headingEl) => {
    currentYear = year;
    currentGroup = document.createElement('div');
    currentGroup.className = 'news-releases-year';
    if (headingEl || year) {
      const heading = headingEl || document.createElement('h2');
      if (!headingEl) heading.textContent = year;
      heading.classList.add('news-releases-year-heading');
      currentGroup.append(heading);
    }
    archive.append(currentGroup);
  };

  [...block.children].forEach((row) => {
    const cells = [...row.children].filter((c) => cellText(c) || c.querySelector('a, img'));
    if (!cells.length) return;

    // year heading row
    if (cells.length === 1 && YEAR_ONLY.test(cellText(cells[0]))) {
      const year = cellText(cells[0]).match(YEAR_ONLY)[1];
      const authored = cells[0].querySelector('h1, h2, h3, h4, h5, h6');
      const heading = authored || null;
      if (heading) heading.textContent = year;
      startYear(year, heading);
      return;
    }

    // media contact row
    if (cells.length === 1 && !cells[0].querySelector('li')) {
      contact.append(...cells[0].childNodes);
      return;
    }

    // month row (a single cell holding only a list is treated as an unlabeled month)
    const [labelCell, ...bodyCells] = cells.length === 1 ? [null, cells[0]] : cells;
    let labelNodes = labelCell ? inlineContent(labelCell) : [];
    const label = labelCell ? cellText(labelCell) : '';
    const trailing = label.match(TRAILING_YEAR);
    if (trailing) {
      const [, month, year] = trailing;
      if (year !== currentYear) startYear(year);
      labelNodes = [document.createTextNode(month)];
    } else if (!currentGroup) {
      startYear(null);
    }

    const details = document.createElement('details');
    details.className = 'news-releases-month';
    const summary = document.createElement('summary');
    summary.className = 'news-releases-month-label';
    summary.append(...labelNodes);
    if (!summary.textContent.trim()) summary.textContent = 'Releases';
    details.append(summary);

    const body = document.createElement('div');
    body.className = 'news-releases-month-body';
    const list = buildReleaseList(bodyCells);
    if (list.children.length) body.append(list);
    details.append(body);

    if (monthCount === 0) details.open = true;
    monthCount += 1;
    currentGroup.append(details);
  });

  block.textContent = '';
  if (contact.textContent.trim()) block.append(contact);
  else block.classList.add('no-contact');
  block.append(archive);
}
