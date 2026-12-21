import { test } from 'node:test';
import assert from 'node:assert/strict';
import { covers, key } from '../src/lib/match';
import { parseIngredient, formatAmount } from '../src/lib/ingredients';

test('word order, spaces, capitals and typos', () => {
  assert.ok(covers('curry powder medium', 'medium curry powder'));
  assert.ok(covers('Medium  Curry Powder', 'curry poder medium'));
  assert.equal(key('Curry powder, medium'), key('medium curry powder'));
});

test('specific covers general, not the reverse', () => {
  assert.ok(covers('medium curry powder', 'curry powder'));
  assert.ok(!covers('curry powder', 'medium curry powder'));
});

test('Ocado product names cover recipe ingredients', () => {
  assert.ok(covers('M&S Chicken Thighs 1kg', 'chicken thighs'));
  assert.ok(covers('Ocado Medium Free Range Eggs 12 per pack', 'eggs'));
  assert.ok(covers('M&S Red Peppers 2 per pack', '1 large red pepper'.replace(/^1 /, '')));
  assert.ok(covers('Ocado Italian Tomato Puree Double Concentrated 200g', 'tomato purée'));
  assert.ok(covers('Yeo Valley Organic Greek Recipe 5% Strained Natural Yogurt 850g', 'Greek yoghurt'));
});

test('a different kind of food does not count', () => {
  assert.ok(!covers('Unearthed Spanish Spinach Tortilla 250g', 'spinach'));
  assert.ok(!covers('The Bay Tree Caramelised Onions 310g', 'onion'));
  assert.ok(!covers('Kettle Chips Krinkle Sea Salt 130g', 'salt'));
  assert.ok(!covers('MAMA Instant Rice Vermicelli Noodles 225g', 'basmati rice'));
  assert.ok(!covers('Onken Kids Raspberry & Banana Kids Yogurt 4 x 90g', 'banana'));
});

test('parses ingredient lines', () => {
  assert.deepEqual(parseIngredient('400g chicken thighs'), { qty: 400, unit: 'g', name: 'chicken thighs' });
  assert.deepEqual(parseIngredient('2 tbsp olive oil'), { qty: 2, unit: 'tbsp', name: 'olive oil' });
  assert.deepEqual(parseIngredient('1 ½ tsp salt'), { qty: 1.5, unit: 'tsp', name: 'salt' });
  assert.deepEqual(parseIngredient('3 eggs'), { qty: 3, unit: '', name: 'eggs' });
  assert.deepEqual(parseIngredient('salt and pepper'), { qty: null, unit: '', name: 'salt and pepper' });
  assert.deepEqual(parseIngredient('1 x 400g tin chopped tomatoes').name, 'x 400g tin chopped tomatoes');
});

test('scales amounts', () => {
  assert.equal(formatAmount(500, 'g', 3), '1.5kg');
  assert.equal(formatAmount(1, 'tbsp', 1.5), '1½ tbsp');
  assert.equal(formatAmount(2, '', 0.5), '1');
});

test('either-or ingredients', () => {
  assert.ok(covers('Vegetable oil', 'vegetable or rapeseed oil'));
  assert.ok(covers('Rapeseed oil', 'vegetable or rapeseed oil'));
  assert.ok(!covers('Olive oil', 'vegetable or rapeseed oil'));
  assert.ok(covers('M&S Chicken Thighs 1kg', 'chicken thighs, boneless and skinless'));
});
