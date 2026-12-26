> **Development has moved.** [Open the maintained project](https://github.com/duyuuu2159/duyu-offline/tree/main/apps/weekwheel). This repository preserves the original versions and history.

# Weekwheel

[简体中文](README.zh-CN.md) · [Scheduling model](docs/model.md) · [Example plans](examples/) · [MIT](LICENSE)

**Find a meeting time that doesn't quietly make one person join at midnight.** Weekwheel lines up eight local schedules on one elapsed-time ruler, compares the next seven dates and explains who bears the inconvenience of each option.

![A 25-hour date in New York, with the second 01:30 selected](docs/fold-en.png)

**Language links.** Open `weekwheel.html?lang=zh-CN` or append `?lang=en` to the editor URL to choose the initial UI language. Without a recognised value the usual default applies. The language switch stays available.

## Open it

Double-click **index.html** in the source folder or **weekwheel.html** in a portable release. Select **EN** in the top bar. No server, npm install, browser extension, remote fonts, analytics or calendar credentials.

1. Click the title to rename the event. The first row sets the reference date. Click any person to edit a name, zone, local hours or weekdays. **Add person** accepts a city or a time-zone identifier such as `Pacific/Chatham`.
2. Select a date and duration. Drag the orange needle, tap a strip or choose a suggestion. The little clocks and local intervals update together. A dashed bar marker means local midnight; a violet line means an offset change.
3. **Compare week** shows the best fairness pick per date. **Score details** explains the current pick and lets you jump to the option with the smallest total impact instead.
4. **Copy times** prepares a message with the exact UTC start/end, every participant's local start/end, UTC offset and transparent burden score. It also reports the aggregate out-of-hours status before the score-rule line, so recipients can tell whether the slot needs adjustment without this page. The UTC anchor distinguishes repeated local times and makes midnight crossings explicit. Duration and score units follow the selected UI language. There is a manual fallback if clipboard access is blocked. **Download .ics** writes one UTC calendar event. This does not email anyone. **Save plan** keeps the editable JSON on your device.

No automatic persistence: reloading starts with the next Shanghai weekday. Files can include names and times; review before sharing. All calculations run locally in the browser.

## Two useful experiments

Open a JSON file using **Open plan**. Each example is reproducible with a browser whose time-zone data includes the rules for the given dates.

- [Four-city handoff](examples/fairness.json): Shanghai, Sydney, Zürich and Los Angeles need one hour on January 8, 2024, in Shanghai. Fairness chooses **13:15** (highest cost 255, total 480). Lowest total chooses **16:00** (highest 300, total 420), putting Los Angeles at midnight. Open **Score details** to see how the costs arise.
- [New York fall-back](examples/second-0130.json): November 3, 2024 contains **two** 01:30 starts in New York. The second is selected, at 06:30 UTC. Sort chronologically and expand all choices to inspect both. The first would finish at 01:15 local time even though 45 real minutes pass.

For ordinary hours try [Shanghai, Bengaluru and London](examples/winter.json). A 45-minute meeting has two starts that fit every shift.

## Keyboard and limits

Tab to the timeline slider. Left/right or down/up move one start; Page Up/Down move four; Home/End reach the boundaries. In city search, type a query and press Enter to select the first result, or move through results with arrow keys. Escape closes dialogs. Touch users can use the separate 15-minute nudge controls.

- 1–8 people, reference years 2000–2099, 15–240 elapsed minutes in 15-minute steps. Shifts accept minute precision. Use `00:00` to `24:00` for a whole day; `22:00` to `04:30` for an overnight shift.
- A single weekly window per person. No public-holiday assumptions, live calendars, conflict checks, repeating invitations or meeting links.
- City shortcuts are labels, not a geographical database. Confirm the named zone. Browser `Intl` supplies the rules; outdated time-zone data can affect projected dates. If a date was entirely skipped, choose another.
- A fresh calendar UID is created on each download. Importing repeated exports may create duplicates.

## Develop

The browser app and the CommonJS engine have no third-party runtime dependencies. Use Node 20+ with full ICU data.

```sh
npm test
node tools/inline.cjs weekwheel.html
npm pack
```

The builder creates a new file and refuses to overwrite an existing one. The package exports the scheduling engine:

```js
const E = require("./src/engine.js");
const plan = E.plan(require("./examples/fairness.json"));
for (const mode of ["fair", "total"]) {
  const best = E.rank(plan.slots, mode)[0];
  const localStart = E.ranges(plan, best.at)[0].start;
  console.log(mode, E.hm(localStart.clock), best.worst, best.sum);
}
```

The optional UI check uses `playwright-core` resolvable by Node. Set `BROWSER_EXE` to a Chromium-based browser, `STUDIO_PATH` to the HTML under test (default `index.html`), and optionally `QA_OUT` for a **dedicated disposable** screenshot/download directory. Run `node tests/browser.cjs`. The test switches the browser context offline and checks real downloads, both copies of a repeated hour, 24 widths in both languages and a touch device. PowerShell 7 on Windows with IANA mapping can independently compare 2,376 projections with `./tests/windows-oracle.ps1`.

Contributions: keep the time model independent of the UI, update both languages, add a boundary test, and check a narrow viewport. The visual assets are code-native SVG and CSS.
