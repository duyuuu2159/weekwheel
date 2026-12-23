"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const E = require("../src/engine.js");
const monday = "2024-01-08";
const base = () => E.initial(monday);
const epoch = s => Date.parse(s + "Z") / 60_000;
const member = (zone = "UTC", extra = {}) =>
  ({zone, days: 31, name: "", from: 540, to: 1080, ...extra});
const atlas = (date, zone = "UTC", extra = {}) =>
  E.plan({...E.initial(date), people: [member(zone)], ...extra});
const err = (fn, code) => assert.throws(fn, e => e.code === code);

test("Gregorian dates use ISO calendar validation, not local parsing", () => {
  assert.equal(E.iso(E.dayOf("2000-02-29") + 1), "2000-03-01");
  assert.equal(E.weekday(E.dayOf(monday)), 0);
  assert.equal(E.weekday(E.dayOf(monday) - 1), 6);
  for (const d of ["2023-02-29", "2024-2-29", "2024-13-00", "1999-12-31", "2100-01-01", null])
    err(() => E.dayOf(d), "date");
});
test("civil hour parser distinguishes exclusive 24:00", () => {
  assert.equal(E.parseTime("02:30"), 150);
  assert.equal(E.parseTime("24:00", true), 1440);
  assert.equal(E.hm(1440), "24:00");
  for (const text of ["4:30", "24:00", "24:01", "14:60", "01:01Z", " 09:00"]) err(() => E.parseTime(text), "time");
});
test("offset formatting handles negative fractional and 45-minute zones", () => {
  assert.equal(E.utc(-210), "UTC-03:30");
  assert.equal(E.utc(345), "UTC+05:45");
  const at = epoch("2024-01-08T00:00:00");
  assert.equal(E.local("Asia/Kathmandu", at).offset, 345);
  assert.equal(E.local("America/St_Johns", at).offset, -210);
  assert.equal(E.local("Pacific/Chatham", at).offset, 825);
});
test("invalid zones are not interpreted as the device default", () => {
  for (const zone of [null, "nowhere", "", "+09:00", "../UTC", "UTC:42", undefined])
    err(() => E.canonical(zone), "zone");
});
test("profile validation rejects empty weekdays and ambiguous intervals", () => {
  for (const days of [0, -1, 128, "31", NaN]) err(() => E.person(member("UTC", {days})), "days");
  for (const [from, to] of [[0, 0], [60, 60], [-1, 40], [0, 1441], [1440, 30], [15.5, 60]])
    err(() => E.person(member("UTC", {from, to})), "time");
  assert.equal(E.person(member("UTC", {from: 120, to: 0})).to, 1440);
});
test("input is normalized to new objects without mutating originals", () => {
  const c = base(), text = JSON.stringify(c);
  const p = E.validate(c);
  p.people[1].name = "Changed";
  assert.equal(JSON.stringify(c), text);
  assert.deepEqual(E.parse("\uFEFF" + text), c);
});
test("JSON boundary rejects unknown fields, missing keys and invalid structure", () => {
  const c = base();
  for (const text of ["null", "1", "[]", "{}", "{", '{"__proto__":{}}',
    JSON.stringify({...c, venue: ""}), JSON.stringify({...c, format: "weekwheel/2"})])
    err(() => E.parse(text), "format");
  err(() => E.parse("x".repeat(65537)), "size");
  err(() => E.person({...c.people[0], alias: "oops"}), "format");
  err(() => E.validate({...c, people: Array(1)}), "format");
});
test("meeting title and name guard limits and reject raw control characters", () => {
  for (const title of ["a\nb", "x\ry", "\u0000", "\udc00", "会".repeat(101), 4])
    err(() => E.validate({...base(), title}), "title");
  err(() => E.person(member("UTC", {name: "x".repeat(33)})), "name");
  assert.equal(E.validate({...base(), title: "  陈 🌱  "}).title, "陈 🌱");
});
test("only 1–8 people and elapsed 15-minute durations up to four hours", () => {
  for (const n of [0, 9]) err(() => E.validate({...base(), people: Array(n).fill(member())}), "count");
  for (const duration of [0, 14, 20, 241, "30", 255])
    err(() => E.validate({...base(), duration}), "duration");
});
test("an imported selection must be a real quarter hour on the host date", () => {
  for (const selected of [1, null + 0, "09:00", epoch("2024-01-07T15:59:00"), epoch("2024-01-08T01:12:00")])
    err(() => E.validate({...base(), selected}), "selection");
  const selected = epoch("2024-01-07T16:00:00");
  assert.equal(E.plan({...base(), selected}).chosen.position, 0);
});
test("shift endpoints are half-open and aligned to participant weekdays", () => {
  const m = E.dayOf(monday), p = member();
  assert.equal(E.state(p, m, 539), E.OFF);
  assert.equal(E.state(p, m, 540), E.WORK);
  assert.equal(E.state(p, m, 1079), E.WORK);
  assert.equal(E.state(p, m, 1080), E.OFF);
  assert.equal(E.state(p, m + 6, 600), E.REST);
});
test("an overnight Friday shift still covers Saturday morning", () => {
  const p = member("UTC", {days: 16, from: 1320, to: 120});
  const fri = E.dayOf(monday) + 4;
  assert.equal(E.state(p, fri, 60), E.REST);
  assert.equal(E.state(p, fri, 1320), E.WORK);
  assert.equal(E.state(p, fri + 1, 119), E.WORK);
  assert.equal(E.state(p, fri + 1, 120), E.REST);
});
test("24-hour windows need no special midnight exception", () => {
  const p = member("UTC", {from: 0, to: 1440, days: 127});
  const a = atlas(monday, "UTC", {people: [p], duration: 240});
  assert.equal(a.full, 96);
  const b = E.ranges(a, a.slots.at(-1).at)[0];
  assert.equal(b.end.day - b.start.day, 1);
  assert.equal(b.end.clock, 225);
});
test("custom minutes are measured exactly, not rounded to a grid", () => {
  const a = atlas(monday, "UTC", {people: [member("UTC", {from: 544, to: 584})]});
  assert.equal(a.full, 0);
  assert.deepEqual(a.slots[36].outside, [5]);
  assert.deepEqual(a.slots[36].sum, 10);
  assert.deepEqual(a.slots[37].outside, [16]);
});
test("night penalties do not punish a scheduled night worker", () => {
  assert.equal(E.burden(E.WORK, 75), 0);
  assert.equal(E.burden(E.OFF, 420), 2);
  assert.equal(E.burden(E.REST, 419), 6);
  assert.equal(E.burden(E.OFF, 1320), 5);
  assert.equal(E.burden(E.REST, 1319), 3);
});
test("Shanghai, Bengaluru and London have two full 45-minute starts in winter", () => {
  const a = E.plan(base());
  assert.equal(a.full, 2);
  assert.equal(a.best.at, epoch("2024-01-08T09:00:00"));
  assert.deepEqual(a.best.outside, [0, 0, 0]);
  assert.deepEqual(E.ranges(a).map(r => r.start.clock), [1020, 870, 540]);
});
test("summer shifts the London range, not the other two clocks", () => {
  const a = E.plan(E.initial("2024-07-08"));
  assert.equal(a.full, 6);
  assert.deepEqual(a.rows.map(r => r.times[0].offset), [480, 330, 60]);
});
test("same-zone colleagues share projection work, not schedules", () => {
  const a = atlas(monday, "UTC", {people: [member(), member("UTC", {from: 1080, to: 1440})]});
  assert.equal(a.rows[0].times, a.rows[1].times);
  assert.equal(a.full, 0);
  assert.deepEqual(a.slots[72].outside, [45, 0]);
});
test("civil date-line differences are not reduced modulo 24 hours", () => {
  const a = atlas(monday, "UTC", {people: [member("Pacific/Kiritimati"), member("Pacific/Honolulu")]});
  const b = E.ranges(a, a.slots[0].at);
  assert.equal(b[0].start.day - b[1].start.day, 1);
  assert.equal(b[0].start.clock, b[1].start.clock);
  assert.equal(a.full, 0);
});
test("a spring-forward date has 92 starts and no imaginary 02:xx", () => {
  const a = atlas("2024-03-10", "America/New_York");
  assert.equal(a.length, 1380);
  assert.equal(a.slots.length, 92);
  assert.deepEqual(a.rows[0].shifts, [{position: 120, change: 60}]);
  assert.ok(!a.slots.some(s => Math.floor(E.ranges(a, s.at)[0].start.clock / 60) === 2));
});
test("wall-clock spring leap does not inflate actual booked duration", () => {
  const a = atlas("2024-03-10", "America/New_York", {
    people: [member("America/New_York", {days: 64, from: 90, to: 210})], duration: 60
  });
  const s = a.slots.find(s => s.at === epoch("2024-03-10T06:30:00"));
  assert.equal(s.sum, 0);
  assert.equal(a.full, 1);
  const {start, end} = E.ranges(a, s.at)[0];
  assert.equal(end.clock - start.clock, 120);
  assert.equal(end.offset - start.offset, 60);
});
test("both fall-back copies of 01:30 are separately selectable and serializable", () => {
  const a = atlas("2024-11-03", "America/New_York");
  assert.equal(a.length, 1500);
  assert.equal(a.slots.length, 100);
  const twins = a.slots.filter(s => E.ranges(a, s.at)[0].start.clock === 90);
  assert.equal(twins.length, 2);
  assert.equal(twins[1].at - twins[0].at, 60);
  assert.deepEqual(twins.map(s => E.ranges(a, s.at)[0].start.offset), [-240, -300]);
  for (const s of twins) {
    const restored = E.plan(E.parse(JSON.stringify({...a.config, selected: s.at})));
    assert.equal(restored.chosen.at, s.at);
  }
});
test("a guest fold is detected even on a 24-hour host day", () => {
  const a = atlas("2024-11-03", "UTC", {people: [member(), member("America/New_York")]});
  assert.equal(a.length, 1440);
  assert.deepEqual(a.rows[1].shifts, [{position: 360, change: -60}]);
  const line = E.lines(a, epoch("2024-11-03T05:30:00"), ["UTC", "NY"])[1];
  assert.ok(line.includes("01:30 UTC-04:00 → 01:15 UTC-05:00"));
});
test("Lord Howe shifts by 30 minutes in both directions", () => {
  const autumn = atlas("2024-04-07", "Australia/Lord_Howe");
  const spring = atlas("2024-10-06", "Australia/Lord_Howe");
  assert.deepEqual([autumn.length, spring.length], [1470, 1410]);
  assert.deepEqual([autumn.slots.length, spring.slots.length], [98, 94]);
});
test("a completely skipped host date has no presumed midnight or suggestions", () => {
  const a = atlas("2011-12-30", "Pacific/Apia");
  assert.equal(a.length, 0);
  assert.equal(a.best, null);
  assert.equal(a.chosen, null);
  assert.deepEqual(a.slots, []);
  err(() => E.ranges(a), "selection");
});
test("non-contiguous host dates preserve elapsed-time scoring", () => {
  const a = atlas("2008-11-02", "America/St_Johns");
  assert.equal(a.length, 1441);
  assert.equal(a.slots[1].at - a.slots[0].at, 60);
  const r = E.ranges(a, a.slots[0].at)[0];
  assert.equal(r.end.day, r.start.day - 1);
  assert.equal(r.end.clock, 1425);
});
test("timeline bands partition the actual date, including days off", () => {
  const a = E.plan(E.initial("2024-03-31"));
  for (const r of a.rows) {
    let n = 0;
    for (const b of r.bands) { assert.equal(n, b.position); n += b.length; }
    assert.equal(n, a.length);
  }
});
test("rank is stable, non-mutating and has separate group and minimax modes", () => {
  const x = {at: 500, worst: 40, sum: 80, edge: 10};
  const y = {at: 400, worst: 60, sum: 60, edge: 0};
  const z = {at: 200, worst: 90, sum: 90, edge: 5};
  const values = [y, x, z];
  assert.deepEqual(E.rank(values, "fair"), [x, y, z]);
  assert.deepEqual(E.rank(values, "total"), [y, x, z]);
  assert.deepEqual(E.rank(values, "early"), [z, y, x]);
  assert.deepEqual(values, [y, x, z]);
  err(() => E.rank(values, "cheap"), "sort");
});
test("an independent minute walk agrees on all start scores across mixed boundaries", () => {
  const people = [
    member("America/New_York", {days: 127, from: 70, to: 140}),
    member("Europe/London", {days: 67, from: 470, to: 1092}),
    member("Asia/Kathmandu", {days: 31}),
    member("Australia/Sydney", {days: 96, from: 1350, to: 180})
  ];
  const a = atlas("2024-11-03", "UTC", {people, duration: 165});
  for (const s of a.slots) {
    let sum = 0, worst = 0;
    for (const [i, p] of people.entries()) {
      let outside = 0, cost = 0;
      for (let m = s.at; m < s.at + 165; m++) {
        const l = a.rows[i].times[m - a.start];
        const gap = p.to <= p.from && l.clock < p.to ? 1 : 0;
        const on = Boolean(p.days & 2 ** E.weekday(l.day - gap));
        const span = (p.to - p.from + 1440) % 1440;
        if (on && (l.clock - p.from + 1440) % 1440 < span) continue;
        outside++;
        cost += (on ? 2 : 3) + ((l.clock >= 420 && l.clock < 1320) ? 0 : 3);
      }
      assert.equal(outside, s.outside[i]);
      sum += cost; worst = Math.max(worst, cost);
    }
    assert.deepEqual([s.sum, s.worst], [sum, worst]);
  }
});

