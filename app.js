// Oberfläche, Speicherung, Statistik und Erinnerung.
'use strict';

const STORE = 'pfotenherz.v1';
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const fresh = () => ({
  child: '', pet: null, petName: '', coins: 20, toys: ['ball'], lastToy: '', needs: null, pause: false, pin: '', remind: '17:00',
  levels: { add: 1, sub: 1 }, recent: { add: [], sub: [] }, tableGroups: 1, facts: {}, days: {},
});

let state = load();
let session = null;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE));
    return data ? { ...fresh(), ...data } : fresh();
  } catch { return fresh(); }
}
function save() { localStorage.setItem(STORE, JSON.stringify(state)); }

function today() {
  return state.days[dayKey()] || (state.days[dayKey()] = { seconds: 0, tasks: 0, correct: 0, rounds: 0, goal: false, ops: {} });
}
const secondsLeft = () => Math.max(0, LIMIT_SECONDS - (state.days[dayKey()]?.seconds || 0));

function render(html, cls = '') {
  $app.className = cls;
  $app.innerHTML = html;
  window.scrollTo(0, 0);
}
function on(sel, fn) { $app.querySelectorAll(sel).forEach(el => el.addEventListener('click', () => fn(el))); }

/* ---------- Einrichtung ---------- */
function setup() {
  let chosen = 'drache';
  render(`
    <h1>Willkommen bei Pfotenherz!</h1>
    <label>Wie heißt du?<input id="child" maxlength="20" autocomplete="off"></label>
    <p>Welches Tier braucht dein Herz?</p>
    <div class="choose">${Object.entries(SPECIES).map(([id, s]) =>
      `<button class="pick ${id === chosen ? 'sel' : ''}" data-id="${id}">${petSvg(id, 'happy')}<span>${s.name}</span></button>`).join('')}</div>
    <label>Wie soll dein Tier heißen?<input id="petName" maxlength="16" autocomplete="off"></label>
    <label>Wann möchtest du üben?<input id="remind" type="time" value="17:00"></label>
    <label>Eltern-PIN (4 Ziffern, für die Eltern)<input id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>
    <p class="error" id="err"></p>
    <button class="primary" id="go">Los geht’s</button>`);
  on('.pick', el => {
    chosen = el.dataset.id;
    $app.querySelectorAll('.pick').forEach(p => p.classList.toggle('sel', p === el));
  });
  on('#go', () => {
    const val = id => document.getElementById(id).value.trim();
    if (!val('child') || !val('petName') || !/^\d{4}$/.test(val('pin'))) {
      document.getElementById('err').textContent = 'Bitte beide Namen und eine PIN aus 4 Ziffern eingeben.';
      return;
    }
    Object.assign(state, { child: val('child'), petName: val('petName'), pet: chosen, pin: val('pin'), remind: val('remind') || '17:00', needs: newNeeds() });
    save();
    if (navigator.storage?.persist) navigator.storage.persist();
    reminderScreen(true);
  });
}

/* ---------- Übungsrunde ---------- */
function startRound() {
  leaveActivity();
  if (secondsLeft() <= 0) return home();
  today();
  session = { queue: makeRound(state, dayKey()), done: 0, total: ROUND_SIZE, correct: 0, coins: 0, input: '', locked: false, touched: Date.now() };
  session.timer = setInterval(tick, 1000);
  showTask();
}

// Zählt nur Zeit, in der wirklich geübt wird.
function tick() {
  if (!session || document.hidden || Date.now() - session.touched > 45000) return;
  today().seconds++;
  save();
  if (secondsLeft() <= 0) finishRound(true);
}

function stopSession() {
  if (!session) return;
  clearInterval(session.timer);
  clearTimeout(session.next);
  session = null;
  save();
}

function showTask() {
  const task = session.queue[0];
  if (!task) return finishRound(false);
  session.input = '';
  session.locked = false;
  session.start = Date.now();
  render(`
    <div class="topbar"><button class="link" id="quit">✕ Beenden</button><span>${Math.min(session.done + 1, session.total)} / ${session.total}</span></div>
    <div class="bar"><i style="width:${100 * session.done / session.total}%"></i></div>
    <div class="mini">${figure(moodOf(state.needs))}</div>
    ${task.retry ? '<p class="small">Noch einmal, du schaffst das!</p>' : '<p class="small">&nbsp;</p>'}
    <div class="task">${task.text}</div>
    <div class="answer" id="answer">&nbsp;</div>
    <div class="feedback" id="feedback"></div>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'OK'].map(k => `<button data-k="${k}" class="${k === 'OK' ? 'ok' : ''}">${k}</button>`).join('')}</div>`, 'play');
  on('#quit', () => { stopSession(); home(); });
  on('.keys button', el => press(el.dataset.k));
}

