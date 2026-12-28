// The page: resort list, live cams and the switch between views. The 3D map itself is in map.js.
import { RESORTS, STATES, MORE, embedUrl } from './resorts.js';
import { weatherSlot, weatherNote, fillWeather } from './weather.js';

const $ = id => document.getElementById(id);
const feet = n => n.toLocaleString('en-US');
let map = null;      // set once map.js is ready
let mapAsked = false;

const camHtml = (r, lazy) => r.embed
  ? `<div class="cam"><iframe src="${embedUrl(r.embed)}" title="${r.name} live cam" ${lazy ? 'loading="lazy"' : ''} allow="autoplay; fullscreen" scrolling="no"></iframe></div>`
  : `<div class="cam off"><p>${r.name} only plays its cams on its own site.</p></div>`;
const linksHtml = r => `<div class="links">
  <a ${r.embed ? '' : 'class="button"'} href="${r.cams}" target="_blank" rel="noopener">${r.embed ? 'All of its cams' : `Watch ${r.name} live`}</a>
  <a href="${r.site}" target="_blank" rel="noopener">Resort site</a></div>`;
const byState = item => Object.entries(STATES).map(([code, name]) =>
  `<h2>${name}</h2><ul>${RESORTS.filter(r => r.state === code).map(item).join('')}</ul>`).join('');

$('list').innerHTML = byState(r => `<li><button type="button" data-resort="${r.id}"><strong>${r.name}</strong><span class="soft">${r.area}, ${feet(r.top)} ft</span></button></li>`);
$('more').innerHTML = MORE.map(m => `<a href="${m.url}" target="_blank" rel="noopener">${m.label}</a>`).join('');

function showDetail(r) {
  $('list').hidden = !!r;
  $('detail').hidden = !r;
  // Emptying the panel also stops the stream that was playing.
  $('detail').innerHTML = r ? `<button type="button" class="back">All resorts</button>
    <h2 tabindex="-1">${r.name}</h2>
    ${camHtml(r)}
    ${weatherSlot(r)}
    <p>${r.area}, ${STATES[r.state]}. The slopes run from about ${feet(r.base)} to ${feet(r.top)} feet.</p>
    <button type="button" class="button" id="circle" ${map ? '' : 'hidden'}>Circle the mountain</button>
    ${linksHtml(r)}
    ${weatherNote}` : '';
  $('panel').scrollTop = 0;
}

function circling(on) {
  const b = $('circle');
  if (b) b.textContent = on ? 'Stop circling' : 'Circle the mountain';
}

async function startMap() {
  if (mapAsked) return;
  mapAsked = true;
  try {
    const { createMap } = await import('./map.js');
    const start = () => RESORTS.find(x => x.id === location.hash.slice(1)) ?? null;
    map = await createMap({ start: start(), onPick: id => { location.hash = id; }, onCircle: circling, onDrawn: () => { $('map-note').hidden = true; } });
    $('tools').hidden = $('key').hidden = false;
    if ($('circle')) $('circle').hidden = false;
    map.show(start());
  } catch (error) {
    console.error(error);
    $('map-note').hidden = false;
    $('map-note').textContent = 'The 3D map could not start in this browser. The cams still work.';
  }
}

// The address decides what is showing, so any resort can be linked to and the back button works.
let last = null;
function route() {
  const key = location.hash.slice(1);
  const wall = key === 'cams';
  const r = RESORTS.find(x => x.id === key);
  document.body.classList.toggle('on-map', !wall);
  $('map-view').hidden = wall;
  $('cams-view').hidden = !wall;
  // The wall is built only while it is open, so its streams never run behind the map.
  $('wall').innerHTML = wall ? byState(x => `<li>${camHtml(x, true)}<h3>${x.name}</h3><p class="soft">${x.area}</p>${weatherSlot(x)}
    <div class="links"><a href="#${x.id}">See it in 3D</a><a href="${x.cams}" target="_blank" rel="noopener">${x.embed ? 'All of its cams' : 'Watch live'}</a></div></li>`) + weatherNote : '';
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.view === 'cams') === wall));
  showDetail(wall ? null : r);
  fillWeather();
  if (wall) map?.stop();
  else { startMap(); map?.show(r ?? null); }
  // Keep keyboard focus with the change, but leave it alone on first load.
  if (last !== null && !wall) (r ? $('detail').querySelector('h2') : $('list').querySelector(`[data-resort="${last}"]`))?.focus({ preventScroll: true });
  last = key;
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.resort) location.hash = b.dataset.resort;
  else if (b.dataset.view) location.hash = b.dataset.view === 'cams' ? 'cams' : 'map';
  else if (b.classList.contains('back')) location.hash = 'map';
  else if (b.id === 'circle') map.circle();
  else if (b.id === 'roads') {
    const on = b.getAttribute('aria-pressed') !== 'true';
    map.roads(on);
    b.setAttribute('aria-pressed', on);
    $('road-key').hidden = !on;
  } else if (b.dataset.ground) {
    map.ground(b.dataset.ground);
    $('scale').hidden = b.dataset.ground === 'photo';
    document.querySelectorAll('[data-ground]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }
});
addEventListener('hashchange', route);
route();
