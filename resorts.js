/* ---- EDIT HERE: one entry per resort ----
   id:     matches the "resort" name in data/slopes.json, and is the page's address (#beech)
   embed:  Resort Cams slug; plays https://www.resortcams.com/webcams/<slug>/iframe/ (null if the resort blocks it)
   cams:   resort's own webcam page (all its cameras)
   site:   resort home page
   center, zoom, bearing: where the 3D map flies to. bearing is the compass direction you look, uphill.
   peak: the highest point of the runs and lifts, where the name stands
           (for Snowshoe, the highest in its main area, not Silver Creek).
   base, top: lowest and highest point of the runs and lifts in feet, measured by tools/build-slopes.py */
export const RESORTS = [
  /* Sugar's feeds are domain-locked (Castr whitelist + X-Frame-Options), so they can't play here. */
  {id:'sugar', name:'Sugar Mountain', state:'NC', area:'Banner Elk', embed:null, cams:'https://skisugar.com/cams/', site:'https://skisugar.com/', center:[-81.8670,36.1274], zoom:14.2, bearing:-150, peak:[-81.8755,36.1247], base:4060, top:5230},
  {id:'beech', name:'Beech Mountain', state:'NC', area:'Beech Mountain', embed:'beech-mountain-summit', cams:'https://www.beechmountainresort.com/mountain/webcams/', site:'https://www.beechmountainresort.com/', center:[-81.8826,36.1908], zoom:14.6, bearing:-179, peak:[-81.8804,36.1855], base:4640, top:5440},
  {id:'app', name:'Appalachian Ski Mtn', state:'NC', area:'Blowing Rock', embed:'app-ski-mtn-live', cams:'https://appskimtn.com/live-cams', site:'https://appskimtn.com/', center:[-81.6626,36.1742], zoom:14.9, bearing:-159, peak:[-81.6645,36.1707], base:3400, top:3910},
  {id:'hawksnest', name:'Hawksnest Snow Tubing', state:'NC', area:'Seven Devils', embed:'hawksnest', cams:'https://www.hawksnesttubing.com/live-cam/', site:'https://www.hawksnesttubing.com/', center:[-81.8240,36.1438], zoom:15.2, bearing:-129, peak:[-81.8260,36.1427], base:4160, top:4250},
  {id:'hatley', name:'Hatley Pointe', state:'NC', area:'Mars Hill', embed:'hatley-pointe-summit', cams:'https://hatleypointe.com/the-mountain/webcams/', site:'https://hatleypointe.com/', center:[-82.5072,35.9511], zoom:14.9, bearing:-162, peak:[-82.5084,35.9482], base:3940, top:4590},
  {id:'cataloochee', name:'Cataloochee', state:'NC', area:'Maggie Valley', embed:'cataloochee', cams:'https://cataloochee.com/the-mountain/webcams/', site:'https://cataloochee.com/', center:[-83.0895,35.5587], zoom:14.9, bearing:164, peak:[-83.0876,35.5550], base:4470, top:5190},
  {id:'winterplace', name:'Winterplace', state:'WV', area:'Ghent', embed:'winterplace', cams:'https://winterplace.com/mountain/resort-cam', site:'https://winterplace.com/', center:[-81.1194,37.5959], zoom:14.7, bearing:170, peak:[-81.1156,37.5907], base:3030, top:3550},
  {id:'snowshoe', name:'Snowshoe Mountain', state:'WV', area:'Snowshoe', embed:'snowshoe-mountain-skidder-slope', cams:'https://www.snowshoemtn.com/media-room/snowshoe-village-live-cam', site:'https://www.snowshoemtn.com/', center:[-79.9960,38.4120], zoom:13.8, bearing:-100, peak:[-79.9929,38.4017], base:3260, top:4820},
];
export const STATES = {NC:'North Carolina', WV:'West Virginia'};
export const embedUrl = slug => `https://www.resortcams.com/webcams/${slug}/iframe/`;
export const MORE = [
  {label:'OnTheSnow: NC cams', url:'https://www.onthesnow.com/north-carolina/webcams'},
  {label:'OpenSnow: NC cams', url:'https://opensnow.com/explore/states/us-nc/all-cams'},
  {label:'Resort Cams', url:'https://www.resortcams.com/'},
  {label:'Ski Southeast', url:'https://www.skisoutheast.com/'},
];
