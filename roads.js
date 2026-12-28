// The roads on the 3D map: lines, names and route signs. The data comes from tools/build-roads.py.
const INK = '#12333c', WHITE = '#ffffff', EDGE = '#5b3a29';
const FILL = { highway: '#f4b63f', trunk: '#f4b63f', main: '#fff1cf', parkway: '#6f9a5b' };
export const CREDIT = 'Roads, runs and lifts: © OpenStreetMap contributors, Overture Maps Foundation';
const file = name => new URL(`data/${name}.json`, import.meta.url).href;
const empty = { type: 'FeatureCollection', features: [] };

export const roadSources = {
  roads: { type: 'geojson', data: file('roads'), attribution: CREDIT },
  streets: { type: 'geojson', data: empty }, // filled in by watchRoads, once you are close enough to see them
};

// Line widths in pixels at zoom 8, 11, 14 and 17.
const WIDTH = {
  highway: [1.6, 3.4, 6, 14], trunk: [0.9, 2.8, 5.6, 13], main: [0.7, 2, 4.8, 12], parkway: [0.8, 2, 4.4, 10],
  minor: [0.4, 1.3, 3.8, 10], local: [0.3, 0.8, 3, 9], street: [0.2, 0.4, 1.8, 7],
};
const width = (kind, extra = 0) => ['interpolate', ['exponential', 1.5], ['zoom'], ...[8, 11, 14, 17].flatMap((z, i) => [z, WIDTH[kind][i] + extra])];
// Roads fade in as they come into range rather than popping up.
const fade = (from, to = 1) => ['interpolate', ['linear'], ['zoom'], from, 0, from + 0.6, to];
const FROM = { highway: 5, trunk: 7.5, main: 8, parkway: 8, minor: 9.5, local: 11.2, street: 12.4 };

const road = (kind, part, paint, tunnel = false) => ({
  id: `road-${kind}-${part}`, type: 'line', source: kind === 'local' || kind === 'street' ? 'streets' : 'roads', minzoom: FROM[kind],
  filter: ['all', ['==', ['get', 'kind'], kind], tunnel ? ['has', 'tunnel'] : ['!', ['has', 'tunnel']]],
  layout: { 'line-cap': tunnel ? 'butt' : 'round', 'line-join': 'round' }, paint,
});
const edge = kind => road(kind, 'edge', { 'line-color': EDGE, 'line-width': width(kind, 1.6), 'line-opacity': fade(FROM[kind], kind === 'street' ? 0.45 : 0.8) });
const fill = kind => road(kind, 'fill', { 'line-color': FILL[kind] ?? FILL.main, 'line-width': width(kind), 'line-opacity': fade(FROM[kind]) });
const under = kind => road(kind, 'tunnel', { 'line-color': EDGE, 'line-width': width(kind), 'line-opacity': fade(FROM[kind], 0.5), 'line-dasharray': [1, 1] }, true);

// Every edge goes under every fill, so junctions stay open.
const small = ['street', 'local'], big = ['minor', 'parkway', 'main', 'trunk', 'highway'];
export const roadLines = [...small.map(edge), ...small.map(fill), ...['main', 'trunk', 'highway'].map(under), ...big.map(edge), ...big.map(fill)];

const name = (id, source, kinds, minzoom, size, color = INK) => ({
  id: `road-names-${id}`, type: 'symbol', source, minzoom,
  filter: ['all', ['in', ['get', 'kind'], ['literal', kinds]], ['has', 'name'], ['!', ['has', 'tunnel']]],
  layout: {
    'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['get', 'name'], 'text-font': ['Familjen Grotesk'], 'text-size': size,
    // Upright, like the names of the runs: bent along a road, letters pile up when the map is tilted.
    'text-rotation-alignment': 'viewport', 'text-pitch-alignment': 'viewport', 'text-padding': 10,
    'text-max-angle': 180, // so winding roads get names too
  },
  paint: { 'text-color': color, 'text-halo-color': '#fff8e6', 'text-halo-width': 1.7 },
});
const signs = (id, kinds, minzoom) => ({
  id: `road-signs-${id}`, type: 'symbol', source: 'roads', minzoom,
  filter: ['all', ['in', ['get', 'kind'], ['literal', kinds]], ['has', 'signs'], ['!', ['has', 'tunnel']]],
  layout: { 'symbol-placement': 'line', 'symbol-spacing': 340, 'icon-image': ['concat', 'sign:', ['get', 'signs']], 'icon-rotation-alignment': 'viewport', 'icon-pitch-alignment': 'viewport', 'icon-padding': 14 },
});
// Later layers win when labels compete for room.
export const roadLabels = [
  name('street', 'streets', ['street'], 14.2, 12),
  name('local', 'streets', ['local'], 12.6, 12.5),
  name('main', 'roads', ['minor', 'main', 'trunk'], 12, 13),
  name('parkway', 'roads', ['parkway'], 10, 13, '#2f5325'),
  signs('minor', ['minor'], 10.8),
  signs('main', ['main'], 9.2),
  signs('trunk', ['trunk'], 8.4),
  signs('highway', ['highway'], 6),
];

