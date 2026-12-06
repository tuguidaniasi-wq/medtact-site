const paths = {
  heart:'<path d="M20.8 4.7a5.4 5.4 0 0 0-7.6 0L12 5.9l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.5 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z"/><path d="M3 11h5l2-3 3 6 2-3h6"/>',
  pulse:'<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.9 19.9 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.9a2 2 0 0 1-.5 2.1L7.8 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5l3 .6a2 2 0 0 1 1.8 2.1Z"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });

const $ = id => document.getElementById(id);
const viewport = $('viewport');
const list = $('list');
const popup = $('popup');
const tileLayer = $('tiles');
const markerLayer = $('markers');
const controls = [...document.querySelectorAll('[data-filter]')];
const romania = {lat:45.94,lon:24.97,label:'România'};
const iasi = {lat:47.1585,lon:27.6014,label:'Iași'};
const countyAreas = new Map(countyDefinitions.map(([code,label,south,west,north,east]) => [
  code,{
    countyCode:code,label:code === 'B' ? label : `Județul ${label}`,
    lat:(south+north)/2,lon:(west+east)/2,
    corners:[{lat:south,lon:west},{lat:north,lon:east}]
  }
]));
const initialZoom = 14;
let zoom = 12;
let center = project(romania);
let userPosition = null;
let origin = romania;
let entries = [];
let visible = [];
let selected = null;
let filter = 'all';
let drag;
let preventMarkerClick = false;
const cachedTiles = new Map();

function project({lat,lon}, level = zoom) {
  const size = 256 * 2 ** level;
  const radians = Math.max(-85.05,Math.min(85.05,lat)) * Math.PI / 180;
  return {x:(lon+180)/360*size,y:(1-Math.asinh(Math.tan(radians))/Math.PI)/2*size};
}
function distance(a,b) {
  const radians = Math.PI / 180;
  const value = Math.sin((b.lat-a.lat)*radians/2)**2 +
    Math.cos(a.lat*radians)*Math.cos(b.lat*radians)*Math.sin((b.lon-a.lon)*radians/2)**2;
  return 12742000 * Math.asin(Math.min(1,Math.sqrt(value)));
}
function formatDistance(meters) {
  return meters < 1000 ? `${Math.round(meters/10)*10} m` :
    `${(meters/1000).toLocaleString('ro-RO',{maximumFractionDigits:1})} km`;
}
function element(tag,className,value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
function normalize(value) {
  return value.toLocaleLowerCase('ro').normalize('NFD').replace(/\p{Diacritic}/gu,'');
}

function matchesFilter(entry) {
  if (origin === iasi && !localEntries.has(entry)) return false;
  if (origin.countyCode && countyByEntryId[entry.id] !== origin.countyCode) return false;
  const limitedAccess = entry.restricted || entry.conditional || Boolean(entry.program);
  if (filter === 'private') return entry.privateSite && limitedAccess;
  if (entry.restricted) return false;
  return filter === 'all' || (entry.publicAccess && !limitedAccess);
}

function hasCoordinates(entry) {
  return Number.isFinite(entry.lat) && Number.isFinite(entry.lon);
}

function distanceFromOrigin(entry) {
  return hasCoordinates(entry) ? distance(origin,entry) : Infinity;
}

function renderList() {
  const words = normalize($('query').value.trim()).split(/[^\p{Letter}\p{Number}]+/u).filter(Boolean);
  visible = entries.filter(matchesFilter).filter(entry => {
    const text = normalize(`${entry.name} ${entry.address} ${entry.details ?? ''} ${entry.searchAliases ?? ''}`);
    return words.every(word => text.includes(word));
  });
  const byAddress = $('sort-select').value === 'address';
  visible.sort((a,b) => byAddress ?
    a.address.localeCompare(b.address,'ro',{numeric:true,sensitivity:'base'}) :
    distanceFromOrigin(a)-distanceFromOrigin(b));
  if (!visible.includes(selected)) {
    selected = null;
    popup.hidden = true;
  }
  $('count').textContent = visible.length;
  list.replaceChildren();
  if (!visible.length) {
    const noCountyEntries = origin.countyCode &&
      !entries.some(entry => countyByEntryId[entry.id] === origin.countyCode);
    list.append(element('p','empty',noCountyEntries ?
      'Registrul MedTact nu are încă puncte documentate în această zonă.' :
      'Nicio locație nu corespunde căutării sau filtrului.'));
  }
  for (const entry of visible) {
    const button = element('button','item');
    button.setAttribute('aria-current',String(entry === selected));
    const symbol = element('span','item-icon');
    symbol.innerHTML = icon('bolt');
    const info = element('span','item-info');
    info.append(element('span','item-name',entry.name),element('span','item-address',entry.address),
      element('span',entry.always ? 'badge open' : 'badge',entry.restricted ? 'Acces restricționat' : entry.always ? 'Acces 24/7' : entry.program ? 'Acces în program' : entry.conditional ? 'Acces condiționat' : entry.publicAccess ? 'Acces public' : entry.approximate ? 'Reper aproximativ' : entry.unknownAccess ? 'Acces neconfirmat' : 'Verifică programul'));
    if (entry.privateSite) info.append(element('span','badge ownership','Spațiu privat'));
    button.append(symbol,info);
    if (hasCoordinates(entry) && origin !== romania) {
      const reading = element('span','distance',formatDistance(distanceFromOrigin(entry)));
      reading.title = userPosition ? 'Distanță în linie dreaptă de la locația ta' : origin === iasi ? 'Distanță în linie dreaptă de la centrul Iașului' : 'Distanță în linie dreaptă de la punctul de referință al hărții';
      button.append(reading);
    }
    button.addEventListener('click',() => select(entry,true));
    list.append(button);
  }
  if ($('query').value.trim() && visible.length && !selected) fitPoints(visible);
  drawMap();
}

function select(entry, fromList) {
  selected = entry;
  if (fromList && hasCoordinates(entry)) {
    zoom = 15;
    center = project(entry);
  }
  const content = element('div','popup-content');
  content.append(element('strong','',entry.name),element('p','',entry.address));
  popup.replaceChildren(content);
  content.append(element('p','',entry.restricted ? 'Aparat într-un spațiu cu acces restricționat. Contactează operatorul pentru informații despre acces.' : entry.always ? 'Acces indicat: 24/7' : entry.program ? 'Acces în funcție de programul locației.' : entry.conditional ? 'Acces condiționat. Verifică disponibilitatea la personal.' : entry.publicAccess ? 'Acces public raportat. Programul aparatului trebuie verificat.' : entry.approximate ? 'Marcajul indică amplasamentul aproximativ. Verifică poziția exactă a aparatului și programul la fața locului.' : entry.unknownAccess ? 'Accesul public nu este confirmat în OpenStreetMap.' : 'Programul de acces trebuie verificat.'));
  if (entry.privateSite) content.append(element('p','','Amplasat într-un spațiu privat.'));
  if (entry.source) {
    const source = element('a','',entry.sourceTitle);
    source.href = entry.source;
    source.target = '_blank';
    source.rel = 'noopener';
    content.append(source);
  }
  if (entry.reference) {
    const reference = element('a','','Sursă de verificare');
    reference.href = entry.reference;
    reference.target = '_blank';
    reference.rel = 'noopener';
    const referenceLine = element('p','');
    referenceLine.append(reference);
    content.append(referenceLine);
  }
  if (entry.program) {
    content.append(element('p','',entry.program));
    if (entry.programSource) {
      const schedule = element('a','','Programul locației');
      schedule.href = entry.programSource;
      schedule.target = '_blank';
      schedule.rel = 'noopener';
      content.append(schedule);
    }
  }
  if (entry.details) content.append(element('p','',entry.details));
  if (entry.approximate) content.append(element('p','','Marcaj aproximativ al amplasamentului.'));
  if (!hasCoordinates(entry)) content.append(element('p','','Coordonatele exacte nu sunt confirmate. Consultă reperul și sursa.'));
  if (!entry.restricted && hasCoordinates(entry)) {
    const destination = `${entry.lat},${entry.lon}`;
    const directions = element('div','directions');
    for (const [label,href] of [
      ['OpenStreetMap',`https://www.openstreetmap.org/?mlat=${entry.lat}&mlon=${entry.lon}#map=18/${entry.lat}/${entry.lon}`],
      ['Apple Maps',`https://maps.apple.com/?daddr=${destination}&dirflg=w`]
    ]) {
      const route = element('a','',label);
      route.href = href;
      route.target = '_blank';
      route.rel = 'noopener';
      directions.append(route);
    }
    content.append(directions);
  }
  const close = element('button','');
  close.setAttribute('aria-label','Închide detaliile');
  close.innerHTML = icon('close');
  close.addEventListener('click',() => {
    selected = null;
    popup.hidden = true;
    renderList();
    viewport.focus({preventScroll:true});
  });
  popup.append(close);
  popup.hidden = false;
  renderList();
  if (fromList && window.matchMedia('(max-width:680px)').matches) {
    viewport.parentElement.scrollIntoView({block:'nearest'});
  }
  close.focus({preventScroll:true});
}

function position(node,x,y,width) {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  if (width) node.style.width = `${width}px`;
}
function drawMap() {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  const left = center.x-width/2;
  const top = center.y-height/2;
  const needed = new Set();
  function tile(key,src,x,y,tileWidth) {
    needed.add(key);
    if (!cachedTiles.has(key)) {
      const img = element('img','');
      img.alt = '';
      img.draggable = false;
      img.src = src;
      tileLayer.append(img);
      cachedTiles.set(key,img);
    }
    position(cachedTiles.get(key),x,y,tileWidth);
  }
  const world = 2 ** zoom;
  for (let x = Math.floor(left/256); x <= Math.floor((left+width)/256); x++) {
    for (let y = Math.max(0,Math.floor(top/256)); y < world && y <= Math.floor((top+height)/256); y++) {
      const wrappedX = (x%world+world)%world;
      tile(`${zoom}/${x}/${y}`,`https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`,x*256-left,y*256-top,256);
    }
  }
  for (const [key,img] of cachedTiles) {
    if (!needed.has(key)) {
      img.remove();
      cachedTiles.delete(key);
    }
  }
  markerLayer.replaceChildren();
  for (const entry of visible) {
    if (!hasCoordinates(entry)) continue;
    const point = project(entry);
    if (point.x < left || point.x > left+width || point.y < top+35 || point.y > top+height) continue;
    const marker = element('button',['marker',entry === selected ? 'selected' : '',entry.restricted ? 'restricted' : ''].join(' '));
    marker.title = entry.name;
    marker.setAttribute('aria-label',entry.name);
    marker.innerHTML = icon('bolt');
    position(marker,point.x-left,point.y-top);
    marker.addEventListener('click',() => { if (!preventMarkerClick) select(entry,false); });
    markerLayer.append(marker);
  }
  if (userPosition) {
    const dot = element('span','user-dot');
    dot.title = 'Locația ta';
    const point = project(userPosition);
    position(dot,point.x-left,point.y-top);
    markerLayer.append(dot);
  }
}

function pan(dx,dy) {
  center.x += dx;
  center.y += dy;
  drawMap();
}
function zoomBy(amount) {
  const next = Math.max(4,Math.min(19,zoom+amount));
  const scale = 2 ** (next-zoom);
  center = {x:center.x*scale,y:center.y*scale};
  zoom = next;
  drawMap();
}
function fitPoints(points) {
  points = points.filter(hasCoordinates);
  if (!points.length) return;
  const pixels = points.map(point => project(point,0));
  const minX = Math.min(...pixels.map(point => point.x));
  const maxX = Math.max(...pixels.map(point => point.x));
  const minY = Math.min(...pixels.map(point => point.y));
  const maxY = Math.max(...pixels.map(point => point.y));
  const fit = Math.min(
    Math.max(100,viewport.clientWidth - 105) / Math.max(maxX-minX,0.015),
    Math.max(100,viewport.clientHeight - 130) / Math.max(maxY-minY,0.015)
  );
  zoom = Math.max(4,Math.min(14,Math.floor(Math.log2(fit))));
  const scale = 2 ** zoom;
  center = {x:(minX+maxX)*scale/2,y:(minY+maxY)*scale/2};
}

function resetMap() {
  zoom = userPosition ? initialZoom : 12;
  center = project(origin);
  const closest = entries.filter(matchesFilter).filter(hasCoordinates)
    .sort((a,b) => distanceFromOrigin(a)-distanceFromOrigin(b));
  if (origin.countyCode) {
    fitPoints(origin.corners);
  } else if (origin === romania || (userPosition && (!closest.length || distanceFromOrigin(closest[0]) > 120000))) {
    fitPoints(closest);
  } else {
    const nearby = closest.filter(entry => distance(origin,entry) <= 30000);
    fitPoints([origin,...(nearby.length ? nearby : closest.slice(0,1)).slice(0,8)]);
  }
  drawMap();
}

viewport.addEventListener('pointerdown',event => {
  if (event.button !== 0 || event.target.closest('button')) return;
  drag = {x:event.clientX,y:event.clientY};
  preventMarkerClick = false;
  viewport.setPointerCapture(event.pointerId);
  viewport.classList.add('dragging');
});
viewport.addEventListener('pointermove',event => {
  if (!drag) return;
  pan(drag.x-event.clientX,drag.y-event.clientY);
  drag = {x:event.clientX,y:event.clientY};
  preventMarkerClick = true;
});
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  viewport.addEventListener(type,() => {
    drag = null;
    viewport.classList.remove('dragging');
    preventMarkerClick = false;
  });
}
viewport.addEventListener('keydown',event => {
  if (event.target !== viewport) return;
  const directions = {ArrowLeft:[-70,0],ArrowRight:[70,0],ArrowUp:[0,-70],ArrowDown:[0,70]};
  if (directions[event.key]) pan(...directions[event.key]);
  else if (['+','='].includes(event.key)) zoomBy(1);
  else if (event.key === '-') zoomBy(-1);
  else return;
  event.preventDefault();
});
$('plus').addEventListener('click',() => zoomBy(1));
$('minus').addEventListener('click',() => zoomBy(-1));
$('reset').addEventListener('click',resetMap);
$('query').addEventListener('input',renderList);
$('sort-select').addEventListener('change',renderList);
controls.forEach(button => button.addEventListener('click',() => {
  filter = button.dataset.filter;
  controls.forEach(control => control.setAttribute('aria-pressed',String(control === button)));
  renderList();
  if (!selected && !$('query').value.trim()) resetMap();
}));

const dspSource = 'https://dspiasi.ro/anunt-privind-extinderea-retelei-de-defibrilatoare-din-municipiul-iasi/';
const iasiLocations = [
  ['Gara CFR Iași','Strada Gării 1',47.1655320,27.5698676],
  ['Casa de Cultură a Studenților Iași','Strada Vasile Conta 30',47.1703434,27.5772820],
  ['Centrul de Cartier Frumoasa','Bulevardul Poitiers, Iași',47.1356979,27.5864833],
  ['Stația CTP Târgu Cucu – Golia','Strada Cuza Vodă 53, Iași',47.1642085,27.5909196],
  ['Stația CTP Baza 3','Zona Calea Chișinăului, Iași',47.1468202,27.6110093],
  ['Dispeceratul CTP Rond Agronomie','Zona Rond Agronomie, Iași',47.1906382,27.5588198],
  ['Doi Băieți (Tătărași)','Piața Doi Băieți, Iași',47.1550002,27.6269762]
].map(([name,address,lat,lon],index) => ({
  id:`dsp-iasi-${index}`,name,address,lat,lon,approximate:true,publicAccess:true,
  source:dspSource,sourceTitle:'Anunț DSP Iași',
  searchAliases:index === 1 ? 'Casa Studenților Strada Vasile Conta 42' : undefined,
  details:index === 1 ? 'Sediul publică numărul 30. Fișa HelpMe transmisă indică numărul 42; marcajul arată clădirea instituției.' :
    index === 3 ? 'Fișa HelpMe transmisă indică numărul 53. Marcajul folosește reperul stației din zona Târgu Cucu.' : undefined
}));
const uaicAEDSource = 'https://www.uaic.ro/uaic-a-instalat-patru-defibrilatoare-automate-externe-in-campus/';
const helpMeSource = 'https://academiadeprimajutor.ro/help-me-app/';
const iasiAddressReports = [
  ['Casa de Cultură Mihai Ursachi','Bulevardul Carol I 44, Iași',47.1792232,27.5671516,
    'În Grădina Copou, la Casa de Cultură.',false,false,'https://www.culturacopou.ro/contact/'],
  ['UAIC – Corp B','Aleea Veronica Micle 12, Iași',47.1751121,27.5738605,
    'La intrarea principală a Corpului B. Marcajul indică imobilul.',false,false,uaicAEDSource],
  ['UAIC – Corp D','Strada Toma Cozma 5, Iași',47.1741619,27.5648990,
    'Lângă accesul principal către terenul de sport.',false,false,uaicAEDSource],
  ['Parcul Șahiștilor – Podu Roș','Șoseaua Națională 198, Iași',47.1512068,27.5860563,
    'În zona parcului. Marcajul indică împrejurimile adresei raportate.',false,false,dspSource],
  ['Liceul Teoretic Dimitrie Cantemir','Aleea Decebal 13, Iași',47.1504444,27.5815150,
    'Fișa HelpMe indică acces condiționat. Verifică disponibilitatea la personal.',false,true,'https://www.ziaruldeiasi.ro/stiri/copiii-si-parintii-alearga-pentru-doua-noi-defibrilatoare-in-judetul-iasi--1864293.html'],
  ['Sfântul Nectarie / Pasaj ACB','Strada Milcov 11, Iași',47.1592407,27.5717289,
    'Marcaj la adresa raportată, în zona Pasajului ACB. Verifică poziția exactă înainte de deplasare.',false,true],
  ['Palas – zona foișorului','Strada Palas 5, Iași',47.1553844,27.5893201,
    'În zona exterioară, vizavi de foișor. Marcaj aproximativ al complexului.',true,false],
  ['Palas – zona Madison','Strada Palas 7A, Iași',47.1567983,27.5898237,
    'În interior, în fața localului Madison. Marcaj aproximativ al complexului.',true,true],
  ['Palas – lângă Taco Bell','Strada Palas 7D, Iași',47.1567983,27.5898237,
    'În zona Taco Bell, la parter conform fișei trimise. Marcaj aproximativ al complexului.',true,false],
  ['Palas – D’S Damat / Stil Diamonds','Strada Palas 7A, Iași',47.1567983,27.5898237,
    'Pe culoar, între D’S Damat și Stil Diamonds. Marcaj aproximativ al complexului.',true,false],
  ['Palas – Food Court / Inmedio','Strada Palas 5, Iași',47.1552563,27.5889672,
    'Lângă scara rulantă din zona Food Court, la Inmedio. Marcaj aproximativ al complexului.',true,false]
].map(([name,address,lat,lon,details,privateSite,conditional,reference],index) => ({
  id:`iasi-address-${index}`,name,address,lat,lon,details,privateSite,conditional,publicAccess:!conditional,approximate:true,
  program:privateSite && name !== 'Palas – zona foișorului' ?
    'Programul publicat al mallului: zilnic 10:00–22:00. Accesul la aparat depinde de zona interioară și de programul locației.' : undefined,
  programSource:privateSite && name !== 'Palas – zona foișorului' ? 'https://www.palasmall.ro/contact' : undefined,
  source:helpMeSource,sourceTitle:'HelpMe · fișă furnizată de utilizator',reference
}));

const reportedLocations = [
  ...iasiLocations,
  ...[
    ['Parcul Nicolina','Parcul Nicolina, Iași',dspSource,'Anunț DSP Iași'],
    ['Sediul CTP Iași (Gară)','Zona Gării, Iași',dspSource,'Anunț DSP Iași'],
    ['UAIC – Căminul Buna Vestire','Intrarea principală a căminului, Iași',uaicAEDSource,'Anunț UAIC'],
    ['UAIC – Grădina Botanică','Zona accesului principal, Iași',uaicAEDSource,'Anunț UAIC']
  ].map(([name,address,source,sourceTitle],index) => ({
    id:`iasi-listed-${index}`,name,address,source,sourceTitle,publicAccess:true
  })),
  ...iasiAddressReports,
  {
    id:'private-amicus-iasi',name:'Grădinița Amicus Junior',address:'Aleea Valea Adâncă 18, Iași',
    lat:47.131125,lon:27.562177,approximate:true,privateSite:true,publicAccess:true,always:true,
    source:'https://www.ziaruldeiasi.ro/stiri/copiii-si-parintii-alearga-pentru-doua-noi-defibrilatoare-in-judetul-iasi--1864293.html',
    sourceTitle:'Confirmarea accesului non-stop',
    details:'Organizatorul indică amplasarea la intrarea în curte. Marcajul este cel al adresei publicate de grădiniță.'
  },
  {
    id:'mitropolie-iasi',name:'Ansamblul Mitropolitan Iași',address:'Bulevardul Ștefan cel Mare și Sfânt 16, Iași',
    lat:47.1615166,lon:27.5820452,approximate:true,conditional:true,searchAliases:'Mitropolia Iași Strada Langa 9',
    source:'https://basilica.ro/defibrilator-amplasat-in-curtea-ansamblului-mitropolitan-din-iasi/',
    sourceTitle:'Anunțul Arhiepiscopiei Iașilor',
    details:'În curte, la panoul de informare turistică din fața Catedralei. Verifică disponibilitatea la personal.'
  },
];

function showLocalMap(point, position = null) {
  userPosition = position;
  origin = point;
  selected = null;
  popup.hidden = true;
  $('area').textContent = position ? 'Locația ta · România' : point.label;
  resetMap();
  renderList();
}

for (const [code,area] of countyAreas) {
  const option = element('option','',area.label);
  option.value = code;
  $('county-options').append(option);
}

$('area-select').addEventListener('change',event => {
  $('geo-status').textContent = '';
  const value = event.target.value;
  showLocalMap(value === 'iasi' ? iasi : countyAreas.get(value) ?? romania);
});

$('locate').addEventListener('click',() => {
  if (!navigator.geolocation || !window.isSecureContext) {
    $('geo-status').textContent = 'Locația telefonului cere o pagină HTTPS. Poți consulta harta României.';
    return;
  }
  $('locate').disabled = true;
  $('geo-status').textContent = 'Se solicită locația ta…';
  navigator.geolocation.getCurrentPosition(({coords}) => {
    $('locate').disabled = false;
    const position = {lat:coords.latitude,lon:coords.longitude};
    $('sort-select').value = 'distance';
    $('area-select').value = 'romania';
    showLocalMap(position,position);
    $('geo-status').textContent = 'Locație găsită. Rezultatele din România sunt ordonate după distanță.';
  }, error => {
    $('locate').disabled = false;
    $('geo-status').textContent = error.code === 1 ?
      'Accesul la locație este blocat. Permite-l în setările browserului sau consultă harta României.' :
      'Poziția nu a putut fi obținută. Încearcă din nou sau consultă harta României.';
  }, {timeout:10000,maximumAge:60000});
});

new ResizeObserver(drawMap).observe(viewport);

const report = $('report');
$('report-open').addEventListener('click',() => report.showModal());
$('report-close').addEventListener('click',() => report.close());
$('report-form').addEventListener('submit',event => {
  event.preventDefault();
  const fields = [...new FormData(event.currentTarget)].map(([name,value]) => [name,value.trim()]);
  if (fields.some(([,value]) => !value)) {
    $('report-status').textContent = 'Completează toate câmpurile.';
    return;
  }
  const lines = fields.map(([name,value]) => `${name}: ${value}`);
  const file = new Blob(['MedTact — propunere DEA pentru verificare\n\n',lines.join('\n')],{type:'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'medtact-propunere-dea.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
  $('report-status').textContent = 'Fișa a fost pregătită pentru descărcare. Trimite-o persoanei care verifică locațiile.';
});

const localEntries = new Set(reportedLocations);
entries = [...reportedLocations,...nationalLocations];
showLocalMap(romania);

const coursesLink = document.querySelector('.courses-link');
if (coursesLink && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    coursesLink.classList.add('is-visible');
    observer.disconnect();
  }, {threshold: 0.5});
  observer.observe(coursesLink);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load',() => {
    if (!window.Capacitor?.isNativePlatform()) navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
