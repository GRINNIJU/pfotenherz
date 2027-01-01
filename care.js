// Tamagotchi-Spiel: Bedürfnisse, Pflege, Spielzeug und Ausflüge.
'use strict';

const FOOD_PRICE = 10;
const MEDICINE_PRICE = 10;
const TOYS = {
  ball:   { name: 'Ball',        price: 0,  icon: '⚽' },
  seil:   { name: 'Zerrseil',    price: 30, icon: '🪢' },
  teddy:  { name: 'Kuschelbär',  price: 50, icon: '🧸' },
  puzzle: { name: 'Knobelspiel', price: 60, icon: '🧩' },
  frisbee:{ name: 'Frisbee',     price: 70, icon: '🥏' },
};
const TRIPS = {
  wiese: { name: 'Blumenwiese', price: 20, icon: '🌼', text: 'jagt Schmetterlinge und wälzt sich im Gras.' },
  wald:  { name: 'Wald',        price: 30, icon: '🌲', text: 'schnuppert an Tannenzapfen und findet eine Feder.' },
  see:   { name: 'Badesee',     price: 30, icon: '🏖️', text: 'planscht im Wasser und schüttelt sich direkt neben dir.' },
};
const CARE_STEPS = { fed: 'Gefüttert', stroked: 'Gestreichelt', time: 'Zeit geschenkt', play: 'Beschäftigt' };

const newNeeds = () => ({ satt: 40, liebe: 40, naehe: 40, spass: 40, gesund: 100, gewicht: 100, last: Date.now() });
const clamp = (v, min = 0) => Math.max(min, Math.min(100, v));

// Rechnet die Bedürfnisse seit dem letzten Besuch stundenweise fort. Nachts schläft das Tier.
function updateNeeds(c, paused, now = Date.now()) {
  if (paused || now < c.last) { c.last = now; return c; }
  let t = Math.max(c.last, now - 30 * 86400000);
  while (t < now) {
    const step = Math.min(3600000, now - t);
    const hour = new Date(t).getHours();
    const f = step / 3600000 * (hour >= 21 || hour < 7 ? 0.25 : 1);
    c.satt = clamp(c.satt - 4 * f);
    for (const k of ['liebe', 'naehe', 'spass']) c[k] = clamp(c[k] - 3.5 * f);
    const empty = ['satt', 'liebe', 'naehe', 'spass'].filter(k => c[k] < 15).length;
    if (c.satt < 15 || empty >= 2) c.gesund = clamp(c.gesund - 2 * f, 5);
    else if (!empty) c.gesund = clamp(c.gesund + 2 * f);
    if (c.satt < 25) c.gewicht = clamp(c.gewicht - 1.5 * f, 60);
    else if (c.satt > 50) c.gewicht = clamp(c.gewicht + f);
    t += step;
  }
  c.last = now;
  return c;
}

function moodOf(c) {
  if (c.gesund < 50) return 'sick';
  const low = Math.min(c.satt, c.liebe, c.naehe, c.spass);
  return low < 30 ? 'sad' : low >= 60 ? 'happy' : 'normal';
}

function speech(c) {
  if (state.pause) return 'Ich bin in der Urlaubsbetreuung und werde gut versorgt.';
  if (c.gesund < 50) return 'Mir ist ganz flau … Medizin und etwas Futter helfen mir.';
  const needs = [
    [c.satt, 'Mein Magen knurrt. Hast du etwas für mich?'],
    [c.liebe, 'Ich hätte so gern ein paar Streicheleinheiten.'],
    [c.naehe, 'Bleibst du ein bisschen bei mir?'],
    [c.spass, 'Mir ist langweilig. Spielen wir?'],
  ].sort((a, b) => a[0] - b[0]);
  if (needs[0][0] < 60) return needs[0][1];
  return 'Mir geht es richtig gut. Schön, dass du da bist!';
}

function careToday() {
  const d = today();
  return d.care || (d.care = {});
}

function done(step) {
  careToday()[step] = true;
  const d = today();
  if (!d.cared && Object.keys(CARE_STEPS).every(k => d.care[k])) {
    d.cared = true;
    d.justCared = true;
  }
  save();
}

function careStreak() {
  return streak(Object.fromEntries(Object.entries(state.days).map(([k, d]) => [k, { goal: d.cared }])), dayKey());
}

function figure(mood) {
  return petSvg(state.pet, mood, state.needs.gewicht);
}

