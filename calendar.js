export function weekdayIndex(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

function alertList(alerts) {
  return Array.isArray(alerts) ? alerts : (alerts?.alerts || []);
}

export function activeServices(network, dateStr) {
  const weekday = weekdayIndex(dateStr);
  const active = new Set(
    (network.services || [])
      .filter(service => service.days?.[weekday] === 1)
      .map(service => service.id)
  );

  const exceptions = network.service_exceptions || [];
  const exception = Array.isArray(exceptions)
    ? exceptions.find(item => item.date === dateStr)
    : exceptions[dateStr];

  if (exception) {
    for (const id of exception.remove || []) active.delete(id);
    for (const id of exception.add || []) active.add(id);
  }
  return active;
}

export function isCancelled(alerts, tripId, dateStr) {
  return alertList(alerts).some(alert =>
    alert.type === 'cancellation' &&
    (
      (Array.isArray(alert.dates) && alert.dates.includes(dateStr)) ||
      alert.date === dateStr ||
      (alert.from && alert.to && alert.from <= dateStr && dateStr <= alert.to)
    ) &&
    (alert.trip_ids || alert.trips || alert.cancelled_trips || [alert.trip])
      .includes(tripId)
  );
}

export function isJettyClosed(alerts, jettyCode, dateStr) {
  return alertList(alerts).some(alert =>
    alert.type === 'jetty_closed' &&
    (alert.jetty === jettyCode || alert.jetty_code === jettyCode || alert.code === jettyCode) &&
    (alert.from || alert.start || alert.date) <= dateStr &&
    dateStr <= (alert.to || alert.end || alert.date)
  );
}
