import { planJourney } from './planner.js';
import { readQuery, toSearch } from './url-state.js';
import { displayTime, toMinutes } from './time.js';
import { isCancelled, isJettyClosed } from './calendar.js';

const form = document.querySelector('#search');
const results = document.querySelector('#results');
const swapButton = document.querySelector('#swap');
let data = null;

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

async function loadData() {
  const names = ['network', 'alerts', 'fares'];
  const values = await Promise.all(names.map(async name => {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(`Could not load ${name}`);
    return response.json();
  }));
  return { network: values[0], alerts: values[1], fares: values[2] };
}

function showLoadError() {
  results.replaceChildren();
  const heading = el('h2', '', 'The timetable could not be loaded. Please try again.');
  heading.tabIndex = -1;
  results.append(heading);
  const retry = el('button', 'primary', 'Try again');
  retry.type = 'button';
  retry.addEventListener('click', initialise);
  results.append(retry);
  heading.focus();
}

function fillJetties(network) {
  for (const select of [form.elements.from, form.elements.to]) {
    const placeholder = select.options[0];
    select.replaceChildren(placeholder);
    for (const jetty of network.jetties) {
      const option = document.createElement('option');
      option.value = jetty.code;
      option.textContent = jetty.name;
      select.append(option);
    }
  }
}

function currentQuery() {
  const fields = form.elements;
  return {
    from: fields.from.value,
    to: fields.to.value,
    date: fields.date.value,
    time: fields.time.value
  };
}

function setQuery(query) {
  for (const key of ['from', 'to', 'date', 'time']) {
    form.elements[key].value = query[key] || '';
  }
}

function showHeading(message) {
  const heading = el('h2', 'results-heading', message);
  heading.tabIndex = -1;
  results.append(heading);
  return heading;
}

function renderAlerts(date) {
  const alerts = Array.isArray(data.alerts) ? data.alerts : (data.alerts.alerts || []);
  const applicable = alerts.filter(alert => {
    if (alert.type === 'cancellation') return (alert.dates || []).includes(date) || alert.date === date;
    if (alert.type === 'jetty_closed') return alert.from <= date && date <= alert.to;
    if (alert.type === 'delay_warning') return (alert.dates || []).includes(date);
    if (alert.type === 'notice') return (!alert.from || alert.from <= date) && (!alert.to || date <= alert.to);
    return false;
  });
  if (!applicable.length) return;
  const section = el('section', 'alerts');
  section.append(el('h3', '', 'Service notices'));
  const list = el('ul');
  for (const alert of applicable) list.append(el('li', '', alert.text || 'Service information'));
  section.append(list);
  results.append(section);
}

function render(result, query) {
  results.replaceChildren();
  const jettyNames = Object.fromEntries(data.network.jetties.map(j => [j.code, j.name]));
  const routeNames = Object.fromEntries(data.network.routes.map(r => [r.id, r.name]));

  if (!result.found) {
    const messages = {
      'bad-query': 'Please choose a date and a time.',
      'unknown-jetty': 'Please choose both jetties from the list.',
      'same-jetty': 'From and To are the same jetty.',
      'outside-timetable': 'This timetable covers 1 January to 31 March 2027 only.',
      'jetty-closed': 'One of these jetties is closed on this date. See the alerts at the jetty.',
      'no-service': `No boats leave ${jettyNames[query.from] || query.from || 'this jetty'} on this date.`,
      'no-more-today': `No more boats after ${query.time || 'your chosen time'} on this date. Try an earlier time or the next day.`
    };
    const heading = showHeading(messages[result.reason] || 'No journey could be found.');
    renderAlerts(query.date);
    heading.focus();
    return;
  }

  const changeText = result.changes === 0 ? 'no change' : `${result.changes} ${result.changes === 1 ? 'change' : 'changes'}`;
  const summary = `Depart ${displayTime(result.depart)} · Arrive ${displayTime(result.arrive)} · ${changeText} · ₹${result.fare}`;
  const heading = showHeading(summary);
  const list = el('ol', 'legs');

  result.legs.forEach((leg, index) => {
    if (index > 0) {
      const previous = result.legs[index - 1];
      const wait = toMinutes(leg.depart) - toMinutes(previous.arrive);
      const change = el('p', 'change', `Change at ${jettyNames[previous.to]}: wait ${wait} min`);
      list.append(change);
    }
    const item = el('li', 'leg');
    const route = routeNames[leg.route] || leg.route;
    const routeTitle = el('h3', '', route);
    item.append(routeTitle);
    const departure = el('p');
    departure.append('Depart ');
    const depTime = el('time', '', displayTime(leg.depart));
    depTime.dateTime = leg.depart;
    departure.append(depTime, ` · ${jettyNames[leg.from]}`);
    const arrival = el('p');
    arrival.append('Arrive ');
    const arrTime = el('time', '', displayTime(leg.arrive));
    arrTime.dateTime = leg.arrive;
    arrival.append(arrTime, ` · ${jettyNames[leg.to]}`);
    item.append(departure, arrival);
    list.append(item);
  });
  results.append(list);
  renderAlerts(query.date);
  heading.focus();
}

function search(query, updateHistory = false) {
  if (updateHistory) {
    history.pushState({ query }, '', `${location.pathname}${toSearch(query)}${location.hash}`);
  }
  render(planJourney(data, query), query);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!data) return;
  const query = currentQuery();
  search(query, true);
});

swapButton.addEventListener('click', () => {
  const from = form.elements.from.value;
  form.elements.from.value = form.elements.to.value;
  form.elements.to.value = from;
});

window.addEventListener('popstate', event => {
  if (!data) return;
  const query = event.state?.query || readQuery(location.search);
  if (!query) {
    results.replaceChildren();
    return;
  }
  setQuery(query);
  render(planJourney(data, query), query);
});

const copyButton = document.querySelector('#copy-link');
if (copyButton) {
  copyButton.addEventListener('click', async () => {
    const link = location.href;
    const status = document.querySelector('#copy-status');
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Link copied';
    } catch {
      status.replaceChildren(el('p', '', 'Copy this link:'));
      const input = document.createElement('input');
      input.type = 'text';
      input.value = link;
      input.readOnly = true;
      input.className = 'copy-fallback';
      status.append(input);
      input.select();
    }
  });
}

async function initialise() {
  try {
    data = await loadData();
    fillJetties(data.network);
    const query = readQuery(location.search);
    if (query) {
      setQuery(query);
      if (query.from && query.to && query.date && query.time) {
        render(planJourney(data, query), query);
      }
    }
  } catch (error) {
    console.error(error);
    showLoadError();
  }
}

initialise();
