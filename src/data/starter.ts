import { parseIngredient } from '../lib/ingredients';
import type { Recipe } from '../lib/types';

/**
 * Built-in recipes. Kept small on purpose: the household adds its own recipes in the app
 * (link, paste, type or CSV bulk upload). Methods are summarised, with a link to the original.
 */
const R = (r: Omit<Recipe, 'ings' | 'starter'> & { ings: string[] }): Recipe => ({ ...r, ings: r.ings.map(parseIngredient), starter: true });

export const STARTER: Recipe[] = [
  R({
    id: 'd-bbc-tikka', name: 'Slow cooker chicken tikka masala', meal: 'Dinner', type: 'Indian', cook: 'Slow cooker', time: 470, serves: 4, gf: false, kids: false,
    ings: ['10 chicken thighs, boneless and skinless', '2 tbsp vegetable or rapeseed oil', '1 large onion', '2 cloves garlic', '1 thumb-sized piece fresh ginger', '3 tbsp tikka curry paste', '500ml passata', '1 tbsp tomato purée', '1 tbsp malt vinegar', '1 tbsp light brown soft sugar', '1 cinnamon stick', '5 cardamom pods', '100ml double cream', '1 handful fresh coriander'],
    steps: [
      'Brown the seasoned chicken in hot oil in batches, then move it to the slow cooker. Soften the onion, garlic and ginger in the same pan, loosen with a splash of water and add to the cooker.',
      'Add everything else apart from the cream and coriander, season and cook on low for 5 to 7 hours or high for 4 to 5 hours.',
      'Stir in the cream, adjust the seasoning and heat for 10 to 15 minutes more. Scatter over coriander to serve.',
    ],
    source: 'https://www.bbcgoodfood.com/recipes/slow-cooker-chicken-tikka-masala',
    notes: 'Original says 8 to 12 thighs. Serve with rice, naan and lime. Malt vinegar contains gluten.',
  }),
  R({
    id: 'd-tt-curry', name: 'Slow cooker chicken curry', meal: 'Dinner', type: 'Indian', cook: 'Slow cooker', time: 245, serves: 6, gf: false, kids: false,
    ings: ['1kg chicken thighs, boneless and skinless', '1 large onion', '4 cloves garlic', '2 tsp fresh ginger', '3 tbsp medium curry powder', '½ tsp chilli flakes', '½ tsp salt', '100g mango chutney', '400ml reduced fat coconut milk', '1 tsp garam masala'],
    steps: [
      'Put everything except the garam masala into the slow cooker and stir well.',
      'Cover and cook on high for 4 hours or low for at least 6 hours.',
      'When the chicken is tender, shred it with two forks and stir in the garam masala.',
    ],
    source: 'https://www.tamingtwins.com/slow-cooker-chicken-curry-recipe/',
    notes: 'Check the curry powder label for gluten.',
  }),
];
