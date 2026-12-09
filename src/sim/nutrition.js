// The menu (3 meals, each meeting the question's 500 kcal / 30 g protein / 10 g fibre / 10 g fat)
// and the bite -> totals logic. State is immutable. Values per ingredient are approximate, from
// typical nutrition tables; check them before quoting.
const item = (id, name, kcal, protein, fibre, fat, bites, extra = {}) => ({ id, name, kcal, protein, fibre, fat, bites, ...extra });

export const MEALS = {
  tawook: {
    name: 'Shish Tawook Bowl', tags: ['Halal'],
    sectors: ['chicken', 'chickpeas', 'salad'], base: 'rice',   // bowl sectors (Blender 95-205, 215-325, 335-85 deg) and the bed under them
    items: [
      item('chicken', 'Chicken, 60 g', 99, 18.6, 0, 2.2, 10),
      item('rice', 'Brown rice, 200 g', 224, 4.6, 3.6, 1.8, 20),
      item('chickpeas', 'Chickpeas, 80 g', 131, 7.1, 6.1, 2.1, 8),
      item('salad', 'Salad, 80 g', 15, 0.7, 1.0, 0.1, 8),
      // the oil is the salad dressing: eaten with the salad, in the same proportion
      item('oil', 'Olive oil, 4 g', 36, 0, 0, 4.0, 0, { with: 'salad' }),
    ],
  },
  dal: {
    name: 'Lentil Dal Bowl', tags: ['Vegetarian', 'Halal'],
    sectors: ['lentils', 'yoghurt', 'greens'], base: 'rice',
    items: [
      item('lentils', 'Red lentil dal, 130 g', 151, 11.7, 10.3, 0.5, 12),
      item('rice', 'Basmati rice, 130 g', 169, 3.5, 0.5, 0.4, 14),
      item('yoghurt', 'Greek yoghurt, 150 g', 110, 15.0, 0, 2.9, 8),
      item('greens', 'Spinach and tomato, 60 g', 14, 1.7, 1.3, 0.2, 6),
      item('oil', 'Olive oil, 7 g', 62, 0, 0, 7.0, 0, { with: 'lentils' }),   // cooked into the dal
    ],
  },
  pasta: {
    name: 'Turkey Pasta Bake', tags: ['Halal'],
    sectors: ['turkey', 'sauce', 'parmesan'], base: 'pasta',
    items: [
      item('pasta', 'Wholewheat penne, 210 g cooked', 260, 11.2, 8.4, 1.1, 18),
      item('turkey', 'Lean turkey mince, 70 g', 119, 18.9, 0, 4.9, 10),
      item('sauce', 'Tomato and vegetable sauce, 150 g', 60, 2.0, 3.0, 0.4, 8),
      item('parmesan', 'Parmesan, 10 g', 39, 3.6, 0, 2.6, 4),
      item('oil', 'Olive oil, 3 g', 27, 0, 0, 3.0, 0, { with: 'sauce' }),
    ],
  },
};
export const MEAL = MEALS.tawook.items;   // the default meal (kept for older callers)

const itemsOf = state => MEALS[state.meal].items;
const find = (state, id) => itemsOf(state).find(m => m.id === id);

export const newMeal = (meal = 'tawook') => ({ meal, eaten: Object.fromEntries(MEALS[meal].items.map(m => [m.id, 0])), first: null, last: null });

export function bite(state, id, t) {
  const m = find(state, id);
  if (!m || !m.bites || state.eaten[id] >= m.bites) return state;
  return { ...state, eaten: { ...state.eaten, [id]: state.eaten[id] + 1 }, first: state.first ?? t, last: t };
}

export const fraction = (state, id) => { const m = find(state, id); return m.with ? fraction(state, m.with) : state.eaten[id] / m.bites; };

export function totals(state) {
  const out = { kcal: 0, protein: 0, fibre: 0, fat: 0 };
  for (const m of itemsOf(state)) { const f = fraction(state, m.id); for (const k in out) out[k] += m[k] * f; }
  return out;
}

export const mealTotals = id => itemsOf({ meal: id }).reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, fibre: a.fibre + m.fibre, fat: a.fat + m.fat }), { kcal: 0, protein: 0, fibre: 0, fat: 0 });

export const eatingMinutes = s => (s.first == null ? 0 : s.last - s.first);
