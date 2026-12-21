import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../functions/api/recipe';

const page = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Recipe","name":"Slow cooker chicken curry","recipeYield":["6","6 people"],"totalTime":"PT4H5M","recipeCategory":"Dinner","recipeCuisine":"Indian","recipeIngredient":["1kg chicken thighs","1 large onion"],"recipeInstructions":[{"@type":"HowToStep","text":"Put everything in the slow cooker."},{"@type":"HowToSection","itemListElement":[{"@type":"HowToStep","text":"Cook on high for 4 hours."}]}]}]}</script></head></html>`;

test('reads schema.org recipe data from a page', async () => {
  globalThis.fetch = (async () => new Response(page, { status: 200 })) as typeof fetch;
  const res = await onRequestGet({ request: new Request('https://x/api/recipe?url=' + encodeURIComponent('https://www.example.com/curry')) });
  const j = await res.json();
  assert.equal(j.name, 'Slow cooker chicken curry');
  assert.equal(j.minutes, 245);
  assert.equal(j.serves, 6);
  assert.deepEqual(j.ingredients, ['1kg chicken thighs', '1 large onion']);
  assert.deepEqual(j.steps, ['Put everything in the slow cooker.', 'Cook on high for 4 hours.']);
});

test('explains when a page has no recipe', async () => {
  globalThis.fetch = (async () => new Response('<html></html>', { status: 200 })) as typeof fetch;
  const res = await onRequestGet({ request: new Request('https://x/api/recipe?url=https://www.example.com/') });
  assert.equal(res.status, 422);
});
