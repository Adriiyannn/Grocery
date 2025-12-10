import PAIRS from './grocery_pairs';

// Normalize item names to lowercase simple form
export function normalizeName(name) {
  if (!name) return '';
  return name.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
}

// Attempt to classify an image using tfjs + mobilenet if available.
// Returns an array of {label, probability} or throws if tfjs not available.
export async function classifyImage(file) {
  try {
    const tf = await import('@tensorflow/tfjs');
    const mobilenet = await import('@tensorflow-models/mobilenet');

    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);

    await new Promise((res) => { img.onload = res; });

    const model = await mobilenet.load();
    const predictions = await model.classify(img);

    // predictions: [{className, probability}]
    return predictions.map(p => ({ label: p.className, probability: p.probability }));
  } catch (err) {
    console.warn('TensorFlow classification not available or failed', err);
    throw new Error('Image classification unavailable');
  }
}

// Lightweight text parser to understand simple commands
// Returns {intent: 'add'|'suggest'|'identify'|'unknown', item: string|null}
export function parseTextInput(text) {
  if (!text) return { intent: 'unknown', item: null };
  const t = text.toLowerCase().trim();

  // add commands
  const addMatch = t.match(/(?:add|put|include|please add)\s+(?:the\s+)?([a-z0-9\s]+)/i);
  if (addMatch) {
    return { intent: 'add', item: normalizeName(addMatch[1]) };
  }

  // what else / suggestions
  if (t.includes('what else') || t.includes('suggest') || t.includes('what do i need') || t.includes('what should i')) {
    // try to extract subject e.g., 'for a smoothie' or 'to go with bread'
    const forMatch = t.match(/for\s+a\s+([a-z\s]+)/i) || t.match(/for\s+([a-z\s]+)/i);
    const toMatch = t.match(/with\s+([a-z\s]+)/i);
    const subject = forMatch ? normalizeName(forMatch[1]) : (toMatch ? normalizeName(toMatch[1]) : null);
    return { intent: 'suggest', item: subject };
  }

  // short input likely an identification or add shorthand
  if (t.split(' ').length <= 3) {
    return { intent: 'identify', item: normalizeName(t) };
  }

  return { intent: 'unknown', item: normalizeName(t) };
}

// Suggest related items for one or more base items.
// purchaseHistory is optional array of product names to prioritize
export function suggestRelatedItems(baseItems = [], purchaseHistory = []) {
  const suggestions = new Map();

  const normalizedHistory = (purchaseHistory || []).map(normalizeName);

  baseItems.forEach(raw => {
    const key = normalizeName(raw);
    // try direct mapping
    const mapped = PAIRS[key] || PAIRS[key.replace(/s$/,'')];
    if (mapped && mapped.length) {
      mapped.forEach(s => {
        const n = normalizeName(s);
        suggestions.set(n, (suggestions.get(n) || 0) + 10);
      });
    }

    // try category-level fallback
    if (!mapped) {
      // e.g., if base is 'apple', map to fruits
      if (['apple','banana','orange','grapes','strawberries'].includes(key)) {
        (PAIRS['fruits'] || []).forEach(s => suggestions.set(normalizeName(s), (suggestions.get(normalizeName(s)) || 0) + 5));
      }
    }
  });

  // boost items that appear in purchaseHistory
  normalizedHistory.forEach(h => {
    if (suggestions.has(h)) suggestions.set(h, suggestions.get(h) + 15);
  });

  // sort by score
  const out = Array.from(suggestions.entries())
    .sort((a,b) => b[1] - a[1])
    .map(([name]) => name);

  return out;
}

export default {
  normalizeName,
  classifyImage,
  parseTextInput,
  suggestRelatedItems,
};
