# Meal helper

Plan the week's meals from a recipe library and your Ocado shop. Works on phone and desktop, and can be installed to the home screen.

## What it does

- **Recipes**: 121 starter recipes (breakfast, lunch, dinner, kids-only), plus your own. Filter by meal, who it's for, gluten-free, time, type and cooking method. Scale servings, edit, favourite or hide.
- **Kitchen**: "Food I have" (filled from Ocado receipts) and staples. Recipes show what you have and what's missing.
- **Ocado receipt**: upload the receipt PDF. Food items, quantities and use-by dates are read automatically; non-food items are skipped. Use-by badges only for chilled food, meat, dairy and eggs; jars and sauces get a "once opened" note.
- **Week**: plan breakfast, lunch and dinner for each day, save a week to repeat it, and export to Google Calendar.
- **Shopping list**: everything missing for the week's meals, run-out staples and extra items, with the Ocado product you last bought.
- **Add recipes**: from a website link, pasted text, typed in, or many at once from a CSV spreadsheet (template in the app).

## How it's put together

- React + Vite web app (`src/`), hosted on Cloudflare Pages.
- `functions/api/recipe.ts`: Cloudflare Pages Function that reads recipe data from a web link.
- Data is stored in Supabase, shared by a household (people added by email). Run `supabase/setup.sql` then `supabase/household.sql` once. One row per kind of data per household, protected by row level security. Without signing in, data stays in the browser.
- Starter recipes live in `src/data/` (one file per meal).

## Developing

```
npm install
npm run dev     # local app
npm test        # receipt reader, ingredient matching, link import
npm run check   # type check
npm run build
```

Supabase settings are in `.env` (the project URL and publishable key are designed to be public).

Cloudflare Pages build settings: framework preset React (Vite), build command `npm run build`, output folder `dist`.
