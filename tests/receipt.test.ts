import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReceipt } from '../src/lib/receipt';

// Lines as printed on a real Ocado receipt (names changed only where personal).
const lines = `Your Ocado receipt
Order number: 1234567890123
Delivery date: Saturday 19/12/2026 20:00 - 22:00
Cost of goods £131.06
Delivered / Price to
Ordered pay £
Fridge
Use by end of Tuesday
M&S Celery Sticks 350g 1/1 £1.50
Use by end of Wednesday
M&S Red Peppers 2 per pack 1/1 £1.60
Products with a 'use-by' date over one week
Golfera Organic Milano Salami 80g 1/1 £4.40
M&S Lighter Creme Fraiche 300g 1/1 £1.10
1 / 3
Unearthed Spanish Spinach Tortilla 250g 1/1 £2.41
Cupboard
Use by end of Wednesday
Ocado Rainforest Alliance Bananas 5 per pack 1/1 £0.95
Products with a 'use-by' date over one week
Eat Real Kids Multipack Cheese Flavour Veggie Straws Tomato Kale &
1/1 £1.75
Spinach 5 x 16g*
La Boulangere Plain Stone Oven Part-Baked Baguette 250g 2/2 £3.00
Mr Organic Kids Pasta Sauce Tomato, Carrot & Parsnip 200g 1/1 £2.30
Sensodyne Pronamel Kids 3-5 Years Toothpaste, Strawberry Twist 50ml* 1/1 £2.50
Offers savings
Buy any 3 for £8
Alvalle Gazpacho Original Vegetable Soup £2.83 1 £1.27`.split('\n');

test('parses items, sections and use-by dates', () => {
  const r = parseReceipt(lines);
  assert.equal(r.delivery, '2026-12-19');
  const names = r.items.map((i) => i.name);
  assert.deepEqual(names, [
    'M&S Celery Sticks 350g',
    'M&S Red Peppers 2 per pack',
    'Golfera Organic Milano Salami 80g',
    'M&S Lighter Creme Fraiche 300g',
    'Unearthed Spanish Spinach Tortilla 250g',
    'Ocado Rainforest Alliance Bananas 5 per pack',
    'Eat Real Kids Multipack Cheese Flavour Veggie Straws Tomato Kale & Spinach 5 x 16g',
    'La Boulangere Plain Stone Oven Part-Baked Baguette 250g',
    'Mr Organic Kids Pasta Sauce Tomato, Carrot & Parsnip 200g',
  ]);
  assert.deepEqual(r.skipped, ['Sensodyne Pronamel Kids 3-5 Years Toothpaste, Strawberry Twist 50ml']);
  const by = Object.fromEntries(r.items.map((i) => [i.name.split(' ').slice(0, 3).join(' '), i]));
  // fruit and veg get no use-by badge
  assert.equal(by['M&S Celery Sticks'].perish, false);
  assert.equal(by['M&S Red Peppers'].perish, false);
  // chilled food over a week: estimated 10 days
  assert.equal(by['Golfera Organic Milano'].perish, true);
  assert.equal(by['Golfera Organic Milano'].useBy, '2026-12-29');
  assert.equal(by['Unearthed Spanish Spinach'].perish, true);
  // cupboard jar
  assert.equal(by['Mr Organic Kids'].jar, true);
  assert.equal(by['La Boulangere Plain'].qty, 2);
});

test('use by end of Tuesday after a Saturday delivery is the following Tuesday', () => {
  const r = parseReceipt(['Delivery date: Saturday 19/12/2026', 'Fridge', 'Use by end of Tuesday', 'Ocado Chicken Thighs 1kg 1/1 £4.00', 'Use by end of Saturday', 'Ocado Whole Milk 2 pints 1/1 £1.00']);
  assert.equal(r.items[0].useBy, '2026-12-22');
  assert.equal(r.items[1].useBy, '2026-12-26');
});
