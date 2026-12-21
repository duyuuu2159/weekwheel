/* Pure calendar, availability and exchange logic. No DOM or default time zone. */
(function(root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Weekwheel = api;
})(globalThis, function() {
  "use strict";
  const MIN = "2000-01-01", MAX = "2099-12-31", MINUTE = 60_000, DAY = 1440;
  const LIMIT = 8, STEP = 15, MAX_LENGTH = 240, FORMAT = "weekwheel/1";
  const pad = n => String(n).padStart(2, "0");
  const iso = day => new Date(day * DAY * MINUTE).toISOString().slice(0, 10);
  const weekday = day => ((day + 3) % 7 + 7) % 7; // Monday = 0
  const hm = n => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
  const utc = n => "UTC" + (n < 0 ? "-" : "+") + hm(Math.abs(n));
  const fmtCache = new Map();

  function fail(code) {
    const error = new RangeError(code);
    error.code = code;
    throw error;
  }
  function valid(n, min, max) {
    return Number.isSafeInteger(n) && n >= min && n <= max;
  }
  function dayOf(date) {
    if (typeof date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(date) || date < MIN || date > MAX) fail("date");
    const n = Date.parse(date + "T00:00:00Z") / (MINUTE * DAY);
    if (!Number.isInteger(n) || iso(n) !== date) fail("date");
    return n;
  }
  function parseTime(text, allowEnd = false) {
    if (allowEnd && text === "24:00") return DAY;
    if (typeof text !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text)) fail("time");
    return Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
  }
  function assertText(value, count, empty, code) {
    if (typeof value !== "string" || value.length > count * 2 || (!empty && !value.trim())
      || [...value].length > count || /[\u0000-\u001f\u007f-\u009f\u2028\u2029\ud800-\udfff]/u.test(value)) fail(code);
    return value.trim();
  }
  function obj(value, keys) {
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        Object.keys(value).some(k => !keys.includes(k)) ||
        keys.some(k => !Object.hasOwn(value, k))) fail("format");
  }
  function formatter(zone) {
    if (typeof zone !== "string" || zone.length > 80 ||
        !/^[A-Za-z][A-Za-z0-9+._-]*(?:\/[A-Za-z0-9+._-]+)*$/.test(zone)) fail("zone");
    if (!fmtCache.has(zone)) {
      let fmt;
      try {
        fmt = new Intl.DateTimeFormat("en-GB-u-ca-gregory-nu-latn", {
          timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", hourCycle: "h23"
        });
      } catch { fail("zone"); }
      if (fmtCache.size >= 64) fmtCache.delete(fmtCache.keys().next().value);
      fmtCache.set(zone, fmt);
    }
    return fmtCache.get(zone);
  }
  function canonical(zone) {
    return formatter(zone).resolvedOptions().timeZone;
  }
  function project(fmt, minute) {
    let y, m, d, h, i;
    for (const {type, value} of fmt.formatToParts(minute * MINUTE)) {
      switch (type) {
        case "year": y = Number(value); break;
        case "month": m = Number(value); break;
        case "day": d = Number(value); break;
        case "hour": h = Number(value); break;
        case "minute": i = Number(value); break;
      }
    }
    const day = Date.UTC(y, m - 1, d) / (MINUTE * DAY);
    const clock = (h % 24) * 60 + i;
    return {day, clock, offset: day * DAY + clock - minute};
  }
  function local(zone, minute) {
    if (!Number.isSafeInteger(minute) || Math.abs(minute) > 1e9) fail("minute");
    return project(formatter(zone), minute);
  }
  function person(raw) {
    obj(raw, ["name", "zone", "from", "to", "days"]);
    const name = assertText(raw.name, 32, true, "name");
    const {zone, from, to, days} = raw;
    canonical(zone);
    if (!valid(days, 1, 127)) fail("days");
    if (!valid(from, 0, DAY - 1) || !valid(to, 0, DAY) || from === to) fail("time");
    return {name, zone, from, to: to || DAY, days};
  }
  function validate(raw) {
    obj(raw, ["format", "date", "duration", "people", "title", "selected"]);
    if (raw.format !== FORMAT) fail("format");
    dayOf(raw.date);
    if (!valid(raw.duration, STEP, MAX_LENGTH) || raw.duration % STEP) fail("duration");
    if (!Array.isArray(raw.people) || !valid(raw.people.length, 1, LIMIT)) fail("count");
    const people = Array.from(raw.people, person);
    const title = assertText(raw.title, 100, true, "title");
    const selected = raw.selected;
    if (selected !== null) {
      const base = dayOf(raw.date) * DAY;
      if (!valid(selected, base - DAY, base + 2 * DAY)) fail("selection");
      const l = local(people[0].zone, selected);
      if (l.day !== dayOf(raw.date) || l.clock % STEP !== 0) fail("selection");
    }
    return {format: FORMAT, date: raw.date, duration: raw.duration, people, title, selected};
  }
  function parse(text) {
    if (typeof text !== "string" || text.length > 65_536) fail("size");
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { fail("format"); }
    return validate(data);
  }
  function initial(date) {
    return validate({
      format: FORMAT, date, duration: 45, title: "", selected: null,
      people: ["Asia/Shanghai", "Asia/Kolkata", "Europe/London"].map(zone =>
        ({zone, name: "", from: 540, to: 1080, days: 31}))
    });
  }

  // Return codes for the timeline. An overnight shift belongs to the day it opens.
  const OFF = 0, REST = 1, WORK = 2;
  function state(p, day, clock) {
    const prev = p.from > p.to && clock < p.to;
    const enabled = p.days & (1 << weekday(day - Number(prev)));
    const inside = p.from < p.to
      ? clock >= p.from && clock < p.to
      : clock >= p.from || clock < p.to;
    return enabled && inside ? WORK : enabled ? OFF : REST;
  }
  function burden(kind, clock) {
    if (kind === WORK) return 0;
    return 2 + (kind === REST ? 1 : 0) + (clock < 420 || clock >= 1320 ? 3 : 0);
  }
  // Twice the distance from the shift midpoint, counted only during work.
  function edge(p, clock) {
    if (p.to > p.from) return Math.abs(2 * clock + 1 - p.from - p.to);
    return Math.abs(2 * (clock < p.to ? clock + DAY : clock) + 1 - p.from - p.to - DAY);
  }

  // Map absolute UTC minute -> civil time. Never parse a wall clock as an instant.
  // The padding deliberately exceeds the largest modern IANA offset.
  function scan(date, zone) {
    const day = dayOf(date), fmt = formatter(zone);
    const start = day * DAY - 900, end = (day + 1) * DAY + 900;
    const ticks = [], slots = [], locals = new Map();
    for (let minute = start; minute < end; minute++) {
      const l = project(fmt, minute);
      if (l.day !== day) continue;
      locals.set(minute, l);
      if (l.clock % STEP === 0) slots.push({at: minute, position: ticks.length});
      ticks.push(minute);
    }
    return {day, ticks, slots, locals};
  }
  function scanZone(zone, start, end, mapped) {
    const fmt = formatter(zone), times = [];
    for (let m = start; m <= end; m++) times.push(mapped?.get(m) || project(fmt, m));
    return times;
  }
  function row(p, times, ticks, start) {
    const weight = [0], outside = [0], edges = [0], kinds = [];
    for (let i = 0; i < times.length; i++) {
      const {day, clock} = times[i], kind = state(p, day, clock);
      kinds.push(kind);
      weight.push(weight[i] + burden(kind, clock));
      outside.push(outside[i] + Number(kind !== WORK));
      edges.push(edges[i] + (kind === WORK ? edge(p, clock) : 0));
    }
    const bands = [], shifts = [], dates = [];
    for (const [pos, at] of ticks.entries()) {
      const i = at - start, before = bands.at(-1);
      if (before && before.kind === kinds[i]) before.length++;
      else bands.push({kind: kinds[i], position: pos, length: 1});
      if (pos > 0) {
        const prev = times[ticks[pos - 1] - start];
        if (times[i].offset !== prev.offset) shifts.push({position: pos, change: times[i].offset - prev.offset});
        if (times[i].day !== prev.day) dates.push(pos);
      }
    }
    return {person: p, times, bands, shifts, dates, weight, outside, edges};
  }
  function compare(mode = "fair") {
    if (!["fair", "total", "early"].includes(mode)) fail("sort");
    return (a, b) => {
      const byTime = a.at - b.at;
      if (mode === "early") return byTime;
      const worst = a.worst - b.worst, sum = a.sum - b.sum;
      return (mode === "fair" ? worst || sum : sum || worst)
        || a.edge - b.edge || byTime;
    };
  }
  function rank(slots, mode = "fair") {
    return slots.slice().sort(compare(mode));
  }
  function plan(raw) {
    const config = validate(raw);
    const {people, duration, date, selected} = config;
    const host = people[0].zone;
    const {day, ticks, slots, locals} = scan(date, host);
    const length = ticks.length;
    if (!slots.length) return {config, day, ticks, slots, length, rows: [], full: 0, chosen: null, best: null};
    const start = ticks[0], end = ticks.at(-1) + duration;
    const byZone = new Map();
    const rows = people.map(p => {
      if (!byZone.has(p.zone)) byZone.set(p.zone, scanZone(p.zone, start, end, p.zone === host ? locals : null));
      return row(p, byZone.get(p.zone), ticks, start);
    });
    let full = 0;
    for (const slot of slots) {
      const from = slot.at - start, to = from + duration;
      const costs = rows.map(r => r.weight[to] - r.weight[from]);
      slot.costs = costs;
      slot.outside = rows.map(r => r.outside[to] - r.outside[from]);
      slot.worst = Math.max(...costs);
      slot.sum = costs.reduce((a, b) => a + b, 0);
      slot.edge = rows.reduce((v, r) => v + r.edges[to] - r.edges[from], 0);
      slot.inside = slot.outside.filter(n => !n).length;
      if (!slot.sum) full++;
    }
    const best = rank(slots)[0];
    const chosen = selected === null ? best : slots.find(s => s.at === selected);
    if (!chosen) fail("selection");
    return {config, day, ticks, slots, start, length, rows, full, best, chosen};
  }
  function ranges(atlas, at = atlas.chosen?.at) {
    if (!atlas.slots.some(s => s.at === at)) fail("selection");
    return atlas.rows.map(r => {
      const a = at - atlas.start, b = a + atlas.config.duration;
      return {start: r.times[a], end: r.times[b], outside: r.outside[b] - r.outside[a]};
    });
  }

  // Explain a single suggestion without hiding the individual trade-offs.
  function explain(atlas, at = atlas.chosen?.at) {
    const spans = ranges(atlas, at);
    return atlas.rows.map((r, i) => {
      let rest = 0, night = 0;
      const a = at - atlas.start;
      for (let j = a; j < a + atlas.config.duration; j++) {
        const {day, clock} = r.times[j];
        const kind = state(r.person, day, clock);
        if (kind === WORK) continue;
        if (kind === REST) rest++;
        if (clock < 420 || clock >= 1320) night++;
      }
      const outside = spans[i].outside;
      return {...spans[i], rest, night, score: 2 * outside + rest + 3 * night};
    });
  }

  // Calendar exports use UTC instants. A local start of 01:30 need not be unique.
  function icsText(s) {
    return s.replaceAll("\\", "\\\\").replace(/\r\n|\r|\n/g, "\\n")
      .replaceAll(",", "\\,").replaceAll(";", "\\;");
  }
  const encoder = new TextEncoder();
  function fold(s) {
    let out = "", count = 0;
    for (const ch of s) {
      const n = encoder.encode(ch).length;
      if (count + n > 75) { out += "\r\n "; count = 1; }
      out += ch;
      count += n;
    }
    return out;
  }
  function stamp(ms) {
    return new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
  }
  function lines(atlas, at, names) {
    if (!Array.isArray(names) || names.length !== atlas.rows.length) fail("name");
    return ranges(atlas, at).map(({start, end}, i) => {
      const name = assertText(names[i], 80, false, "name");
      const zone = atlas.rows[i].person.zone;
      const dst = end.offset !== start.offset;
      const next = end.day !== start.day;
      return name + " (" + zone + ")  " + iso(start.day) + " " + hm(start.clock)
        + (dst ? " " + utc(start.offset) : "") + " → "
        + (next ? iso(end.day) + " " : "") + hm(end.clock) + " " + utc(end.offset);
    });
  }
  // A copy-ready summary that keeps the local wall times and the transparent
  // burden score together. It is deliberately plain text for chat and notes.
  function summaryText(atlas, at = atlas.chosen?.at, names, language = "en") {
    const title = assertText(atlas.config.title || "Weekwheel", 100, false, "title");
    const detail = lines(atlas, at, names);
    const scores = explain(atlas, at);
    const zh = language === "zh";
    const end = at + atlas.config.duration;
    const startDay = Math.floor(at / DAY), endDay = Math.floor(end / DAY);
    const utcWindow = iso(startDay) + " " + hm(at - startDay * DAY) + " → "
      + iso(endDay) + " " + hm(end - endDay * DAY);
    const outsidePeople = scores.filter(item => item.outside > 0).length;
    const outsideMinutes = scores.reduce((sum, item) => sum + item.outside, 0);
    const status = zh
      ? (outsideMinutes
        ? `状态：${outsidePeople} 人有班外时间（共 ${outsideMinutes} 分钟）。`
        : "状态：全员在工作时间内。")
      : (outsideMinutes
        ? `Status: ${outsidePeople} participant${outsidePeople === 1 ? "" : "s"} ${outsidePeople === 1 ? "has" : "have"} out-of-hours time (${outsideMinutes} minutes total).`
        : "Status: everyone is within working hours.");
    const scoring = zh
      ? "评分规则：非工作时间每分钟 2 分；休息日额外 +1 分，22:00–次日 07:00 夜间额外 +3 分；已排定工作时间不计夜间罚分。"
      : "Scoring: 2 points per non-work minute; +1 on rest days and +3 at night (22:00–07:00). Scheduled night work is exempt.";
    return [title + " · UTC " + utcWindow + " · " + atlas.config.duration + (zh ? " 分钟" : " min"),
      ...detail.map((line, i) => line + " · " + scores[i].score + (zh ? " 分" : " points")), status, scoring].join("\n");
  }
  function calendar(atlas, at, {title, names, uid, now = Date.now()}) {
    const summary = assertText(title, 100, false, "title");
    if (typeof uid !== "string" || !/^[A-Za-z0-9._@-]{1,180}$/.test(uid)) fail("uid");
    if (!valid(now, 0, 253402300799999)) fail("timestamp");
    const description = lines(atlas, at, names).join("\n");
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Weekwheel//Offline planner 1.0//EN",
      "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + stamp(now),
      "DTSTART:" + stamp(at * MINUTE), "DTEND:" + stamp((at + atlas.config.duration) * MINUTE),
      "SUMMARY:" + icsText(summary), "DESCRIPTION:" + icsText(description),
      "END:VEVENT", "END:VCALENDAR"
    ].map(fold).join("\r\n") + "\r\n";
  }
  return Object.freeze({
    MIN, MAX, DAY, STEP, LIMIT, MAX_LENGTH, FORMAT, OFF, REST, WORK,
    pad, iso, weekday, hm, utc, dayOf, parseTime, local, canonical, person, validate, parse, initial,
    state, burden, plan, ranges, rank, explain, lines, summaryText, calendar, icsText, fold
  });
});
