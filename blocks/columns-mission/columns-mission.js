export default function decorate(block) {
  const firstRow = block.firstElementChild;
  if (!firstRow) return;
  const cols = [...firstRow.children];
  block.classList.add(`columns-mission-${cols.length}-cols`);

  [...block.children].forEach((row) => {
    row.classList.add('columns-mission-row');
    [...row.children].forEach((col) => {
      col.classList.add('columns-mission-col');
      const pic = col.querySelector('picture');
      if (pic && col.children.length === 1 && col.firstElementChild.contains(pic)) {
        col.classList.add('columns-mission-img-col');
      }
      // mark the leading heading so the divider below it can be styled structurally
      const heading = col.querySelector(':scope > h1, :scope > h2, :scope > h3, :scope > h4');
      if (heading) heading.classList.add('columns-mission-heading');
    });
  });
}