test("copy-ready summaries use Chinese units when the UI is Chinese", () => {
  const a = E.plan({...E.initial(monday), title: "每周同步会"});
  const names = ["上海", "班加罗尔", "伦敦"];
  const zh = E.summaryText(a, a.chosen.at, names, "zh");
  const en = E.summaryText(a, a.chosen.at, ["Shanghai", "Bengaluru", "London"]);
  assert.match(zh.split("\n")[0], /^每周同步会 · UTC 2024-01-08 09:00 → 2024-01-08 09:45 · 45 分钟$/);
  assert.match(zh, /上海 \(Asia\/Shanghai\).* · 0 分/);
  assert.match(en.split("\n")[0], /^每周同步会 · UTC 2024-01-08 09:00 → 2024-01-08 09:45 · 45 min$/);
  assert.match(en, /Shanghai \(Asia\/Shanghai\).* · 0 points/);
});
test("longest plans at the upper date bound can end in the next year", () => {
  const a = atlas(E.MAX, "UTC", {duration: 240, people: Array(E.LIMIT).fill(member())});
  assert.equal(E.iso(E.ranges(a, a.slots.at(-1).at)[0].end.day), "2100-01-01");
});
test("invalid range lookup cannot generate a calendar for the wrong chart", () => {
  const a = E.plan(base());
  err(() => E.ranges(a, a.slots[0].at + 1), "selection");
  err(() => E.lines(a, a.best.at, []), "name");
});
test("fairness example exposes the exact trade-off instead of hiding one person's burden", () => {
  const c = require("../examples/fairness.json");
  const a = E.plan(c);
  const fair = E.rank(a.slots, "fair")[0], total = E.rank(a.slots, "total")[0];
  assert.deepEqual([fair.worst, fair.sum, total.worst, total.sum], [255, 480, 300, 420]);
  assert.equal(fair.at, epoch("2024-01-08T05:15:00"));
  assert.equal(total.at, epoch("2024-01-08T08:00:00"));
  const fairScores = E.explain(a, fair.at);
  assert.deepEqual(fairScores.map(s => s.score), [0,0,255,225]);
  assert.deepEqual(fairScores.map(s => s.night), [0,0,45,15]);
  assert.deepEqual(fairScores.map(s => s.rest), [0,0,0,60]);
});
test("every displayed reason reconciles with the ranking cost for all sample slots", () => {
  for (const name of ["winter", "second-0130", "fairness"]) {
    const data = require("../examples/" + name + ".json");
    const a = E.plan(data);
    for (const s of a.slots) {
      const reasons = E.explain(a, s.at);
      assert.deepEqual(reasons.map(r => r.score), s.costs);
      assert.equal(reasons.reduce((v, r) => v+r.score, 0), s.sum);
    }
  }
});
test("iCalendar escapes reserved text while preserving colons", () => {
  assert.equal(E.icsText("a\\b,c;d:e\r\nnext"), "a\\\\b\\,c\\;d:e\\nnext");
});
test("copy summary keeps each local time and its transparent score", () => {
  const a = atlas(monday, "UTC", {title: "Design sync"});
  const text = E.summaryText(a, a.best.at, ["Alex"]);
  assert.match(text, /^Design sync · UTC 2024-01-08 13:00 → 2024-01-08 13:45 · 45 min\nAlex \(UTC\)/);
  assert.match(text, / · 0 points\nStatus: everyone is within working hours\.\nScoring: 2 points per non-work minute; \+1 on rest days and \+3 at night \(22:00–07:00\)\. Scheduled night work is exempt\.$/);
  assert.equal(text.split("\n").length, 4);
});
test("copy summary explains its score formula in the selected language", () => {
  const a = atlas(monday, "UTC", {title: "每周同步会"});
  const zh = E.summaryText(a, a.best.at, ["小林"], "zh");
  const en = E.summaryText(a, a.best.at, ["Alex"], "en");
  assert.equal(zh.split("\n").at(-1), "评分规则：非工作时间每分钟 2 分；休息日额外 +1 分，22:00–次日 07:00 夜间额外 +3 分；已排定工作时间不计夜间罚分。");
  assert.equal(en.split("\n").at(-1), "Scoring: 2 points per non-work minute; +1 on rest days and +3 at night (22:00–07:00). Scheduled night work is exempt.");
});
test("copy summary surfaces aggregate out-of-hours status", () => {
  const a = atlas(monday, "UTC", {title: "早会"});
  const text = E.summaryText(a, epoch("2024-01-08T08:00:00"), ["Alex"], "zh");
  assert.match(text, /状态：1 人有班外时间（共 45 分钟）。/);
  assert.match(E.summaryText(a, epoch("2024-01-08T08:00:00"), ["Alex"]), /Status: 1 participant has out-of-hours time \(45 minutes total\)\./);
  const split = E.plan({...E.initial(monday), people: [member("UTC"), member("UTC", {name:"", from:420, to:900})]});
  const mixed = E.summaryText(split, epoch("2024-01-08T08:00:00"), ["Alex", "Rin"], "zh");
  assert.match(mixed, /状态：1 人有班外时间（共 45 分钟）。/);
  const two = E.plan({...E.initial(monday), people: [member("UTC"), member("UTC")]});
  assert.match(E.summaryText(two, epoch("2024-01-08T08:00:00"), ["Alex", "Rin"]), /Status: 2 participants have out-of-hours time \(90 minutes total\)\./);
});
test("copy summary pins repeated local times to an exact UTC interval", () => {
  const a = atlas("2024-11-03", "America/New_York", {duration: 45, title: "Weekly sync"});
  const first = E.summaryText(a, epoch("2024-11-03T05:30:00"), ["New York"]);
  const second = E.summaryText(a, epoch("2024-11-03T06:30:00"), ["New York"]);
  assert.match(first, /^Weekly sync · UTC 2024-11-03 05:30 → 2024-11-03 06:15 · 45 min\n/);
  assert.match(second, /^Weekly sync · UTC 2024-11-03 06:30 → 2024-11-03 07:15 · 45 min\n/);
  assert.match(first, /01:30 UTC-04:00 → 01:15 UTC-05:00/);
  assert.match(second, /01:30 → 02:15 UTC-05:00/);
});
test("copy summary shows the end date when a meeting crosses UTC midnight", () => {
  const a = atlas(monday, "UTC", {duration: 45, title: "Weekly sync"});
  const text = E.summaryText(a, epoch("2024-01-08T23:30:00"), ["Alex"]);
  assert.match(text, /^Weekly sync · UTC 2024-01-08 23:30 → 2024-01-09 00:15 · 45 min\n/);
});
test("folding counts bytes, includes continuation whitespace and preserves emoji", () => {
  const original = "SUMMARY:" + "😀🌿时间".repeat(50);
  const folded = E.fold(original);
  assert.ok(folded.includes("\r\n "));
  for (const line of folded.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
  assert.equal(folded.replaceAll("\r\n ", ""), original);
});
test("calendar serializes a fall-back meeting to unambiguous UTC", () => {
  const a = atlas("2024-11-03", "America/New_York");
  const data = E.calendar(a, epoch("2024-11-03T05:30:00"), {
    title: "项目;🪴,同步", uid: "unit@weekwheel.invalid", now: Date.UTC(2024, 9, 15, 15, 56, 40, 123), names: ["纽约"]
  });
  assert.ok(data.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(data.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n"));
  assert.ok(!data.replaceAll("\r\n", "").includes("\n"));
  assert.ok(data.includes("DTSTART:20241103T053000Z\r\nDTEND:20241103T061500Z\r\n"));
  assert.ok(data.includes("SUMMARY:项目\\;🪴\\,同步\r\n"));
  assert.ok(data.includes("DTSTAMP:20241015T155640Z"));
});
test("an event cannot splice new properties via its UID, title or participant name", () => {
  const a = atlas(monday);
  const opts = {title: "Sync", uid: "abc", names: ["London"]};
  for (const change of [{uid: "abc\nX-EXTRA:1"}, {title: "\rBAD"}, {names: ["a\nb"]}, {now: -1}])
    assert.throws(() => E.calendar(a, a.best.at, {...opts, ...change}));
});
