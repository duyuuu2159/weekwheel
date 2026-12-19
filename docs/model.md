# How Weekwheel represents time

## UTC first, local second

A day number is the UTC calendar day count since 1970-01-01. It names a date, not a local midnight. A start is an integer number of UTC minutes since the epoch. A projected civil minute is `{day, clock, offset}`, where `clock` is in 0–1439 and `offset = day * 1440 + clock - instant`.

To find every valid start on one host date, scan a UTC interval that extends 15 hours before and after the nominal day. For each minute use an explicit Gregorian `Intl.DateTimeFormat` with Latin digits, a named zone and a 24-hour cycle. Keep minutes whose **projected** host date matches the requested day. Offer a start if the local minute is divisible by 15. This never asks a parser to guess which wall-clock occurrence the user meant.

The resulting chart can be 23, 24, 25 or a fractional number of hours long. The two 01:30s of a fold have different UTC instants. A skipped day has no starts, so export is disabled. A rare discontinuous date can have separated UTC segments; the display concatenates only retained minutes. The highlight clips to those minutes, and scoring always follows **elapsed UTC minutes**, including gaps in that display.

## Availability and scoring

Each person supplies a weekday mask and an interval `[from, to)` in local minutes. Monday is bit 0; Sunday is bit 6. A closing time of 00:00 is normalized to 24:00 when the start is not midnight. Equal input endpoints are invalid. For an overnight interval, the early-morning continuation belongs to the previous opening day. A 24-hour interval is explicitly `[0,1440)`.

For each zone we project every UTC minute needed from the first chart instant through the final possible meeting end. People sharing a zone reuse the projection, not the schedule. Prefix sums store:

- minutes outside work;
- weighted penalty: zero while working; otherwise two plus one for a disabled weekday and three for local clock before 07:00 or at/after 22:00;
- twice the absolute distance between the midpoint of each **working minute** and the midpoint of its shift. Overnight minutes are unwrapped across midnight.

A duration is always elapsed minutes. For each start, an interval sum is the prefix at the exclusive end minus the prefix at the start. A perfect fit has zero total penalty. Fairness sorts by `(max penalty, sum of penalties, shift distance, UTC start)`. Lowest total swaps the first two keys. Chronological order ignores scores. Changing the sort doesn't silently move an existing selection. The score dialog can explicitly jump to either top pick. The seven-day comparison always uses fairness.

This policy does not infer a participant's preferences, cumulative burden, holidays or existing bookings. It is an explainable starting point. The "person-min" label is a raw sum of outside minutes, not the weighted score.

## File formats

The UTF-8 plan is deliberately small: see [a complete example](../examples/second-0130.json). Exact fields are `format` (`weekwheel/1`), `date` (host ISO calendar date), `duration`, `title`, `selected` (UTC minute or null for automatic choice) and `people` (1–8 rows with `name`, `zone`, `days`, `from` and `to`). The UI caps files at 64 KiB. Unsupported dates, zones, extra fields, invalid shift boundaries and selections not on a real host quarter hour are rejected. No raw HTML is interpreted from a file.

An event is a single VCALENDAR containing one VEVENT. Both boundaries and the creation stamp are UTC; local equivalents and offsets are text in DESCRIPTION. Text commas, semicolons, backslashes and newlines are escaped. Physical lines end with CRLF and contain no more than 75 UTF-8 octets including the continuation space. The exporter folds on Unicode code-point boundaries. No recipients, credentials or calendar-service calls are involved.
