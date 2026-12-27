export function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function displayTime(hhmm) {
  const minutes = toMinutes(hhmm);
  return minutes >= 1440
    ? `${fromMinutes(minutes - 1440)} (next day)`
    : fromMinutes(minutes);
}

export function minutesBetween(a, b) {
  return toMinutes(b) - toMinutes(a);
}
