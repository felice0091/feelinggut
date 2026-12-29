// Numeri all'italiana: virgola decimale
export const dec = (x, d = 1) => (x === null || x === undefined || Number.isNaN(x) ? '–' : x.toFixed(d).replace('.', ','));
