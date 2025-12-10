import { useEffect, useState } from 'react';
import { parseTextInput, classifyImage, suggestRelatedItems, normalizeName } from '../utils/aiGroceryUtils';

/**
 * AISmartWidget
 * Props:
 * - isOpen: boolean
 * - onClose: () => void
 * - onAddToList: (item: {productName, category, unitType, quantity}) => Promise<void>
 * - purchaseHistory: array of product names (optional)
 *
 * Notes: Image recognition requires installing `@tensorflow/tfjs` and `@tensorflow-models/mobilenet`.
 */
export default function AISmartWidget({ isOpen, onClose, onAddToList, purchaseHistory = [] }) {
  const [textInput, setTextInput] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [classResults, setClassResults] = useState([]);
  const [intent, setIntent] = useState(null);
  const [identifiedItem, setIdentifiedItem] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setTextInput('');
      setUploadedFile(null);
      setClassResults([]);
      setIntent(null);
      setIdentifiedItem(null);
      setSuggestions([]);
    }
  }, [isOpen]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file);
    setLoading(true);
    try {
      const preds = await classifyImage(file);
      setClassResults(preds);
      // use top label as identification
      if (preds && preds.length) {
        const top = preds[0].label.split(',')[0];
        const n = normalizeName(top);
        setIdentifiedItem(n);
        setIntent('identify');
        const s = suggestRelatedItems([n], purchaseHistory);
        setSuggestions(s.slice(0,6));
      }
    } catch (err) {
      // fallback: show filename and let user type
      setIdentifiedItem(null);
      setClassResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleTextSubmit = async (e) => {
    e?.preventDefault();
    if (!textInput) return;
    setLoading(true);
    try {
      const parsed = parseTextInput(textInput);
      setIntent(parsed.intent);
      if (parsed.item) {
        setIdentifiedItem(parsed.item);
        const s = suggestRelatedItems([parsed.item], purchaseHistory);
        setSuggestions(s.slice(0,6));
      } else if (parsed.intent === 'suggest') {
        // suggest generic items
        const s = suggestRelatedItems([], purchaseHistory);
        setSuggestions(s.slice(0,6));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = async (name, opts = {}) => {
    if (!name) return;
    const payload = {
      productName: name,
      category: opts.category || 'Other',
      unitType: opts.unitType || 'qty',
      quantity: opts.quantity || 1,
    };
    try {
      await onAddToList(payload);
    } catch (err) {
      console.error('Failed to add from AI widget', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center p-4 z-50" style={{ backdropFilter: 'blur(3px)' }}>
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">AI Grocery Assistant</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">✕</button>
        </div>

        <form onSubmit={handleTextSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Talk to the assistant</label>
            <div className="flex gap-2">
              <input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="e.g., Add tomatoes or What else for a smoothie?"
                className="flex-1 px-3 py-2 border rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg">Ask</button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Or upload an image</label>
            <input type="file" accept="image/*" onChange={handleFileChange} />
            {loading && <p className="text-sm text-gray-500 mt-2">Analyzing...</p>}
            {classResults && classResults.length > 0 && (
              <div className="mt-2">
                <p className="text-sm font-semibold">Recognition Results</p>
                <ul className="list-disc pl-6 text-sm text-gray-700">
                  {classResults.map((c, i) => (
                    <li key={i}>{c.label} — {(c.probability * 100).toFixed(1)}%</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <p className="text-sm text-gray-700">Identified: <span className="font-semibold">{identifiedItem || '—'}</span></p>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">Suggestions</p>
            {suggestions.length === 0 ? (
              <p className="text-sm text-gray-500">No suggestions yet. Ask or upload an item.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {suggestions.map(s => (
                  <div key={s} className="flex items-center justify-between p-2 border rounded">
                    <span className="truncate">{s}</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleAddItem(s)} className="px-2 py-1 bg-green-600 text-white rounded text-sm">Add</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-200 rounded">Close</button>
          </div>
        </form>
      </div>
    </div>
  );
}
