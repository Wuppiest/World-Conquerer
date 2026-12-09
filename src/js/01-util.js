'use strict';
// ================= Hilfsfunktionen =================
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = Math.random;
const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
const rf = (a, b) => a + rand() * (b - a);
const pick = a => a[Math.floor(rand() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function fmt(n) {
  n = Math.max(0, n);
  if (n < 1000) return String(Math.floor(n));
  if (n < 1e4) return (Math.floor(n / 10) / 100).toFixed(2).replace(/\.?0+$/, '') + 'K';
  if (n < 1e5) return (Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, '') + 'K';
  if (n < 1e6) return Math.floor(n / 1000) + 'K';
  if (n < 1e7) return (Math.floor(n / 1e4) / 100).toFixed(2).replace(/\.?0+$/, '') + 'M';
  return (Math.floor(n / 1e5) / 10).toFixed(1).replace(/\.0$/, '') + 'M';
}
function fmtTime(s) {
  s = Math.floor(s); const m = Math.floor(s / 60), h = Math.floor(m / 60);
  return (h ? h + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
}
function b64bytes(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function bytesB64(u) { let s = ''; const CH = 0x8000; for (let i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH)); return btoa(s); }
function hexRgb(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
function rgbHex(r, g, b) { if (Array.isArray(r)) [r, g, b] = r; return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function hsl2rgb(h, s, l) {
  h = ((h % 1) + 1) % 1; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const fx = x / s, fy = y / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const a = hash2(x0, y0), b = hash2(x0 + 1, y0), c = hash2(x0, y0 + 1), d = hash2(x0 + 1, y0 + 1);
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

// ================= Ländernamen (Bots) =================
const NAME_START = ['Val', 'Nor', 'Kar', 'Bel', 'Ost', 'Tar', 'Mon', 'Sel', 'Kor', 'Zan', 'Eri', 'Fal', 'Gor', 'Hel', 'Ist', 'Jor', 'Lum', 'Mer', 'Nov', 'Or',
  'Pra', 'Quin', 'Ros', 'Syl', 'Tes', 'Ul', 'Vey', 'Wes', 'Xan', 'Yor', 'Zel', 'Ald', 'Bra', 'Cal', 'Dra', 'Ebr', 'Fre', 'Gal', 'Har', 'Ivr', 'Kel', 'Lor',
  'Mar', 'Nar', 'Oss', 'Pel', 'Rha', 'Sar', 'Tor', 'Vor', 'Wyn', 'Ard', 'Bor', 'Cer', 'Dun', 'Esk', 'Fen', 'Grim', 'Hav', 'Kas', 'Lin', 'Mal', 'Nek', 'Pyr', 'Rav', 'Sten', 'Thal', 'Vel', 'Zor'];
const NAME_MID = ['', '', 'a', 'i', 'o', 'e', 'an', 'or', 'el', 'ar', 'en', 'u', 'is', 'ad'];
const NAME_END = ['ia', 'land', 'mark', 'heim', 'stan', 'ora', 'avia', 'dor', 'gard', 'burg', 'onia', 'istan', 'ica', 'eth', 'ovia', 'ara', 'is', 'ien', 'ania',
  'ar', 'oth', 'ana', 'wald', 'tal', 'berg', 'rien', 'ingen', 'via', 'ore', 'uria'];
const NAME_FORM = ['Königreich', 'Republik', 'Imperium', 'Union', 'Föderation', 'Sultanat', 'Freistaat', 'Kaiserreich', 'Fürstentum', 'Volksrepublik',
  'Großherzogtum', 'Konföderation', 'Khanat', 'Reich', 'Bund', 'Herzogtum', 'Commonwealth', 'Emirat', 'Dominion'];
function genCountryName(used) {
  for (let t = 0; t < 200; t++) {
    let root = pick(NAME_START) + pick(NAME_MID) + pick(NAME_END);
    root = root.replace(/(.)\1\1/g, '$1$1');
    let n = rand() < 0.55 ? root : (pick(NAME_FORM) + ' ' + root);
    if (n.length > 24) continue;
    if (!used.has(n)) { used.add(n); return n; }
  }
  return 'Land ' + (used.size + 1);
}

// ================= Deutsche Regionsnamen (echte Welt) =================
const DE_NAMES = { 'Zimbabwe': 'Simbabwe', 'Zambia': 'Sambia', 'Yemen': 'Jemen', 'Vietnam': 'Vietnam', 'Venezuela': 'Venezuela', 'Uzbekistan': 'Usbekistan',
  'United States of America': 'USA', 'United Kingdom': 'Großbritannien', 'United Arab Emirates': 'Vereinigte Arab. Emirate', 'Ukraine': 'Ukraine', 'Uganda': 'Uganda',
  'Turkmenistan': 'Turkmenistan', 'Turkey': 'Türkei', 'Tunisia': 'Tunesien', 'Thailand': 'Thailand', 'Tanzania': 'Tansania', 'Tajikistan': 'Tadschikistan',
  'Taiwan': 'Taiwan', 'Syria': 'Syrien', 'Switzerland': 'Schweiz', 'Sweden': 'Schweden', 'S. Sudan': 'Südsudan', 'Sudan': 'Sudan', 'Sri Lanka': 'Sri Lanka',
  'Spain': 'Spanien', 'South Korea': 'Südkorea', 'South Africa': 'Südafrika', 'Somalia': 'Somalia', 'Slovakia': 'Slowakei', 'Slovenia': 'Slowenien',
  'Serbia': 'Serbien', 'Senegal': 'Senegal', 'Saudi Arabia': 'Saudi-Arabien', 'Russia': 'Russland', 'Romania': 'Rumänien', 'Portugal': 'Portugal', 'Poland': 'Polen',
  'Philippines': 'Philippinen', 'Peru': 'Peru', 'Paraguay': 'Paraguay', 'Papua New Guinea': 'Papua-Neuguinea', 'Pakistan': 'Pakistan', 'Oman': 'Oman',
  'Norway': 'Norwegen', 'North Korea': 'Nordkorea', 'Nigeria': 'Nigeria', 'Niger': 'Niger', 'New Zealand': 'Neuseeland', 'Netherlands': 'Niederlande',
  'Nepal': 'Nepal', 'Namibia': 'Namibia', 'Mozambique': 'Mosambik', 'Morocco': 'Marokko', 'W. Sahara': 'Westsahara', 'Mongolia': 'Mongolei', 'Mexico': 'Mexiko',
  'Mauritania': 'Mauretanien', 'Mali': 'Mali', 'Malaysia': 'Malaysia', 'Madagascar': 'Madagaskar', 'Lithuania': 'Litauen', 'Libya': 'Libyen', 'Latvia': 'Lettland',
  'Laos': 'Laos', 'Kenya': 'Kenia', 'Kazakhstan': 'Kasachstan', 'Jordan': 'Jordanien', 'Japan': 'Japan', 'Italy': 'Italien', 'Israel': 'Israel', 'Ireland': 'Irland',
  'Iraq': 'Irak', 'Iran': 'Iran', 'Indonesia': 'Indonesien', 'India': 'Indien', 'Iceland': 'Island', 'Hungary': 'Ungarn', 'Greece': 'Griechenland',
  'Germany': 'Deutschland', 'Georgia': 'Georgien', 'France': 'Frankreich', 'Finland': 'Finnland', 'Ethiopia': 'Äthiopien', 'Estonia': 'Estland', 'Egypt': 'Ägypten',
  'Ecuador': 'Ecuador', 'Greenland': 'Grönland', 'Denmark': 'Dänemark', 'Czechia': 'Tschechien', 'Cuba': 'Kuba', 'Croatia': 'Kroatien', "Côte d'Ivoire": 'Elfenbeinküste',
  'Dem. Rep. Congo': 'DR Kongo', 'Congo': 'Kongo', 'Colombia': 'Kolumbien', 'China': 'China', 'Chile': 'Chile', 'Chad': 'Tschad', 'Central African Rep.': 'Zentralafrika',
  'Canada': 'Kanada', 'Cameroon': 'Kamerun', 'Cambodia': 'Kambodscha', 'Myanmar': 'Myanmar', 'Bulgaria': 'Bulgarien', 'Brazil': 'Brasilien', 'Botswana': 'Botswana',
  'Bosnia and Herz.': 'Bosnien', 'Bolivia': 'Bolivien', 'Belgium': 'Belgien', 'Belarus': 'Belarus', 'Bangladesh': 'Bangladesch', 'Azerbaijan': 'Aserbaidschan',
  'Austria': 'Österreich', 'Australia': 'Australien', 'Armenia': 'Armenien', 'Argentina': 'Argentinien', 'Angola': 'Angola', 'Algeria': 'Algerien', 'Albania': 'Albanien',
  'Afghanistan': 'Afghanistan', 'Antarctica': 'Antarktis', 'Kyrgyzstan': 'Kirgisistan', 'Moldova': 'Moldau', 'Macedonia': 'Nordmazedonien', 'Luxembourg': 'Luxemburg',
  'Lebanon': 'Libanon', 'Guinea': 'Guinea', 'Ghana': 'Ghana', 'Gabon': 'Gabun', 'Eritrea': 'Eritrea', 'Djibouti': 'Dschibuti', 'Dominican Rep.': 'Dominikan. Rep.',
  'Cyprus': 'Zypern', 'Benin': 'Benin', 'Burkina Faso': 'Burkina Faso', 'Burundi': 'Burundi', 'Rwanda': 'Ruanda', 'Malawi': 'Malawi', 'Lesotho': 'Lesotho',
  'eSwatini': 'Eswatini', 'Somaliland': 'Somaliland', 'Falkland Is.': 'Falklandinseln', 'Fiji': 'Fidschi', 'Solomon Is.': 'Salomonen', 'New Caledonia': 'Neukaledonien',
  'Svalbard': 'Spitzbergen', 'Uruguay': 'Uruguay', 'Guyana': 'Guyana', 'Suriname': 'Suriname', 'Panama': 'Panama', 'Costa Rica': 'Costa Rica', 'Nicaragua': 'Nicaragua',
  'Honduras': 'Honduras', 'Guatemala': 'Guatemala', 'Belize': 'Belize', 'El Salvador': 'El Salvador', 'Haiti': 'Haiti', 'Jamaica': 'Jamaika', 'Bahamas': 'Bahamas',
  'Qatar': 'Katar', 'Kuwait': 'Kuwait', 'Bhutan': 'Bhutan', 'Brunei': 'Brunei', 'Timor-Leste': 'Osttimor', 'Liberia': 'Liberia', 'Sierra Leone': 'Sierra Leone',
  'Togo': 'Togo', 'Gambia': 'Gambia', 'Guinea-Bissau': 'Guinea-Bissau', 'Eq. Guinea': 'Äquatorialguinea', 'Montenegro': 'Montenegro', 'Kosovo': 'Kosovo',
  'Fr. S. Antarctic Lands': 'Kerguelen', 'S. Geo. and the Is.': 'Südgeorgien', 'Faeroe Is.': 'Färöer', 'N. Cyprus': 'Nordzypern', 'Palestine': 'Palästina', 'Vanuatu': 'Vanuatu' };
function regionName(id) {
  if (!id) return 'Ozean';
  const en = MAP_REGION_NAMES[id - 1];
  return DE_NAMES[en] || en;
}

// ================= Pixel-Sprites =================
const SPR_PAL = { k: '#14161c', w: '#ffffff', g: '#a7adb5', d: '#5b6270', r: '#e8413a', m: '#9c1f1a', o: '#f5901e', y: '#ffd43b', b: '#2f7be0', n: '#7a4b2a',
  t: '#d8b07a', e: '#3fae49', f: '#1f6e2a', l: '#8fd0ff', p: '#9b4dd6', c: '#3ad0d8', s: '#ffcf9e', z: '#4a4f5c', x: '#e6e9ee', v: '#c6ff00', u: '#1a3c7a', a: '#ff8fb1' };
const SPRITES = {
  dorf: [
    '..........',
    '....kk....',
    '...krrk...',
    '..krrrrk..',
    '.krrrrrrk.',
    'kkkkkkkkkk',
    '.kttttttk.',
    '.ktkktltk.',
    '.ktkktttk.',
    '.kkkkkkkk.'],
  stadt: [
    '....kkk...',
    '....klk...',
    '.kkkkgkkk.',
    '.klkklkklk',
    '.kgkkgkkgk',
    '.klkklkklk',
    '.kgkkgkkgk',
    '.klkklkklk',
    '.kgkkgkkgk',
    'kkkkkkkkkk'],
  fabrik: [
    '.g....g...',
    '..g....g..',
    '.kk...kk..',
    '.kdk..kdk.',
    '.kdkkkkdkk',
    '.kdkddkdkd',
    'kddddddddk',
    'kdykdykdyk',
    'kddddddddk',
    'kkkkkkkkkk'],
  kaserne: [
    '....kr....',
    '....krr...',
    '....k.....',
    '...kkk....',
    '..keeek...',
    '.keeeeek..',
    'keeefeeek.',
    'keefkfeek.',
    'keefkfeek.',
    'kkkkkkkkk.'],
  basis: [
    'k.kk.kk.k.',
    'kkkkkkkkk.',
    'kzzzzzzzk.',
    'kzzzyzzzk.',
    'kzzyyyzzk.',
    'kzyyyyyzk.',
    'kzzyzyzzk.',
    'kzzzzzzzk.',
    'kzzzkzzzk.',
    'kkkkkkkkk.'],
  labor: [
    '...kkkk...',
    '....kk....',
    '....kk....',
    '...kwwk...',
    '...kwwk...',
    '..kwwwwk..',
    '.kccwcclk.',
    'kccccwccck',
    'kcwccccclk',
    '.kkkkkkkk.'],
  hafen: [
    '....kk....',
    '...kggk...',
    '....kk....',
    '.kkkggkkk.',
    '....gg....',
    '....gg....',
    'kg..gg..gk',
    '.kg.gg.gk.',
    '..kggggk..',
    '...kkkk...'],
  silo: [
    '....kk....',
    '...kwwk...',
    '...kwwk...',
    '...krrk...',
    '...kwwk...',
    '...kwwk...',
    '..krwwrk..',
    'kkkkkkkkkk',
    'kzzzzzzzzk',
    'kkkkkkkkkk'],
  abwehr: [
    '.kkk......',
    'kllk......',
    'klk.k.....',
    'kk.k.k....',
    '.k.wkk....',
    '..k.k.....',
    '...kgk....',
    '...kgk....',
    '..kgggk...',
    '.kkkkkkk..'],
  bunker: [
    '..........',
    '...kkkk...',
    '..kggggk..',
    '.kgggggk..',
    'kgggyggggk',
    'kggykyyggk',
    'kgggyggggk',
    'kggggggggk',
    'kgkkkkkkgk',
    'kkkkkkkkkk'],
  coin: [
    '..kkkk..',
    '.kyyyyk.',
    'kyywyyok',
    'kywyyyok',
    'kyyyyyok',
    'kyyyyook',
    '.kooook.',
    '..kkkk..'],
  people: [
    '.kk..kk.',
    'kssk.kssk',
    'kssk.kssk',
    '.kk...kk.',
    'kbbk.keek',
    'kbbbkeeek',
    'kbbbkeeek',
    'kkkkkkkkk'],
  sword: [
    '......kk',
    '.....kwk',
    '....kwgk',
    'k..kwgk.',
    'kkkwgk..',
    '.knnk...',
    'knkkk...',
    'kk..k...'],
  flask: [
    '..kkkk..',
    '...kk...',
    '...kk...',
    '..kwwk..',
    '.kwwwwk.',
    'kcccwcck',
    'kcwccclk',
    '.kkkkkk.'],
  globe: [
    '..kkkk..',
    '.kbeebk.',
    'kbeeebbk',
    'kbbeebbk',
    'kbbbeeek',
    'kebbbeek',
    '.kbbbbk.',
    '..kkkk..'],
  clock: [
    '..kkkk..',
    '.kwwwwk.',
    'kwwkwwwk',
    'kwwkwwwk',
    'kwwkkkwk',
    'kwwwwwwk',
    '.kwwwwk.',
    '..kkkk..'],
  crown: [
    'k..k..k.',
    'ky.ky.ky',
    'kyykyyyk',
    'kyyyyyyk',
    'kyryyryk',
    'kyyyyyyk',
    'kkkkkkkk',
    '........'],
  skull: [
    '.kkkkkk.',
    'kwwwwwwk',
    'kwkwwkwk',
    'kwkwwkwk',
    'kwwwwwwk',
    '.kwkkwk.',
    '.kwwwwk.',
    '..kkkk..'],
  ally: [
    '........',
    'kk....kk',
    'ksk..ksk',
    'kssksssk',
    '.kssssk.',
    '..kssk..',
    '...kk...',
    '........'],
  rakete: [
    '.......kk.',
    '......kwwk',
    '.....kwwk.',
    '....kwwk..',
    '...kwrk...',
    '.kkwwk....',
    'krkwk.....',
    'krrk......',
    '.oyk......',
    'oo........'],
  atom: [
    '...kkkk...',
    '..kyyyyk..',
    '.kykkkkyk.',
    'kykyyyykyk',
    'kykykkykyk',
    'kykykkykyk',
    'kykyyyykyk',
    '.kykkkkyk.',
    '..kyyyyk..',
    '...kkkk...'],
  hbomb: [
    '...kkkk...',
    '..kvvvvk..',
    '.kvkvvkvk.',
    'kvvkvvkvvk',
    'kkkkkkkkkk',
    'kvvkvvkvvk',
    'kvvkvvkvvk',
    '.kvkvvkvk.',
    '..kvvvvk..',
    '...kkkk...'],
  ship: [
    '...kk...',
    '...kwk..',
    '...kwwk.',
    '...kkkk.',
    'kkkkkkkk',
    'kbbbbbbk',
    '.kbbbbk.',
    '..kkkk..'],
  anchor: [
    '..kk....',
    '.kggk...',
    '..kk....',
    'kkggkk..',
    '..gg....',
    'k.gg.k..',
    '.kggk...',
    '..kk....'],
  flagpole: [
    'kkkkkkkk',
    'krrrrrrk',
    'krrrrrrk',
    'krrrrrrk',
    'kkkkkkkk',
    'k.......',
    'k.......',
    'k.......',
    'k.......',
    'k.......',
    'k.......',
    'kk......'],
  research: [
    '..kkkk..',
    '...kk...',
    '...kk...',
    '..kwwk..',
    '.kwwwwk.',
    'kcccwcck',
    'kcwccclk',
    '.kkkkkk.'],
  bank: [
    '....kk....',
    '..kkxxkk..',
    'kkxxyyxxkk',
    'kkkkkkkkkk',
    '.kxkxkxkx.',
    '.kxkxkxkx.',
    '.kxkxkxkx.',
    '.kxkxkxkx.',
    'kkkkkkkkkk',
    'kxxxxxxxxk'],
  uni: [
    '....kk....',
    '..kkuukk..',
    'kkuuuuuukk',
    '..kuyuuk..',
    '..kuuyuk..',
    '.kkkkkkkk.',
    '.kxkxkxkx.',
    '.kxkxkxkx.',
    'kkkkkkkkkk',
    'kxxxxxxxxk'],
  flughafen: [
    '....kk....',
    '....kwk...',
    '....kwk...',
    'kkkkkwkkkk',
    'kwwwwwwwwk',
    'kkkkkwkkkk',
    '....kwk...',
    '...kkwkk..',
    '...kwwwk..',
    '...kkkkk..'],
  akw: [
    '.xx..xx...',
    'x..xx..x..',
    '..kkkk....',
    '..kggk....',
    '.kgggk.kk.',
    '.kgggk.kyk',
    '.kgggk.kyk',
    'kggggggkyk',
    'kggggggkkk',
    'kkkkkkkkkk'],
  laser: [
    '.......rr.',
    '......rr..',
    '.....rr...',
    '....kk....',
    '...kddk...',
    '..kddddk..',
    '..kdaadk..',
    '...kddk...',
    '..kddddk..',
    '.kkkkkkkk.'],
  streu: [
    '.k....k...',
    'krk..krk..',
    'kwk..kwk..',
    'kwk..kwk..',
    '.o....o...',
    '...k....k.',
    '..krk..krk',
    '..kwk..kwk',
    '..kwk..kwk',
    '...o....o.'],
  bbrecher: [
    '...kkk....',
    '..kdddk...',
    '..kdwdk...',
    '..kdddk...',
    '..kdwdk...',
    '..kdddk...',
    '..kdddk...',
    '..kmmmk...',
    '...kmk....',
    '....k.....'],
  emp: [
    '.....kkk..',
    '....kcck..',
    '...kcck...',
    '..kcyk....',
    '.kcyyyck..',
    '...kyck...',
    '..kcck....',
    '.kcck.....',
    '.kck......',
    '.kk.......'],
  neutron: [
    '...kkkk...',
    '..keeeek..',
    '.kekkkkek.',
    'kekeeeekek',
    'kekekkekek',
    'kekekkekek',
    'kekeeeekek',
    '.kekkkkek.',
    '..keeeek..',
    '...kkkk...'],
  orbital: [
    'kkk....kkk',
    'klk.kk.klk',
    'klkkddkklk',
    'klk.kk.klk',
    'kkk.kk.kkk',
    '....rr....',
    '....rr....',
    '....rr....',
    '...rrrr...',
    '..rrrrrr..'],
  anti: [
    '...kkkk...',
    '..kppppk..',
    '.kppaappk.',
    'kppawwappk',
    'kpawwwwapk',
    'kpawwwwapk',
    'kppawwappk',
    '.kppaappk.',
    '..kppppk..',
    '...kkkk...'],
  anleihe: [
    '...kkkk...',
    '....kk....',
    '..kkkkkk..',
    '.kyyyyyyk.',
    'kyyykkyyyk',
    'kyykyyyyyk',
    'kyyykkyyyk',
    'kyyyyykyyk',
    '.kyykkyyk.',
    '..kkkkkk..'],
  mobil: [
    '..........',
    '...kkkk...',
    '..keeeek..',
    '.keeyyeek.',
    '.keyyyyek.',
    'kkkkkkkkkk',
    '..ksssk...',
    '..ksksk...',
    '..ksssk...',
    '...kkk....'],
  luft: [
    '..kkkkkk..',
    '.kwwrrwwk.',
    'kwwrrrrwwk',
    'k.k.kk.k.k',
    '.k..kk..k.',
    '..k.kk.k..',
    '...kkkk...',
    '...kffk...',
    '...kffk...',
    '...k..k...'],
  sabotage: [
    '.......o..',
    '......oy..',
    '.....k....',
    '...rrkr...',
    '..krrrrk..',
    '..krwrrk..',
    '..krwrrk..',
    '..krrrrk..',
    '..krrrrk..',
    '...kkkk...'],
  propaganda: [
    '..........',
    '.......kk.',
    '.....kkwk.',
    '..kkkwwwk.',
    'kkrwwwwwk.',
    'krrwwwwwk.',
    'kkkkwwwwk.',
    '..k.kkwwk.',
    '..k...kkk.',
    '..kk......'],
  cyber: [
    'kkkkkkkkkk',
    'keeeeeeeek',
    'kefkefkfek',
    'keeeeeeeek',
    'kefkfekefk',
    'keeeeeeeek',
    'kkkkkkkkkk',
    '....kk....',
    '..kkkkkk..',
    '..........'],
  putsch: [
    'k.........',
    'kkkkkkk...',
    'kpppppk...',
    'kppyppk...',
    'kpyyypk...',
    'kppyppk...',
    'kkkkkkk...',
    'k.........',
    'k.........',
    'kk........'],
  shield: [
    'kkkkkkkk',
    'kbbbbwbk',
    'kbbbbwbk',
    'kbbbbbbk',
    'kbbbbbbk',
    '.kbbbbk.',
    '..kbbk..',
    '...kk...'],
};
const SPR = {};
const SPR_URL = {};
function makeSprite(rows) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let i = 0; i < rows[y].length; i++) {
    const ch = rows[y][i]; if (ch !== '.' && SPR_PAL[ch]) { x.fillStyle = SPR_PAL[ch]; x.fillRect(i, y, 1, 1); }
  }
  return c;
}
function initSprites() {
  for (const k in SPRITES) { SPR[k] = makeSprite(SPRITES[k]); SPR_URL[k] = SPR[k].toDataURL(); }
}
function iconImg(k, cls) { return `<img src="${SPR_URL[k]}"${cls ? ` class="${cls}"` : ''} alt="">`; }
