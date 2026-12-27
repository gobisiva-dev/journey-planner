export function readQuery(search) {
  const params = new URLSearchParams(search || '');
  const keys = ['from', 'to', 'date', 'time'];
  if (!keys.some(key => params.has(key))) return null;
  return Object.fromEntries(keys.map(key => [key, params.get(key) || '']));
}

export function toSearch(query) {
  const value = key => encodeURIComponent(query?.[key] || '').replace(/%3A/gi, ':');
  return `?from=${value('from')}&to=${value('to')}&date=${value('date')}&time=${value('time')}`;
}