function press(k) {
  if (!session || session.locked) return;
  session.touched = Date.now();
  if (k === 'OK') return check();
  if (k === '⌫') session.input = session.input.slice(0, -1);
  else if (session.input.length < 4) session.input += k;
  document.getElementById('answer').textContent = session.input || '\u00a0';
}

function check() {
  if (session.input === '') return;
  session.locked = true;
  const task = session.queue.shift();
  const ms = Date.now() - session.start;
  const correct = Number(session.input) === task.answer;
  const fb = document.getElementById('feedback');
  const answer = document.getElementById('answer');

  if (!task.retry) {
    const d = today();
    const op = d.ops[task.op] || (d.ops[task.op] = { n: 0, c: 0, ms: 0 });
    d.tasks++; op.n++; op.ms += Math.min(ms, 60000);
    if (correct) { d.correct++; op.c++; session.correct++; }
    recordAnswer(state, task, correct, ms, dayKey());
    session.done++;
  }

  if (correct) {
    const fast = !task.retry && ms <= FAST_MS;
    state.coins += fast ? 2 : 1;
    session.coins += fast ? 2 : 1;
    answer.classList.add('good');
    fb.textContent = fast ? '⚡ Blitzschnell richtig!' : 'Richtig!';
    save();
    session.next = setTimeout(showTask, 800);
  } else {
    answer.classList.add('bad');
    fb.innerHTML = `Richtig ist <b>${task.answer}</b>.<br><span class="small">${task.hint}</span><br><button class="primary" id="weiter">Weiter</button>`;
    document.querySelector('.keys').hidden = true;
    // Aufgabe kommt kurz darauf noch einmal
    if (!task.retry) session.queue.splice(2, 0, { ...task, retry: true });
    save();
    on('#weiter', () => { session.touched = Date.now(); showTask(); });
  }
}

function finishRound(timeUp) {
  const s = session;
  stopSession();
  const d = today();
  const complete = s.done >= s.total;
  if (complete) { d.rounds++; state.coins += 10; s.coins += 10; }
  let bonus = '';
  if (!d.goal && (d.rounds >= GOAL_ROUNDS || secondsLeft() <= 0)) {
    d.goal = true;
    const extra = 10 + Math.min(streak(state.days, dayKey()), 7) * 3;
    state.coins += extra;
    bonus = `<p class="note">🎉 Tagesziel erreicht! Serien-Bonus: ${extra} 🪙</p>`;
  }
  save();
  render(`
    <h1>${timeUp ? 'Zeit für heute um!' : 'Runde geschafft!'}</h1>
    <div class="stage hop">${figure('happy')}</div>
    <p class="big">${s.correct} von ${s.done} beim ersten Versuch richtig</p>
    <p class="big">+${s.coins} 🪙 für ${esc(state.petName)}</p>
    ${bonus}
    <button class="primary" id="home">Weiter</button>`);
  on('#home', home);
}

/* ---------- Einmaleins-Karte ---------- */
function factMap(back) {
  const cell = (a, b) => {
    const f = state.facts[factKey(a, b)];
    const cls = !f ? '' : f.box >= 4 ? 'g' : f.box >= 2 ? 'y' : 'r';
    return `<td class="${cls}">${a * b}</td>`;
  };
  const nums = Array.from({ length: 10 }, (_, i) => i + 1);
  render(`
    <div class="topbar"><button class="link" id="back">‹ Zurück</button></div>
    <h1>Mein Einmaleins</h1>
    <table class="map"><tr><th>·</th>${nums.map(n => `<th>${n}</th>`).join('')}</tr>
      ${nums.map(a => `<tr><th>${a}</th>${nums.map(b => cell(a, b)).join('')}</tr>`).join('')}</table>
    <p class="small"><span class="dot g"></span>sitzt &nbsp;<span class="dot y"></span>fast &nbsp;<span class="dot r"></span>üben &nbsp;<span class="dot"></span>neu</p>
    <p>Freigeschaltete Reihen: ${unlockedTables(state.tableGroups).sort((a, b) => a - b).join(', ')}</p>`);
  on('#back', back);
}

