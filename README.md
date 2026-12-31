# Southeast ski cams

Fly around North Carolina's ski mountains in 3D and see the slopes live. Covers every NC ski area, plus Winterplace and Snowshoe in West Virginia. The look matches the [portfolio site](https://portfolio-site.coughline.workers.dev/).

- **3D map:** pick a resort to fly to it, with its live cam beside the map.
- **All cams:** every cam on one page.
- A resort has its own address, such as `#beech`. The cam wall is `#cams`.

Cameras are linked, not copied.

## Run it on your computer

There is nothing to install or build, but it needs a local web server. Opening `index.html` directly will not work.

```powershell
python -m http.server 8000
```

Then open http://localhost:8000.

## Where things are

| File | What is in it |
| --- | --- |
| `resorts.js` | The resorts: cams, links and where the map flies. Edit this to add or fix one. |
| `app.js` | The resort list, the cams and the switch between views. |
| `weather.js` | Temperature and snow beside each cam. |
| `map.js` | The 3D map: colors, layers and movement. |
| `roads.js` | The roads: colors, names, route signs, and how close you must be to see them. |
| `style.css` | The look, using the portfolio's colors and font. |
| `data/slopes.json` | Ski runs and lifts, made by `tools/build-slopes.py`. |
| `data/roads.json`, `data/streets.json` | Highways and main roads, and the smaller roads near each resort. Made by `tools/build-roads.py`. |
| `vendor/`, `fonts/` | Copies of MapLibre GL JS 6.23.1 and Familjen Grotesk. |

## Data

- Runs, lifts and roads: Overture Maps, December 2026 release, © OpenStreetMap contributors, Overture Maps Foundation.
- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), mostly USGS data here.
- Aerial photos: USDA and USGS The National Map. They are not live, and show the slopes in summer.
- Temperature and snow: [Open-Meteo](https://open-meteo.com/), free for non-commercial use. These are model estimates for the height of each resort's top and base, and count natural snow only.
- Live cams: Resort Cams' public players.

## Publishing

GitHub Pages serves the `main` branch at https://coughline.github.io/nc-ski-cams/.
