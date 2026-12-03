/*
 * Accordion FAQ
 * Collapsed expandable panels. Each row is one panel:
 * cell 1 = label (question / panel title), cell 2 = body (answer / panel content).
 */

export default function decorate(block) {
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    if (!cells.length || !row.textContent.trim()) {
      row.remove();
      return;
    }

    const [label, ...rest] = cells;

    const summary = document.createElement('summary');
    summary.className = 'accordion-faq-item-label';
    // unwrap a lone paragraph or heading so the summary holds inline content only
    const only = label.children.length === 1 ? label.firstElementChild : null;
    if (only && /^(P|H[1-6])$/.test(only.tagName)) summary.append(...only.childNodes);
    else summary.append(...label.childNodes);

    const body = document.createElement('div');
    body.className = 'accordion-faq-item-body';
    rest.forEach((cell) => body.append(...cell.childNodes));

    const details = document.createElement('details');
    details.className = 'accordion-faq-item';
    details.append(summary);
    if (body.textContent.trim() || body.querySelector('picture, img, iframe, table')) details.append(body);
    row.replaceWith(details);
  });
}