function home(message) {
  leaveActivity();
  const c = updateNeeds(state.needs, state.pause);
  const d = state.days[dayKey()] || { rounds: 0, goal: false };
  const care = d.care || {};
  const left = secondsLeft();
  const n = careStreak();
  const meter = (label, v) => `<div class="meter"><span>${label}</span><div class="bar ${v < 30 ? 'low' : v < 60 ? 'mid' : ''}"><i style="width:${Math.round(v)}%"></i></div></div>`;
  let note = typeof message === 'string' ? message : '';
  if (d.justCared) { note = `💞 ${state.petName} ist heute rundum versorgt. Danke!`; delete d.justCared; }
  save();
  render(`
    <div class="topbar"><span class="chip">💞 ${n} ${n === 1 ? 'Tag' : 'Tage'}</span><span class="chip">🪙 ${state.coins}</span></div>
    <h1>${esc(state.petName)}</h1>
    <p class="bubble">${speech(c)}</p>
    <div class="stage pet-touch" id="petArea">${figure(moodOf(c))}</div>
    <p class="small" id="hint">${note ? esc(note) : 'Streichle mit dem Finger über dein Tier.'}</p>
    ${c.gewicht < 85 ? `<p class="small">⚖️ ${esc(state.petName)} hat abgenommen.</p>` : ''}
    <div class="meters">${meter('🍖 Satt', c.satt)}${meter('🤲 Kuscheln', c.liebe)}${meter('⏳ Zeit', c.naehe)}${meter('🎈 Spaß', c.spass)}${meter('❤️ Gesund', c.gesund)}</div>
    <div class="actions">
      <button id="feed">🍖 Füttern (${FOOD_PRICE} 🪙)</button>
      <button id="time">🛋️ Zeit verbringen</button>
      <button id="fun">🎾 Spielen &amp; Ausflug</button>
      ${c.gesund < 60 ? `<button id="med">💊 Medizin (${MEDICINE_PRICE} 🪙)</button>` : ''}
    </div>
    <p class="checks">${Object.entries(CARE_STEPS).map(([k, label]) => `<span class="${care[k] ? 'on' : ''}">${care[k] ? '✓' : '○'} ${label}</span>`).join('')}</p>
    <p>${d.goal ? '✅ Rechenziel geschafft!' : `Rechenziel: ${Math.min(d.rounds, GOAL_ROUNDS)} von ${GOAL_ROUNDS} Runden`}
      <br><span class="small">Heute noch ${Math.ceil(left / 60)} von 10 Minuten</span></p>
    ${left > 0
      ? '<button class="primary" id="play">Rechnen &amp; Münzen verdienen</button>'
      : '<p class="note">Für heute ist genug gerechnet. Kümmern darfst du dich weiter.</p>'}
    <nav><button id="map">🗺️<span>Einmaleins</span></button><button id="parents">🔒<span>Eltern</span></button></nav>`);
  on('#play', startRound);
  on('#feed', feed);
  on('#time', spendTime);
  on('#fun', funScreen);
  on('#med', medicine);
  on('#map', () => factMap(home));
  on('#parents', askPin);
  stroking();
}

// Liefert true, wenn bezahlt wurde, sonst eine Erklärung.
function pay(price) {
  if (state.coins < price) return `Dafür fehlen noch ${price - state.coins} Münzen. Eine Rechenrunde hilft!`;
  state.coins -= price;
  return true;
}

function feed() {
  const c = updateNeeds(state.needs, state.pause);
  // Die erste Mahlzeit des Tages ist immer möglich, sonst ließe sich der Tag nicht abschließen.
  if (c.satt > 85 && careToday().fed) return home(`${state.petName} ist gerade pappsatt.`);
  const paid = pay(FOOD_PRICE);
  if (paid !== true) return home(paid);
  c.satt = clamp(c.satt + 70);
  done('fed');
  home(`Mampf! ${state.petName} hat es geschmeckt.`);
}

function medicine() {
  const paid = pay(MEDICINE_PRICE);
  if (paid !== true) return home(paid);
  state.needs.gesund = clamp(state.needs.gesund + 40);
  save();
  home(`${state.petName} fühlt sich schon besser.`);
}

function stroking() {
  const area = document.getElementById('petArea');
  let way = 0, last = null, finished = false;
  const add = px => {
    if (finished) return;
    way += px;
    if (way < 900) return;
    finished = true;
    state.needs.liebe = clamp(state.needs.liebe + 70);
    done('stroked');
    home(`💗 ${state.petName} schmiegt sich an deine Hand.`);
  };
  area.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; add(60); });
  area.addEventListener('pointermove', e => {
    if (!last || !e.buttons) return;
    add(Math.hypot(e.clientX - last[0], e.clientY - last[1]));
    last = [e.clientX, e.clientY];
    if (!finished) area.classList.add('stroked');
  });
  ['pointerup', 'pointercancel'].forEach(t => area.addEventListener(t, () => { last = null; area.classList.remove('stroked'); }));
}