/* ---------- Elternbereich ---------- */
function askPin() {
  render(`
    <div class="topbar"><button class="link" id="back">‹ Zurück</button></div>
    <h1>Elternbereich</h1>
    <label>PIN<input id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>
    <p class="error" id="err"></p>
    <button class="primary" id="ok">Öffnen</button>`);
  on('#back', home);
  on('#ok', () => {
    if (document.getElementById('pin').value === state.pin) parents();
    else document.getElementById('err').textContent = 'Die PIN stimmt nicht.';
  });
}

const OP_NAMES = { add: 'Plus', sub: 'Minus', mul: 'Mal', div: 'Geteilt' };

function lastDays(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({ date: d, ...(state.days[dayKey(d)] || { seconds: 0, tasks: 0, correct: 0, goal: false, ops: {} }) });
  }
  return out;
}

function summary(days) {
  const active = days.filter(d => d.tasks > 0);
  const sum = f => active.reduce((s, d) => s + f(d), 0);
  const tasks = sum(d => d.tasks);
  return {
    active: active.length, goals: days.filter(d => d.goal).length, tasks,
    minutes: Math.round(sum(d => d.seconds) / 60),
    rate: tasks ? Math.round(100 * sum(d => d.correct) / tasks) : 0,
  };
}

function reportText() {
  const w = summary(lastDays(7));
  return `Pfotenherz – Wochenbericht von ${state.child}\nGeübt an ${w.active} von 7 Tagen (Tagesziel ${w.goals}×)\n${w.tasks} Aufgaben in ${w.minutes} Minuten, ${w.rate} % richtig\nTier rundum versorgt an ${lastDays(7).filter(d => d.cared).length} Tagen`;
}

function parents() {
  const two = lastDays(14);
  const month = lastDays(30);
  const w = summary(lastDays(7));
  const m = summary(month);
  const ops = Object.keys(OP_NAMES).map(op => {
    const t = month.reduce((a, d) => {
      const o = d.ops[op];
      if (o) { a.n += o.n; a.c += o.c; a.ms += o.ms; }
      return a;
    }, { n: 0, c: 0, ms: 0 });
    return `<tr><th>${OP_NAMES[op]}</th><td>${t.n}</td><td>${t.n ? Math.round(100 * t.c / t.n) + ' %' : '–'}</td><td>${t.n ? (t.ms / t.n / 1000).toFixed(1).replace('.', ',') + ' s' : '–'}</td></tr>`;
  }).join('');
  const hard = Object.entries(state.facts).filter(([, f]) => f.wrong > 0 && f.box < 4)
    .sort((a, b) => b[1].wrong - a[1].wrong).slice(0, 8).map(([k]) => k.replace('x', ' · '));
  const max = Math.max(1, ...two.map(d => d.tasks));
  const history = month.filter(d => d.tasks > 0).reverse().map(d =>
    `<tr><th>${d.date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}</th><td>${Math.ceil(d.seconds / 60)} min</td><td>${d.correct}/${d.tasks}</td><td>${d.goal ? '✅' : '–'}</td></tr>`).join('');
  render(`
    <div class="topbar"><button class="link" id="back">‹ Zurück</button></div>
    <h1>Statistik</h1>
    <table class="stats"><tr><th></th><td>7 Tage</td><td>30 Tage</td></tr>
      <tr><th>Geübte Tage</th><td>${w.active}</td><td>${m.active}</td></tr>
      <tr><th>Tagesziel erreicht</th><td>${w.goals}</td><td>${m.goals}</td></tr>
      <tr><th>Tier versorgt</th><td>${lastDays(7).filter(d => d.cared).length}</td><td>${month.filter(d => d.cared).length}</td></tr>
      <tr><th>Aufgaben</th><td>${w.tasks}</td><td>${m.tasks}</td></tr>
      <tr><th>Minuten</th><td>${w.minutes}</td><td>${m.minutes}</td></tr>
      <tr><th>Richtig</th><td>${w.rate} %</td><td>${m.rate} %</td></tr></table>
    <h2>Aufgaben der letzten 14 Tage</h2>
    <div class="chart">${two.map(d => `<div><span>${d.tasks || ''}</span><i style="height:${90 * d.tasks / max}px"><b style="height:${d.tasks ? 100 * d.correct / d.tasks : 0}%"></b></i><small>${d.date.getDate()}.</small></div>`).join('')}</div>
    <p class="small">Dunkler Anteil = richtig</p>
    <h2>Rechenarten (30 Tage)</h2>
    <table class="stats"><tr><th></th><td>Anzahl</td><td>Richtig</td><td>Ø Zeit</td></tr>${ops}</table>
    <h2>Schwierige Malaufgaben</h2>
    <p>${hard.length ? hard.join(' &nbsp;|&nbsp; ') : 'Noch keine.'}</p>
    <button id="map">Einmaleins-Karte</button>
    <h2>Verlauf</h2>
    ${history ? `<table class="stats">${history}</table>` : '<p>Noch keine Übungen.</p>'}
    <h2>Verwaltung</h2>
    <button id="pause">${state.pause ? 'Urlaubsbetreuung beenden' : 'Urlaubsbetreuung einschalten'}</button>
    <p class="small">${state.pause ? 'Aktiv: Das Tier bekommt gerade keinen Hunger.' : 'Für Ferien oder Krankheit: Das Tier leidet dann nicht.'}</p>
    <button id="share">Wochenbericht teilen</button>
    <button id="remindBtn">Erinnerung einrichten</button>
    <button id="backup">Datensicherung speichern</button>
    <label class="filebtn">Datensicherung laden<input type="file" id="restore" accept=".json,application/json" hidden></label>
    <p class="error" id="err"></p>`);
  on('#back', home);
  on('#map', () => factMap(parents));
  on('#remindBtn', () => reminderScreen(false));
  on('#pause', () => { updateNeeds(state.needs, state.pause); state.pause = !state.pause; save(); parents(); });
  on('#share', () => shareText(reportText()));
  on('#backup', () => download('pfotenherz-sicherung.json', JSON.stringify(state), 'application/json'));
  document.getElementById('restore').addEventListener('change', async e => {
    try {
      const data = JSON.parse(await e.target.files[0].text());
      if (!SPECIES[data.pet] || typeof data.days !== 'object') throw new Error('Format');
      for (const k of ['coins', 'tableGroups']) data[k] = Number(data[k]) || 0;
      data.tableGroups = Math.min(TABLE_GROUPS.length, Math.max(1, data.tableGroups));
      if (!confirm('Aktuellen Stand durch die Sicherung ersetzen?')) return;
      state = { ...fresh(), ...data };
      state.needs = { ...newNeeds(), ...state.needs };
      save();
      home();
    } catch { document.getElementById('err').textContent = 'Diese Datei ist keine gültige Sicherung.'; }
  });
}

