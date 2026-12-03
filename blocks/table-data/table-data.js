/*
 * Table Data
 * Static data table (fee schedules, directories, reference lists).
 * Each block row becomes a table row; each cell a table cell.
 * The first row becomes a header row when it reads as one: every non-empty cell is
 * short, label-only content (bold text or a heading) with no lists, images or tables.
 */

const BLOCK_CONTENT = 'ul, ol, picture, img, table, iframe';

function isLabelCell(cell) {
  const text = cell.textContent.trim();
  if (!text) return true;
  if (cell.querySelector(BLOCK_CONTENT)) return false;
  const strongText = [...cell.querySelectorAll('strong, b, h1, h2, h3, h4, h5, h6')]
    .map((el) => el.textContent)
    .join('')
    .replace(/\s+/g, '');
  return strongText.length > 0 && strongText === text.replace(/\s+/g, '');
}

function hasHeaderRow(rows) {
  if (rows.length < 2) return false;
  const cells = [...rows[0].children];
  return cells.some((c) => c.textContent.trim()) && cells.every(isLabelCell);
}

export default function decorate(block) {
  const rows = [...block.children].filter((row) => row.children.length);
  if (!rows.length) return;

  const columnCount = Math.max(...rows.map((row) => row.children.length));
  const header = hasHeaderRow(rows);

  const table = document.createElement('table');
  const tbody = document.createElement('tbody');

  rows.forEach((row, i) => {
    const isHead = header && i === 0;
    const tr = document.createElement('tr');
    const cells = [...row.children];
    cells.forEach((cell, j) => {
      const td = document.createElement(isHead ? 'th' : 'td');
      if (isHead) td.scope = 'col';
      td.append(...cell.childNodes);
      // a short row spans the remaining columns so the grid stays intact
      if (j === cells.length - 1 && cells.length < columnCount) {
        td.colSpan = columnCount - cells.length + 1;
      }
      tr.append(td);
    });
    if (isHead) {
      const thead = document.createElement('thead');
      thead.append(tr);
      table.append(thead);
    } else {
      tbody.append(tr);
    }
  });

  table.append(tbody);
  const wrapper = document.createElement('div');
  wrapper.className = 'table-data-scroll';
  wrapper.append(table);
  block.replaceChildren(wrapper);
}
