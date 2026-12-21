/* Optional Playwright smoke test. The app itself never needs this package. */
"use strict";
const path = require("node:path"), fs = require("node:fs");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright-core");
const E = require("../src/engine.js");
const source = pathToFileURL(path.resolve(process.env.STUDIO_PATH || "index.html")).href;
const output = process.env.QA_OUT;
if (output) fs.mkdirSync(output, {recursive:true});

async function capture(p, stem) {
  if (!output) return;
  await p.mouse.move(1,1);
  await p.evaluate(() => {document.activeElement?.blur(); window.scrollTo(0,0);});
  await p.screenshot({path: path.join(output, stem + ".png"), fullPage:true, animations:"disabled"});
}
async function download(p, id) {
  const [file] = await Promise.all([p.waitForEvent("download"), p.click("#" + id)]);
  const name = file.suggestedFilename();
  if (output) await file.saveAs(path.join(output, name));
  const data = fs.readFileSync(await file.path());
  return {name, data};
}
function parseEvent(buffer) {
  const raw = new TextDecoder("utf-8", {fatal:true}).decode(buffer);
  assert.ok(raw.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!raw.replaceAll("\r\n","").includes("\n"));
  for (const line of raw.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
  const fields = {};
  const stack = [];
  for (const line of raw.replaceAll("\r\n ", "").trimEnd().split("\r\n")) {
    const n = line.indexOf(":");
    assert.ok(n > 0);
    const key = line.slice(0,n), value = line.slice(n+1);
    if (key === "BEGIN") {stack.push(value); continue;}
    if (key === "END") {assert.equal(stack.pop(), value); continue;}
    assert.ok(["VCALENDAR","VEVENT"].includes(stack.at(-1)));
    assert.ok(!Object.hasOwn(fields, key));
    fields[key] = value;
  }
  assert.equal(stack.length,0);
  assert.equal(fields.VERSION,"2.0");
  assert.match(fields.UID,/^[\da-f]{32}@weekwheel\.invalid$/);
  for (const k of ["DTSTART","DTEND","DTSTAMP"]) assert.match(fields[k],/^\d{8}T\d{6}Z$/);
  return fields;
}
async function checkView(p, width) {
  await p.setViewportSize({width,height:width < 700 ? 780 : 825});
  await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const issues = await p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push("document overflow");
    for (const el of document.querySelectorAll("button, #board, .summary, .proposals, .track")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.x < -1 || r.right > innerWidth + 1) out.push("outside " + el.id + " " + el.className);
      if (el.scrollWidth > el.clientWidth + 3 && !el.classList.contains("who")) out.push("clipped " + (el.id || el.className || el.textContent));
    }
    for (const group of document.querySelectorAll(".labels, #ticks, .options, .board-foot")) {
      const boxes = Array.from(group.children)
        .filter(el => getComputedStyle(el).visibility !== "hidden")
        .map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
      for (let i=1;i<boxes.length;i++)
        if (boxes[i].left < boxes[i-1].right - 0.6 && boxes[i].top < boxes[i-1].bottom) out.push("overlap in "+(group.id || group.className));
    }
    return out;
  });
  assert.deepEqual(issues, [], width + "px: " + JSON.stringify(issues));
}
(async () => {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE, headless:true});
  const requests = [], errors = [];
  try {
    async function page(extra = {}) {
      const p = await browser.newPage({locale:"zh-CN", timezoneId:"Pacific/Honolulu",
        viewport:{width:1440,height:900}, acceptDownloads:true,...extra});
      p.setDefaultTimeout(7500);
      p.on("pageerror", e => errors.push(e.message));
      p.on("request", r => {if (/^https?:/i.test(r.url())) requests.push(r.url());});
      await p.context().setOffline(true);
      await p.addInitScript(() => {
        Object.defineProperty(window,"localStorage",{get() {throw Error("no storage");}});
        Object.defineProperty(navigator,"clipboard",{value:{writeText:async () => {throw Error("no clipboard");}}});
      });
      await p.goto(source);
      await p.waitForSelector(".who");
      return p;
    }
    const p = await page();
    const click = id => p.click("#"+id);
    const txt = id => p.locator("#"+id).innerText();
    const date = value => p.fill("#date", value);
    const load = async payload => {
      await p.setInputFiles("#file", {name:"plan.json", mimeType:"application/json",
        buffer:Buffer.isBuffer(payload) ? payload : Buffer.from(JSON.stringify(payload))});
    };
    await date("2026-12-21");
    assert.equal(await txt("chosenClock"),"17:00");
    assert.match(await txt("resultCaption"),/2 个/);
    await click("copy");
    const copiedZh = await p.inputValue("#manual");
    assert.match(copiedZh,/UTC 2026-12-21 09:00 → 2026-12-21 09:45/);
    assert.match(copiedZh,/45 分钟/);
    assert.match(copiedZh,/0 分/);
    await p.keyboard.press("Escape");
    await capture(p,"desktop-zh");
    await click("prev");assert.equal(await p.inputValue("#date"),"2026-12-20");
    await click("next");assert.equal(await p.inputValue("#date"),"2026-12-21");
    await p.selectOption("#duration","60");
    assert.match(await txt("resultCaption"),/1 个/);
    await p.selectOption("#duration","45");
    await click("back"); assert.equal(await txt("chosenClock"),"16:45");
    await click("forward"); assert.equal(await txt("chosenClock"),"17:00");
    await p.focus("#handle");
    await p.keyboard.press("Home");assert.equal(await txt("chosenClock"),"00:00");
    await p.keyboard.press("PageUp");assert.equal(await txt("chosenClock"),"01:00");
    await p.keyboard.press("ArrowLeft");assert.equal(await txt("chosenClock"),"00:45");
    const zone = await p.locator("#handle").boundingBox();
    await p.mouse.move(zone.x + 5, zone.y+35);
    await p.mouse.down();
    await p.mouse.move(zone.x + zone.width/2, zone.y+35, {steps:6});
    await p.mouse.up();
    assert.equal(await txt("chosenClock"),"12:00");
    await p.selectOption("#sort","total"); await p.click("#choices button:first-child");
    assert.equal(await txt("chosenClock"),"17:00");
    await p.selectOption("#sort","early");await click("more");
    assert.equal(await p.locator("[data-at]").count(),96);
    await p.click("#choices button:nth-child(70)");
    assert.equal(await txt("chosenClock"),"17:15");
    await click("more");
    await p.selectOption("#sort","fair");
    await click("week");
    await p.waitForSelector('#weekly[aria-busy="false"]');
    await p.click("#weekly button:nth-child(3)");
    assert.equal(await p.inputValue("#date"),"2026-12-23");
    await click("title");await p.fill("#meetingName","会面；时间, 研发; 🦋");await click("apply");
    await click("add");await p.fill("#query","Not/A_Real_City");
    assert.equal(await p.locator("[data-city]").count(),0);
    await p.fill("#query","New York");await p.press("#query","Enter");
    await p.check("#asBase");await click("apply");
    assert.equal(await p.locator(".who").count(),4);
    await date("2024-11-03");await click("lang");
    assert.match(await txt("dateNote"),/25 hr/);
    await p.selectOption("#sort","early");await click("more");
    assert.equal(await p.locator("[data-at]").count(),100);
    const first = Math.floor(Date.UTC(2024,10,3,5,30) / 60000);
    await p.click('[data-at="'+first+'"]');
    assert.match(await txt("summaryInfo"),/UTC-04:00 → UTC-05:00/);
    const eventA = await download(p,"ics");
    assert.equal(eventA.name,"weekwheel-2024-11-03.ics");
    const calendarA = parseEvent(eventA.data);
    assert.equal(calendarA.DTSTART,"20241103T053000Z");
    assert.equal(calendarA.DTEND,"20241103T061500Z");
    assert.equal(calendarA.SUMMARY,"会面；时间\\, 研发\\; 🦋");
    await p.click('[data-at="'+(first+60)+'"]');
    const calendarB = parseEvent((await download(p,"ics")).data);
    assert.equal(calendarB.DTSTART,"20241103T063000Z");
    assert.equal(calendarB.DTEND,"20241103T071500Z");
    assert.notEqual(calendarA.UID, calendarB.UID);
    assert.match(calendarB.DESCRIPTION,/New York/);
    await click("copy");
    const copiedEn = await p.inputValue("#manual");
    assert.match(copiedEn,/UTC-05:00/);
    assert.match(copiedEn,/points/);
    await p.keyboard.press("Escape");
    const saved = await download(p,"save");
    const restored = E.parse(saved.data.toString());
    assert.equal(restored.selected, first+60);
    assert.equal(restored.people[0].zone,"America/New_York");
    await date("2024-03-10");
    assert.match(await txt("dateNote"),/23 hr/);
    await click("more");
    assert.equal(await p.locator("[data-at]").count(),92);
    await load(saved.data);
    await p.waitForFunction(()=>document.querySelector("#date").value==="2024-11-03");
    assert.match(await txt("summaryInfo"),/01:30 – 02:15/);
    await p.selectOption("#sort","fair");
    await p.waitForFunction(()=>!document.querySelector("#toast").textContent);
    await capture(p,"fold-en");
    await click("help");assert.match(await txt("panel"),/working|work/);
    await p.keyboard.press("Escape");
    await p.click("[data-edit='1']");
    await p.fill("#from","22:00");await p.fill("#to","22:00");
    await click("apply");assert.match(await txt("problem"),/different/);
    await p.fill("#to","04:30");
    for (let d=0;d<5;d++) await p.click("[data-day='"+d+"']");
    await click("apply");assert.match(await txt("problem"),/at least one/);
    await p.click("[data-day='6']");
    await p.fill("#personName","Night desk");
    await click("zone");await p.fill("#query","Kathmandu");await p.press("#query","Enter");await click("apply");
    assert.match(await p.locator("[data-edit='1']").innerText(),/22:00–04:30/);
    const night = E.parse((await download(p,"save")).data.toString()).people[1];
    assert.deepEqual([night.days,night.from,night.to,night.name], [64,1320,270,"Night desk"]);
    assert.equal(E.canonical(night.zone),E.canonical("Asia/Kathmandu"));
    const widths = [320,360,375,390,412,440,441,530,531,640,760,761,768,830,831,940,941,980,981,1024,1100,1101,1280,1440];
    for (const w of widths) await checkView(p,w);
    await p.click("[data-edit='1']");await click("remove");
    assert.equal(await p.locator(".who").count(),3);
    await load(require("../examples/fairness.json"));
    await p.waitForFunction(()=>document.querySelector("#date").value==="2024-01-08");
    assert.equal(await txt("chosenClock"),"13:15");
    await click("why");
    assert.match(await txt("panel"),/Highest 255 pts · Total 480 pts/);
    await p.click("[data-choice='total']");
    assert.equal(await txt("chosenClock"),"16:00");
    assert.equal(await p.inputValue("#sort"),"total");
    await click("why");
    assert.match(await txt("panel"),/Highest 300 pts · Total 420 pts/);
    await p.keyboard.press("Escape");
    await load({...restored, people:[]});
    await p.waitForFunction(()=>document.querySelector("#toast").textContent.includes("1 to 8"));
    assert.equal(await p.locator(".who").count(),4);
    await load({...restored, date:"2011-12-30", selected:null, people:[{...restored.people[0], zone:"Pacific/Apia"}]});
    await p.waitForSelector("#chart.skipped");
    assert.equal(await p.isDisabled("#ics"),true);
    await click("week");await p.waitForSelector('#weekly[aria-busy="false"]');
    assert.equal(await p.isDisabled("#weekly button:first-child"),true);
    await p.click("#weekly button:nth-child(2)");
    await p.waitForSelector("#ics:enabled");
    assert.equal(await p.isDisabled("#ics"),false);
    const hostile = "<b>raw, not markup</b>";
    await load({...restored, title:hostile, people:Array(8).fill({...restored.people[0], name:hostile})});
    await p.waitForSelector(".city:nth-child(8)");
    assert.equal(await p.locator("#title b,.row-name b").count(),0);
    assert.equal(await p.isDisabled("#add"),true);
    await click("reset");await click("apply");
    assert.equal(await p.locator(".who").count(),3);
    await click("lang");
    await date("2026-12-21");
    for (const w of widths) await checkView(p,w);
    const touch = await page({hasTouch:true,viewport:{width:390,height:844},reducedMotion:"reduce",timezoneId:"Europe/Berlin"});
    await touch.fill("#date","2026-12-21");
    await capture(touch,"phone-zh");
    await touch.tap("#add");await touch.fill("#query","北京");await touch.tap("[data-city='0']");
    await touch.tap("#apply");
    assert.match(await touch.locator("[data-edit='3']").innerText(),/北京/);
    const lane = await touch.locator(".track").first().boundingBox();
    await touch.touchscreen.tap(lane.x + lane.width*0.25, lane.y+10);
    assert.equal(await touch.locator("#chosenClock").innerText(),"06:00");
    await touch.tap("#forward");
    assert.equal(await touch.locator("#chosenClock").innerText(),"06:15");
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log("PASS: "+widths.length+" widths × 2 languages, keyboard, touch, drag, seven-day comparison, overnight shift, 23/25-hour and skipped days, JSON round-trip, both 01:30 UTC exports, no HTTP or page errors.");
  } finally {await browser.close();}
})().catch(err => {console.error(err); process.exitCode = 1;});
