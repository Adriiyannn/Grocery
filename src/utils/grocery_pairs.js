// Simple mapping of common grocery items to suggested complementary items
const PAIRS = {
  milk: ['bread', 'eggs', 'cereal', 'butter'],
  bread: ['butter', 'jam', 'cheese'],
  eggs: ['milk', 'bread', 'bacon'],
  apple: ['banana', 'orange', 'grapes'],
  banana: ['strawberries', 'yogurt', 'oats'],
  tomato: ['basil', 'mozzarella', 'olive oil'],
  chicken: ['rice', 'broccoli', 'soy sauce'],
  cheese: ['crackers', 'grapes', 'wine'],
  yogurt: ['granola', 'honey', 'berries'],
  cereal: ['milk', 'banana'],
  // categories fallback
  fruits: ['bananas', 'oranges', 'apples'],
  vegetables: ['tomatoes', 'onions', 'lettuce'],
};

export default PAIRS;
