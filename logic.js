// Reine Rechen- und Lernlogik (ohne Oberfläche).
'use strict';

const LIMIT_SECONDS = 600;          // höchstens 10 Minuten pro Tag
const ROUND_SIZE = 12;              // Aufgaben je Runde
const GOAL_ROUNDS = 2;              // Tagesziel
const FAST_MS = 6000;               // Blitz-Bonus
const TABLE_GROUPS = [[2, 5, 10], [3, 4], [6, 9], [7, 8], [11, 12]];
const BOX_DAYS = [0, 0, 1, 3, 7, 14];

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = list => list[rnd(0, list.length - 1)];

function dayKey(date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function daysBetween(a, b) {
  return Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86400000);
}

const factKey = (a, b) => `${Math.min(a, b)}x${Math.max(a, b)}`;

function factsOfTable(t) {
  const out = [];
  for (let f = 1; f <= 10; f++) out.push(factKey(t, f));
  return out;
}

function unlockedTables(groups) {
  return TABLE_GROUPS.slice(0, groups).flat();
}

function pickFact(state, today, used) {
  const tables = unlockedTables(state.tableGroups);
  const newest = TABLE_GROUPS[state.tableGroups - 1];
  const keys = [...new Set(tables.flatMap(factsOfTable))].filter(k => !used.has(k));
  const weights = keys.map(k => {
    const f = state.facts[k];
    const [a, b] = k.split('x').map(Number);
    let w;
    if (!f) w = 4;
    else if (daysBetween(f.last, today) >= BOX_DAYS[f.box]) w = 8 - f.box;
    else w = 0.3;
    if (newest.includes(a) || newest.includes(b)) w *= 1.6;
    if (a === 1 || b === 1) w *= 0.25;
    return w;
  });
  let r = Math.random() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < keys.length; i++) {
    r -= weights[i];
    if (r <= 0) return keys[i];
  }
  return keys[keys.length - 1];
}

function addTask(level) {
  let a, b;
  if (level <= 1) { a = rnd(2, 15); b = rnd(2, 20 - a); }
  else if (level === 2) { a = rnd(2, 7) * 10 + rnd(1, 5); b = rnd(1, 9 - (a % 10)); }
  else if (level === 3) { a = rnd(1, 8) * 10 + rnd(3, 9); b = rnd(10 - (a % 10), 9); }
  else if (level === 4) { a = rnd(1, 5) * 10 + rnd(1, 5); b = rnd(1, 8 - Math.floor(a / 10)) * 10 + rnd(1, 9 - (a % 10)); }
  else { a = rnd(1, 6) * 10 + rnd(3, 9); b = rnd(1, 8 - Math.floor(a / 10)) * 10 + rnd(10 - (a % 10), 9); }
  return { a, b, result: a + b };
}

function makeTask(op, state, today, used) {
  if (op === 'mul' || op === 'div') {
    const key = pickFact(state, today, used);
    used.add(key);
    let [a, b] = key.split('x').map(Number);
    if (Math.random() < 0.5) [a, b] = [b, a];
    if (op === 'mul') return { op, key, text: `${a} · ${b} = ?`, answer: a * b, hint: mulHint(a, b) };
    return { op, key, text: `${a * b} : ${a} = ?`, answer: b, hint: `Denk an die Malaufgabe: ${a} · ${b} = ${a * b}` };
  }
  const level = state.levels[op];
  const base = addTask(Math.min(level, 5));
  const gap = level >= 6 && Math.random() < 0.5;
  if (op === 'add') {
    const { a, b, result } = base;
    if (gap) return { op, text: `${a} + ? = ${result}`, answer: b, hint: `Rechne rückwärts: ${result} − ${a} = ${b}` };
    return { op, text: `${a} + ${b} = ?`, answer: result, hint: splitHint(a, b, '+') };
  }
  const { a: x, b, result: a } = base;  // Minus ist die Umkehrung von Plus
  if (gap) return { op, text: `${a} − ? = ${x}`, answer: b, hint: `Rechne: ${a} − ${x} = ${b}` };
  return { op, text: `${a} − ${b} = ?`, answer: x, hint: splitHint(a, b, '−') };
}

function splitHint(a, b, sign) {
  const calc = (x, y) => sign === '+' ? x + y : x - y;
  const tens = Math.floor(b / 10) * 10;
  const ones = b % 10;
  if (tens && ones) return `Erst die Zehner: ${a} ${sign} ${tens} = ${calc(a, tens)}, dann ${sign} ${ones} = ${calc(a, b)}`;
  return `${a} ${sign} ${b} = ${calc(a, b)}`;
}

function mulHint(a, b) {
  if (a === 9 || b === 9) { const o = a === 9 ? b : a; return `10 · ${o} = ${10 * o}, dann ${o} abziehen: ${9 * o}`; }
  if (a > 5 && a !== 10) return `5 · ${b} = ${5 * b} und ${a - 5} · ${b} = ${(a - 5) * b}, zusammen ${a * b}`;
  if (b > 5 && b !== 10) return `${a} · 5 = ${a * 5} und ${a} · ${b - 5} = ${a * (b - 5)}, zusammen ${a * b}`;
  return `${a} · ${b} = ${a * b}`;
}

function makeRound(state, today) {
  const used = new Set();
  const ops = ['mul', 'mul', 'mul', 'mul', 'mul', 'div', 'div', 'div', 'add', 'add', 'sub', 'sub'];
  for (let i = ops.length - 1; i > 0; i--) {
    const j = rnd(0, i);
    [ops[i], ops[j]] = [ops[j], ops[i]];
  }
  return ops.slice(0, ROUND_SIZE).map(op => makeTask(op, state, today, used));
}

// Lernfortschritt nach dem ersten Versuch einer Aufgabe festhalten.
function recordAnswer(state, task, correct, ms, today) {
  if (task.key) {
    const f = state.facts[task.key] || { box: 1, last: today, wrong: 0 };
    if (!correct) { f.box = 1; f.wrong++; }
    else if (ms <= FAST_MS * 2) f.box = Math.min(5, f.box + 1);
    f.last = today;
    state.facts[task.key] = f;
    const tables = unlockedTables(state.tableGroups);
    const keys = [...new Set(tables.flatMap(factsOfTable))];
    const safe = keys.filter(k => (state.facts[k]?.box || 0) >= 3).length;
    if (state.tableGroups < TABLE_GROUPS.length && safe >= keys.length * 0.8) state.tableGroups++;
  } else {
    const hist = state.recent[task.op];
    hist.push(correct ? 1 : 0);
    if (hist.length > 10) hist.shift();
    const right = hist.reduce((s, v) => s + v, 0);
    if (hist.length === 10 && right >= 9 && state.levels[task.op] < 6) { state.levels[task.op]++; hist.length = 0; }
    else if (hist.length >= 8 && right <= hist.length / 2 && state.levels[task.op] > 1) { state.levels[task.op]--; hist.length = 0; }
  }
}

function streak(days, today) {
  const d = new Date(today + 'T12:00:00');
  if (!days[today]?.goal) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days[dayKey(d)]?.goal) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
