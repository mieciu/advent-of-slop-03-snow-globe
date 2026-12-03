import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-ext-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-600.css';
import './style.css';
import { photos } from './photos';
import type { Place } from './globe';

const $ = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const snow =
  '<path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4.7l3 2 3-2M9 19.3l3-2 3 2M4.6 10.2l3.2-1.6-.2-3.4m8.8 13.6-.2-3.4 3.2-1.6M4.6 13.8l3.2 1.6-.2 3.4m8.8-13.6-.2 3.4 3.2 1.6"/>';
const icons: Record<string, string> = {
  logo: '<path d="M6.5 16.9a8.3 8.3 0 1 1 11 0M6.2 18h11.6l1.5 3.2H4.7L6.2 18Z"/><path d="M12 4.7v9.2m-4-7 8 4.6m-8 0 8-4.6"/>',
  snow,
  book: '<path d="M12 6C8.5 3.8 5.3 4 2.5 5v13c3-.9 6-.9 9.5 1.3 3.5-2.2 6.5-2.2 9.5-1.3V5c-2.8-1-6-1.2-9.5 1Zm0 0v13"/>',
  focus:
    '<path d="M3.5 8V3.5H8m8 0h4.5V8m0 8v4.5H16m-8 0H3.5V16"/><circle cx="12" cy="12" r="2"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="4.3" transform="rotate(-22 12 12)"/><circle cx="12" cy="12" r="6.3"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.1"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  reset: '<path d="M4.2 10a8 8 0 1 1 .5 6M4 4.5v5.7h5.7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  el.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
    icons[el.dataset.icon!] +
    '</svg>';
}
const notes = $<HTMLDialogElement>('notes');
$('notes-open').onclick = () => notes.showModal();
$('close').onclick = () => notes.close();
notes.onclick = (e) => {
  if (e.target === notes) {
    const r = notes.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      notes.close();
  }
};
const details = {
  bridge: {
    name: 'Śmigły-Rydz Bridge',
    text: 'Paired green steel trusses carry the roadway across the Vistula. Their upper chords rise above the river piers and dip between them.',
  },
  cathedral: {
    name: 'Cathedral of the Assumption',
    text: 'Two slender spires rise above the western façade. The miniature picks out the warm brick, Gothic windows, and green copper roofs.',
  },
};
for (const key of ['bridge', 'cathedral'] as const) {
  const p = photos[key],
    info = details[key];
  const article = document.createElement('article');
  article.innerHTML = `<img src="${p.src}" alt="${p.alt}"><div><h3>${info.name}</h3><p>${info.text}</p><small><a href="${p.source}">${p.title}</a> · ${p.author} · <a href="${p.licenseUrl}">${p.license}</a>. ${p.changes}</small></div>`;
  $('photo-notes').append(article);
}

const canvas = $<HTMLCanvasElement>('globe');
const placeButtons =
  document.querySelectorAll<HTMLButtonElement>('[data-place]');
const waterfrontView = $<HTMLSelectElement>('waterfront-view');
async function start() {
  try {
    const { mountGlobe } = await import('./globe');
    const globe = await mountGlobe(canvas, (place) => {
      document
        .querySelector('.viewer')!
        .classList.toggle('closeup', place !== 'globe');
      waterfrontView.value =
        place === 'bridge' || place === 'cathedral' ? 'globe' : place;
      for (const button of placeButtons)
        button.setAttribute(
          'aria-pressed',
          String(place === button.dataset.place),
        );
    });
    waterfrontView.disabled = false;
    waterfrontView.onchange = () => globe.frame(waterfrontView.value as Place);
    let timer: number;
    $('shake').onclick = () => {
      globe.shake();
      const label = $('shake').querySelector('span')!;
      label.textContent = 'Snow is falling';
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        label.textContent = 'Shake the globe';
      }, 2300);
    };
    for (const button of placeButtons) {
      button.onclick = () =>
        globe.frame(
          button.getAttribute('aria-pressed') === 'true'
            ? 'globe'
            : (button.dataset.place as 'bridge' | 'cathedral'),
        );
    }
    $('reset').onclick = () => globe.frame('globe');
    $('zoom-in').onclick = () => globe.zoom(0.82);
    $('zoom-out').onclick = () => globe.zoom(1 / 0.82);
    canvas.onkeydown = (e) => {
      switch (e.key) {
        case 'ArrowLeft':
          globe.rotate(-0.16);
          break;
        case 'ArrowRight':
          globe.rotate(0.16);
          break;
        case '+':
        case '=':
          globe.zoom(0.85);
          break;
        case '-':
          globe.zoom(1 / 0.85);
          break;
        case 'Home':
          globe.frame('globe');
          break;
        default:
          return;
      }
      e.preventDefault();
    };
  } catch (error) {
    console.error('Unable to render the interactive globe', error);
    canvas.hidden = true;
    waterfrontView.hidden = true;
    const still = document.querySelector<HTMLImageElement>('.fallback')!;
    still.src = './photos/globe.webp';
    still.hidden = false;
    document.querySelector('.viewer-bar')!.setAttribute('hidden', '');
    $('shake').hidden = true;
    for (const button of placeButtons)
      button.onclick = () => {
        notes.showModal();
        $('photo-notes').children[
          button.dataset.place === 'bridge' ? 0 : 1
        ]?.scrollIntoView({ block: 'nearest' });
      };
  }
}
void start();
