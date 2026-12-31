// lib/tags.ts — keeps recipe tags tidy.
//
// Imported recipes bring tags in every spelling ("Main course", "main dish",
// "Mains", "gluten free", "Gluten-Free"...). This turns them into one clean
// list: lower case, one spelling per idea, no filler like "recipe" or
// "favorites", no difficulty words (kitchen levels cover those), max 10.

const SAME_AS: Record<string, string | string[]> = {
  // courses
  'main': 'main course', 'mains': 'main course', 'main dish': 'main course', 'main dishes': 'main course',
  'meat recipe': 'main course', 'entree': 'main course', 'entrée': 'main course',
  'desserts': 'dessert', 'baked dessert': 'dessert', 'thai dessert': 'dessert',
  'side dishes': 'side dish', 'side course': 'side dish', 'sides': 'side dish', 'vegetable side dishes': 'side dish',
  'starter': 'appetizer', 'appetizers': 'appetizer', 'party food': 'appetizer',
  'snacks': 'snack', 'merienda': 'snack',
  'condiments': 'condiment', 'dips & spreads': 'dip', 'dips': 'dip',
  'soups and stews': ['soup', 'stew'], 'soups & stews': ['soup', 'stew'], 'soups': 'soup', 'stews': 'stew',
  'pudding & custards': ['pudding', 'custard'], 'custards & puddings': ['pudding', 'custard'],
  // diets
  'gluten free': 'gluten-free', 'gluten-free option': 'gluten-free', 'gluten-free optional': 'gluten-free', 'gluten-free adaptable': 'gluten-free', 'grain free': 'gluten-free',
  'dairy free': 'dairy-free', 'egg free': 'egg-free', 'nut free': 'nut-free', 'soy free': 'soy-free',
  'plant based': 'plant-based', 'meatless': 'vegetarian', 'vegan-adaptable': 'vegan',
  'low carb': 'low-carb', 'whole 30': 'whole30', 'oil free': 'oil-free',
  // methods & style
  'one pot': 'one-pot', 'one-pan': 'one-pot', 'one pan': 'one-pot', 'one-pan meal': 'one-pot', 'one-skillet': 'one-pot', 'sheet pan': 'one-pot',
  'make ahead': 'make-ahead', 'freezer friendly': 'freezer-friendly',
  'stir fry': 'stir-fry', 'stir-fried': 'stir-fry',
  'slow cooked': 'slow-cooked', 'low and slow': 'slow-cooked', 'slow cooker': 'slow cooker', 'oven braised': 'braised',
  'bbq': 'barbecue', 'grilling': 'grilled', 'roasting': 'roasted', 'deep-fried': 'fried', 'pan-fried': 'fried', 'pan seared': 'seared',
  'sauté': 'sautéed', 'pressure cooker': 'instant pot',
  'comfort-food': 'comfort food',
  'quick and easy': 'quick', 'quick & easy': 'quick', 'quick dish': 'quick', 'quick dinner': 'quick',
  '30 minutes': 'quick', '15 minutes': 'quick', '30-minute meal': 'quick',
  'weeknight dinner': 'weeknight', 'weeknight supper': 'weeknight', 'easy weeknight dinners': 'weeknight', 'easy dinner': 'weeknight',
  'budget-friendly': 'budget', 'thrifty': 'budget', 'pantry friendly': 'budget', 'peasant food': 'budget',
  'dinner party': 'entertaining', 'elegant': 'entertaining', 'celebration': 'entertaining', 'weekend projects': 'weekend project',
  'pack for lunch': 'lunch', 'meal prep': 'make-ahead',
  // seasons & holidays
  'holidays': 'holiday', 'easter recipes': 'easter', "saint patrick's day": "st. patrick's day",
  'ramadan recipes': 'ramadan', 'eid recipes': 'eid',
  // ingredients (one spelling)
  'potatoes': 'potato', 'apple': 'apples', 'mushroom': 'mushrooms', 'tomato': 'tomatoes', 'egg': 'eggs',
  'vegetable': 'vegetables', 'noodle': 'noodles', 'cookie': 'cookies', 'pancake': 'pancakes', 'pie': 'pies', 'tart': 'tarts',
  'white bean': 'white beans', 'onion': 'onions', 'walnut': 'walnuts', 'peanut': 'peanuts', 'nuts': 'nuts',
  'aubergine': 'eggplant', 'courgette': 'zucchini', 'caramelised onions': 'caramelized onions',
  'chickpea': 'chickpeas', 'lentil': 'lentils', 'red lentil': 'lentils', 'lentils and legumes': 'lentils',
  // cuisines & places
  'szechuan': 'sichuan', 'brazil': 'brazilian', 'argentina': 'argentinian', 'argentine': 'argentinian', 'argentinean': 'argentinian',
  'south america': 'south american', 'latin american': 'south american', 'latin': 'south american', 'central american': 'south american',
  'el salvador': 'salvadoran', 'georgia': 'georgian', 'asia': 'asian', 'asian-inspired': 'asian', 'modern asian': 'asian', 'vegetarian asian': 'asian',
  'indian-inspired': 'indian', 'north indian': 'indian', 'punjabi': 'indian', 'yōshoku': 'japanese', 'yoshoku': 'japanese',
  'italian food': 'italian', 'classic italian': 'italian', 'roman cuisine': 'italian', 'french recipes': 'french', 'provencal': 'french',
  'turkish cuisine': 'turkish', 'korean recipes': 'korean', 'iranian': 'persian', 'arabic': 'middle eastern', 'bali': 'indonesian',
  'scandinavian': 'swedish', 'husmanskost': 'swedish', 'eastern european': 'eastern european',
}

// Filler, brand names, difficulty words and SEO phrases that don't help anyone find a recipe.
const DROP = new Set([
  'recipe', 'recipes', 'food', 'cooking', 'favorites', 'favourites', 'one cookbook', 'lc originals', 'honest entertaining',
  'the return of the naked chef', 'super food family classics', 'official recipe', 'authentic', 'traditional', 'classic',
  'homemade', 'from scratch', 'special diet', 'organic', 'savory', 'sweet', 'aromatic', 'creamy', 'fluffy', 'chewy', 'crispy',
  'light', 'family friendly', 'customizable', 'all seasons', 'seasonal', 'cooking basics',
  'easy', 'beginner', 'intermediate', 'advanced', 'simple',
])

function clean(tag: string): string {
  return tag.toLowerCase().replace(/\s+/g, ' ').replace(/^[#\s]+|[\s.,;:]+$/g, '').trim()
}

/** Turns any list of tags into the tidy house list. */
export function normalizeTags(input: unknown, max = 10): string[] {
  const list = Array.isArray(input) ? input : typeof input === 'string' ? input.split(',') : []
  const out: string[] = []
  for (const raw of list) {
    if (typeof raw !== 'string') continue
    const t = clean(raw)
    if (!t || t.length > 30 || DROP.has(t)) continue
    if (/recipe|how to make|^\d+$/.test(t)) continue           // SEO phrases like "kimchi stew recipe"
    if (!/[a-zà-ÿ]/i.test(t)) continue                        // tags with no Latin letters (search uses titles too)
    const mapped = SAME_AS[t] ?? t
    for (const m of Array.isArray(mapped) ? mapped : [mapped]) {
      if (!out.includes(m)) out.push(m)
    }
    if (out.length >= max) break
  }
  return out.slice(0, max)
}
