/* The UI owns presentation and a single validated plan, never the time-zone math. */
(function() {
  "use strict";
  const E = Weekwheel, C = WheelCities, A = WheelArt;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, ch =>
    ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[ch]));
  const percentage = (n, d) => (n * 100 / d).toFixed(5) + "%";
  const renderDate = day => {
    const d = E.iso(day);
    return d.slice(5).replace("-", "/") + " " + t.weekday(E.weekday(day));
  };
  function sample() {
    const now = Math.floor(Date.now() / 60000);
    let {day} = E.local("Asia/Shanghai", now);
    day++;
    while (E.weekday(day) > 4) day++;
    return E.initial(E.iso(day));
  }
  let atlas = E.plan(sample()), mode = "fair", expanded = false;
  const linkedLocale = new URLSearchParams(location.search).get("lang")?.toLowerCase();
  const linkedLanguage = ["zh", "zh-cn", "zh-hans"].includes(linkedLocale) ? "zh"
    : linkedLocale === "en" ? "en" : null;
  let lang = linkedLanguage ?? "zh", t = WheelLocale[lang], dlgToken = 0, messageTimer, drag = null;
  let layout = [], order = [];
  const nameOf = p => p.name || C.label(p.zone, lang);
  const names = () => atlas.config.people.map(nameOf);
  const title = () => atlas.config.title || t.title;
  const error = e => t.errors[e.code] || t.invalid;
  function notify(text) {
    clearTimeout(messageTimer);
    $("toast").textContent = text;
    messageTimer = setTimeout(() => { $("toast").textContent = ""; }, 4000);
  }
  function labelled(id, name) {
    $(id).title = name;
    $(id).setAttribute("aria-label", name);
  }
  function translate() {
    document.title = "Weekwheel · " + t.app;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.querySelectorAll("[data-t]").forEach(el => {el.textContent = t[el.dataset.t];});
    document.querySelectorAll("[data-text]").forEach(el => {
      const label = t[el.dataset.text];
      labelled(el.id, label);
      el.innerHTML = (el.dataset.icon ? A.icon(el.dataset.icon) : "") + "<span>" + label + "</span>";
    });
    document.querySelectorAll("[data-draw]").forEach(el => {el.innerHTML = A.icon(el.dataset.draw);});
    for (const id of ["date", "duration", "sort", "handle"]) labelled(id, t[id]);
    $("duration").innerHTML = Array.from({length: E.MAX_LENGTH / E.STEP}, (_, i) =>
      `<option value="${(i+1)*15}">${(i+1)*15}${t.unit}</option>`).join("");
    $("sort").innerHTML = ["fair","total","early"].map(key =>
      `<option value="${key}">${t[key]}</option>`).join("");
    $("sort").value = mode;
    $("postmark").innerHTML = A.postcard;
  }
  function replace(next) {
    const computed = E.plan(next);
    atlas = computed;
    expanded = false;
    drag = null;
    render();
  }
  function replan(changes) {
    try { replace({...atlas.config, selected: null, ...changes}); }
    catch (e) {notify(error(e)); render();}
  }
  function changeDate(date) {
    if (date === atlas.config.date) return;
    replan({date});
  }
  function open(label, html) {
    ++dlgToken;
    $("dialogTitle").textContent = label;
    $("panel").innerHTML = html;
    if (!$("dialog").open) $("dialog").showModal();
    $("dialog").scrollTop = 0;
    return dlgToken;
  }
  function close() {
    ++dlgToken;
    $("dialog").close();
  }
  function actions(label = t.apply) {
    return `<p id="problem" role="alert"></p>
      <div class="actions"><button type="button" class="ghost" id="cancel">${t.cancel}</button>
      <button type="submit" class="primary" id="apply">${label}</button></div>`;
  }
  function submit(fn) {
    $("cancel").onclick = close;
    $("form").onsubmit = e => {
      e.preventDefault();
      try {fn(); close();}
      catch (err) {$("problem").textContent = error(err);}
    };
  }
  function mainAxis() {
    const {rows, ticks, start, length} = atlas;
    if (!length) return "";
    const marks = [];
    for (const [pos, at] of ticks.entries()) {
      if ((pos % 180) !== 0 || (length - pos < 90 && pos > 0)) continue;
      const local = rows[0].times[at - start];
      const time = E.hm(local.clock);
      marks.push(`<span style="left:${percentage(pos,length)}">${time}</span>`);
    }
    return marks.join("");
  }
  function bands(row) {
    const {ticks, start, length} = atlas;
    const mark = pos => percentage(pos, length);
    const stripes = row.bands.map(b => `<i class="stripe ${["off","rest","work"][b.kind]}"
      style="left:${mark(b.position)};width:${mark(b.length)}"></i>`);
    const labels = [];
    for (let pos = 0; pos <= length - 90; pos += 180) {
      const l = row.times[ticks[pos] - start];
      const time = E.hm(l.clock);
      labels.push(`<b style="left:${mark(pos)}">${time}</b>`);
    }
    for (let pos = 60; pos < length; pos += 60) {
      stripes.push(`<i class="notch" style="left:${mark(pos)}"></i>`);
    }
    for (const pos of row.dates) stripes.push(`<i class="midnight" style="left:${mark(pos)}"></i>`);
    for (const {position} of row.shifts) stripes.push(`<i class="shift" style="left:${mark(position)}"></i>`);
    return `<div class="lane">${stripes.join("")}</div><div class="labels">${labels.join("")}</div><div class="mini-cursor"></div>`;
  }
  function buildBoard() {
    const {config, rows, slots, length} = atlas;
    $("reference").textContent = t.reference + " · " + nameOf(config.people[0]);
    $("ticks").innerHTML = mainAxis();
    $("rows").innerHTML = config.people.map((p, i) => {
      const name = esc(nameOf(p));
      return `<div class="row city">
        <button data-edit="${i}" class="who" aria-label="${t.edit} · ${name}" title="${name} · ${esc(p.zone)}">
          <span class="timepiece"></span>
          <span class="row-name"><strong>${name}</strong><span>${E.hm(p.from)}–${E.hm(p.to)}</span></span>
          ${A.icon("edit")}
        </button>
        <div class="track" aria-hidden="true">${length ? bands(rows[i]) : ""}</div>
        <div class="when"></div>
      </div>`;
    }).join("");
    layout = Array.from(document.querySelectorAll(".city"), (el, i) => {
      const button = el.querySelector(".who");
      button.onclick = () => edit(i, {...config.people[i]});
      return {timepiece: el.querySelector(".timepiece"), when: el.querySelector(".when"), track: el.querySelector(".track")};
    });
    $("chart").classList.toggle("skipped", !length);
    $("handle").hidden = !length;
    $("handle").setAttribute("aria-valuemax", Math.max(0, slots.length - 1));
    $("add").disabled = config.people.length >= E.LIMIT;
    const changes = rows.filter(r => r.shifts.length).map(r =>
      nameOf(r.person) + " " + r.shifts.map(s => (s.change > 0 ? "+" : "") + s.change + t.unit).join(", "));
    const unique = [...new Set(changes)];
    const dayLength = length / 60;
    const prefix = length % 60 ? Math.floor(dayLength) + "h " + length % 60 + "m" : dayLength + " " + t.hour;
    $("dateNote").hidden = length && !unique.length && length === E.DAY;
    $("dateNote").textContent = !length ? t.noDate : prefix + " · " + unique.join(" / ") + " · " + t.shift;
    $("dragHint").hidden = !length;
    $("sort").disabled = !length;
    $("copy").disabled = !length;
    $("ics").disabled = !length;
  }
  function slotTime(slot, src = atlas) {
    const r = E.ranges(src, slot.at)[0];
    const a = r.start, b = r.end;
    const otherDay = b.day !== a.day ? " " + t.delta(b.day - a.day) : "";
    const show = src.rows[0].shifts.length || a.offset !== b.offset;
    const text = E.hm(a.clock) + " – " + E.hm(b.clock) + otherDay;
    const offset = show ? E.utc(a.offset) + (a.offset !== b.offset ? " → " + E.utc(b.offset) : "") : "";
    return {text, offset};
  }
  function renderChoices() {
    const {full, slots, config, chosen} = atlas;
    const caption = !slots.length ? t.noSlots : full ? t.caption(nameOf(config.people[0]), full) : t.notAll;
    $("resultCaption").textContent = caption;
    $("resultCaption").classList.toggle("caution", !full);
    order = E.rank(slots, mode);
    const best = mode === "total" ? order[0] : atlas.best;
    const visible = expanded ? order : order.slice(0, 3);
    $("choices").innerHTML = visible.map(s => {
      const {text, offset} = slotTime(s);
      const n = s.outside.reduce((v, x) => v+x, 0);
      const status = n ? t.outsideTotal(n) : t.fits;
      return `<button type="button" data-at="${s.at}" aria-pressed="${chosen.at===s.at}">
        <span class="radio"></span>
        <span class="option-hour"><strong>${text}</strong>${offset ? "<small>"+offset+"</small>" : ""}</span>
        <span class="fit ${n ? "partial" : ""}">${status}</span>
        <span class="count">${s.inside}/${config.people.length}</span>
        ${s===best ? '<span class="best">'+t.best+'</span>' : '<span></span>'}
      </button>`;
    }).join("");
    $("choices").classList.toggle("expanded", expanded);
    $("choices").scrollTop = 0;
    $("more").hidden = slots.length <= 3;
    $("more").setAttribute("aria-expanded", expanded);
    $("more").innerHTML = (expanded ? t.less : t.all + " · " + slots.length) + A.icon("down");
  }
  function summary() {
    const {day, config, chosen} = atlas;
    const info = $("summaryInfo");
    if (!chosen) {info.textContent = t.noTime; return;}
    const r = E.ranges(atlas)[0];
    const {text, offset} = slotTime(chosen);
    const notice = chosen.inside === config.people.length ? t.everyone : t.label(chosen.inside, config.people.length);
    info.innerHTML = `<p class="stamp">${config.date} · ${t.weekday(E.weekday(day))}</p>
      <p class="event-time">${text}</p>
      <p class="place">${esc(nameOf(config.people[0]))} · ${offset || E.utc(r.start.offset)}</p>
      <div class="statusline ${chosen.sum ? "warning" : ""}"><span>${A.icon(chosen.sum ? "alert" : "check")}${notice}</span>
        <button type="button" id="why">${t.why}${A.icon("right")}</button></div>
      <p class="fineprint">${t.exportNote}</p>`;
  }
  function avoidCollisions() {
    // Hide only the reference ticks masked by the movable selection label.
    const tip = $("cursor").querySelector("b").getBoundingClientRect();
    const axis = Array.from($("ticks").children);
    const bounds = axis.map(el => el.getBoundingClientRect());
    for (const [i, el] of axis.entries()) {
      const r = bounds[i];
      el.style.visibility = r.right + 4 > tip.left && r.left - 4 < tip.right ? "hidden" : "";
    }
  }
  window.addEventListener("resize", avoidCollisions);
  function drawChoice() {
    const {chosen, slots, length, config, day} = atlas;
    const idx = slots.indexOf(chosen);
    $("back").disabled = idx < 1;
    $("forward").disabled = idx < 0 || idx === slots.length - 1;
    if (!chosen) {$("chosenClock").textContent = "—"; summary(); return;}
    const times = E.ranges(atlas);
    const stamp = E.hm(times[0].start.clock);
    $("chosenClock").textContent = stamp;
    const cursor = $("cursor");
    cursor.querySelector("b").textContent = stamp;
    const x = percentage(chosen.position, length);
    const end = chosen.at + config.duration;
    let visibleEnd = chosen.position;
    while (visibleEnd < length && atlas.ticks[visibleEnd] < end) visibleEnd++;
    const clipped = visibleEnd - chosen.position < config.duration;
    const w = percentage(visibleEnd - chosen.position, length);
    $("chart").style.setProperty("--pos", x);
    $("chart").style.setProperty("--span", w);
    $("handle").setAttribute("aria-valuenow", idx);
    $("handle").setAttribute("aria-valuetext", stamp + " " + E.utc(times[0].start.offset));
    cursor.classList.toggle("tail", clipped);
    cursor.classList.toggle("far-right", chosen.position > length - 90);
    cursor.classList.toggle("far-left", chosen.position < 90);
    avoidCollisions();
    layout.forEach(({timepiece, when}, i) => {
      const {start, end, outside} = times[i];
      const shift = start.offset !== end.offset;
      const rollover = start.day !== end.day ? " " + t.delta(end.day - start.day) : "";
      const localTime = E.hm(start.clock) + "–" + E.hm(end.clock) + rollover;
      const status = outside ? t.outside + " " + outside + t.unit : t.work;
      timepiece.innerHTML = A.dial(start.clock, i);
      const date = renderDate(start.day);
      const offset = E.utc(start.offset) + (shift ? " → " + E.utc(end.offset) : "");
      const detail = date + " · " + offset;
      when.classList.toggle("late", Boolean(outside));
      when.innerHTML = `<strong>${localTime}${A.icon(outside?"alert":"check")}</strong><small>${detail}</small>${outside ? '<em>'+status+'</em>' : ""}`;
      when.title = date + " · " + localTime + " · " + offset + " · " + status;
    });
    document.querySelectorAll("[data-at]").forEach(el =>
      el.setAttribute("aria-pressed", Number(el.dataset.at) === chosen.at));
    summary();
  }
  function render() {
    const {config} = atlas;
    labelled("title", t.rename + " · " + title());
    $("title").innerHTML = "<span>" + esc(title()) + "</span>" + A.icon("edit");
    $("date").value = config.date;
    $("duration").value = config.duration;
    $("prev").disabled = config.date === E.MIN;
    $("next").disabled = config.date === E.MAX;
    buildBoard();
    renderChoices();
    drawChoice();
  }
  function choose(i) {
    if (!atlas.slots.length) return;
    const index = Math.max(0, Math.min(i, atlas.slots.length - 1));
    const s = atlas.slots[index];
    if (s === atlas.chosen) return;
    atlas.chosen = s;
    atlas.config.selected = s.at;
    drawChoice();
  }
  function findCity(i, person) {
    const adding = i === -1;
    open(adding ? t.add : t.city, `<label class="field">${t.search}
      <input id="query" type="search" maxlength="120" placeholder="${t.hint}" autocomplete="off"></label>
      <div id="cities"></div><button id="return" class="ghost">${t.cancel}</button>`);
    function show() {
      const rows = C.search($("query").value);
      $("cities").innerHTML = rows.length ? rows.map((r, k) =>
        `<button type="button" data-city="${k}">${A.icon("pin")}<span><strong>${esc(r[lang])}</strong>
          <small>${esc(r.zone)}</small></span>${A.icon("right")}</button>`).join("") : "<p>"+t.noMatches+"</p>";
      $("cities").scrollTop = 0;
      $("cities").querySelectorAll("[data-city]").forEach((el, k) => {
        el.onclick = () => {
          const row = rows[k];
          const alias = row.alias ? row[lang] : "";
          const value = person?.name && !person.autoAlias ? person.name : alias;
          edit(i, {...(person || {from: 540, to: 1080, days: 31}), name: value, autoAlias: Boolean(alias && value === alias), zone: row.zone});
        };
      });
    }
    $("return").onclick = () => person ? edit(i, person) : close();
    $("query").oninput = show;
    $("query").onkeydown = event => {
      if (event.isComposing) return;
      const first = $("cities").querySelector("button");
      if (event.key === "Enter") {event.preventDefault(); first?.click();}
      if (event.key === "ArrowDown") {event.preventDefault(); first?.focus();}
    };
    $("cities").onkeydown = e => {
      if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      if (e.key === "ArrowDown") e.target.nextElementSibling?.focus();
      else (e.target.previousElementSibling || $("query")).focus();
    };
    show();
    $("query").focus();
  }
  function edit(i, p) {
    const adding = i === -1, people = atlas.config.people;
    const label = C.label(p.zone, lang);
    const weekdayButtons = t.dayNames.map((day, k) =>
      `<button type="button" data-day="${k}" aria-label="${t.weekday(k)}" aria-pressed="${Boolean(p.days & (1<<k))}">${day}</button>`).join("");
    const dateRadio = i === 0 ? "" : `<label class="reference-toggle"><input id="asBase" type="checkbox" ${p.asBase?"checked":""}>${t.makeHost}</label>`;
    const remove = !adding && people.length>1 ? `<button type="button" id="remove" class="danger">${A.icon("remove")}${t.remove}</button>` : "";
    open(adding ? t.add : t.edit, `<form id="form">
      <button id="zone" type="button">${A.icon("pin")}<span><strong>${esc(label)}</strong> ${esc(p.zone)}</span>${A.icon("right")}</button>
      <label class="field">${t.name}<input id="personName" maxlength="64" autocomplete="off" placeholder="${esc(label)}"></label>
      <fieldset><legend>${t.hours}</legend>
        <div class="hours">
          <label>${t.from}<input id="from" inputmode="text" maxlength="5" autocomplete="off" placeholder="09:00"></label>
          <label>${t.to}<input id="to" inputmode="text" maxlength="5" autocomplete="off" placeholder="18:00"></label>
        </div><p class="hint">${t.overnight}</p>
      </fieldset>
      <fieldset><legend>${t.weekdays}</legend><div class="days">${weekdayButtons}</div></fieldset>
      ${dateRadio}<p class="hint">${t.referenceHint}</p>
      ${remove}${actions()}</form>`);
    $("personName").value = p.name;
    $("from").value = p.startText ?? E.hm(p.from);
    $("to").value = p.endText ?? E.hm(p.to);
    const weekdays = Array.from($("panel").querySelectorAll("[data-day]"));
    for (const el of weekdays) el.onclick = () => el.setAttribute("aria-pressed", el.getAttribute("aria-pressed") !== "true");
    function draft() {
      return {...p, name: $("personName").value, autoAlias: p.autoAlias && $("personName").value === p.name, startText: $("from").value, endText: $("to").value,
        asBase: Boolean($("asBase")?.checked),
        days: weekdays.reduce((n, el, day) => n + (el.getAttribute("aria-pressed")==="true" ? 1<<day : 0), 0)};
    }
    $("zone").onclick = () => findCity(i, draft());
    if ($("remove")) $("remove").onclick = () => {
      const next = people.filter((_, n) => n !== i);
      if (next.length) {replan({people: next}); close();}
    };
    submit(() => {
      const d = draft();
      const value = E.person({zone: p.zone, name: d.name, days: d.days,
        from: E.parseTime(d.startText.trim()), to: E.parseTime(d.endText.trim(), true)});
      const next = people.slice();
      const index = adding ? next.length : i;
      next[index] = value;
      if (d.asBase) next.unshift(next.splice(index, 1)[0]);
      replace({...atlas.config, people: next, selected: null});
    });
    $("personName").focus();
  }
  function rename() {
    open(t.rename, `<form id="form"><label class="field">${t.rename}
      <input id="meetingName" maxlength="200" placeholder="${t.title}" autocomplete="off"></label>${actions()}</form>`);
    $("meetingName").value = title();
    $("meetingName").select();
    submit(() => {
      const cfg = E.validate({...atlas.config, title: $("meetingName").value});
      atlas.config.title = cfg.title;
      labelled("title", t.rename + " · " + title());
      $("title").querySelector("span").textContent = title();
    });
  }
  function why() {
    const {chosen, slots} = atlas;
    if (!chosen) return;
    const people = names();
    const lines = E.explain(atlas).map(({outside, rest, night, score}, i) =>
      `<li><strong>${esc(people[i])}</strong><b>${score}${t.score}</b>
       <small>${t.costLabel(outside, rest, night)}</small></li>`);
    const alternatives = ["fair", "total"].map(key => {
      const pick = E.rank(slots, key)[0], r = slotTime(pick);
      return `<button type="button" data-choice="${key}">
       <strong>${t[key]}</strong><span>${r.text}</span>
       <small>${t.pointLabel(pick.worst,pick.sum)} ${r.offset}</small></button>`;
    });
    open(t.method, `<p>${t.scoreCaption}</p><ul class="breakdown">${lines.join("")}</ul>
      <p><strong>${t.pointLabel(chosen.worst, chosen.sum)}</strong></p><p>${t.compareText}</p>
      <div id="alternatives">${alternatives.join("")}</div>`);
    $("alternatives").onclick = e => {
      const btn = e.target.closest("[data-choice]");
      if (!btn) return;
      mode = btn.dataset.choice;
      $("sort").value = mode;
      expanded = false;
      renderChoices();
      close();
      choose(slots.indexOf(order[0]));
      $("why").focus({preventScroll:true});
    };
  }
  $("summaryInfo").onclick = e => {if (e.target.closest("#why")) why();};
  function help() {
    open(t.help, t.helpList.map(([heading, desc]) => "<h3>" + heading + "</h3><p>" + desc + "</p>").join(""));
  }
  function reset() {
    open(t.reset, `<form id="form"><p>${t.resetDesc}</p>${actions(t.reset)}</form>`);
    submit(() => {mode = "fair"; $("sort").value = mode; replace(sample());});
  }
  async function week() {
    const count = Math.min(7, E.dayOf(E.MAX)-atlas.day+1);
    const placeholders = Array.from({length:count}, (_, i) =>
      `<button disabled><span>${renderDate(atlas.day+i)}</span><strong>${t.loading}</strong></button>`).join("");
    const token = open(t.week, `<p>${t.weeklyIntro}</p><div id="weekly" aria-busy="true">${placeholders}</div>`);
    for (let i=0; i<count; i++) {
      const day = atlas.day + i, date = E.iso(day);
      if (date > E.MAX) break;
      await new Promise(resolve => setTimeout(resolve, 12));
      if (!$("dialog").open || token !== dlgToken) return;
      const plan = i ? E.plan({...atlas.config, date, selected: null}) : atlas;
      const s = plan.best;
      const b = $("weekly").children[i];
      const best = s ? slotTime(s, plan) : {text:t.skipped, offset:""};
      const status = s ? (plan.full ? t.slots(plan.full) : t.outsideTotal(s.outside.reduce((v,n) => v+n,0))) : "";
      b.innerHTML = `<span>${renderDate(day)}</span><strong>${best.text}<small>${best.offset}</small></strong><span>${status}</span>`;
      b.dataset.date = date;
      b.disabled = !s;
      b.onclick = () => {if (s) {replan({date, selected:s.at}); close();}};
    }
    if (token === dlgToken && $("weekly")) $("weekly").setAttribute("aria-busy","false");
  }
  function download(name, body, type) {
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([body], {type: type + ";charset=utf-8"}));
    link.href = url; link.download = name;
    document.body.appendChild(link);
    link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function save() {
    const cfg = E.validate({...atlas.config, selected: atlas.chosen?.at ?? null});
    download("weekwheel-" + cfg.date + ".json", JSON.stringify(cfg, null, 2)+"\n", "application/json");
  }
  async function load() {
    const file = $("file").files[0];
    $("file").value = "";
    if (!file) return;
    if (file.size > 65536) return notify(t.errors.size);
    try {
      const text = new TextDecoder("utf-8", {fatal:true}).decode(await file.arrayBuffer());
      replace(E.parse(text));
      notify(t.loaded);
    } catch (e) {notify(error(e));}
  }
  function calendar() {
    if (!atlas.chosen) return;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const uid = Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("") + "@weekwheel.invalid";
    const body = E.calendar(atlas, atlas.chosen.at, {title:title(), names:names(), uid});
    download("weekwheel-" + atlas.config.date + ".ics", body, "text/calendar");
  }
  async function copy() {
    if (!atlas.chosen) return;
    const text = E.summaryText(atlas, atlas.chosen.at, names(), lang);
    try { await navigator.clipboard.writeText(text); notify(t.copied); }
    catch {
      open(t.manual, `<p>${t.clipboard}</p><textarea id="manual" readonly rows="8" aria-label="${t.manual}"></textarea>`);
      $("manual").value = text;
      $("manual").select();
    }
  }

  function pointer(e) {
    if (!drag || drag.id !== e.pointerId || !atlas.length) return;
    const rect = drag.lane.getBoundingClientRect();
    const pos = (e.clientX - rect.left) * atlas.length / rect.width;
    let best = Infinity, idx = 0;
    for (const [k, item] of atlas.slots.entries()) {
      if (Math.abs(item.position - pos) < best) {best = Math.abs(item.position - pos); idx = k;}
    }
    choose(idx);
  }
  $("chart").addEventListener("pointerdown", e => {
    const lane = e.target.closest(".track, #handle");
    if (!lane || !atlas.length || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    drag = {id:e.pointerId, lane};
    $("chart").setPointerCapture(e.pointerId);
    $("handle").focus({preventScroll:true});
    pointer(e);
  });
  $("chart").addEventListener("pointermove", pointer);
  for (const event of ["pointerup","pointercancel","lostpointercapture"]) {
    $("chart").addEventListener(event, e => {
      if (drag?.id === e.pointerId) drag = null;
    });
  }
  $("handle").onkeydown = e => {
    const i = atlas.slots.indexOf(atlas.chosen);
    const positions = {ArrowLeft:i-1, ArrowDown:i-1, ArrowRight:i+1, ArrowUp:i+1, PageUp:i+4,
      PageDown:i-4, Home:0, End:atlas.slots.length-1};
    if (!Object.hasOwn(positions, e.key)) return;
    e.preventDefault();
    choose(positions[e.key]);
  };
  $("back").onclick = () => choose(atlas.slots.indexOf(atlas.chosen)-1);
  $("forward").onclick = () => choose(atlas.slots.indexOf(atlas.chosen)+1);
  $("prev").onclick = () => changeDate(E.iso(atlas.day-1));
  $("next").onclick = () => changeDate(E.iso(atlas.day+1));
  $("date").onchange = e => changeDate(e.target.value);
  $("duration").onchange = e => replan({duration: Number(e.target.value)});
  $("add").onclick = () => findCity(-1, null);
  $("week").onclick = week;
  $("sort").onchange = e => {mode = e.target.value; renderChoices();};
  $("more").onclick = () => {
    expanded = !expanded; renderChoices();
    if (expanded) $("choices").querySelector("button")?.focus({preventScroll:true});
  };
  $("choices").onclick = e => {
    const b = e.target.closest("[data-at]");
    if (b) choose(atlas.slots.findIndex(s => s.at === Number(b.dataset.at)));
  };
  $("title").onclick = rename;
  $("close").onclick = close;
  $("dialog").oncancel = () => ++dlgToken;
  $("lang").onclick = () => {
    lang = lang==="zh" ? "en" : "zh"; t = WheelLocale[lang];
    $("toast").textContent = ""; translate(); render();
  };
  $("load").onclick = () => $("file").click();
  $("file").onchange = load;
  $("save").onclick = save;
  $("ics").onclick = calendar;
  $("copy").onclick = copy;
  $("help").onclick = help;
  $("reset").onclick = reset;
  translate();
  render();
})();
