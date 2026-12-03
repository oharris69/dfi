import { createOptimizedPicture } from '../../scripts/aem.js';

/**
 * Hero split: image on one side, eyebrow + heading + text on the other.
 * Accepts either one row with two cells (image | text) or separate rows
 * (image row, text row). Any cell holding only a picture is the media;
 * everything else becomes the content.
 */
export default function decorate(block) {
  const media = document.createElement('div');
  media.className = 'hero-split-media';
  const content = document.createElement('div');
  content.className = 'hero-split-content';

  const cells = [...block.children].flatMap((row) => [...row.children]);
  cells.forEach((cell) => {
    const pic = cell.querySelector('picture');
    const onlyPicture = pic && cell.textContent.trim() === '';
    if (onlyPicture && !media.querySelector('picture')) {
      media.append(pic);
    } else {
      while (cell.firstChild) content.append(cell.firstChild);
    }
  });

  // a short paragraph directly before the heading is the eyebrow
  const heading = content.querySelector('h1, h2, h3');
  if (heading) {
    heading.classList.add('hero-split-title');
    const prev = heading.previousElementSibling;
    if (prev && prev.tagName === 'P' && !prev.querySelector('picture')) {
      prev.classList.add('hero-split-eyebrow');
    }
  }

  media.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, true, [{ media: '(min-width: 900px)', width: '1200' }, { width: '750' }]));
  });

  const children = media.querySelector('picture') ? [media, content] : [content];
  if (children.length === 1) block.classList.add('hero-split-no-media');
  block.replaceChildren(...children);
}
