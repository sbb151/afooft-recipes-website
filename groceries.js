// Turns recipe ingredient lines into a shopping list: reads each line, combines the same ingredient
// across recipes, and suggests the smallest usual US package that covers it.
//
//   Groceries.combine([{ line: '2 tablespoons tomato paste', scale: 1 }, …])
//     -> [{ key, name, note, aisle, pantry, need, buy, optional, sources }, …]
//
// The ingredient table is in groceries-data.js. Neither file touches the page, so
// tools/test_groceries.js runs them with plain node.
(function (root) {
  'use strict';
  const { TABLE, HERBS, LIQUOR } = typeof module !== 'undefined' && module.exports ? require('./groceries-data.js') : root.GroceryData;

  // ---------- units ----------
  const TSP = { tsp: 1, tbsp: 3, floz: 6, cup: 48, pint: 96, quart: 192, gallon: 768, ml: .202884, cl: 2.02884, l: 202.884,
    pinch: 1 / 16, dash: 1 / 8, drop: 1 / 64, splash: 3, drizzle: 3, handful: 24 };
  const OZ = { oz: 1, lb: 16, g: .035274, kg: 35.274 };
  const UNIT_WORDS = {
    tsp: 'teaspoons? teaspoonfuls? tsps?', tbsp: 'tablespoons? tablespoonfuls? tbsps? tblsps? tbls? tbs tb', cup: 'cups? c',
    floz: 'floz', pint: 'pints? pts?', quart: 'quarts? qts?', gallon: 'gallons? gals?', ml: 'mls? milliliters? millilitres?', cl: 'cl', l: 'liters? litres? l',
    oz: 'ounces? ozs?', lb: 'pounds? lbs?', g: 'grams? gr? gms?', kg: 'kilograms? kilos? kgs?',
    pinch: 'pinch(?:es)?', dash: 'dash(?:es)?', drop: 'drops?', splash: 'splash(?:es)?', drizzle: 'drizzles?', handful: 'handfuls?',
    clove: 'cloves?', sprig: 'sprigs? springs? branch(?:es)?', stalk: 'stalks? ribs?', slice: 'slices?', head: 'heads?', bunch: 'bunch(?:es)?',
    can: 'cans? tins?', jar: 'jars?', package: 'packages? packets? pkgs? packs?', bag: 'bags?', box: 'box(?:es)?', bottle: 'bottles?',
    container: 'containers? tubs? cartons?', tube: 'tubes?', envelope: 'envelopes?', block: 'blocks?', log: 'logs?', ball: 'balls?', wedge: 'wedges?',
    ear: 'ears?', leaf: 'leaf leaves', piece: 'pieces? knobs? chunks? nubs? hunks?', sheet: 'sheets?', link: 'links?', strip: 'strips?', fillet: 'fillets? filets?',
    stick: 'sticks?', loaf: 'loaf loaves', spear: 'spears?', rack: 'racks?', square: 'squares?', cube: 'cubes?', bulb: 'bulbs?', inch: 'inch(?:es)?', dozen: 'dozens?',
  };
  const UNITS = Object.entries(UNIT_WORDS).flatMap(([u, ws]) => ws.split(' ').map(w => [w, u])).sort((a, b) => b[0].length - a[0].length);
  const UNIT_SRC = UNITS.map(x => x[0]).join('|');
  const unitCache = {};
  const unitOf = w => unitCache[w = w.toLowerCase()] ??= UNITS.find(([src]) => new RegExp(`^(?:${src})$`).test(w))?.[1];
  const CONTAINERS = new Set(['can', 'jar', 'package', 'bag', 'box', 'bottle', 'container', 'tube', 'envelope', 'block', 'log', 'ball', 'loaf']);
  const kindOf = u => TSP[u] ? 'vol' : OZ[u] ? 'wt' : 'ct';

  // ---------- words ----------
  const SAME = { chili: 'chile', chilli: 'chile', chily: 'chile', chilly: 'chile', yoghurt: 'yogurt', bbq: 'barbecue', barbeque: 'barbecue', mayo: 'mayonnaise', filet: 'fillet', confectioner: 'confectioners' };
  const SPLIT = { breadcrumb: 'bread crumb', sundried: 'sun dried', lowfat: 'low fat', cornmeal: 'cornmeal' };
  function singular(w) {
    if (w.length < 4 || /(?:ss|us|is|swiss|molasses|brussels|schnapps)$/.test(w)) return w;
    if (/^(?:leaves|loaves|halves)$/.test(w)) return { leaves: 'leaf', loaves: 'loaf', halves: 'half' }[w];
    if (/ies$/.test(w) && !/^(?:cookies|brownies|pies)$/.test(w)) return w.slice(0, -3) + 'y';
    if (/(?:oes|ches|shes|xes)$/.test(w) && !/(?:quiches|avocadoes)$/.test(w)) return w.slice(0, -2);
    return w.replace(/s$/, '');
  }
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '');
  const words = s => (plain(s).match(/[a-z0-9%&]+/g) || []).flatMap(w => { w = singular(w); w = SAME[w] || w; return (SPLIT[w] || w).split(' '); });

  // ---------- the grocery table ----------
  const AISLES = [];
  const ITEMS = {};
  const ALIAS = new Map();
  let maxAlias = 1;
  const value = v => v.includes('/') ? v.split('/').reduce((a, b) => a / b) : +v;

  function name(key, alias) {
    const w = words(alias);
    if (!w.length) return;
    maxAlias = Math.max(maxAlias, w.length);
    if (!ALIAS.has(w.join(' '))) ALIAS.set(w.join(' '), key);
  }
  // "8 package, 16 package (1 lb) x1" -> [[8, 'package', undefined, undefined], [16, 'package', '1 lb', 1]]
  const readPacks = s => s.replace('@liquor', LIQUOR).split(/,(?![^(]*\))/).map(p => {
    const m = p.trim().match(/^([\d.]+) (.*?)(?: \(([^)]*)\))?(?: x(\d+))?$/);
    return [+m[1], m[2], m[3], m[4] ? +m[4] : undefined];
  });

  (function load() {
    let aisle, base, flags;
    for (const line of TABLE.split('\n')) {
      if (!line.trim()) continue;
      if (line[0] === '@') {
        [aisle, base, flags = ''] = line.slice(1).split('|').map(x => x.trim());
        if (!AISLES.includes(aisle)) AISLES.push(aisle);
        continue;
      }
      const at = line.indexOf(' :');
      const label = line.slice(0, at).trim();
      const [aliases = '', conv = '', packs = '', opts = ''] = line.slice(at + 2).split(';').map(x => x.trim());
      const it = { key: plain(label), name: label, aisle, base, c: {}, packs: packs ? readPacks(packs) : null };
      const c = it.c;
      const toks = conv.split(/\s+/).filter(Boolean);
      for (let i = 0; i + 1 < toks.length; i += 2) {
        const [k, sub] = toks[i].split('.');
        if (sub) (c[k] ??= {})[sub] = value(toks[i + 1]); else c[k] = value(toks[i + 1]);
      }
      if (base === 'jar') {               // spices: a small jar is about 7 tablespoons
        it.base = 'tsp'; c.oz = 21 / c.net; it.packs = [[21, 'small jar', `about ${c.net} oz`]];
      } else if (!/^(?:ea|oz|floz|tsp|cup|packet|slice)$/.test(base)) {
        c[base] ??= 1;
        c.ea ??= 1;
        if (!it.packs && base !== 'inch') it.packs = [[1, base, '']];
      }
      if (it.base === 'ea') c.ea ??= 1;
      if (it.base === 'oz') c.oz ??= 1;
      if (it.base === 'floz') { c.oz ??= 1; c.cup ??= 8; }
      if (it.base === 'slice') c.slice ??= 1;
      if (it.base === 'cup') c.cup ??= 1;
      if (it.base === 'tsp') c.cup ??= 48;
      if (c.lb != null) c.oz ??= c.lb / 16;
      if (c.tbsp != null) c.cup ??= c.tbsp * 16;
      if (c.tsp != null) c.cup ??= c.tsp * 48;
      for (const o of (flags + ' ' + opts).split(/\s+/).filter(Boolean)) {
        const [k, v] = o.split('=');
        it[k] = v == null ? true : k === 'parts' ? v.split('/') : k === 'bone' ? +v : k === 'dried' ? plain(v.replace(/_/g, ' ')) : v;
      }
      ITEMS[it.key] = it;
      for (const a of [label, ...aliases.split(',')]) { name(it.key, a); if (it.cheese && !/chees/i.test(a)) name(it.key, a + ' cheese'); }
    }
    for (const [label, as, c, net, woody, extra = []] of HERBS) {
      const n = label.toLowerCase();
      const fresh = { key: 'fresh ' + n, name: 'Fresh ' + n, aisle: 'Produce', base: as, c: { bunch: 1, handful: c.cup / 2, ...c, [as]: 1 }, packs: [[1, as, as === 'bunch' ? '' : '¾ oz']], woody: !!woody };
      ITEMS[fresh.key] = fresh;
      for (const a of [n, fresh.key, `${n} leaf`, `${n} sprig`, `fresh ${n} leaf`, `${n} stem`, ...extra]) name(fresh.key, a);
      if (!net) continue;
      const dried = { key: 'dried ' + n, name: 'Dried ' + n, aisle: 'Spices', base: 'tsp', pantry: true, c: { cup: 48, oz: 21 / net, leaf: .3 }, packs: [[21, 'small jar', `about ${net} oz`]] };
      ITEMS[dried.key] = dried;
      fresh.dried = dried.key;
      for (const a of [dried.key, `dried ${n} leaf`, `${n} dried`, `ground ${n}`, `rubbed ${n}`, `dry ${n}`, `crumbled ${n}`, `${n} flake`, `dried ${n} flake`]) name(dried.key, a);
    }
  })();

  // Longest known name that ends last wins: "chicken broth" beats "chicken", "tomato paste" beats "tomato"
  function lookup(text) {
    const w = words(text);
    for (let end = w.length; end > 0; end--)
      for (let start = Math.max(0, end - maxAlias); start < end; start++) {
        const k = ALIAS.get(w.slice(start, end).join(' '));
        if (k) return { item: ITEMS[k], start, end, len: end - start, total: w.length };
      }
    return null;
  }

  const CUT = /\s(?:in|with|for|from|such as|like|preferably|at|cut|about|if|on|to|until|each|left|including|without|not|minus|depending|as|but|taken|removed|reserved|plus)\s/i;

  // The other thing a recipe would accept: "1 cup heavy cream or crème fraîche"
  function alternative(text, item) {
    const m = (' ' + text.replace(/\([^)]*\)?/g, ' ') + ' ').split(/\s(?:for|such as|like|cut|to|plus)\s/i)[0].match(/^(.*?),?\s+or\s+(.*)$/i);
    const other = m && identify(m[2].split(/,|\bor\b/)[0]);
    return other && other !== item && !other.skip && lookup(m[1])?.item === item ? other.name.split(/,| \(/)[0] : '';
  }

  function identify(text) {
    const bare = text.replace(/\([^)]*\)?/g, ' ').replace(/\s+/g, ' ').trim();
    const head = (' ' + bare + ' ').split(CUT)[0].trim();
    const tries = [];
    // "chicken or vegetable stock" means chicken stock; "red, yellow or orange bell pepper" means a red one
    const alts = head.split(/\s*(?:,\s*)?\b(?:and\/or|or)\b\s*|\s*\/\s*/i).map(x => x.trim()).filter(Boolean);
    if (alts.length > 1) {
      const first = alts[0].split(',')[0].trim();
      const own = lookup(first);
      for (const other of alts.slice(1)) for (const n of [2, 1]) {
        const hit = lookup(first + ' ' + other.split(',')[0].trim().split(/\s+/).slice(-n).join(' '));
        // borrow the last word only when it makes a longer known name: "butter or oil" already names butter
        if (hit && hit.end === hit.total && hit.start < words(first).length && (!own || own.end < own.total || hit.len > own.len)) return hit.item;
      }
      tries.push(...alts);
    }
    const segs = head.split(',');
    for (let i = 1; i <= segs.length; i++) tries.push(segs.slice(0, i).join(' '));
    tries.push(bare.replace(/,/g, ' '));
    for (const t of tries) { const hit = lookup(t); if (hit) return hit.item; }
    return null;
  }

  // ---------- reading a line ----------
  const FRACTIONS = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6' };
  const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d*\.\d+|\d+)`;
  const RANGE = String.raw`(${NUM})(?:\s*-?\s*(?:-|to|or)\s*(${NUM}))?`;
  const ABOUT = String.raw`(?:about |approximately |approx |around |roughly |nearly |almost |~ ?|or )?`;
  const WEIGH = 'floz|ounces?|oz|pounds?|lbs?|grams?|gr|g|kg|ml|milliliters?|liters?|l';
  const MEASURE = String.raw`${ABOUT}${RANGE}\s*-?\s*(cups?|tablespoons?|tbsps?|tbs|teaspoons?|tsps?|pints?|quarts?|sticks?|cloves?|slices?|stalks?|${WEIGH})\b`;
  const toNum = s => {
    const m = s.trim().match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
    return m ? +(m[1] || 0) + m[2] / m[3] : parseFloat(s);
  };

  function tidy(s) {
    return s.replace(/[\u0000-\u001f\uf000-\uf0ff\u00ad\ufffd]/g, ' ').replace(/[\u2009\u202f\u00a0\u200b]/g, ' ')
      .replace(/(?:½|1\/2|\bhalf)\s*(?:&|and|n)\s*(?:½|1\/2|half\b)/gi, 'half and half')
      .replace(/\u2044/g, '/').replace(/\b([1-9])([1-7])\/([2-8])(?!\d)/g, (all, w, a, b) => a < b ? `${w} ${a}/${b}` : all)   // "11/2" lost its space
      .replace(/(\d)?\s*([½⅓⅔¼¾⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚])/g, (_, d, f) => (d ? d : '') + ' ' + FRACTIONS[f])
      .replace(/[–—−‐‑]/g, '-').replace(/(?<![\d\/.])(\d+)\s?-\s?(\d\/\d)(?!\d)/g, '$1 $2')   // "1-1/4 lb" is one and a quarter
      .replace(/(\d)\+(?=\s)/g, '$1').replace(/\bhand[- ]full?\b/gi, 'handful').replace(/[“”″]/g, '"').replace(/[’‘′]/g, "'").replace(/[™®©]/g, '')
      .replace(/\bfl(?:uid)?\.?\s*(?:oz|ounces?)\b\.?/gi, 'floz').replace(/(\d)\s*"/g, '$1-inch ')
      .replace(/(\d\s*)T\b\.?(?=\s)/g, '$1tbsp').replace(/(\d\s*)t\b\.?(?=\s)/g, '$1tsp')
      .replace(/\b(tbsps?|tbs|tsps?|oz|lbs?|pkg|qt|pt|c|approx|gm|gr|ml|g)\.(?=[\s,)\/]|$)/gi, '$1')
      .replace(/(\d)(?=(?:lbs?|oz|g|kg|ml|tbsp|tsp|cups?|pounds?|ounces?|grams?)\b)/gi, '$1 ')
      .replace(/^[\s•·*▪◦\-_~]+/, '').replace(/\[/g, '(').replace(/\]/g, ')').replace(/\s+/g, ' ').trim();
  }

  // Lines that aren't something to buy: timings, headings, stray directions
  const NOT_FOOD = /^(?:ingredients?|directions?|instructions?|preparation|method|active|inactive|total|prep|cook|hands-on|start to finish|yields?|servings?|serves|makes|nutrition\w*|calories|fast|easy|make-ahead|notes?|tips?|step|time|rating|year|special equipment|equipment|adapted|recipe|photo|recipes|starters|preparations|suggested \w+)\b\s*(?:time|information|facts|ahead)?\s*(?::|$|\d)/i;
  const DIRECTION = /^(?:\d+[.)]?\s+)?(?:in an? |first |bundle |in the |using |when |once |while |then |until |if |this |these |they |it |the (?!juice|zest)|add |bake |beat |blend |boil |bring |brush |combine |cook |cool |cover |cut |divide |drain |fold |grill |heat |let |mix |place |pour |preheat |press |process |put |refrigerate |remove |repeat |return |roast |roll |rub |season |serve |set |simmer |slice |spread |sprinkle |stir |tasting |toss |transfer |turn |wash |whisk |wrap |make |use |keep |store |pat |arrange |adjust |allow |continue |increase |reduce |lower |meanwhile|makes |yield)/i;

  const ADJ = /^(?:about|approximately|approx|around|roughly|nearly|up to|at least|an?|heaping|heaped|scant|generous|rounded|level|good|full|big|fat|thick|thinly sliced|thin|very|packed|firmly|lightly|loosely|tightly|fresh|whole|dried|large|lg|med|medium-sized?|medium|small|sm|jumbo|good-sized?|more|additional|other|of|tiny|\+|~|or so)\b\.?,?\s*/i;
  const amountRe = new RegExp(`^${ABOUT}${RANGE}`, 'i');
  // "(28-ounce)", "(6- to 8-ounce)", "28-ounce", "2-inch"
  const sizeParen = new RegExp(String.raw`^\(\s*(about |approximately |approx |a |each )?(${NUM})\s*-?\s*(?:(?:-|to|or)\s*(${NUM})\s*-?\s*)?(${WEIGH}|inch(?:es)?|in|cm|quarts?|cups?)\b([^)]*)\)\s*-?\s*`, 'i');
  const sizeBare = new RegExp(String.raw`^()(${NUM})\s*-?\s*(?:(?:-|to|or)\s*(${NUM})\s*-?\s*)?(${WEIGH}|inch(?:es)?|cm)\b\.?((?:\s*\/\s*${NUM}\s*-?\s*(?:${WEIGH})\b)?(?:-?\s*(?:thick|long|wide|square)\b)?)\s*-?\s*`, 'i');
  const unitRe = new RegExp(String.raw`^(${UNIT_SRC})\b\.?\s*`, 'i');
  const altSlash = new RegExp(String.raw`^\s*[\/=]\s*${MEASURE}(?=[\s,;)\/]|$)`, 'i');
  const altParen = new RegExp(String.raw`^\s*\(\s*${MEASURE}([^)]*)\)`, 'i');

  const NOT_UNIT = /^(?:ribs?[- ](?:eyes?|roast|chops?|steaks?)|fil+ets?[- ]mignon|(?:strip|cube|round)[- ]steaks?)\b/i;

  // Reads "2", "1 1/2 to 2 cups", "1 (28-ounce) can", "4 tablespoons/57 grams" off the front of a string.
  // A range counts as its larger number, so the list never comes up short.
  function readAmount(s) {
    const m = s.match(amountRe);
    if (!m) return null;
    let rest = s.slice(m[0].length);
    if (/^\s*%|^\s*-?\s*(?:minutes?|hours?|mins?|hrs?|degrees|°|servings?|people|days?)\b/i.test(rest)) return null;
    const a = { n: toNum(m[2] || m[1]), u: 'ea', alts: [], size: null };
    if (m[2] && toNum(m[1]) <= 6 && toNum(m[2]) > 4 * toNum(m[1]) && /^\s*-?\s*(?:oz|ounce)s?\b\.?\s*(?:can|jar|package|pkg|bag|box|bottle|container)/i.test(rest)) {
      a.n = toNum(m[1]); rest = m[2] + rest;                                  // "1 - 28 oz can"
    } else if (/^[2-9]\s+\d+\/\d+$/.test(m[1]) && !m[2] && /^-(?:ounce|oz|inch)\S*\s+(?:[\w-]+\s+)?\w+s\b/i.test(rest)) {
      const [whole, frac] = m[1].split(/\s+/);                                // "4 1/2-ounce slices" is four of them
      a.n = +whole; rest = frac + rest;
    } else if (/^-(?:ounce|oz|pound|lb|inch|gram|quart|liter)\b/i.test(rest)) {
      a.n = 1; rest = s.slice(m[0].length - (m[2] || m[1]).length);          // "28-ounce can tomatoes": one of them
    }
    rest = rest.replace(/^\s*[x×]\s+/, ' ').trimStart();

    let sm;
    const size = re => {
      if (a.size || !(sm = rest.match(re))) return false;
      const [all, lead, lo, hi, unit, tail] = sm;
      const u = /^in/i.test(unit) ? 'inch' : /^cm/i.test(unit) ? 'cm' : unitOf(unit);
      const n = toNum(hi || lo);
      a.low = toNum(lo);
      // "2 (about 1 pound) breasts" is the total; "2 (6-ounce) fillets" and "(6 ounces each)" are per piece
      if (lead && /about|approx/i.test(lead) && !/each|apiece/i.test(tail) && !all.includes('-') && a.n > 1 && u !== 'inch' && u !== 'cm') a.alts.push({ n, u });
      else a.size = { n, u };
      rest = rest.slice(all.length);
      return true;
    };
    for (let guard = 0; guard < 6; guard++) {
      if (size(sizeParen) || size(sizeBare)) continue;
      const um = !NOT_UNIT.test(rest) && rest.match(unitRe);
      if (um) { a.u = unitOf(um[1]); a.word = um[1]; rest = rest.slice(um[0].length); break; }
      const am = rest.match(ADJ);
      if (!am) break;
      if (/^(?:large|lg|med|small|sm\b|jumbo)/i.test(am[0])) a.big = /^l/i.test(am[0]) ? 'large' : /^m/i.test(am[0]) ? 'medium' : /^s/i.test(am[0]) ? 'small' : 'jumbo';
      if (/^dried/i.test(am[0])) a.dried = true;
      if (/^whole/i.test(am[0])) a.whole = true;
      rest = rest.slice(am[0].length);
    }
    if (CONTAINERS.has(a.u)) {
      size(sizeParen) || size(sizeBare);                                      // "1 can (14.5 ounces) tomatoes"
      if (a.size) a.size.n = a.low;                                           // any "14- to 18-ounce package" will do
    }
    if (a.u === 'dozen') { a.n *= 12; a.u = 'ea'; }
    // the same amount another way: "/57 grams", "(4 ounces)"
    let alt;
    while ((alt = rest.match(altSlash) || rest.match(altParen))) {
      a.alts.push({ n: toNum(alt[2] || alt[1]) * (/each|apiece/i.test(alt[4] || '') ? a.n : 1), u: unitOf(alt[3]) });
      rest = rest.slice(alt[0].length);
    }
    return { a, rest: rest.replace(/^\s*(?:of|worth of)\s+/i, '').trim() };
  }

  const NOTES = [[/\bunsalted\b/i, 'unsalted'], [/\b(?:low|reduced|less|lower)[- ](?:sodium|salt)\b|\bno[- ]salt/i, 'low-sodium'], [/\bbones?[- ]in\b/i, 'bone-in'], [/\bboneless\b/i, 'boneless'], [/\bskin[- ]?less\b/i, 'skinless'], [/\bskin[- ]on\b/i, 'skin-on'],
    [/\bwhole[- ]milk\b(?=.*\b(?:yogurt|ricotta|mozzarella|cottage))/i, 'whole milk'], [/\bfull[- ]fat\b/i, 'full-fat'], [/\bpart[- ]skim\b/i, 'part-skim'], [/\bextra[- ]?virgin\b|\bevoo\b/i, 'extra-virgin'], [/\bthick[- ]cut\b/i, 'thick-cut'], [/\bsan marzano\b/i, 'San Marzano'],
    [/\bflat[- ]leaf\b|\bitalian parsley/i, 'flat-leaf'], [/\bsweet(?= italian)/i, 'sweet'], [/\b(?:hot|spicy)(?= italian)/i, 'hot'], [/\blow[- ]moisture\b/i, 'low-moisture'], [/\bsemi-? ?sweet\b(?=.*(?:chip|morsel))/i, 'semisweet'], [/\bcrushed red|\baleppo/i, '']];

  // One line can hold several things: "Kosher salt and black pepper", "1 tsp salt and 1/2 tsp pepper",
  // or two lines run together: "1/4 cup chopped shallot 3 tablespoons lemon juice"
  const JOINED = new RegExp(String.raw`(?<=[a-z)])(?<!\b(?:about|plus|or|to|and|than|from|into|of|with|at|by|each|approximately|approx|roughly|around|in|least|per|extra|additional|another|remaining|weighing|zest|juice|peel|a|an|for|use|add|minus|reserved?|yields?|makes|x|then|size|total|only|just|using|the))\s+(?=${NUM}(?:\s*(?:-|to)\s*${NUM})?\s+(?:cups?|tablespoons?|tbsps?|tbs|teaspoons?|tsps?|ounces?|oz|pounds?|lbs?|garlic|eggs?|(?:small |medium |large )(?:onion|shallot|carrot|lemon|lime|garlic|egg)|clove)\b)`, 'gi');
  const AND_AMOUNT = new RegExp(String.raw`^(.*?[a-z)])\s*[,;]?\s*(?:and|&|\+|plus)\s+((?:about )?${NUM}\s*(?:${UNIT_SRC})?\b.*)$`, 'i');

  const PART = /\b(juice|zest|yolk|white)s?\b/i;

  function splitLine(s) {
    const hidden = [];
    const mask = x => x.replace(/\([^)]*\)/g, p => (hidden.push(p), `\u0001${hidden.length - 1})`));   // leave brackets alone
    const show = x => x.replace(/\u0001(\d+)\)/g, (_, i) => hidden[i]);
    const pieces = [];
    for (const p of mask(s).split(JOINED)) {
      // "126 grams unsalted butter 9 tablespoons": the same amount again, not a new ingredient
      if (pieces.length && /^(?:each|total|less|[,;.]|$)/i.test(readAmount(show(p))?.rest ?? 'x')) pieces[pieces.length - 1] += ` (${show(p)})`;
      else pieces.push(p);
    }
    return pieces.flatMap(masked => {
      const m = masked.match(AND_AMOUNT);
      if (m) {
        const left = show(m[1]), right = show(m[2]);
        const l = readAmount(left), r = readAmount(right);
        const li = identify(l ? l.rest : left), ri = r && !/^(?:for|to|more|extra|if)\b/i.test(r.rest) && identify(r.rest);
        // "2 teaspoons orange zest plus 1 tablespoon juice"
        const pl = left.match(PART)?.[1], pr = right.match(PART)?.[1];
        if (li?.parts && r && pl && pr && pl !== pr && (!ri || ri === li || ri.key === 'orange juice'))
          return [left, ri ? right.replace(/orange juice/i, 'fresh orange juice') : right.replace(PART, x => `${li.name.replace(/s$/, '')} ${x}`)];
        if (li && ri && li !== ri) return [...splitLine(left), ...splitLine(right)];
      }
      return splitNames(show(masked));
    });
  }

  function splitNames(part) {
    const amt = readAmount(part);
    const text = (' ' + (amt ? amt.rest : part).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() + ' ').split(CUT)[0].trim();
    const each = amt && /\beach\b/i.test(part);
    const names = amt && !each ? text.split(',')[0] : (each ? (amt.rest.replace(/\([^)]*\)/g, ' ').replace(/^\s*(?:each|both)\s*(?:of\s+)?/i, '') + ' ').split(CUT)[0] : text);
    if (/\bor\b/i.test(names)) return [part];                 // a choice, not a list
    const segs = names.split(/\s*[,;]\s*(?:and\s+)?|\s+(?:and|&)\s+/i).map(x => x.trim()).filter(Boolean);
    if (segs.length < 2) return [part];
    const whole = lookup(names);
    if (whole && /\b(?:and|&)\b/.test(words(names).slice(whole.start, whole.end).join(' '))) return [part];   // "half and half"
    const hits = segs.map(x => { const h = lookup(x); return h && h.end === h.total && h.total - h.len <= 3 ? h.item : null; });
    if (new Set(hits.filter(Boolean)).size < 2 || !hits[0]) return [part];
    if (amt) return segs.filter((x, i) => hits[i]).map((line, i, all) => ({ line, amt: amt.a, share: each ? 1 : all.length }));   // "1/2 cup basil and mint" is a quarter cup of each
    const tail = /\boptional\b/i.test(part) ? ' (optional)' : '';
    return segs.filter((x, i) => hits[i] || words(x.replace(PREP, ' ')).length && words(x).length <= 3).map(x => x + tail);
  }

  // -> [{ key, item, name, amts, extra, optional, notes, part }]
  function parse(raw) {
    const s = tidy(raw);
    if (!/[a-z]{2}/i.test(s) || NOT_FOOD.test(s)) return [];
    if (DIRECTION.test(s) && (/^\d+[.)]\s/.test(s) || (/^\d/.test(s) ? s.length > 60 || /^\d+ [A-Z].*\.$/.test(s) : /[.:]$/.test(s) || s.length > 45))) return [];
    if (/^[A-Z][^\d(,]*\s\d{1,3}$/.test(s)) return [];                        // a contents page: "Cashew Chicken 80"
    const lead = s.match(/^((?:scant|heaping|heaped|generous|about|optional)\s+)+(?=\d)/i);
    return splitLine(lead ? s.slice(lead[0].length) + (/optional/i.test(lead[0]) ? ' (optional)' : '') : s).flatMap(parseOne);
  }

  const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  const PREP = new RegExp('\\b(?:finely|coarsely|roughly|thinly|thickly|freshly|lightly|firmly|loosely|well|very|chopped|minced|diced|sliced|grated|shredded|crushed|crumbled|cubed|cut|halved|quartered|julienned|peeled|seeded|cored|trimmed|pitted|torn|toasted|melted|softened|chilled|drained|rinsed|squeezed|packed|divided|fresh|large|small|medium|big|extra|thick|thin|good|quality|best|ripe|firm|optional|cooked|uncooked|raw|cold|hot|warm|room|temperature|more|serving|garnish|your|favorite|store|bought|homemade|prepared|of|the|a|an|some|any|few|pieces?|chunks?|slices?|strips?|wedges?|lengthwise|crosswise|cleaned|washed|dried|dry|beaten|whole|half|halves)\\b', 'gi');
  const WOODY_FRESH = /\b(?:fresh|leaf|leaves|sprigs?|branch|chopped|minced|torn|picked|stems?|sliced|bunch)\b/i;

  function parseOne(input) {
    const shared = typeof input === 'object';
    let s = shared ? input.line : input;
    const whole = s;
    const amts = [];
    let head = null, zestJuice = '';
    if (shared) amts.push(head = { ...input.amt, n: input.amt.n / input.share });
    else {
      s = s.replace(/^(?:optional|garnish|for (?:the )?(?:garnish|serving))\s*:\s*/i, '');
      // "Juice of 1 lemon", "Finely grated zest and juice of 1/2 lime"
      const jz = s.match(/^((?:the |finely |freshly |grated |fresh |squeezed |strips? of |\d+ )*(?:zest|juice|rind|peel)\b(?:\s*(?:and|&|\+)\s*(?:finely |freshly |grated )*(?:zest|juice|rind))?)\s+(?:(?:of|from)\s+|(?=\d))(.*)$/i);
      s = s.replace(/^cloves (?:of|from)\s+(?=.*garlic)/i, '');
      if (jz) { zestJuice = jz[1]; s = jz[2]; }
      s = s.replace(/^(one|two|three|four|five|six|seven|eight|nine|ten|twelve)\b(?:\s+(half)\b)?/i, (_, w, h) => h ? '1/2' : NUMBER_WORDS[w.toLowerCase()])
        .replace(/^half(?: of)?(?: an?)?\s+(?!and\b)(?=[a-z])/i, '1/2 ')
        .replace(/^(?:(?:an?|large|small|big|generous|good|heaping|heaped|scant|tiny|healthy)\s+)+(?=(?:pinch|dash|handful|splash|drizzle|few|couple|bunch|head|\d))/i, '')
        .replace(/^(pinch|dash|handful|splash|drizzle|bunch|head)(es|s)?\b/i, (_, w, p) => (p ? '2 ' : '1 ') + w)
        .replace(/^few\s+/i, '3 ').replace(/^couple(?: of)?\s+/i, '2 ').replace(/^an?\s+(?=[a-z])/i, '1 ');
      const got = readAmount(s);
      if (got) {
        amts.push(head = got.a); s = got.rest;
        let more;                                              // "1/2 cup plus 2 tablespoons sugar"
        while (amts.length < 4 && (more = s.match(/^\s*(?:,\s*)?(?:plus|and|\+|&)\s+/i))) {
          const next = readAmount(s.slice(more[0].length));
          if (!next || next.a.u === 'ea') break;
          s = next.rest;
          const k = kindOf(head.u);
          if (k !== 'ct' && kindOf(next.a.u) === k && !head.alts.length) {
            const per = k === 'vol' ? TSP : OZ;                // one amount, and any "/255 grams" after it is the total
            head.n = head.n * per[head.u] + next.a.n * per[next.a.u]; head.u = k === 'vol' ? 'tsp' : 'oz'; head.alts = next.a.alts;
          } else amts.push(next.a);
        }
      }
    }
    // An amount word with nothing after it was the ingredient itself: "6 whole cloves"
    if (head?.word && /^(?:[,.;]|$)/.test(s.replace(/\([^)]*\)/g, '').trim())) {
      if (head.u === 'clove' && !head.whole) s = 'garlic' + s;
      else { s = head.word + ' ' + s; head.u = 'ea'; }
    }

    let item = identify(s);
    // later on the line: "2 tbsp butter, plus 1 tbsp for the pan", "1 onion (about 8 ounces)"
    const later = !shared && head && s.match(new RegExp(String.raw`(?:,|;|\(|\s)\s*(?:plus|and|\+)\s+(?:an? (?:additional|extra) |another )?(${NUM}.*)$`, 'i'));
    if (later) {
      const r = readAmount(later[1]);
      if (r && r.a.u !== 'ea') { const other = identify(r.rest.split(/[,(]| for /)[0]); if (!other || other === item) amts.push(r.a); }
    }
    if (head) for (const p of s.match(/\([^)]*\)?|,\s*about [^,]*/g) || []) {
      const m = p.match(new RegExp(String.raw`^[(,]\s*(?:to yield |to make |you'll need )?${MEASURE}`, 'i'));
      if (m) { const u = unitOf(m[3]); head.alts.push({ n: toNum(m[2] || m[1]) * (/\beach\b|apiece/i.test(p) && kindOf(u) === 'wt' ? head.n : 1), u }); }
    }

    if (!item && PART.test(s) && /\(/.test(s)) { const from = identify(s.replace(/[()]/g, ' ').replace(/^.*?\bfrom\b/i, '')); if (from?.parts) item = from; }
    if (!item && head?.alts.some(x => x.u === 'stick')) item = ITEMS['butter'];

    const all = whole + ' ' + zestJuice;
    const has = re => re.test(all);
    if (item) item = settle(item, head, has);
    const optional = has(/\boptional\b/i);
    const extra = has(/\bplus (?:more|extra|additional|a (?:little|few|pinch|bit)|some)|\bmore (?:to taste|for|as needed|if needed)|\band more\b|;\s*more|\bextra for\b|\bto taste\b|\bas needed\b/i);

    if (!item) {
      const nm = s.replace(/\([^)]*\)?/g, ' ').split(CUT)[0].split(/,|;| or /)[0].replace(/\s+/g, ' ').replace(/[.:;,\s]+$/, '').trim();
      const core = words(nm.replace(PREP, ' ')).join(' ') || words(nm).join(' ');
      if (!/[a-z]{3}/.test(core)) return [];
      const label = nm.length > 60 ? nm.slice(0, 57).trimEnd() + '…' : nm;
      return [{ key: 'x:' + core, item: null, name: label[0].toUpperCase() + label.slice(1), bone: '', amts, extra, optional, notes: [], part: '' }];
    }
    if (item.skip) return [];

    // "3 garlic cloves", "2 celery stalks": the unit comes after the name
    if (head?.u === 'ea') for (const w of s.split(/[,(]/)[0].split(/[\s-]+/)) {
      const u = /^[a-z]+$/i.test(w) && unitOf(w);
      if (u && kindOf(u) === 'ct' && item.c[u] != null && u !== item.base) { head.u = u; break; }
    }
    if (item.key === 'fresh mozzarella' && head?.u === 'ball' && has(/\bsmall\b|\bmini\b|\bcherry\b/i)) head.size = { n: .5, u: 'oz' };
    if (item.rice && has(/\bcooked\b|\bsteamed\b/i) && !has(/\buncooked\b/i)) for (const a of amts) a.cooked = 3;   // rice triples
    const bone = item.bone && has(/\bbones?[- ]in\b/i) ? 'bone-in' : '';
    let part = '';
    if (item.parts?.[0] === 'juice') {
      const j = has(/\bjuiced?\b/i), z = has(/\bzest|\bpeel\b|\brind\b/i);
      part = j && !z ? 'juice' : z && !j ? 'zest' : '';
    } else if (item.parts) {
      const y = has(/\byolks?\b/i), w = has(/\bwhites?\b/i);
      part = y && !w ? 'yolk' : w && !y ? 'white' : '';
    }
    return [{ key: item.key + (bone && ':' + bone), item, name: item.name + (bone && ', ' + bone), bone, amts, extra, optional, part, or: alternative(s, item),
      notes: NOTES.filter(([re, n]) => n && n !== bone && has(re)).map(x => x[1]) }];
  }

  // The same word can mean different things on the shelf; the amount and the rest of the line settle it
  function settle(item, head, has) {
    const u = head?.u, tiny = ['tsp', 'pinch', 'dash'].includes(u), tin = ['can', 'jar', 'box'].includes(u);
    const key = item.key;
    if (item.dried && !tin) {
      if ((has(/\bdried\b|\bdry\b|\bground\b|\brubbed\b/i) && !has(/\bfresh\b|(?:and|patted|spun) dr(?:ied|y)\b/i)) || head?.dried) return ITEMS[item.dried];
      if (item.woody && u === 'tsp' && !has(WOODY_FRESH)) return ITEMS[item.dried];
      if (item.bean && u === 'lb' && !head.size && !has(/\bcooked\b|\bcanned\b|\bcans?\b/i)) return ITEMS[item.dried];
    }
    if (key === 'corn on the cob') return has(/\bfrozen\b/i) ? ITEMS['frozen corn'] : tin || has(/\bcanned\b/i) ? ITEMS['corn, canned'] : item;
    if (key === 'spinach' && has(/\bfrozen\b/i)) return ITEMS['frozen spinach'];
    if (key === 'orange juice' && has(/\bfresh/i)) return ITEMS['oranges'];
    if ((key === 'tomatoes' || key === 'plum tomatoes') && (tin || has(/\bcanned\b|\bin (?:their |its )?(?:own )?(?:juices?|pur[eé]+)\b/i)))
      return ITEMS[has(/diced|chopped/i) ? 'diced tomatoes, canned' : has(/crushed/i) ? 'crushed tomatoes, canned' : 'whole peeled tomatoes, canned'];
    if (key === 'whole chicken' && !has(/\bwhole\b/i)) {
      if (has(/\bcooked\b|\bshredded\b|\bleftover\b|rotisserie/i) || kindOf(u) === 'vol') return ITEMS['rotisserie or cooked chicken'];
      if (kindOf(u) === 'wt') return ITEMS['chicken parts'];
    }
    if (key === 'whole turkey' && kindOf(u) !== 'ct' && head && head.n * (OZ[u] || 1) < 80) return ITEMS['deli turkey'];
    if (key === 'black pepper' && (u === 'ea' && !has(/peppercorn|ground|crack/i) || has(/\bpeppers\b/i) && !tiny)) return ITEMS['bell peppers, any color'];
    if (key === 'unflavored gelatin' && has(/(?<!un)flavou?red|jell-?o/i)) return ITEMS['jell-o'];
    if (key === 'red bell peppers' && tiny) return ITEMS['red pepper flakes'];
    if (key === 'green chiles, canned' && u === 'ea' && !has(/\bcan/i)) return ITEMS['fresh hot chiles'];
    if (key === 'fresh hot chiles' && has(/\bdried\b/i)) return ITEMS['dried chiles'];
    if (key === 'bourbon or whiskey' && (u === 'slice' || u === 'loaf')) return ITEMS['white sandwich bread'];
    if (key === 'lamb shoulder' && u === 'rack') return ITEMS['rack of lamb'];
    if (key === 'ground cinnamon' && u === 'stick') return ITEMS['cinnamon sticks'];
    if (key === 'fresh ginger' && has(/\bground\b|\bpowder/i)) return ITEMS['ground ginger'];
    return item;
  }

  // ---------- writing amounts ----------
  const FRAC_OUT = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];
  function num(n) {
    const w = Math.floor(n + 1e-6), r = n - w;
    const best = FRAC_OUT.reduce((a, b) => Math.abs(b[0] - r) < Math.abs(a[0] - r) ? b : a);
    if (n < 20 && Math.abs(best[0] - r) > .03) return String(+n.toFixed(n < 1 ? 2 : 1));
    return ((best[0] === 1 ? w + 1 : w) || '') + best[1] || '0';
  }
  const pluralWord = w => /(?:x|ch|sh|s)$/.test(w) ? w + 'es' : /(?:loaf|leaf)$/.test(w) ? w.slice(0, -1) + 'ves' : w + 's';
  function plural(w, n) {
    if (n <= 1 || w === 'dozen') return w;
    const m = w.match(/^(\w+)( of .*)$/);
    return m ? pluralWord(m[1]) + m[2] : w.split(' or ').map(pluralWord).join(' or ');
  }
  function fmtVolume(tsp) {
    if (tsp < 1 / 8 - 1e-6) return 'a pinch';
    if (tsp < 3 - .05) return `${num(tsp)} tsp`;
    if (tsp < 12 - .1) {
      const w = Math.floor(tsp / 3 + .02), r = tsp - w * 3;
      return r < .1 ? `${w} tbsp` : Math.abs(r - 1.5) < .1 ? `${w}½ tbsp` : `${w} tbsp + ${num(r)} tsp`;
    }
    const cups = tsp / 48;
    if (cups > 6) return `${num(Math.ceil(cups * 4 - .05) / 4)} cups`;
    let best = null;
    for (const d of [1, 4, 3]) {                               // the quarter or third that leaves least over
      const part = Math.floor(cups * d + .02) / d;
      const left = Math.max(0, Math.round((cups - part) * 32) / 2);
      if (part > 0 && (!best || left < best.left - .01)) best = { part, left };
    }
    if (best && best.left && tsp < 48) return `${num(Math.round(tsp / 3 * 2) / 2)} tbsp`;
    return `${num(best.part)} ${best.part > 1 ? 'cups' : 'cup'}${best.left ? ` + ${num(best.left)} tbsp` : ''}`;
  }
  function fmtWeight(oz) {
    if (oz < 15.8) return `${num(oz < 3 ? oz : Math.round(oz * 2) / 2)} oz`;
    const lb = oz / 16, q = Math.round(lb * 4) / 4;
    if (Math.abs(lb - q) < .04) return `${num(q)} lb`;
    const w = Math.floor(lb), r = Math.round(oz - w * 16);
    return r >= 16 ? `${w + 1} lb` : r ? `${w} lb ${r} oz` : `${w} lb`;
  }
  const say = (kind, n, inOz) => kind === 'vol' ? (inOz ? `${+(n / 6).toFixed(1)} fl oz` : fmtVolume(n)) : kind === 'wt' ? (inOz ? `${+n.toFixed(1)} oz` : fmtWeight(n)) : kind === 'ct:ea' ? num(n) : `${num(n)} ${plural(kind.slice(3), n)}`;

  // ---------- adding up ----------
  // One written amount as { kind, n }, folding in the size of each: 2 (14-ounce) cans -> 28 oz
  function measure(a, item) {
    const total = (n, u) => n * (TSP[u] || OZ[u] || 1);
    const div = a.cooked || 1;
    if (a.size?.u === 'inch' && item?.base === 'inch') return { kind: 'ct:inch', n: a.n * a.size.n };
    if (a.size && a.size.u !== 'inch' && a.size.u !== 'cm' && kindOf(a.u) === 'ct') {
      const each = total(a.size.n, a.size.u);
      return { kind: kindOf(a.size.u), n: a.n * each, count: a.n, each, as: a.u };
    }
    const k = kindOf(a.u);
    return { kind: k === 'ct' ? 'ct:' + a.u : k, n: total(a.n, a.u) / div };
  }

  // The amount in the item's base unit, or null when there's no sensible conversion.
  // `exact` is false when it leans on a typical size ("1 cup chopped onion is about 1 onion").
  function toBase(m, item, part, bone) {
    const c = part && item.c[part] ? { ...item.c, ...item.c[part] } : item.c;
    const byWeight = item.base === 'oz' || item.base === 'floz' || item.base === 'tsp';
    if (m.count != null && !byWeight && !CONTAINERS.has(m.as)) m = { kind: 'ct:' + m.as, n: m.count };   // "1 (3-pound) squash" is one squash
    if (m.kind === 'wt') return c.oz != null ? { n: m.n * c.oz, exact: item.base === 'oz' || item.base === 'floz' } : null;
    if (m.kind === 'vol') return c.cup != null ? { n: m.n / 48 * c.cup, exact: item.base === 'floz' || item.base === 'tsp' || item.key === 'butter' } : null;
    const u = m.kind.slice(3);
    if (u === 'ea' && bone && item.bone) return { n: m.n * item.bone, exact: false };
    if (c[u] != null) return { n: m.n * c[u], exact: !byWeight && (u === item.base || u === 'ea') || u === 'stick' || CONTAINERS.has(u) };
    if (CONTAINERS.has(u) && item.packs) return { n: m.n * (item.packs.find(p => p[1].includes(u)) || item.packs[0])[0], exact: true };
    if (CONTAINERS.has(u) && item.base === 'ea') return { n: m.n, exact: false };
    return null;
  }

  // The smallest packages that cover the need: least total size, with a nudge against a pile of little ones
  function pickPacks(need, item, estimate) {
    const packs = item.packs;
    const want = need * (1 - (item.key === 'butter' ? .01 : item.base === 'oz' || item.base === 'floz' ? .07 : estimate ? .12 : .01));   // a 14.5-ounce can does for 15 ounces
    let best = null;
    const chosen = packs.map(() => 0);
    const walk = (i, total, count) => {
      if (count && total >= want) {
        const cost = total * (1 + .35 * (count - 1));     // one quart beats a pint and a half-pint
        if (!best || cost < best.cost - 1e-9) best = { cost, chosen: [...chosen] };
        return;
      }
      if (i < 0) return;
      const [size, , , most = 60] = packs[i];
      for (let k = Math.max(0, Math.min(most, Math.ceil((want - total) / size))); k >= 0; k--) { chosen[i] = k; walk(i - 1, total + k * size, count + k); }
      chosen[i] = 0;
    };
    walk(packs.length - 1, 0, 0);
    if (!best) return '';
    return best.chosen.map((k, i) => {
      if (!k) return '';
      const [size, pack, label] = packs[i];
      const lab = label ?? (/pack$|dozen$/.test(pack) ? '' : item.base === 'oz' ? (size === 32 ? '2 lb' : `${size} oz`) : item.base === 'floz' ? `${size} fl oz` : '');
      return `${k} ${plural(pack, k)}${lab ? ` (${lab}${k > 1 && !/each/.test(lab) ? ' each' : ''})` : ''}`;
    }).filter(Boolean).reverse().join(' + ');
  }

  function read(entry) {
    const found = parse(entry.line);
    if (found.length || !entry.byHand) return found;
    const text = entry.line.trim(), name = text[0].toUpperCase() + text.slice(1);
    return [{ key: 'x:' + name.toLowerCase(), item: null, name, amts: [], extra: false, optional: false, notes: [], part: '' }];
  }

  // Each entry is { line, scale, skip, byHand } plus anything the caller wants back in `sources`.
  // skip: item keys to leave out of that line. byHand: keep the line even when it doesn't read as food.
  function combine(entries) {
    const groups = new Map();
    for (const entry of entries) for (const p of read(entry)) {
      if (entry.skip?.includes(p.key)) continue;
      if (!groups.has(p.key)) groups.set(p.key, { key: p.key, item: p.item, bone: p.bone, name: p.name, uses: [] });
      groups.get(p.key).uses.push({ ...p, scale: entry.scale || 1, entry });
    }
    return [...groups.values()].map(finish).sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name));
  }

  function finish(g) {
    const { item } = g;
    const native = new Map();        // "part|kind" -> total, in the units the recipes used
    const base = {};                 // part -> total in the item's base unit
    const odd = new Map();           // kinds that can't be converted
    const each = new Map();          // containers and pieces with a stated size
    const bigs = new Set();
    let approx = false, some = false;
    const add = (map, k, n) => map.set(k, (map.get(k) || 0) + n);
    for (const u of g.uses) {
      if (!u.amts.length || u.extra) some = true;
      for (const a of u.amts) {
        const m = measure(a, item);
        m.n *= u.scale; if (m.count) m.count *= u.scale;
        add(native, u.part + '|' + m.kind, m.n);
        if (m.count) add(each, `${m.as}|${m.kind}|${m.each}`, m.count); else each.set('', 1);
        bigs.add(a.u === 'ea' && a.big || '');
        if (!item) continue;
        let b = toBase(m, item, u.part, u.bone);
        // an equivalent the recipe gives itself beats our typical sizes
        if (!b?.exact) for (const alt of a.alts) {
          const x = toBase(measure({ ...alt, cooked: a.cooked }, item), item, u.part, u.bone);
          if (x && (x.exact || !b)) b = { n: x.n * u.scale, exact: x.exact };
          if (b?.exact) break;
        }
        if (!b) { add(odd, m.kind, m.n); continue; }
        if (!b.exact) approx = true;
        base[u.part] = (base[u.part] || 0) + b.n;
      }
    }
    // the same lemon gives juice and zest, and the same egg a yolk and a white, so those overlap instead of adding
    const total = (base[''] || 0) + Math.max(0, ...(item?.parts || []).map(p => base[p] || 0));

    // ---- what the recipes call for
    const kinds = new Set([...native.keys()].map(k => k.split('|')[1]));
    const parts = new Set([...native.keys()].map(k => k.split('|')[0]));
    const list = [...native].map(([k, n]) => {
      const [p, kind] = k.split('|');
      const amount = say(kind, n, kind === 'wt' && item?.aisle === 'Canned & jarred');
      if (p === 'yolk' || p === 'white') return `${amount} ${plural(p, n)}`;
      if (p) return kind.startsWith('ct') ? `${p} of ${amount}` : `${amount} ${p}`;
      return amount + (parts.size > 1 && kind === 'ct:ea' ? ' whole' : '');
    }).join(' + ');
    let need = list;
    if (each.size === 1 && !each.has('')) {
      const [[k, n]] = each;
      const [as, kind, size] = k.split('|');
      need = `${say('ct:' + as, n)} (${as === 'bottle' && Math.abs(size - 750 * TSP.ml) < 1 ? '750 ml' : say(kind, +size, CONTAINERS.has(as))}${n > 1 ? ' each' : ''})`;
    } else if (parts.size === 1 && parts.has('') && kinds.size === 1) {
      if (kinds.has('ct:ea') && bigs.size === 1 && !bigs.has('') && item?.key !== 'eggs') need += ' ' + [...bigs][0];
    } else if (item && !odd.size && parts.size === 1 && parts.has('')) {
      const show = item.show;
      if (item.key === 'butter') need = fmtVolume(total * 6);          // butter: sticks, tablespoons and ounces all convert exactly
      else if (item.base === 'oz') need = 'about ' + say('wt', item.aisle === 'Canned & jarred' ? Math.round(total) : total, item.aisle === 'Canned & jarred');
      else if (item.base === 'floz') need = 'about ' + fmtVolume(total * 6);
      else if (item.base === 'tsp') need = 'about ' + fmtVolume(total);
      else if (item.base === 'ea') need = 'about ' + num(Math.ceil(total * 2 - .1) / 2);
      else if (show) need = 'about ' + (show === 'oz' ? fmtWeight(total / item.c.oz) : say('ct:' + show, Math.ceil(total / item.c[show] - .1)));
    }
    if (some) need = need ? need + ' + extra' : 'as needed';

    // ---- what to pick up
    let buy = '';
    if (item && (total || !native.size)) {
      const n = Math.max(1e-6, total * (some && /^(?:oz|floz|tsp)$/.test(item.base) ? 1.05 : 1));
      // "3 cans (8.5 oz each)" is already a shelf size, so buy just that
      const [as, , size] = each.size === 1 ? [...each.keys()][0].split('|') : [];
      const asWritten = CONTAINERS.has(as) && !some && Number.isInteger([...each.values()][0]) && item.packs?.some(p => p[1].includes(as) && Math.abs(p[0] * (item.base === 'floz' && kinds.has('vol') ? 6 : 1) - size) < .03 * size);
      if (asWritten) buy = need;
      else if (item.packs) buy = pickPacks(n, item, approx);
      else if (item.buy === 'inch') { const i = Math.max(1, Math.ceil(total - .05)); buy = `1 piece, about ${i} inch${i > 1 ? 'es' : ''}`; }
      else if (item.buy === 'slice') { const k = Math.max(1, Math.ceil(total)); buy = `about ${k} slice${k > 1 ? 's' : ''} of bread`; }
      else if (item.base === 'ea' && !(kinds.size === 1 && kinds.has('wt') && each.has('') && each.size === 1)) {
        const k = Math.max(1, Math.ceil(total - (approx ? .15 : .01)));
        if (!need.startsWith(k + ' ') || some || parts.size > 1 || !parts.has('') || !kinds.has('ct:ea')) buy = String(k);
      } else if (item.base === 'oz' && kinds.size === 1 && (approx || !kinds.has('wt') || [...each.values()][0] > 1 && !each.has('')))
        buy = (kinds.has('wt') ? '' : 'about ') + fmtWeight(Math.max(1, Math.round(total * 2) / 2));
      if (buy && odd.size) buy += ' + ' + [...odd].map(([k, x]) => say(k, x)).join(' + ');
    }
    if (buy === need || buy === need.replace(/ .*/, '') && /^[\d½¼¾⅓⅔]+$/.test(need)) buy = '';
    if (item && !buy && !native.size) need = 'as needed';

    let notes = [...new Set(g.uses.flatMap(u => u.notes))];
    if (g.uses.length === 1 && g.uses[0].or) notes.unshift('or ' + g.uses[0].or[0].toLowerCase() + g.uses[0].or.slice(1));
    if (notes.includes('boneless') && notes.includes('bone-in')) notes = notes.filter(n => !/^bone/.test(n));
    return { key: g.key, name: g.name, note: notes.slice(0, 3).join(', '), aisle: item?.aisle || 'Other', pantry: !!item?.pantry, need, buy,
      optional: g.uses.every(u => u.optional), sources: [...new Set(g.uses.map(u => u.entry))] };
  }

  const Groceries = { parse, combine, AISLES, ITEMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Groceries;
  else root.Groceries = Groceries;
})(typeof self !== 'undefined' ? self : this);
