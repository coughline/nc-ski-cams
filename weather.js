// Temperature and natural snow for each resort, from Open-Meteo. No key is needed.
// These are weather-model estimates for each height, not readings from instruments at the resorts.
import { RESORTS } from './resorts.js';

const HOUR = 3600, FRESH = 15 * 60 * 1000;
const FEET = 3.28084;
let asked = null, askedAt = 0;

// One request covers every resort: its top first, then its base.
function address() {
  const spots = RESORTS.flatMap(r => [[r.peak, r.top], [r.center, r.base]]);
  return 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude: spots.map(([p]) => p[1]).join(), longitude: spots.map(([p]) => p[0]).join(),
    elevation: spots.map(([, feet]) => Math.round(feet / FEET)).join(),
    current: 'temperature_2m', hourly: 'snowfall', past_hours: 25, forecast_hours: 26,
    temperature_unit: 'fahrenheit', precipitation_unit: 'inch', timeformat: 'unixtime',
  });
}

async function fetchWeather() {
  const response = await fetch(address(), { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
  const spots = await response.json();
  if (!Array.isArray(spots) || spots.length !== RESORTS.length * 2) throw new Error('Open-Meteo sent an unexpected answer');
  return Object.fromEntries(RESORTS.map((r, i) => {
    const top = spots[i * 2], base = spots[i * 2 + 1], now = top.current.time;
    // Each hourly amount is the snow that fell in the hour before its time.
    const snow = (from, to) => {
      const hours = top.hourly.snowfall.filter((v, j) => top.hourly.time[j] > now + from * HOUR && top.hourly.time[j] <= now + to * HOUR);
      return hours.length && hours.every(Number.isFinite) ? hours.reduce((a, b) => a + b, 0) : null;
    };
    return [r.id, { top: top.current.temperature_2m, base: base.current.temperature_2m, fell: snow(-24, 0), coming: snow(0, 24), time: now }];
  }));
}

function getWeather() {
  if (!asked || Date.now() - askedAt > FRESH) {
    askedAt = Date.now();
    asked = fetchWeather();
    asked.catch(() => { asked = null; }); // so the next look tries again
  }
  return asked;
}

const degrees = v => Number.isFinite(v) ? `${Math.round(v)}°F`.replace('-', '−') : 'Not known';
const inches = v => v === null ? 'Not known' : v === 0 ? 'None' : v < 0.1 ? 'Under 0.1 in' : `${v.toFixed(1)} in`;

export const weatherSlot = r => `<dl class="weather" data-weather="${r.id}" aria-busy="true">${
  [['top', 'Top'], ['base', 'Base'], ['fell', 'Snow, last 24 hours'], ['coming', 'Snow, next 24 hours']]
    .map(([key, label]) => `<div><dt>${label}</dt><dd data-key="${key}">…</dd></div>`).join('')}</dl>`;
export const weatherNote = `<p class="soft small">Estimates for each height, not instruments on the slopes. Counts natural snow only, not what the resort makes. <span data-updated></span> <a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)</p>`;

// Fills every slot on the page. Safe to call whenever new slots appear.
export async function fillWeather() {
  if (!document.querySelector('[data-weather]')) return;
  let all = null;
  try { all = await getWeather(); } catch (error) { console.error(error); }
  for (const slot of document.querySelectorAll('[data-weather]')) {
    const w = all?.[slot.dataset.weather];
    slot.removeAttribute('aria-busy');
    for (const dd of slot.querySelectorAll('dd')) {
      const v = w?.[dd.dataset.key];
      dd.textContent = !w ? 'Not available' : ['top', 'base'].includes(dd.dataset.key) ? degrees(v) : inches(v);
    }
  }
  for (const el of document.querySelectorAll('[data-updated]')) {
    el.textContent = all ? `Updated ${new Date(all[RESORTS[0].id].time * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : '';
  }
}

// Keep the numbers current while someone is looking, and catch up when they come back to the tab.
setInterval(() => { if (!document.hidden) fillWeather(); }, FRESH + 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) fillWeather(); });
