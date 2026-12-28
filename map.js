// The 3D map: real elevation, colored in bands like the paper relief on the portfolio's front page.
import * as maplibregl from './vendor/maplibre-gl.mjs';
import { RESORTS } from './resorts.js';
import { CREDIT, roadSources, roadLines, roadLabels, drawSigns, watchRoads } from './roads.js';

const INK = '#12333c', WHITE = '#ffffff';
// Each color starts at this height in meters and runs flat to the next, which gives the cut-paper steps.
const BANDS = [[-100, '#2f8491'], [450, '#7fbdb4'], [650, '#a9cdb2'], [800, '#d3ddb0'], [950, '#efd595'], [1100, '#e9c07b'], [1220, '#e2ab62'], [1340, '#c97a45'], [1480, '#a4523a'], [1700, '#f4ece6']];
const bands = ['interpolate', ['linear'], ['elevation'], ...BANDS.flatMap(([h, c], i) => i ? [h - 1, BANDS[i - 1][1], h, c] : [h, c])];

const LANDMARKS = [
  ['Boone', -81.6746, 36.2168], ['Banner Elk', -81.8715, 36.1632], ['Blowing Rock', -81.6776, 36.1351],
  ['Asheville', -82.5515, 35.5951], ['Maggie Valley', -83.0976, 35.5181], ['Mars Hill', -82.5493, 35.8265],
  ['Beckley', -81.1882, 37.7782], ['Marlinton', -80.0945, 38.2235],
  ['Grandfather Mountain', -81.8122, 36.1115, 1], ['Mount Mitchell', -82.2651, 35.7649, 1], ['Roan Mountain', -82.1223, 36.1043, 1],
];

// The opening view: the four resorts around Boone. Narrow screens stand further back to fit them.
const home = () => ({ center: [-81.775, 36.16], zoom: Math.min(11, 11 + Math.log2(document.getElementById('map').clientWidth / 900)), pitch: 62, bearing: -170 });
const near = r => ({ center: r.center, zoom: r.zoom - (document.getElementById('map').clientWidth < 500 ? 1.2 : 0), pitch: 66, bearing: r.bearing });
const line = (id, filter, paint, more = {}) => ({ id, type: 'line', source: 'slopes', filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint, ...more });
const isLift = ['==', ['get', 'kind'], 'lift'];
const isArea = ['==', ['geometry-type'], 'Polygon'];

const height = {
  type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 14,
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  attribution: 'Elevation: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Tilezen, USGS</a>',
};