let activity = null;
function leaveActivity() {
  clearInterval(activity);
  activity = null;
}

const MOMENTS = [
  'legt den Kopf auf dein Knie.',
  'atmet ganz ruhig neben dir.',
  'schaut dich an und blinzelt langsam.',
  'kuschelt sich noch etwas näher.',
  'gähnt und fühlt sich sicher bei dir.',
  'stupst dich vorsichtig an.',
];

function spendTime() {
  const total = 45;
  let seconds = 0;
  render(`
    <div class="topbar"><button class="link" id="back">‹ Zurück</button></div>
    <h1>Zeit für euch</h1>
    <div class="stage breathe">${figure('happy')}</div>
    <p class="big" id="moment">${esc(state.petName)} freut sich, dass du bleibst.</p>
    <div class="bar"><i id="progress" style="width:0"></i></div>
    <p class="small">Erzähl ${esc(state.petName)} in Gedanken von deinem Tag.</p>`);
  on('#back', home);
  activity = setInterval(() => {
    if (document.hidden) return;
    seconds++;
    document.getElementById('progress').style.width = `${100 * seconds / total}%`;
    if (seconds % 8 === 0) document.getElementById('moment').textContent = `${state.petName} ${pick(MOMENTS)}`;
    if (seconds < total) return;
    updateNeeds(state.needs, state.pause);
    state.needs.naehe = clamp(state.needs.naehe + 70);
    done('time');
    home(`Diese Zeit hat ${state.petName} gutgetan.`);
  }, 1000);
}

function funScreen(message) {
  render(`
    <div class="topbar"><button class="link" id="back">‹ Zurück</button><span class="chip">🪙 ${state.coins}</span></div>
    <h1>Spielen &amp; Ausflug</h1>
    <p class="small">${typeof message === 'string' ? esc(message) : 'Abwechslung hilft am besten gegen Langeweile.'}</p>
    <h2>Spielzeug</h2>
    <div class="items">${Object.entries(TOYS).map(([id, t]) => `<div class="item"><span class="icon">${t.icon}</span><span>${t.name}</span>
      <button data-toy="${id}">${state.toys.includes(id) ? 'Spielen' : `Kaufen ${t.price} 🪙`}</button></div>`).join('')}</div>
    <h2>Ausflüge</h2>
    <div class="items">${Object.entries(TRIPS).map(([id, t]) => `<div class="item"><span class="icon">${t.icon}</span><span>${t.name}</span>
      <button data-trip="${id}">Los ${t.price} 🪙</button></div>`).join('')}</div>`);
  on('#back', home);
  on('[data-toy]', el => useToy(el.dataset.toy));
  on('[data-trip]', el => goOnTrip(el.dataset.trip));
}

// Warnt, bevor das Futtergeld für heute ausgegeben wird.
function keepsFoodMoney(price) {
  if (careToday().fed || state.coins - price >= FOOD_PRICE || state.coins < price) return true;
  return confirm(`Danach reicht es nicht mehr für das Futter von ${state.petName}. Trotzdem ausgeben?`);
}

function useToy(id) {
  const toy = TOYS[id];
  if (!state.toys.includes(id)) {
    if (!keepsFoodMoney(toy.price)) return;
    const paid = pay(toy.price);
    if (paid !== true) return funScreen(paid);
    state.toys.push(id);
    save();
    return funScreen(`${toy.name} gehört jetzt euch. Tippe auf „Spielen“.`);
  }
  updateNeeds(state.needs, state.pause);
  const same = state.lastToy === id;
  state.needs.spass = clamp(state.needs.spass + (same ? 35 : 60));
  state.lastToy = id;
  done('play');
  home(same ? `${toy.icon} Schon wieder ${toy.name}? ${state.petName} wünscht sich Abwechslung.` : `${toy.icon} Das war ein tolles Spiel!`);
}

function goOnTrip(id) {
  const trip = TRIPS[id];
  if (!keepsFoodMoney(trip.price)) return;
  const paid = pay(trip.price);
  if (paid !== true) return funScreen(paid);
  updateNeeds(state.needs, state.pause);
  state.needs.spass = clamp(state.needs.spass + 80);
  state.needs.naehe = clamp(state.needs.naehe + 20);
  done('play');
  render(`
    <h1>${trip.icon} ${trip.name}</h1>
    <div class="stage hop">${figure('happy')}</div>
    <p class="big">${esc(state.petName)} ${trip.text}</p>
    <button class="primary" id="back">Nach Hause</button>`);
  on('#back', home);
}