async function shareText(text) {
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); alert('Bericht kopiert.'); }
  } catch { /* Teilen abgebrochen */ }
}

function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---------- Erinnerung ---------- */
function icsText(time) {
  const [h, m] = time.split(':');
  const start = dayKey().replace(/-/g, '') + `T${h}${m}00`;
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pfotenherz//DE', 'BEGIN:VEVENT',
    'UID:pfotenherz-taeglich@local', `DTSTAMP:${stamp}`, `DTSTART:${start}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    'SUMMARY:Pfotenherz: dein Tier wartet 🐾', 'DESCRIPTION:Kümmern und Kopfrechnen',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Dein Tier wartet auf dich', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

function reminderScreen(first) {
  render(`
    <h1>Tägliche Erinnerung</h1>
    <label>Uhrzeit<input id="time" type="time" value="${esc(state.remind)}"></label>
    <button class="primary" id="ics">Kalendereintrag erstellen</button>
    <p class="small">Tippe danach auf „Alle hinzufügen“ bzw. „Zum Kalender hinzufügen“.</p>
    <p class="note">Klappt das nicht? Öffne die App <b>Erinnerungen</b>, lege „Pfotenherz“ an, stelle die Uhrzeit ein und wähle <b>Wiederholen: Täglich</b>.</p>
    <button id="done">${first ? 'Weiter zum Tier' : 'Zurück'}</button>`);
  const remember = () => { state.remind = document.getElementById('time').value || state.remind; save(); };
  on('#ics', () => { remember(); download('pfotenherz.ics', icsText(state.remind), 'text/calendar'); });
  on('#done', () => { remember(); first ? home() : parents(); });
}

/* ---------- Start ---------- */
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && session) session.touched = Date.now();
  if (!document.hidden && !session && $app.querySelector('nav')) home(); // neuer Tag
});
document.addEventListener('keydown', e => {
  if (!session) return;
  if (/^\d$/.test(e.key)) press(e.key);
  else if (e.key === 'Backspace') press('⌫');
  else if (e.key === 'Enter') { e.preventDefault(); press('OK'); }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

state.pet ? home() : setup();
