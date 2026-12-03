/*
 * Searchable Table
 * Data table with client-side search, sortable column headers and pagination.
 *
 * Authoring:
 * - Optional first row with a single cell: the search box label (default "Search:").
 * - Next row: column headers.
 * - Every following row: one table row, one cell per column.
 * Options (block classes):
 * - year-filter: adds a year dropdown filter built from the table's date column.
 * - page-size-<n> (optional): rows per page (default 15).
 */

const DEFAULT_PAGE_SIZE = 15;
const YEAR_RE = /\b(19|20)\d{2}\b/;
let instance = 0;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === 'className') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  });
  node.append(...children);
  return node;
}

function cellText(cell) {
  return (cell?.textContent || '').replace(/\s+/g, ' ').trim();
}

function readPageSize(block) {
  const token = [...block.classList].find((c) => /^page-size-\d+$/.test(c));
  const size = token ? parseInt(token.split('-').pop(), 10) : NaN;
  return size > 0 ? size : DEFAULT_PAGE_SIZE;
}

function toNumber(value) {
  const cleaned = value.replace(/[$,%\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(cleaned) ? parseFloat(cleaned) : NaN;
}

/** Numeric like DataTables' type detection: currency and thousands separators, no spaces. */
function isNumericValue(value) {
  return /^-?\d+(\.\d+)?$/.test(value.replace(/[',$£€¥%]/g, ''));
}

function compareValues(a, b) {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const na = toNumber(a);
  const nb = toNumber(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/** Column whose body cells carry a year: prefer a header naming a date/year. */
function findYearColumn(headers, records) {
  const candidates = headers.map((header, col) => {
    const values = records.map((r) => r.values[col]).filter(Boolean);
    const hits = values.filter((v) => YEAR_RE.test(v)).length;
    return {
      col,
      ratio: values.length ? hits / values.length : 0,
      named: /date|year/i.test(header),
    };
  }).filter((c) => c.ratio >= 0.8);
  return (candidates.find((c) => c.named) || candidates[0])?.col ?? -1;
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Page numbers and ellipses filling `slots` positions (DataTables numbering). */
function pageList(current, total, slots = 7) {
  if (total <= slots) return range(1, total);
  const half = Math.floor(slots / 2);
  if (current <= half + 1) return [...range(1, slots - 2), '…', total];
  if (current >= total - half) return [1, '…', ...range(total - slots + 3, total)];
  return [1, '…', ...range(current - half + 2, current + half - 2), '…', total];
}

export default function decorate(block) {
  instance += 1;
  const id = `searchable-table-${instance}`;
  let rows = [...block.children].filter((row) => row.children.length);
  if (!rows.length) return;

  // optional search label row: a single cell above a multi-column table
  let searchLabel = 'Search:';
  if (rows.length > 1 && rows[0].children.length === 1 && rows[1].children.length > 1) {
    searchLabel = cellText(rows[0]) || searchLabel;
    rows = rows.slice(1);
  }

  const [headerRow, ...bodyRows] = rows;
  const headers = [...headerRow.children].map(cellText);
  const columnCount = Math.max(headers.length, ...bodyRows.map((r) => r.children.length));

  // build table
  const table = el('table', { id: `${id}-table` });
  const thead = el('thead');
  const headTr = el('tr');
  const sortButtons = [];
  [...headerRow.children].forEach((cell, col) => {
    const button = el('button', { type: 'button', className: 'searchable-table-sort' });
    button.append(...cell.childNodes);
    // unwrap a lone paragraph so the button holds inline content
    const p = button.children.length === 1 && button.firstElementChild.tagName === 'P' ? button.firstElementChild : null;
    if (p) p.replaceWith(...p.childNodes);
    const th = el('th', { scope: 'col', 'aria-sort': 'none' }, button);
    if (col === [...headerRow.children].length - 1 && headers.length < columnCount) {
      th.colSpan = columnCount - headers.length + 1;
    }
    sortButtons.push(button);
    headTr.append(th);
  });
  thead.append(headTr);

  const records = bodyRows.map((row, index) => {
    const tr = el('tr');
    const values = [];
    [...row.children].forEach((cell) => {
      const td = el('td');
      td.append(...cell.childNodes);
      values.push(cellText(td));
      tr.append(td);
    });
    return {
      tr, values, index, text: values.join(' ').toLowerCase(),
    };
  });

  // numeric columns are right-aligned (sort arrows move to the left)
  [...headTr.children].forEach((th, col) => {
    const values = records.map((r) => r.values[col]).filter(Boolean);
    if (!values.length || !values.every(isNumericValue)) return;
    th.classList.add('searchable-table-numeric');
    records.forEach((r) => r.tr.children[col]?.classList.add('searchable-table-numeric'));
  });

  const tbody = el('tbody');
  table.append(thead, tbody);

  // toolbar: optional year filter + search
  const toolbar = el('div', { className: 'searchable-table-toolbar' });
  const searchInput = el('input', {
    type: 'search', id: `${id}-search`, 'aria-controls': table.id, autocomplete: 'off',
  });
  const search = el(
    'div',
    { className: 'searchable-table-search' },
    el('label', { for: searchInput.id, text: searchLabel }),
    searchInput,
  );

  let yearSelect = null;
  let yearColumn = -1;
  if (block.classList.contains('year-filter')) {
    yearColumn = findYearColumn(headers, records);
    if (yearColumn >= 0) {
      records.forEach((r) => { r.year = r.values[yearColumn].match(YEAR_RE)?.[0] || ''; });
      const years = [...new Set(records.map((r) => r.year).filter(Boolean))].sort((a, b) => b - a);
      yearSelect = el('select', { id: `${id}-year`, 'aria-controls': table.id });
      yearSelect.append(el('option', { value: '', text: 'Select All' }));
      years.forEach((y) => yearSelect.append(el('option', { value: y, text: y })));
      const header = headers[yearColumn] || '';
      const yearLabel = /date/i.test(header) ? header.replace(/date/i, 'Year') : 'Year';
      toolbar.append(el(
        'div',
        { className: 'searchable-table-year' },
        el('label', { for: yearSelect.id, text: `${yearLabel.replace(/:$/, '')}:` }),
        yearSelect,
      ));
    }
  }
  toolbar.append(search);

  // footer: info + pagination
  const info = el('div', { className: 'searchable-table-info', role: 'status', 'aria-live': 'polite' });
  const pager = el('nav', { className: 'searchable-table-pagination', 'aria-label': 'Table pages' });
  const footer = el('div', { className: 'searchable-table-footer' }, info, pager);

  const state = {
    query: '', year: '', sortCol: -1, sortDir: 'ascending', page: 1, slots: 7,
  };
  const pageSize = readPageSize(block);

  function filtered() {
    const terms = state.query.toLowerCase().split(/\s+/).filter(Boolean);
    let list = records.filter((r) => terms.every((t) => r.text.includes(t))
      && (!state.year || r.year === state.year));
    if (state.sortCol >= 0) {
      const dir = state.sortDir === 'ascending' ? 1 : -1;
      list = [...list].sort((a, b) => (
        compareValues(a.values[state.sortCol] || '', b.values[state.sortCol] || '') * dir
      ) || a.index - b.index);
    }
    return list;
  }

  function pagerButton(label, page, { current = false, disabled = false, aria } = {}) {
    const button = el('button', {
      type: 'button',
      className: current ? 'searchable-table-page active' : 'searchable-table-page',
      'aria-current': current ? 'page' : undefined,
      'aria-label': aria,
      disabled: disabled || current,
      text: label,
    });
    if (!disabled && !current) {
      button.addEventListener('click', () => {
        state.page = page;
        // eslint-disable-next-line no-use-before-define
        render();
      });
    }
    return button;
  }

  function renderPager(pages) {
    const atStart = state.page === 1;
    const atEnd = state.page === pages;
    pager.replaceChildren(
      pagerButton('«', 1, { disabled: atStart, aria: 'First page' }),
      pagerButton('‹', state.page - 1, { disabled: atStart, aria: 'Previous page' }),
      ...pageList(state.page, pages, state.slots).map((p) => (p === '…'
        ? el('span', { className: 'searchable-table-ellipsis', text: '…' })
        : pagerButton(String(p), p, { current: p === state.page, aria: `Page ${p}` }))),
      pagerButton('›', state.page + 1, { disabled: atEnd, aria: 'Next page' }),
      pagerButton('»', pages, { disabled: atEnd, aria: 'Last page' }),
    );
  }

  /** Use fewer page-number slots when the full pager would wrap (narrow screens). */
  function fitPager() {
    if (!pager.offsetParent) return;
    state.slots = 7;
    renderPager(state.pages);
    const first = pager.firstElementChild;
    if (first && pager.offsetHeight > first.offsetHeight * 1.5) {
      state.slots = 5;
      renderPager(state.pages);
    }
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    state.page = Math.min(Math.max(1, state.page), pages);
    state.pages = pages;
    const start = (state.page - 1) * pageSize;
    const visible = list.slice(start, start + pageSize);

    if (visible.length) {
      tbody.replaceChildren(...visible.map((r) => r.tr));
    } else {
      tbody.replaceChildren(el('tr', { className: 'searchable-table-empty' }, el('td', {
        colspan: columnCount, text: 'No matching records found',
      })));
    }

    const from = list.length ? start + 1 : 0;
    const to = start + visible.length;
    let summary = `Showing ${from} to ${to} of ${list.length} entries`;
    if (list.length !== records.length) summary += ` (filtered from ${records.length} total entries)`;
    info.textContent = summary;

    renderPager(pages);
    pager.hidden = pages <= 1 && !list.length;
    fitPager();

    sortButtons.forEach((button, col) => {
      button.closest('th').setAttribute('aria-sort', col === state.sortCol ? state.sortDir : 'none');
    });
  }

  sortButtons.forEach((button, col) => {
    button.addEventListener('click', () => {
      if (state.sortCol === col) {
        state.sortDir = state.sortDir === 'ascending' ? 'descending' : 'ascending';
      } else {
        state.sortCol = col;
        state.sortDir = 'ascending';
      }
      state.page = 1;
      render();
    });
  });

  searchInput.addEventListener('input', () => {
    state.query = searchInput.value.trim();
    state.page = 1;
    render();
  });

  yearSelect?.addEventListener('change', () => {
    state.year = yearSelect.value;
    state.page = 1;
    render();
  });

  const scroll = el('div', { className: 'searchable-table-scroll' }, table);
  block.replaceChildren(toolbar, scroll, footer);
  render();

  let lastWidth = 0;
  new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    if (width === lastWidth) return;
    lastWidth = width;
    fitPager();
  }).observe(footer);
}
