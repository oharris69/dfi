/*
 * Embed Video block
 * One row with a video URL (YouTube, Vimeo or any embeddable URL) and an
 * optional poster image. The iframe is only created when the block scrolls
 * into view, or on click when a poster image is authored.
 */

const ALLOW = 'autoplay; fullscreen; picture-in-picture; encrypted-media; accelerometer; gyroscope';

function getYoutubeId(url) {
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') return url.pathname.split('/')[1] || '';
  if (!host.endsWith('youtube.com') && !host.endsWith('youtube-nocookie.com')) return null;
  const v = url.searchParams.get('v');
  if (v) return v;
  const match = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
  return match ? match[1] : '';
}

function getEmbedSrc(url, autoplay) {
  const ytId = getYoutubeId(url);
  if (ytId !== null) {
    if (!ytId) return { src: url.href, provider: 'youtube' };
    const params = new URLSearchParams({ rel: '0' });
    const start = url.searchParams.get('t') || url.searchParams.get('start');
    if (start) params.set('start', String(parseInt(start, 10) || 0));
    if (autoplay) params.set('autoplay', '1');
    return {
      src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?${params}`,
      provider: 'youtube',
    };
  }
  if (url.hostname.includes('vimeo.com')) {
    const id = url.pathname.split('/').filter(Boolean).pop();
    const params = new URLSearchParams({ dnt: '1' });
    if (autoplay) params.set('autoplay', '1');
    return { src: `https://player.vimeo.com/video/${encodeURIComponent(id)}?${params}`, provider: 'vimeo' };
  }
  return { src: url.href, provider: 'other' };
}

function buildIframe(url, title, autoplay) {
  const { src, provider } = getEmbedSrc(url, autoplay);
  const iframe = document.createElement('iframe');
  iframe.src = src;
  iframe.title = title;
  iframe.loading = 'lazy';
  iframe.allow = ALLOW;
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  return { iframe, provider };
}

function loadEmbed(block, frame, url, title, autoplay) {
  if (block.classList.contains('embed-video-is-loaded')) return;
  const { iframe, provider } = buildIframe(url, title, autoplay);
  frame.replaceChildren(iframe);
  block.classList.add('embed-video-is-loaded', `embed-video-${provider}`);
}

export default function decorate(block) {
  const link = block.querySelector('a[href]');
  let url = null;
  if (link) {
    try {
      url = new URL(link.href);
    } catch (e) {
      url = null;
    }
  } else {
    // Authors sometimes paste the URL as plain text.
    const text = [...block.querySelectorAll(':scope > div > div')]
      .map((cell) => cell.textContent.trim())
      .find((t) => /^https?:\/\//.test(t));
    if (text) {
      try {
        url = new URL(text);
      } catch (e) {
        url = null;
      }
    }
  }

  if (!url) return; // nothing embeddable; leave authored content in place

  const linkText = link ? link.textContent.trim() : '';
  const title = linkText && !/^https?:\/\//.test(linkText)
    ? linkText
    : `Video from ${getYoutubeId(url) !== null ? 'YouTube' : url.hostname.replace(/^www\./, '')}`;
  const poster = block.querySelector('picture');

  const frame = document.createElement('div');
  frame.className = 'embed-video-frame';

  block.replaceChildren(frame);

  if (poster) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'embed-video-placeholder';
    button.setAttribute('aria-label', `Play video: ${title}`);
    const play = document.createElement('span');
    play.className = 'embed-video-play';
    play.setAttribute('aria-hidden', 'true');
    button.append(poster, play);
    button.addEventListener('click', () => loadEmbed(block, frame, url, title, true));
    frame.append(button);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      observer.disconnect();
      loadEmbed(block, frame, url, title, false);
    }
  }, { rootMargin: '200px' });
  observer.observe(block);
}