const SCALE = 3, TALL = 22;
const outline = {
  I(c, w, h) { // interstate: a crown with two dips
    c.moveTo(2, 4); c.quadraticCurveTo(w * 0.27, 5.5, w / 2, 1.5); c.quadraticCurveTo(w * 0.73, 5.5, w - 2, 4);
    c.bezierCurveTo(w + 1.5, h * 0.55, w * 0.8, h * 0.85, w / 2, h - 1); c.bezierCurveTo(w * 0.2, h * 0.85, -1.5, h * 0.55, 2, 4);
  },
  US(c, w, h) { // US highway: a badge with pointed corners
    c.moveTo(4.5, 1.5); c.quadraticCurveTo(w / 4, 4, w / 2, 1.5); c.quadraticCurveTo(w * 0.75, 4, w - 4.5, 1.5); c.lineTo(w - 1.2, 5.5);
    c.bezierCurveTo(w - 4, h * 0.42, w + 1, h * 0.6, w - 3, h * 0.8); c.quadraticCurveTo(w * 0.7, h - 3, w / 2, h - 1);
    c.quadraticCurveTo(w * 0.3, h - 3, 3, h * 0.8); c.bezierCurveTo(-1, h * 0.6, 4, h * 0.42, 1.2, 5.5);
  },
  state(c, w, h) { c.roundRect(1.5, 2.5, w - 3, h - 5, (h - 5) / 2); },
};

/** Draws route signs as the map asks for them. "US 221;NC 105" becomes two signs side by side. */
export function drawSigns(map) {
  map.setMissingStyleImageResolver(id => {
    if (!id.startsWith('sign:') || map.hasImage(id)) return;
    const c = document.createElement('canvas').getContext('2d');
    const font = "700 12px 'Familjen Grotesk', system-ui, sans-serif";
    c.font = font;
    const list = id.slice(5).split(';').map(sign => {
      const [system, number] = sign.split(' ');
      return { system, number, w: Math.ceil(Math.max(TALL + 1, c.measureText(number).width + 13)) };
    });
    c.canvas.width = SCALE * (list.reduce((sum, s) => sum + s.w + 2, 0) - 2);
    c.canvas.height = SCALE * TALL;
    c.scale(SCALE, SCALE);
    Object.assign(c, { font, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 1.5 });
    for (const { system, number, w } of list) {
      const interstate = system === 'I';
      c.beginPath();
      (outline[system] ?? outline.state)(c, w, TALL);
      c.closePath();
      c.fillStyle = interstate ? '#0e4a5a' : WHITE;
      c.fill();
      c.strokeStyle = interstate ? WHITE : INK;
      c.stroke();
      c.fillStyle = interstate ? WHITE : INK;
      c.fillText(number, w / 2, TALL / 2 + 0.8);
      c.translate(w + 2, 0);
    }
    map.addImage(id, c.getImageData(0, 0, c.canvas.width, c.canvas.height), { pixelRatio: SCALE });
  });
}

/** Loads the small roads the first time they would be seen. Returns switches for all the roads and for the aerial photo. */
export function watchRoads(map) {
  let on = true, loaded = false;
  const check = () => {
    if (loaded || !on || map.getZoom() < FROM.local - 0.7) return;
    loaded = true;
    map.off('zoom', check);
    map.getSource('streets').setData(file('streets'));
  };
  map.on('zoom', check);
  check();
  return {
    show(yes) {
      on = yes;
      for (const { id } of [...roadLines, ...roadLabels]) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      check();
    },
    // On the photo the parkway needs a lighter green than the trees, and small roads step back so the slopes stand out.
    onPhoto(photo) {
      map.setPaintProperty('road-parkway-fill', 'line-color', photo ? '#b5dc84' : FILL.parkway);
      for (const kind of small) map.setPaintProperty(`road-${kind}-fill`, 'line-opacity', fade(FROM[kind], photo ? 0.6 : 1));
    },
  };
}
