// Checks for the shopping list's reading, combining and package choices.
//   node tools/test_groceries.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { combine } = require('../groceries.js');

let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.replace(/\n/g, '\n     ')); }
}
// lines -> { name: "need -> buy" }; a line can be [line, scale]
const shop = (...lines) => Object.fromEntries(combine(lines.map(l => Array.isArray(l) ? { line: l[0], scale: l[1] } : { line: l, scale: 1 }))
  .map(i => [i.name, i.buy ? `${i.need} -> ${i.buy}` : i.need]));
const is = (lines, want) => assert.deepStrictEqual(shop(...lines), want);

test('the same ingredient combines across units', () => {
  is(['2 tablespoons tomato paste', '¼ cup tomato paste'], { 'Tomato paste': '6 tbsp -> 1 can (6 oz)' });
  is(['1 cup whole milk', '1 pint milk'], { Milk: '3 cups -> 1 quart (32 fl oz)' });
  is(['1 stick unsalted butter', '2 tablespoons butter, melted'], { Butter: '10 tbsp -> 1 box (½ lb, 2 sticks)' });
});
test('different wordings are the same ingredient', () => {
  assert.strictEqual(combine(['1 tsp kosher salt', '1 teaspoon Kosher Salt, plus more to taste'].map(line => ({ line }))).length, 1);
  assert.strictEqual(combine(['2 garlic cloves, minced', '3 cloves garlic', '1 large clove of garlic, smashed'].map(line => ({ line }))).length, 1);
});
test('different ingredients stay apart', () => {
  assert.strictEqual(combine(['1 cup cherry tomatoes', '1 (28-ounce) can diced tomatoes', '2 tablespoons tomato paste', '2 medium tomatoes'].map(line => ({ line }))).length, 4);
  assert.strictEqual(combine(['1 tsp dried oregano', '1 tbsp fresh oregano'].map(line => ({ line }))).length, 2);
});
test('the smallest package that covers the need', () => {
  is(['1 cup heavy cream'], { 'Heavy cream': '1 cup -> 1 half-pint (8 fl oz)' });
  is(['1½ cups heavy cream'], { 'Heavy cream': '1½ cups -> 1 pint (16 fl oz)' });
  is(['½ cup dry white wine'], { 'Dry white wine': '½ cup -> 1 mini bottle (187 ml)' });
  is(['1 (28-ounce) can diced tomatoes', '1 (14.5-ounce) can diced tomatoes'], { 'Diced tomatoes, canned': '42.5 oz -> 1 can (28 oz) + 1 can (14.5 oz)' });
});
test('cans of a usual size are bought as the recipe says', () => is(['3 (14.5-ounce) cans diced tomatoes'], { 'Diced tomatoes, canned': '3 cans (14.5 oz each)' }));
test('butter is never short', () => is(['2 cups butter', '1 tablespoon butter'], { Butter: '2 cups + 1 tbsp -> 1 box (1 lb, 4 sticks) + 1 box (½ lb, 2 sticks)' }));
test('scaling', () => is([['1 cup heavy cream', 2]], { 'Heavy cream': '2 cups -> 1 pint (16 fl oz)' }));
test('amounts read in full', () => {
  is(['1-1/4 lb. pork tenderloin, trimmed'], { 'Pork tenderloin': '1¼ lb' });
  is(['11⁄2 pounds ground beef'], { 'Ground beef': '1½ lb' });
  is(['1 ½ pounds ground beef'], { 'Ground beef': '1½ lb' });
  is(['2 to 3 carrots, sliced'], { Carrots: '3' });                       // a range counts as its larger number
  is(['1/4-1/2 cup olive oil'], { 'Olive oil': '½ cup -> 1 bottle (8.5 fl oz)' });
  is(['¼ cup plus 1 tablespoon honey'], { Honey: '5 tbsp -> 1 bottle (8 oz)' });
});
test('one lemon gives both juice and zest', () => {
  is(['2 teaspoons lemon zest', '2 tablespoons lemon juice'], { Lemons: '2 tsp zest + 2 tbsp juice -> 1' });
  is(['4 egg yolks', '3 egg whites'], { Eggs: '4 yolks + 3 whites -> 1 half-dozen' });
});
test('one line can hold two ingredients', () => is(['Salt and freshly ground black pepper'], { 'Black pepper': 'as needed -> 1 small jar (about 1.5 oz)', Salt: 'as needed -> 1 canister (26 oz)' }));
test('water, headings and directions are left out', () => is(['2 cups water', 'Ingredients:'], {}));
test('skip and byHand', () => {
  assert.deepStrictEqual(combine([{ line: 'Salt and pepper', skip: ['salt'] }]).map(i => i.key), ['black pepper']);
  assert.deepStrictEqual(combine([{ line: 'water', byHand: true }]).map(i => i.name), ['Water']);
});
test('every recipe on the site gives a clean list', () => {
  const dir = path.join(__dirname, '../data/r');
  let lines = 0, items = 0;
  for (const f of fs.readdirSync(dir)) {
    const ing = (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).ingredients || []).filter(x => typeof x === 'string');
    lines += ing.length;
    for (const i of combine(ing.map(line => ({ line, scale: 1.5 })))) {
      items++;
      assert(i.name && i.aisle && i.need && !/NaN|undefined|Infinity|null/.test(i.name + i.need + i.buy), `${f}: ${JSON.stringify([i.name, i.need, i.buy])}`);
    }
  }
  console.log(`     (${lines} lines, ${items} items)`);
});

process.exit(failed ? 1 : 0);
