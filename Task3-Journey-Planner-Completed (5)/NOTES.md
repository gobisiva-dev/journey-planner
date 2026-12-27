# Task 3: Journey Planner — Notes

## Bugs found and fixes

- `time.js`: the planner must compare service-day times such as `24:10` as minutes after midnight, not wrap them to `00:10`. The helpers now keep hours beyond 24, pad displayed values, and show passenger-facing next-day times with `displayTime()`.
- `calendar.js`: cancellation alerts store their affected service dates in a `dates` array. The starter check did not read that field, so cancelled trips could still be planned. `isCancelled()` now checks `dates` as well as supported single-date/range formats. Weekdays are calculated from UTC date parts so the computer's local timezone cannot change the service day.
- `url-state.js`: the query helpers were unfinished. They now read the four search values and write them in the required order, keeping the time colon readable in the address bar.
- `planner.js`: the planner now checks the query and timetable rules, filters services and cancellations, searches direct and connecting trips (up to two changes), applies transfer times and fares, and chooses the best result using the required tie-break rules.
- `main.js`: the page now renders passenger-friendly results, supports shared links and browser Back/Forward, swaps jetties, copies the link, and shows a retry message if data cannot load.

## How the planner works (6 sentences)

The planner first validates the date, time and selected jetties, then checks whether the date is inside the published timetable. It calculates the active service patterns for that weekday and applies any special-date changes and trip cancellations. It searches each running trip for a boarding stop at or after the requested time and considers every later stop where the passenger can get off. For a connection, it adds the jetty's minimum change time and searches again, without revisiting a jetty and without using more than three boats. It calculates each leg's fare from the route fare table and adds the night surcharge when required. Finally, it selects the journey with the earliest arrival, then fewer changes, then the later departure, and finally the alphabetically smaller joined trip IDs.

## Three hand-worked examples

1. **Direct boat:** BHG to PPT on 12 January 2027, after 07:05. The R1 trip leaves at 07:30 and arrives at 07:45, with no change and a fare of ₹10.
2. **One change:** PPT to MJT on 12 January 2027, after 06:45. The plan takes R1 from PPT to BHG, then changes at BHG (allowing 8 minutes between piers) to R2 for MJT.
3. **Two changes:** SSC to LHP on 12 January 2027, after 07:00. The plan uses R2 from SSC to BHG, R1 from BHG to PPT, and R3 from PPT to LHP; it arrives at 10:32 with two changes and costs ₹47.

## Next improvement

I would add a clearer map of the jetties and a printable journey summary for passengers.
