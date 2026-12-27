import { toMinutes } from './time.js';
import { activeServices, isCancelled, isJettyClosed } from './calendar.js';

export function legFare(fares, routeId, stopsTravelled, departHHMM) {
  const routeFare = fares.routes[routeId];
  if (!routeFare) return 0;
  const base = routeFare.type === 'by_stops'
    ? routeFare.adult[stopsTravelled - 1]
    : routeFare.adult;
  return base + (toMinutes(departHHMM) >= 22 * 60 ? fares.night_surcharge.adult : 0);
}

export function planJourney(data, query) {
  const { network, alerts, fares } = data;
  const { from, to, date, time } = query || {};

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  let validDate = false;
  if (dateMatch) {
    const [, ys, ms, ds] = dateMatch;
    const year = Number(ys), month = Number(ms), day = Number(ds);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    validDate = parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
  }
  if (!validDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) {
    return { found: false, reason: 'bad-query' };
  }

  const jettyMap = new Map((network.jetties || []).map(jetty => [jetty.code, jetty]));
  if (!from || !to || !jettyMap.has(from) || !jettyMap.has(to)) {
    return { found: false, reason: 'unknown-jetty' };
  }
  if (from === to) return { found: false, reason: 'same-jetty' };
  if (date < network.valid_from || date > network.valid_to) {
    return { found: false, reason: 'outside-timetable' };
  }
  if (isJettyClosed(alerts, from, date) || isJettyClosed(alerts, to, date)) {
    return { found: false, reason: 'jetty-closed' };
  }

  const active = activeServices(network, date);
  const trips = (network.trips || []).filter(trip =>
    active.has(trip.service) && !isCancelled(alerts, trip.id, date)
  );

  const canBoard = trips.some(trip =>
    trip.stops.some(stop => stop.jetty === from && stop.dep !== null)
  );
  if (!canBoard) return { found: false, reason: 'no-service' };

  let best = null;
  const queryMinutes = toMinutes(time);

  function consider(legs) {
    const candidate = {
      found: true,
      depart: legs[0].depart,
      arrive: legs[legs.length - 1].arrive,
      changes: legs.length - 1,
      fare: legs.reduce((sum, leg) => sum + leg.fare, 0),
      legs: legs.map(({ fare: _fare, ...leg }) => leg)
    };

    if (!best) {
      best = candidate;
      return;
    }
    const arrival = toMinutes(candidate.arrive);
    const bestArrival = toMinutes(best.arrive);
    if (arrival !== bestArrival) {
      if (arrival < bestArrival) best = candidate;
      return;
    }
    if (candidate.changes !== best.changes) {
      if (candidate.changes < best.changes) best = candidate;
      return;
    }
    const departure = toMinutes(candidate.depart);
    const bestDeparture = toMinutes(best.depart);
    if (departure !== bestDeparture) {
      if (departure > bestDeparture) best = candidate;
      return;
    }
    const candidateIds = candidate.legs.map(leg => leg.trip).join('+');
    const bestIds = best.legs.map(leg => leg.trip).join('+');
    if (candidateIds < bestIds) best = candidate;
  }

  function search(currentJetty, earliestDeparture, legs, visited) {
    if (legs.length >= 3) return;

    for (const trip of trips) {
      const boardIndex = trip.stops.findIndex(stop =>
        stop.jetty === currentJetty && stop.dep !== null
      );
      if (boardIndex < 0) continue;
      const boardTime = trip.stops[boardIndex].dep;
      if (toMinutes(boardTime) < earliestDeparture) continue;
      if (isJettyClosed(alerts, currentJetty, date)) continue;

      for (let alightIndex = boardIndex + 1; alightIndex < trip.stops.length; alightIndex++) {
        const stop = trip.stops[alightIndex];
        if (stop.arr === null || visited.has(stop.jetty)) continue;
        if (isJettyClosed(alerts, stop.jetty, date)) continue;

        const leg = {
          trip: trip.id,
          route: trip.route,
          from: currentJetty,
          to: stop.jetty,
          depart: boardTime,
          arrive: stop.arr,
          fare: legFare(fares, trip.route, alightIndex - boardIndex, boardTime)
        };
        const nextLegs = [...legs, leg];

        if (stop.jetty === to) {
          consider(nextLegs);
        } else if (nextLegs.length < 3) {
          const changeMinutes = jettyMap.get(stop.jetty)?.min_change_min ?? 5;
          search(
            stop.jetty,
            toMinutes(stop.arr) + changeMinutes,
            nextLegs,
            new Set([...visited, stop.jetty])
          );
        }
      }
    }
  }

  search(from, queryMinutes, [], new Set([from]));
  return best || { found: false, reason: 'no-more-today' };
}