const style = {
  version: 8,
  sources: {
    height, // for the colors and shading
    ground: { ...height }, // for the 3D shape, which MapLibre wants kept apart
    photo: {
      type: 'raster', tileSize: 256, maxzoom: 16,
      tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'],
      attribution: 'Photo: USDA, USGS The National Map',
    },
    slopes: { type: 'geojson', data: new URL('data/slopes.json', import.meta.url).href, attribution: CREDIT },
    ...roadSources,
    landmarks: { type: 'geojson', data: { type: 'FeatureCollection', features: LANDMARKS.map(([name, x, y, peak]) => ({ type: 'Feature', properties: { name, peak: !!peak }, geometry: { type: 'Point', coordinates: [x, y] } })) } },
  },
  sky: { 'sky-color': '#0e4a5a', 'horizon-color': '#7fbdb4', 'fog-color': '#7fbdb4', 'fog-ground-blend': 0.75, 'horizon-fog-blend': 0.6, 'sky-horizon-blend': 0.7 },
  terrain: { source: 'ground', exaggeration: 1.4 },
  layers: [
    { id: 'back', type: 'background', paint: { 'background-color': '#2f8491' } },
    { id: 'paper', type: 'color-relief', source: 'height', paint: { 'color-relief-color': bands } },
    { id: 'photo', type: 'raster', source: 'photo', layout: { visibility: 'none' } },
    { id: 'shade', type: 'hillshade', source: 'height', paint: { 'hillshade-shadow-color': INK, 'hillshade-highlight-color': WHITE, 'hillshade-accent-color': INK, 'hillshade-exaggeration': 0.45, 'hillshade-illumination-anchor': 'map' } },
    ...roadLines,
    { id: 'runs', type: 'fill', source: 'slopes', minzoom: 10, filter: ['all', isArea, ['!', isLift]], paint: { 'fill-color': WHITE, 'fill-opacity': 0.92 } },
    line('run-lines', ['all', ['!', isArea], ['!', isLift]], { 'line-color': WHITE, 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, 1, 16, 8] }, { minzoom: 10 }),
    line('lifts', isLift, { 'line-color': INK, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 16, 4] }, { minzoom: 11 }),
    ...roadLabels,
    {
      id: 'run-names', type: 'symbol', source: 'slopes', minzoom: 14.3, filter: ['all', ['!', isArea], ['!', isLift], ['has', 'name']],
      layout: { 'symbol-placement': 'line-center', 'text-rotation-alignment': 'viewport', 'text-pitch-alignment': 'viewport', 'text-padding': 6, 'text-field': ['get', 'name'], 'text-font': ['Familjen Grotesk'], 'text-size': 13 },
      paint: { 'text-color': INK, 'text-halo-color': WHITE, 'text-halo-width': 1.6 },
    },
    {
      id: 'landmarks', type: 'symbol', source: 'landmarks',
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Familjen Grotesk'], 'text-size': 15 },
      paint: { 'text-color': INK, 'text-halo-color': WHITE, 'text-halo-width': 1.8 },
    },
  ],
};

export async function createMap({ start, onPick, onCircle, onDrawn }) {
  // The labels are drawn with the page's font, so it has to be there first.
  await document.fonts.load("400 24px 'Familjen Grotesk'").catch(() => {});
  const map = new maplibregl.Map({
    container: 'map', style, ...(start ? near(start) : home()), minZoom: 6.5, maxZoom: 17, maxPitch: 78,
    maxBounds: [[-87, 33], [-76, 41]], attributionControl: { compact: true },
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

  drawSigns(map);

  const pins = Object.fromEntries(RESORTS.map(r => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin';
    el.innerHTML = `<span>${r.name}</span>`;
    el.addEventListener('click', e => { e.stopPropagation(); onPick(r.id); });
    new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(r.peak).addTo(map);
    return [r.id, el];
  }));

  map.once('load', onDrawn);
  await map.once('style.load');
  const roads = watchRoads(map);

  let turning = 0;
  const stop = () => {
    if (!turning) return;
    cancelAnimationFrame(turning);
    turning = 0;
    onCircle(false);
  };
  const circle = () => {
    if (turning) return stop();
    map.stop();
    onCircle(true);
    let before = performance.now();
    const turn = now => {
      map.setBearing(map.getBearing() + (now - before) * 0.009); // once around in 40 seconds
      before = now;
      turning = requestAnimationFrame(turn);
    };
    turning = requestAnimationFrame(turn);
  };
  // Taking hold of the map stops the circling.
  for (const type of ['mousedown', 'touchstart', 'wheel']) map.getCanvas().addEventListener(type, stop, { passive: true });

  let shown = start;
  return {
    stop, circle, roads: roads.show,
    show(r) {
      stop();
      map.resize();
      for (const id in pins) pins[id].setAttribute('aria-current', id === r?.id);
      if (r === shown) return;
      shown = r;
      map.flyTo(r ? { ...near(r), duration: 4000 } : { ...home(), duration: 3000 });
    },
    ground(kind) {
      const photo = kind === 'photo';
      roads.onPhoto(photo);
      map.setLayoutProperty('photo', 'visibility', photo ? 'visible' : 'none');
      map.setLayoutProperty('paper', 'visibility', photo ? 'none' : 'visible');
      map.setPaintProperty('shade', 'hillshade-exaggeration', photo ? 0.15 : 0.45);
      map.setPaintProperty('runs', 'fill-opacity', photo ? 0.35 : 0.92);
    },
  };
}
