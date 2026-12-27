/* The Living Library: interface, one account for every book, the voice guide, music, journey and daily wisdom. */
import { BOOKS, AUTHOR, isOpen, now, celebrating, UPCOMING } from './books.js';
import { createSound, INSTRUMENTS, STYLES, COLLECTIONS, WORLD_STYLE } from './sound.js';
import { WISDOM } from './wisdom.js';

const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROLES = ['Church member', 'Student', 'Professional', 'Entrepreneur', 'Pastor / Church leader', 'Parent', 'Other'];
const NAME = 'The Living Library', SITE = 'https://onnijoseph.github.io/';
const sound = createSound();
const wait = ms => new Promise(r => setTimeout(r, ms));
const LBL = { on: true, els: null }; const lblCheck = () => { const el = $('#labels'); LBL.on = !!el && getComputedStyle(el).display !== 'none'; }; addEventListener('resize', lblCheck);
/* ---------- immersive view ---------- */
function immUI(s) {
  if ('on' in s) { document.body.classList.toggle('imm', s.on); $('#immHint').innerHTML = s.on ? hintText(false) : ''; $('#immCap').textContent = ''; if (!s.on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (s.on) { sound.tap(); setTimeout(() => $('#immHint').classList.add('fade'), 6500); } else $('#immHint').classList.remove('fade'); }
  if (s.gyro) $('#immHint').innerHTML = hintText(true);
}
const hintText = gyro => `<b>🥽 You are inside the library</b>${gyro ? 'Turn and tilt your phone to look around.' : (matchMedia('(pointer:coarse)').matches ? 'Drag to look around.' : 'Drag to look around, or use the arrow keys to walk.')}<br>Tap the floor to walk there. Hold your gaze on a book to step inside.`;
function gazeUI(tg, k) { const r = $('#reticle'); r.style.setProperty('--k', (k * 360).toFixed(0) + 'deg'); r.classList.toggle('on', !!tg);
  $('#immCap').textContent = !tg ? '' : tg.st ? { study: "🖋️ The author's study", soon: '🔮 Coming soon', bible: '📜 The Holy Bible', hymns: '🎶 The Hymn Book' }[tg.st] : BOOKS[tg.i].emoji + ' ' + BOOKS[tg.i].title; }
async function goImmersive() {
  if (!world || busy || touring) return; if (station) leaveStation(true);
  try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) { }
  try { if (document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { }
  world.immersive(true);
}
let world = null, cur = -1, station = null, user = null, profile = null, data = {}, busy = false, pending = null;
let pushedShelf = false, pushedModal = false;
function hallNow() { if (document.body.classList.contains('space') && cur >= 0) back(); else if (station) { leaveStation(); paintBar(); } }
function toHall() { if (pushedShelf) { history.back(); return; } hallNow(); }
addEventListener('popstate', () => { if (pushedModal) { pushedModal = false; closeModal(true); return; } if (pushedShelf) { pushedShelf = false; if (touring) endTour(); hallNow(); } });
function free() { busy = false; if (pending !== null) { const t = pending; pending = null; setTimeout(() => nav(t), 0); } }

/* ---------- reading positions and reading days (kept on this device and in the account) ---------- */
const localPos = id => { try { return JSON.parse(localStorage.getItem('onni-pos-' + id)) || null; } catch (e) { return null; } };
function posOf(b) { const a = localPos(b.id), c = data.progress && data.progress.pos && data.progress.pos[b.id]; if (a && c) return (a.t || 0) >= (c.t || 0) ? a : c; return a || c || null; }
function doneOf(b) { const p = data.progress || {}; const m = b.field ? (p[b.field] || {}).done : p.done; return m ? Object.values(m).filter(Boolean).length : 0; }
const enterUrl = b => { const p = posOf(b); return b.url + (p && p.h && p.h !== 'home' ? '#' + p.h : ''); };
function latest() { let best = null; BOOKS.forEach(b => { const p = posOf(b); if (p && p.h && p.h !== 'home' && isOpen(b) && (!best || p.t > best.p.t)) best = { b, p }; }); return best; }
function readingDays() { let a = []; try { a = JSON.parse(localStorage.getItem('onni-days') || '[]'); } catch (e) {} const c = Object.keys((data.progress && data.progress.days) || {}); return [...new Set(a.concat(c))].sort(); }
const dayKey = d => d.toISOString().slice(0, 10);
function streakOf(days) { const set = new Set(days); let d = new Date(), n = 0; if (!set.has(dayKey(d))) d.setUTCDate(d.getUTCDate() - 1); while (set.has(dayKey(d))) { n++; d.setUTCDate(d.getUTCDate() - 1); } return n; }

/* ---------- the reader's journey ---------- */
const LEVELS = [[0, 'Seeker', '🌱'], [60, 'Reader', '📖'], [180, 'Learner', '🕯️'], [360, 'Disciple', '🙏🏾'], [600, 'Steward', '🌾'], [900, 'Builder', '🏛️'], [1300, 'Elder', '👑'], [1800, 'Sage', '✨']];
function journey() {
  const open = BOOKS.filter(isOpen), done = BOOKS.map(doneOf), total = done.reduce((a, b) => a + b, 0), started = BOOKS.filter((b, i) => done[i] > 0 || posOf(b)).length;
  const finished = BOOKS.filter((b, i) => done[i] >= b.chapters).length, days = readingDays(), streak = streakOf(days);
  const xp = total * 10 + started * 20 + finished * 150 + days.length * 3 + streak * 5;
  let li = 0; LEVELS.forEach((l, i) => { if (xp >= l[0]) li = i; });
  const next = LEVELS[li + 1], pct = next ? Math.round((xp - LEVELS[li][0]) / (next[0] - LEVELS[li][0]) * 100) : 100;
  const badges = [
    ['🌱', 'First step', 'Read your first chapter', total >= 1], ['📖', 'Bookworm', 'Read 10 chapters', total >= 10], ['🔥', 'On fire', 'Read 3 days in a row', streak >= 3],
    ['🗓️', 'Faithful week', 'Read 7 days in a row', streak >= 7], ['🧭', 'Explorer', 'Open 3 different books', started >= 3], ['📚', 'Whole library', 'Start every open book', started >= open.length],
    ['🏅', 'Finisher', 'Finish a whole book', finished >= 1], ['💯', 'Centurion', 'Read 100 chapters', total >= 100], ['👑', 'Library elder', 'Finish every open book', finished >= open.length]];
  return { total, started, finished, days: days.length, streak, xp, level: LEVELS[li], li, next, pct, badges, done };
}

/* ---------- Firebase: one sign-up opens every book ---------- */
let auth = null, db = null;
try { firebase.initializeApp(window.CCC_FIREBASE); auth = firebase.auth(); db = firebase.firestore(); } catch (e) { console.warn(e); }
async function loadUser(u) {
  user = u; data = {}; profile = null;
  if (u) { try { const s = await db.collection('users').doc(u.uid).get(); data = s.exists ? s.data() : {}; profile = data; } catch (e) { console.warn(e); } }
  paintAcc(); paintDock(); if (cur >= 0 && document.body.classList.contains('space')) paintPanel(cur); if (station) paintStation(station);
  if ($('#modal').classList.contains('on') && modalKind === 'acc') paintModal();
}
if (auth) auth.onAuthStateChanged(loadUser);
const initials = s => (s || '').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '🙂';
function paintAcc() { const a = $('#acc'); if (user) { a.innerHTML = `<span aria-hidden="true">${journey().level[2]}</span> ${esc(initials(profile && profile.name || user.email))}`; a.className = 'tb glass'; a.setAttribute('aria-label', 'My account and journey'); } else { a.innerHTML = 'Sign up<span class="lg"> free</span>'; a.className = 'tb gold'; a.setAttribute('aria-label', 'Sign up free'); } }

/* ---------- the voice guide (an AI imitation of the author's voice), with subtitles ---------- */
let GUIDE = {}, voiceOn = localStorage.getItem('ll-voice') !== 'off', narr = null, narrStop = null;
fetch('guide/guide.json').then(r => r.json()).then(g => { GUIDE = g; }).catch(() => {});
let AUTH = {}; const authorReady = fetch('author/author.json', { cache: 'no-cache' }).then(r => r.json()).then(a => { AUTH = a || {}; }).catch(() => {});
const audio = new Audio(); audio.preload = 'auto';
function speak(key, force) {
  return new Promise(res => {
    const g = GUIDE[key]; if (!g || (!voiceOn && !force)) return res();
    stopSpeak(); const sub = $('#sub'), line = $('#subT');
    audio.src = g.src; audio.currentTime = 0; sound.duck(true); sub.classList.add('on'); sub.querySelector('.tag').textContent = g.real ? "🎙️ The author's own voice" : '🎙️ AI voice of the author';
    const upd = () => { const t = audio.currentTime, L = g.lines.find(l => t >= l[0] - 0.05 && t < l[1] + 0.35); line.textContent = L ? L[2] : ''; };
    const end = () => { audio.removeEventListener('timeupdate', upd); audio.removeEventListener('ended', end); sub.classList.remove('on'); sound.duck(false); narrStop = null; res(); };
    audio.addEventListener('timeupdate', upd); audio.addEventListener('ended', end); narrStop = end;
    audio.play().catch(end);
  });
}
function stopSpeak() { if (narrStop) { audio.pause(); narrStop(); } }
$('#subX').onclick = stopSpeak;
const spokenOnce = new Set();
const vkey = b => b.id === 'ccc' && isOpen(b) ? 'ccc_open' : b.id;

/* ---------- dock, labels, chips ---------- */
function paintDock() {
  $('#chips').innerHTML = BOOKS.map((b, i) => `<button class="chip glass" data-i="${i}" style="--c:${b.cover[1]}"><i>${b.emoji}</i><span>${esc(b.short)}<small>${isOpen(b) ? (doneOf(b) ? doneOf(b) + ' / ' + b.chapters + ' read' : 'Open now') : 'Opens 31 Dec'}</small></span></button>`).join('');
  $('#labels').innerHTML = BOOKS.map((b, i) => `<button class="lbl" data-i="${i}" tabindex="-1"><b>${esc(b.short)}</b><span>${isOpen(b) ? (posOf(b) ? 'Continue' : 'Open now') : 'Opens 31 Dec'}</span></button>`).join('')
    + `<button class="lbl st" data-st="study" tabindex="-1"><b>🖋️ The author's study</b></button><button class="lbl st" data-st="soon" tabindex="-1"><b>🔮 Coming soon</b></button><button class="lbl st" data-st="bible" tabindex="-1"><b>📜 The Holy Bible</b></button><button class="lbl st" data-st="hymns" tabindex="-1"><b>🎶 The Hymn Book</b></button>`;
  const L = latest(), c = $('#cont');
  if (L) { c.classList.add('on'); c.href = enterUrl(L.b); c.querySelector('b').textContent = `${L.b.short}${L.p.l ? ' · ' + L.p.l : ''}`; } else c.classList.remove('on');
}
document.addEventListener('click', e => { const t = e.target.closest('[data-i],[data-st],[data-hall]'); if (!t || touring || t.closest('#modal')) return; if (t.tagName === 'A') e.preventDefault(); nav(t.dataset.i != null ? +t.dataset.i : t.dataset.st || 'hall'); });
/* one way to move anywhere: books, stations or the hall. Taps made while moving are kept and run next. */
function nav(t) {
  if (touring) return; if (busy) { pending = t; return; }
  const inSpace = document.body.classList.contains('space') && cur >= 0;
  if (t !== 'hall' && !inSpace && !station && !pushedShelf) { history.pushState({ lib: 'shelf' }, '', location.href); pushedShelf = true; }
  if (typeof t === 'number') { if (inSpace) { if (t !== cur) jumpBook(t); } else if (station) jumpBook(t); else choose(t); return; }
  if (t === 'hall') { toHall(); return; }
  if (t === station) return; if (inSpace) jumpStation(t); else goStation(t);
}
function jumpBook(n) {
  stopSpeak(); const b = BOOKS[n]; if (station) leaveStation(true);
  if (!world) { cur = n; document.body.classList.add('space'); paintPanel(n); paintBar(); return; }
  busy = true; sound.tap(); navigator.vibrate && navigator.vibrate(10); $('#flash').classList.add('q'); flash(true, b.cover[2]);
  setTimeout(() => { cur = n; history.replaceState(null, '', '#' + b.id); world.enterSpace(b.id, b.theme === 'candles' || b.theme === 'kingdom' || b.theme === 'throne' ? 0.85 : 0.55); sound.mood(b.theme); paintNow();
    document.body.classList.remove('intro'); document.body.classList.add('space'); paintPanel(n); paintBar(); flash(false); setTimeout(() => $('#flash').classList.remove('q'), 320); free();
    if (!spokenOnce.has(b.id)) { spokenOnce.add(b.id); speak(vkey(b)); } }, 300);
}
function jumpStation(name) {
  stopSpeak(); busy = true; sound.tap(); navigator.vibrate && navigator.vibrate(10); $('#flash').classList.add('q'); flash(true, '#1a120c');
  setTimeout(() => { cur = -1; history.replaceState(null, '', location.pathname); document.body.classList.remove('space'); sound.mood('shop'); paintNow(); paintDock();
    station = name; document.body.classList.add('station'); paintStation(name); paintBar(); if (world) world.toStation(name); flash(false); setTimeout(() => $('#flash').classList.remove('q'), 320); free();
    if (!spokenOnce.has(name)) { spokenOnce.add(name); speak(name); } }, 300);
}
/* the shelf bar: every book and station, always in reach inside a book or a station */
const STN = [['bible', '📜', 'Bible'], ['hymns', '🎶', 'Hymns'], ['study', '🖋️', 'Author'], ['soon', '🔮', 'Soon']];
function paintBar() {
  const q = $('#qbar'); if (!q) return; const inSpace = document.body.classList.contains('space') && cur >= 0;
  q.innerHTML = `<button data-hall class="glass">🏛️ Hall</button>` + BOOKS.map((b, i) => `<button data-i="${i}" class="glass${inSpace && i === cur ? ' on' : ''}"${inSpace && i === cur ? ' aria-current="true"' : ''}>${b.emoji} ${esc(b.short)}</button>`).join('')
    + STN.map(([k, e, l]) => `<button data-st="${k}" class="glass${station === k ? ' on' : ''}"${station === k ? ' aria-current="true"' : ''}>${e} ${l}</button>`).join('');
  const on = q.querySelector('.on'); if (on) q.scrollLeft = on.offsetLeft - (q.clientWidth - on.offsetWidth) / 2;
}
$('#cont').onclick = e => { e.preventDefault(); leave($('#cont').href); };
{ let sw0 = null; const pn = $('#panel');
  pn.addEventListener('touchstart', e => { const t = e.touches[0]; sw0 = { x: t.clientX, y: t.clientY }; }, { passive: true });
  pn.addEventListener('touchend', e => { if (!sw0) return; const t = e.changedTouches[0], dx = t.clientX - sw0.x, dy = t.clientY - sw0.y; sw0 = null;
    if (cur >= 0 && document.body.classList.contains('space') && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) hop(dx < 0 ? 1 : -1); }, { passive: true }); }
$('#bibQ').onclick = e => { e.preventDefault(); let bp = null; try { bp = (JSON.parse(localStorage.getItem('onni-bible')) || {}).pos; } catch (x) { } leave('bible/' + (bp ? '#' + bp.b + '-' + bp.c : '#home')); };
$('#hymQ').onclick = e => { e.preventDefault(); let hr = []; try { hr = (JSON.parse(localStorage.getItem('onni-hymns')) || {}).recent || []; } catch (x) { } leave('hymns/' + (hr.length ? '#' + (typeof hr[0] === 'number' ? 'classic-' + hr[0] : hr[0]) : '#home')); };

/* ---------- the book space panel ---------- */
let cdTimer = null;
function paintPanel(i) {
  $('#panel').scrollTop = 0;
  const b = BOOKS[i], open = isOpen(b), p = posOf(b), done = doneOf(b), pct = Math.round(done / b.chapters * 100);
  const nav = `<div class="row nv" style="margin-top:8px"><button class="btn" id="prev" aria-label="Previous book">←</button><button class="btn" id="back">🏛️ <span class="lg">Back to the hall</span><span class="sm">Hall</span></button><button class="btn" id="next" aria-label="Next book">→</button></div>`;
  let acts;
  if (!open) acts = `<div class="cd" id="cd"></div><div class="prog">Opens Thursday, 31 December 2026 at 00:00 West Africa Time. ${user ? 'Your account is ready: it will open for you automatically.' : 'Sign up now and it will open for you automatically.'}</div>${user ? '' : '<button class="btn main" id="signup">✨ Sign up free</button>'}`;
  else if (!user) acts = `<button class="btn main" id="signup">✨ Sign up free and read</button><button class="btn" id="signin">I already have an account</button><div class="prog" style="margin:6px 0 0">One account opens every book in the library, on any phone or computer.</div>`;
  else acts = `${p && p.h && p.h !== 'home' ? `<a class="btn main" href="${esc(enterUrl(b))}" id="go">▶ Continue${p.l ? ': ' + esc(p.l) : ''}</a><a class="btn" href="${esc(b.url)}#home" id="go2">📖 Open from the beginning</a>` : `<a class="btn main" href="${esc(b.url)}" id="go">📖 Enter the book</a>`}`;
  $('#panel').innerHTML = `<button class="px" data-hall title="Close and go back to the hall" aria-label="Close and go back to the hall">✕</button><div class="k">${b.emoji} Book ${i + 1} of ${BOOKS.length}${GUIDE[vkey(b)] ? ` <button class="hear" id="hear" aria-label="Hear the author introduce this book">🎙️ Hear it</button>` : ''}</div><h1>${esc(b.title)}</h1><p class="sub">${esc(b.sub)}</p><div class="by">${esc(AUTHOR)}</div>
    <p class="bl">${esc(b.blurb)}</p><ul>${b.feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
    ${user && open ? `<div class="bar"><i style="width:${pct}%"></i></div><div class="prog">${done} of ${b.chapters} ${b.unit}s read</div>` : ''}
    <div class="acts">${acts}</div>${nav}`;
  $('#back').onclick = toHall; $('#prev').onclick = () => hop(-1); $('#next').onclick = () => hop(1);
  const h = $('#hear'); if (h) h.onclick = () => speak(vkey(b), true);
  const su = $('#signup'), si = $('#signin'); if (su) su.onclick = () => openAuth('up', i); if (si) si.onclick = () => openAuth('in', i);
  ['#go', '#go2'].forEach(id => { const go = $(id); if (go) go.onclick = e => { e.preventDefault(); leave(go.href); }; });
  clearInterval(cdTimer); if (!open) { const upd = () => { const s = Math.max(0, Math.floor((b.launch - now()) / 1000)); if (!s) { clearInterval(cdTimer); paintPanel(i); paintDock(); return; } const two = n => String(n).padStart(2, '0'); const el = $('#cd'); if (el) el.innerHTML = [[Math.floor(s / 86400), 'Days'], [two(Math.floor(s / 3600) % 24), 'Hours'], [two(Math.floor(s / 60) % 60), 'Min'], [two(s % 60), 'Sec']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join(''); }; upd(); cdTimer = setInterval(upd, 1000); }
}
function leave(url) { stopSpeak(); flash(true); sound.open(); setTimeout(() => { location.href = url; }, 650); }
function flash(on, color) { const f = $('#flash'); if (color) f.style.background = color; f.classList.toggle('on', on); }

/* ---------- moving between the hall, the stations and the book worlds ---------- */
function choose(i, quiet) {
  return new Promise(res => {
    if (busy) return res(); const b = BOOKS[i]; busy = true; cur = i; sound.tap(); navigator.vibrate && navigator.vibrate(12);
    if (station) leaveStation(true);
    history.replaceState(null, '', '#' + b.id);
    const arrive = () => { if (!quiet && !spokenOnce.has(b.id)) { spokenOnce.add(b.id); speak(vkey(b)); } res(); };
    if (!world) { document.body.classList.add('space'); paintPanel(i); paintBar(); free(); arrive(); return; }
    world.focus(i, () => { flash(true, b.cover[2]); sound.open(); setTimeout(() => { world.enterSpace(b.id, b.theme === 'candles' || b.theme === 'kingdom' || b.theme === 'throne' ? 0.85 : 0.55); sound.mood(b.theme); paintNow(); document.body.classList.remove('intro'); document.body.classList.add('space'); paintPanel(i); paintBar(); flash(false); free(); arrive(); }, 450); });
  });
}
function back() {
  return new Promise(res => {
    if (busy || cur < 0) return res(); busy = true; stopSpeak(); flash(true, '#1a120c'); sound.mood('shop'); paintNow(); history.replaceState(null, '', location.pathname);
    setTimeout(() => { document.body.classList.remove('space'); flash(false); const c = cur; cur = -1; paintDock(); paintBar(); if (world) world.backToShop(c, () => { free(); res(); }); else { free(); res(); } }, 450);
  });
}
function hop(d) { if (busy) { pending = (cur + d + BOOKS.length) % BOOKS.length; return; } jumpBook((cur + d + BOOKS.length) % BOOKS.length); }

function goStation(name, quiet) {
  return new Promise(res => {
    if (busy) return res(); station = name; sound.tap(); document.body.classList.add('station'); paintStation(name); paintBar();
    const arrive = () => { if (!quiet && !spokenOnce.has(name)) { spokenOnce.add(name); speak(name); } res(); };
    if (world) world.station(name, arrive); else arrive();
  });
}
function leaveStation(silent) { station = null; stopSpeak(); document.body.classList.remove('station'); paintBar(); if (!silent && world) world.station('hall'); }
function paintStation(name) {
  $('#panel').scrollTop = 0;
  const close = `<div class="row" style="margin-top:10px"><button class="btn" id="sback">🏛️ Back to the hall</button></div>`;
  if (name === 'study') {
    $('#panel').innerHTML = `<button class="px" data-hall title="Close and go back to the hall" aria-label="Close and go back to the hall">✕</button><div class="k">🖋️ The author's study <button class="hear" id="hear">🎙️ Hear the author</button></div>${AUTH.photo ? `<img class="ph" src="${esc(AUTH.photo)}" alt="${esc(AUTHOR)}">` : ''}<h1>${esc(AUTHOR)}</h1><p class="sub">Author of every book in this library</p>
      ${(AUTH.bio || []).map(p => `<p class="bl">${esc(p)}</p>`).join('')}<p class="bl">Every book in this library began at a desk like this one: with prayer, with study, and with a desire to see God's people grow in the Word and live it at home, in church and at work. Each book is written to be practised, not only read, with real people, real decisions and practical steps in every chapter.</p>
      <div class="shelf">${BOOKS.map((b, i) => `<a href="#" data-i="${i}"><span style="font-size:20px">${b.emoji}</span><b>${esc(b.short)}</b><span>${isOpen(b) ? 'Open now' : 'Opens 31 Dec'}</span></a>`).join('')}</div>
      <p class="prog">🙏🏾 Thank you for reading. May the word you find here bear fruit in your life.</p>${close}`;
    $('#hear').onclick = () => speak('study', true);
  } else if (name === 'bible') {
    let bp = null; try { bp = (JSON.parse(localStorage.getItem('onni-bible')) || {}).pos; } catch (e) { }
    const VER = [['KJV', 'King James Version'], ['NHEB', 'New Heart English Bible'], ['BSB', 'Berean Standard Bible'], ['ASV', 'American Standard Version'], ['UKJV', 'Updated King James'], ['Webster', "Webster's Bible"], ['YLT', "Young's Literal"], ['BBE', 'Bible in Basic English'], ['Darby', 'Darby Translation']];
    $('#panel').innerHTML = `<button class="px" data-hall title="Close and go back to the hall" aria-label="Close and go back to the hall">✕</button><div class="k">📜 The Holy Bible${GUIDE.bible ? ' <button class="hear" id="hear">🎙️ Hear it</button>' : ''}</div><h1>The Holy Bible</h1><p class="sub">Sixty-six books in nine versions</p>
      <p class="bl">The Word that every book in this library opens. Read it chapter by chapter, compare versions side by side, mark the verses that speak to you and listen to it read aloud with sound and light.</p>
      <div class="acts"><a class="btn main" href="bible/${bp ? '#' + bp.b + '-' + bp.c : '#home'}" id="go">${bp ? '▶ Continue reading' : '📖 Open the Bible'}</a><div class="row"><a class="btn" href="bible/#19-23">🎶 Psalm 23</a><a class="btn" href="bible/#43-1">✝️ The Gospel of John</a></div></div>
      <div class="shelf">${VER.map(v => `<a href="bible/#home" data-ver="${v[0]}"><span style="font-size:20px">📖</span><b>${v[0]}</b><span>${esc(v[1])}</span></a>`).join('')}</div>${close}`;
    $('#panel').querySelectorAll('[data-ver]').forEach(a => a.onclick = e => { try { const o = JSON.parse(localStorage.getItem('onni-bible')) || {}; o.ver = a.dataset.ver; localStorage.setItem('onni-bible', JSON.stringify(o)); } catch (x) { } });
    const hb = $('#hear'); if (hb) hb.onclick = () => speak('bible', true);
  } else if (name === 'hymns') {
    let hr = []; try { hr = (JSON.parse(localStorage.getItem('onni-hymns')) || {}).recent || []; } catch (e) { }
    $('#panel').innerHTML = `<button class="px" data-hall title="Close and go back to the hall" aria-label="Close and go back to the hall">✕</button><div class="k">🎶 The Hymn Book</div><h1>The Hymn Book</h1><p class="sub">2,783 hymns in five hymn books</p>
      <p class="bl">The Celestial Church of Christ hymns in Yoruba and English, classic hymns of the church, historic hymns of the ages, Echoes of Grace, and Sankey's Sacred Songs and Solos. Let the pipe organ, piano, strings, brass, harp or choir play every part while the words light up as you sing along.</p>
      <div class="acts"><a class="btn main" href="hymns/${hr.length ? '#' + (typeof hr[0] === 'number' ? 'classic-' + hr[0] : hr[0]) : '#home'}">${hr.length ? '▶ Back to your last hymn' : '🎶 Open the Hymn Book'}</a></div>
      <div class="shelf">${[['✝️', 'Celestial hymns', 'cel', '555 hymns · Yorùbá / English'], ['⛪', 'Classic Hymns', 'classic', '289 hymns'], ['🕯️', 'Hymns of the Ages', 'ages', '375 hymns'], ['🕊️', 'Echoes of Grace', 'eog', '364 hymns'], ['📖', 'Sacred Songs and Solos', 'sss', '1,200 hymns']].map(g => `<a href="hymns/#${g[2]}"><span style="font-size:20px">${g[0]}</span><b>${g[1]}</b><span>${g[3]}</span></a>`).join('')}</div>${close}`;
  } else {
    const on = data.progress && data.progress.notify;
    $('#panel').innerHTML = `<button class="px" data-hall title="Close and go back to the hall" aria-label="Close and go back to the hall">✕</button><div class="k">🔮 Coming soon <button class="hear" id="hear">🎙️ Hear it</button></div><h1>More books are on their way</h1><p class="sub">The next titles appear on this shelf first.</p>
      <p class="bl">New books from ${esc(AUTHOR)} will open here, each with its own world to step into. Readers on the list hear first, the moment a new book opens.</p>${UPCOMING.length ? `<div class="shelf">${UPCOMING.map(u => `<a href="#" onclick="return false"><span style="font-size:20px">${u.emoji || '📘'}</span><b>${esc(u.title)}</b><span>${esc(u.sub || 'Coming soon')}</span></a>`).join('')}</div>` : ''}
      <div class="acts">${on ? '<div class="msg">✅ You are on the list. We will let you know when the next book opens.</div>' : `<button class="btn main" id="notify">🔔 Tell me when the next book opens</button>`}</div>${close}`;
    $('#hear').onclick = () => speak('soon', true);
    const n = $('#notify'); if (n) n.onclick = async () => { if (!user) return openAuth('up'); try { await db.collection('users').doc(user.uid).set({ progress: { notify: true }, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }); data.progress = Object.assign({}, data.progress, { notify: true }); paintStation('soon'); toast('🔔 You are on the list'); } catch (e) { toast('Could not save that just now. Please try again.'); } };
  }
  $('#sback').onclick = toHall;
}

/* ---------- the guided tour ---------- */
let touring = false;
async function tour() {
  if (touring || busy) return; touring = true; document.body.classList.add('touring');
  const step = async f => { if (!touring) throw 0; await f(); if (!touring) throw 0; };
  try {
    if (cur >= 0) await step(back); if (station) leaveStation();
    await step(() => new Promise(r => world ? world.station('hall', r) : r()));
    await step(() => speak('hall', true));
    for (const i of [1, 2, 3, 4, 0]) {
      await step(() => choose(i, true)); await step(() => speak(vkey(BOOKS[i]), true)); spokenOnce.add(BOOKS[i].id); await step(() => wait(900)); await step(back);
    }
    await step(() => goStation('study', true)); await step(() => speak('study', true)); await step(() => wait(700));
    await step(() => goStation('soon', true)); await step(() => speak('soon', true)); await step(() => wait(700));
    if (GUIDE.bible) { await step(() => goStation('bible', true)); await step(() => speak('bible', true)); await step(() => wait(700)); }
    leaveStation(); toast('✨ That is the library. Choose a book and step in.');
  } catch (e) { if (e) console.warn(e); }
  touring = false; document.body.classList.remove('touring');
}
function endTour() { if (!touring) return; touring = false; stopSpeak(); document.body.classList.remove('touring'); }
$('#tourBtn').onclick = () => { sound.init(); tour(); };
$('#tourX').onclick = endTour;

/* ---------- modal: account, journey, music, daily wisdom ---------- */
let tab = 'up', after = -1, modalKind = '';
function openModal(kind) { modalKind = kind; $('#modal').classList.add('on'); if (!pushedModal) { history.pushState({ lib: 'modal' }, '', location.href); pushedModal = true; } }
function openAuth(t, i = -1) { tab = t; after = i; openModal('acc'); paintModal(); }
function closeModal(fromPop) { if (pushedModal && fromPop !== true) { history.back(); return; } pushedModal = false; $('#modal').classList.remove('on'); modalKind = ''; }
const friendly = e => { const c = (e && e.code) || ''; return { 'auth/email-already-in-use': 'That email already has an account. Choose "Sign in" instead.', 'auth/invalid-email': 'That email address does not look right.', 'auth/weak-password': 'Please use at least 6 characters for your password.', 'auth/wrong-password': 'Email or password is not correct.', 'auth/invalid-credential': 'Email or password is not correct.', 'auth/invalid-login-credentials': 'Email or password is not correct.', 'auth/user-not-found': 'Email or password is not correct.', 'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.', 'auth/network-request-failed': 'No connection. Check your internet and try again.' }[c] || (e && e.message) || 'Something went wrong. Please try again.'; };
function paintModal(msg, bad) {
  const box = $('#mbox'), note = msg ? `<div class="msg${bad ? ' err' : ''}" role="status">${esc(msg)}</div>` : '';
  if (user) {
    const J = journey(), first = profile && profile.name ? profile.name.split(' ')[0] : '';
    box.innerHTML = `<button class="x" aria-label="Close" id="mx">✕ Close</button><h2 id="mTitle">Welcome back${first ? ', ' + esc(first) : ''} 👋</h2><p class="lead">Signed in as ${esc(user.email)}. Every book opens for you on this device and remembers where you stopped.</p>${note}
      <div class="jr"><div class="lv"><span class="big">${J.level[2]}</span><div><small>Level ${J.li + 1}</small><b>${J.level[1]}</b><span>${J.xp} XP${J.next ? ` · ${J.next[0] - J.xp} to ${J.next[1]}` : ' · highest level'}</span></div></div>
        <div class="bar"><i style="width:${J.pct}%"></i></div>
        <div class="stats"><div><b>${J.total}</b><span>chapters</span></div><div><b>${J.streak}🔥</b><span>day streak</span></div><div><b>${J.days}</b><span>reading days</span></div><div><b>${J.finished}</b><span>books finished</span></div></div>
        <div class="badges">${J.badges.map(([e, n, d, ok]) => `<div class="bd${ok ? ' ok' : ''}" title="${esc(d)}"><i>${e}</i><b>${esc(n)}</b><span>${esc(d)}</span></div>`).join('')}</div>
        <button class="btn main" id="card">🪪 My library card</button></div>
      <h3 class="h3">My books</h3><div class="shelf">${BOOKS.map((b, i) => { const p = posOf(b); return `<a href="${isOpen(b) ? esc(enterUrl(b)) : '#'}" data-go="${i}"><span style="font-size:20px">${b.emoji}</span><b>${esc(b.short)}</b><span>${isOpen(b) ? (doneOf(b) + ' / ' + b.chapters + (p && p.l ? ' · ' + esc(p.l) : '')) : 'Opens 31 Dec'}</span></a>`; }).join('')}</div>
      <div class="row">${installBtn()}<button class="btn" id="out">Sign out</button></div>`;
    $('#out').onclick = async () => { await auth.signOut(); closeModal(); toast('Signed out. See you soon 👋'); };
    $('#card').onclick = () => libraryCard(J);
    box.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { const b = BOOKS[+a.dataset.go]; e.preventDefault(); if (isOpen(b)) leave(a.href); else { closeModal(); choose(+a.dataset.go); } });
    wireInstall();
  } else {
    const f = (id, l, type, ex = '') => `<label for="${id}">${l}<input id="${id}" type="${type}" ${ex}></label>`;
    box.innerHTML = `<button class="x" aria-label="Close" id="mx">✕ Close</button><h2 id="mTitle">One account, every book 📚</h2><p class="lead">Sign up once. After that, this device keeps you signed in for every book in ${NAME}, each book opens where you stopped, and your reading journey begins.</p>
      <div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'up'}" data-t="up">Create account</button><button role="tab" aria-selected="${tab === 'in'}" data-t="in">Sign in</button></div>${note}
      ${tab === 'in' ? `<form id="fIn">${f('inE', 'Email', 'email', 'autocomplete="email" required')}${f('inP', 'Password', 'password', 'autocomplete="current-password" required')}<button class="btn main">Sign in</button><button type="button" class="link" id="forgot">Forgot your password?</button></form>`
      : `<form id="fUp">${f('upN', 'Full name', 'text', 'autocomplete="name" maxlength="80" required')}${f('upE', 'Email', 'email', 'autocomplete="email" required')}${f('upP', 'Password (at least 6 characters)', 'password', 'autocomplete="new-password" minlength="6" required')}
        ${f('upC', 'Church or city (optional)', 'text', 'maxlength="100" placeholder="e.g. Victory Chapel, Lagos"')}<label for="upR">Role<select id="upR">${ROLES.map(r => `<option>${r}</option>`).join('')}</select></label>
        <label class="consent"><input type="checkbox" id="upOk" required><span>I agree that my name, email, church or city, role and reading progress are stored so I can sign in and continue where I stopped. I can delete my account at any time from inside any book.</span></label><button class="btn main">Create my free account</button></form>`}
      <p class="lead" style="margin:12px 0 0;font-size:13px">Already reading one of the books? Use the same email and password.</p>`;
    box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; paintModal(); });
    const go = async (form, fn, ok) => { const btn = form.querySelector('.btn.main'); btn.disabled = true; btn.textContent = 'Please wait…'; try { await fn(); if (ok) paintModal(ok); else done(); } catch (e) { paintModal(friendly(e), true); } };
    const fi = $('#fIn'), fu = $('#fUp');
    if (fi) { fi.onsubmit = e => { e.preventDefault(); go(fi, () => auth.signInWithEmailAndPassword($('#inE').value.trim(), $('#inP').value)); };
      $('#forgot').onclick = () => { const em = $('#inE').value.trim(); if (!em) return paintModal('Type your email first, then tap "Forgot your password?"', true); go(fi, () => auth.sendPasswordResetEmail(em), 'If an account uses that email, a reset link is on its way. Check your inbox and spam folder.'); }; }
    if (fu) fu.onsubmit = e => { e.preventDefault(); if (!$('#upOk').checked) return; const name = $('#upN').value.trim(), parish = $('#upC').value.trim(), role = $('#upR').value;
      go(fu, async () => { const c = await auth.createUserWithEmailAndPassword($('#upE').value.trim(), $('#upP').value); const ts = firebase.firestore.FieldValue.serverTimestamp();
        await db.collection('users').doc(c.user.uid).set({ name, parish, role, email: c.user.email, createdAt: ts, updatedAt: ts }, { merge: true }); await loadUser(c.user); }); };
  }
  $('#mx').onclick = closeModal;
}
function done() { closeModal(); toast('You are in ✨ Every book is now open for you.'); const i = after; after = -1; setTimeout(() => { if (i >= 0) { if (cur === i && document.body.classList.contains('space')) paintPanel(i); else choose(i); } }, 400); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
addEventListener('keydown', e => { if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && cur >= 0 && document.body.classList.contains('space') && !e.target.closest('input,textarea,select,[contenteditable]') && !$('#modal').classList.contains('on')) { hop(e.key === 'ArrowRight' ? 1 : -1); return; } if (e.key === 'Escape') { if ($('#modal').classList.contains('on')) closeModal(); else if (touring) endTour(); else if (station || document.body.classList.contains('space')) toHall(); } });
$('#acc').onclick = () => openAuth(user ? 'in' : 'up');
let tt = null; function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3200); }

/* ---------- music ---------- */
function paintNow() { const n = $('#now'); if (n) n.textContent = sound.on ? '♪ ' + sound.styleName : ''; }
function paintMusic() {
  const P = sound.pref, chip = (on, attrs, inner) => `<button class="mc${on ? ' on' : ''}" ${attrs}>${inner}</button>`;
  $('#mbox').innerHTML = `<button class="x" aria-label="Close" id="mx">✕ Close</button><h2 id="mTitle">🎵 Music of the library</h2><p class="lead">Every note is played live on your device. Choose how the library sounds.</p>
    <div class="tabs" role="tablist">${[['world', '🌍 Each world'], ['collection', '🎼 Collections'], ['solo', '🎻 Solo']].map(([k, l]) => `<button role="tab" aria-selected="${P.mode === k}" data-m="${k}">${l}</button>`).join('')}</div>
    ${P.mode === 'world' ? `<p class="lead">Each world has its own score, and the music changes as you move between them:</p><div class="mgrid">${Object.entries(WORLD_STYLE).map(([w, s]) => `<div class="mc static"><i>${STYLES[s].emoji}</i><span>${STYLES[s].name}<small>${w === 'shop' ? 'The great hall' : BOOKS.find(b => b.theme === w).short}</small></span></div>`).join('')}</div>` : ''}
    ${P.mode === 'collection' ? `<div class="mgrid">${COLLECTIONS.map(c => chip(P.col === c, `data-col="${c}"`, `<i>${STYLES[c].emoji}</i><span>${STYLES[c].name}<small>${STYLES[c].ins.map(n => INSTRUMENTS[n].emoji).join(' ')}</small></span>`)).join('')}</div>` : ''}
    ${P.mode === 'solo' ? `<div class="mgrid">${Object.entries(INSTRUMENTS).map(([k, v]) => chip(P.solo === k, `data-solo="${k}"`, `<i>${v.emoji}</i><span>${v.name}</span>`)).join('')}</div>` : ''}
    <label class="vol">🔉 Volume<input type="range" id="vol" min="0" max="1" step="0.05" value="${P.vol}"></label>
    <div class="row"><button class="btn" id="mOn">${sound.on ? '🔇 Turn music off' : '🔊 Turn music on'}</button><button class="btn" id="vOn">🎙️ Voice guide: ${voiceOn ? 'on' : 'off'}</button></div>
    <p class="lead" style="font-size:12.5px;margin:12px 0 0">🎙️ The voice guide is an AI imitation of the author's voice, made with the author's permission.</p>`;
  $('#mx').onclick = closeModal;
  $('#mbox').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { sound.setPref({ mode: b.dataset.m }); paintMusic(); paintNow(); sndBtn(); });
  $('#mbox').querySelectorAll('[data-col]').forEach(b => b.onclick = () => { sound.setPref({ mode: 'collection', col: b.dataset.col }); paintMusic(); paintNow(); sndBtn(); });
  $('#mbox').querySelectorAll('[data-solo]').forEach(b => b.onclick = () => { sound.setPref({ mode: 'solo', solo: b.dataset.solo }); sound.preview(b.dataset.solo); paintMusic(); paintNow(); sndBtn(); });
  $('#vol').oninput = e => sound.setPref({ vol: +e.target.value });
  $('#mOn').onclick = () => { sound.toggle(); sndBtn(); paintMusic(); paintNow(); };
  $('#vOn').onclick = () => { voiceOn = !voiceOn; localStorage.setItem('ll-voice', voiceOn ? 'on' : 'off'); if (!voiceOn) stopSpeak(); paintMusic(); };
}
$('#mus').onclick = () => { sound.init(); openModal('music'); paintMusic(); };
function sndBtn() { $('#snd').setAttribute('aria-pressed', sound.on); $('#snd').firstChild.textContent = sound.on ? '🔊' : '🔇'; }
$('#snd').onclick = () => { sound.toggle(); sndBtn(); paintNow(); };

/* ---------- shareable images: daily wisdom and the library card ---------- */
function wrap(g, text, x, y, maxW, lh, max = 99) { const words = String(text).split(' '); let line = '', n = 0; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { if (n + 1 >= max) { g.fillText(line + '…', x, y + n * lh); return n + 1; } g.fillText(line, x, y + n * lh); n++; line = w; } else line = t; } g.fillText(line, x, y + n * lh); return n + 1; }
async function shareCanvas(c, name, text) {
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)), file = new File([blob], name, { type: 'image/jpeg' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('📥 Image saved. Share it to your WhatsApp Status.');
}
function cardBase(c1, c2) { const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 1080, 1350); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1350);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * 1080, Math.random() * 1350, 2, 2); }
  g.strokeStyle = '#f3dc9a'; g.lineWidth = 5; g.strokeRect(44, 44, 992, 1262); g.lineWidth = 1.5; g.strokeRect(60, 60, 960, 1230); return [c, g]; }
let wIx = null;
const todayIx = () => Math.floor(now() / 864e5) % WISDOM.length;
function paintToday() {
  if (wIx == null) wIx = todayIx(); const w = WISDOM[wIx], b = BOOKS.find(x => x.id === w.b), line = w.b === 'kp' ? 'From the chapter "' + w.c + '"' : w.t;
  $('#mbox').innerHTML = `<button class="x" aria-label="Close" id="mx">✕ Close</button><div class="k gold">✨ ${wIx === todayIx() ? "Today's word" : 'A word from the library'} · ${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <blockquote class="wq">“${esc(w.v)}”<cite>${esc(w.r)}</cite></blockquote><p class="wl">${esc(line)}</p><p class="lead">${b.emoji} ${esc(b.short)} · ${esc(w.c)}</p>
    <div class="acts"><a class="btn main" id="wRead" href="${esc(b.url + '#' + w.h)}">📖 Read this chapter</a><div class="row"><button class="btn" id="wShare">📤 Share as image</button><button class="btn" id="wNext">🔀 Another word</button></div></div>`;
  $('#mx').onclick = closeModal; $('#wNext').onclick = () => { wIx = Math.floor(Math.random() * WISDOM.length); paintToday(); };
  $('#wRead').onclick = e => { e.preventDefault(); leave($('#wRead').href); };
  $('#wShare').onclick = () => { const [c, g] = cardBase(b.cover[1] === '#0f1f3d' ? '#1c3a6b' : b.cover[0] === '#f4f1e8' ? '#1f4f8f' : b.cover[0], '#0d0805'); g.textAlign = 'center';
    g.fillStyle = '#f3dc9a'; g.font = '700 30px Inter'; g.fillText((wIx === todayIx() ? "TODAY'S WORD" : 'A WORD FOR YOU') + ' · ' + NAME.toUpperCase(), 540, 150);
    g.font = '96px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText(b.emoji, 540, 290);
    g.fillStyle = '#fff'; g.font = 'italic 400 54px Fraunces'; const n = wrap(g, '“' + w.v + '”', 540, 420, 860, 70, 8);
    g.fillStyle = '#f3dc9a'; g.font = '700 34px Inter'; g.fillText(w.r, 540, 420 + n * 70 + 30);
    g.fillStyle = 'rgba(255,248,236,.9)'; g.font = '400 38px Inter'; wrap(g, line, 540, 420 + n * 70 + 120, 840, 52, 4);
    g.fillStyle = '#f3dc9a'; g.font = '800 40px Fraunces'; g.fillText(b.title.length > 30 ? b.short : b.title, 540, 1150); g.font = '600 28px Inter'; g.fillStyle = 'rgba(255,248,236,.85)'; g.fillText('by ' + AUTHOR, 540, 1196); g.fillText('Read free: onnijoseph.github.io', 540, 1240);
    shareCanvas(c, 'Living-Library-word.jpg', `"${w.v}" (${w.r}). ${b.short} by ${AUTHOR}. Read free at ${SITE}`); };
}
$('#today').onclick = () => { wIx = null; openModal('today'); paintToday(); };
function libraryCard(J) {
  const [c, g] = cardBase('#3a1119', '#0d0805'), name = profile && profile.name || user.email.split('@')[0], since = profile && profile.createdAt && profile.createdAt.toDate ? profile.createdAt.toDate() : new Date();
  g.textAlign = 'center'; g.fillStyle = '#f3dc9a'; g.font = '700 30px Inter'; g.fillText('📚  ' + NAME.toUpperCase() + '  ·  LIBRARY CARD', 540, 150);
  g.font = '150px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText(J.level[2], 540, 340);
  g.fillStyle = '#fff'; g.font = '800 76px Fraunces'; wrap(g, name, 540, 470, 900, 84, 2);
  g.fillStyle = '#f3dc9a'; g.font = '700 40px Inter'; g.fillText(`Level ${J.li + 1} · ${J.level[1]} · ${J.xp} XP`, 540, 640);
  g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(190, 670, 700, 16); g.fillStyle = '#f3dc9a'; g.fillRect(190, 670, 7 * J.pct, 16);
  [[J.total, 'chapters'], [J.streak + '🔥', 'day streak'], [J.finished, 'books finished']].forEach(([v, l], i) => { const x = 230 + i * 310; g.fillStyle = '#fff'; g.font = '800 64px Fraunces'; g.fillText(String(v), x, 800); g.fillStyle = 'rgba(255,248,236,.8)'; g.font = '600 26px Inter'; g.fillText(l, x, 845); });
  const got = J.badges.filter(b => b[3]); g.font = '64px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText(got.length ? got.map(b => b[0]).join(' ') : '🌱', 540, 960);
  g.fillStyle = 'rgba(255,248,236,.85)'; g.font = '600 28px Inter'; g.fillText(got.length ? got.map(b => b[1]).slice(0, 4).join(' · ') : 'The journey begins', 540, 1010);
  g.fillStyle = '#f3dc9a'; g.font = '600 28px Inter'; g.fillText('Member since ' + since.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), 540, 1150); g.fillStyle = 'rgba(255,248,236,.85)'; g.fillText('Books by ' + AUTHOR + ' · onnijoseph.github.io', 540, 1196);
  shareCanvas(c, 'My-Living-Library-card.jpg', `I am a ${J.level[1]} in ${NAME} 📚 Read the books of ${AUTHOR} free at ${SITE}`);
}

/* ---------- install as an app ---------- */
let installEv = null; const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; $('#inst').hidden = false; });
const installBtn = () => standalone ? '' : `<button class="btn" data-install>📲 Install the app</button>`;
function wireInstall() { document.querySelectorAll('[data-install]').forEach(b => b.onclick = install); }
async function install() { if (installEv) { installEv.prompt(); const r = await installEv.userChoice; if (r.outcome === 'accepted') toast('📲 The Living Library is on your home screen'); installEv = null; $('#inst').hidden = true; } else toast(iOS ? 'Tap the Share button, then "Add to Home Screen" 📲' : 'Open your browser menu, then "Install app" or "Add to Home screen" 📲'); }
$('#inst').onclick = install; if (iOS && !standalone) $('#inst').hidden = false;
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- launch celebration ---------- */
let partyOn = null;
function party(first) {
  const C = celebrating(); if (!C || partyOn === C.id) return; partyOn = C.id;
  const el = $('#party'); el.innerHTML = `<span>🎉</span><b>Now open: ${esc(C.short)}</b><span class="go">Step in →</span>`; el.classList.add('on'); el.onclick = () => choose(BOOKS.indexOf(C));
  if (world) world.celebrate(C, () => sound.pop());
  paintDock(); if (cur === BOOKS.indexOf(C)) paintPanel(cur);
  if (!first) { sound.fanfare(); setTimeout(() => speak('launch', true), 1200); toast('🎉 ' + C.short + ' is now open!'); }
}
setInterval(() => { if (!document.querySelector('#door.gone')) return; party(false); }, 1000);

/* ---------- start ---------- */
async function start() {
  paintDock(); paintAcc();
  const C0 = celebrating(); if (C0) { $('#door .card').insertAdjacentHTML('afterbegin', `<div class="ribbon">🎉 Now open: ${esc(C0.short)}</div>`); }
  const greet = () => { if (celebrating()) { party(true); sound.fanfare(); setTimeout(() => speak('launch'), 1400); } else speak('door'); };
  const enter = async () => { sound.init(); try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) {} $('#door').classList.add('gone'); document.body.classList.remove('intro'); paintNow(); };
  const flat = () => { document.body.classList.add('flat'); document.body.classList.remove('intro'); $('#enter').onclick = async () => { await enter(); const w = BOOKS.findIndex(b => '#' + b.id === location.hash); if (w >= 0) { party(true); choose(w); } else greet(); }; if (new URLSearchParams(location.search).has('skip')) $('#enter').click(); $('#flatGrid').innerHTML = BOOKS.map((b, i) => `<button data-i="${i}"><div class="cv" style="background:linear-gradient(135deg,${b.cover[0]},${b.cover[1]});color:${b.id === 'ccc' ? b.ink : '#fff'}"><i>${b.emoji}</i><b>${esc(b.title)}</b></div></button>`).join(''); };
  let mod = null;
  try { mod = await import('./scene.js'); } catch (e) { console.warn(e); }
  if (!mod || !mod.webglOK() || new URLSearchParams(location.search).has('flat')) { flat(); return; }
  try { await Promise.race([document.fonts.load('800 40px Fraunces'), new Promise(r => setTimeout(r, 1500))]); await document.fonts.load('italic 400 20px Fraunces').catch(() => {}); } catch (e) {}
  try {
    world = mod.createWorld($('#c'), BOOKS, AUTHOR, {
      onPick: i => { if (!touring) nav(i); }, onStation: s => { if (!touring) nav(s); },
      onHover: h => { document.querySelectorAll('.lbl').forEach((l, i) => l.classList.toggle('hv', i === h)); if (h >= 0) sound.tap(); },
      onFrame: pts => { // labels float over the 3D hall; they are hidden on small screens, so nothing is done there
        if (!LBL.on) return; if (!LBL.els || LBL.els.length !== pts.length) LBL.els = [...document.querySelectorAll('.lbl')].map(el => ({ el, x: -1, y: -1, o: -1 }));
        pts.forEach((p, i) => { const L = LBL.els[i]; if (!L) return; const o = p.vis && !station ? 1 : 0;
          if (Math.abs(L.x - p.x) > 0.5 || Math.abs(L.y - p.y) > 0.5) { L.el.style.left = p.x + 'px'; L.el.style.top = p.y + 'px'; L.x = p.x; L.y = p.y; }
          if (o !== L.o) { L.el.style.opacity = o; L.o = o; L.el.classList.toggle('lo', i < BOOKS.length && i % 2 === 1); } }); },
      onImmersive: s => immUI(s), onGaze: (tg, k) => gazeUI(tg, k), onXR: ok => { const b = $('#vrBtn'); if (b) b.hidden = !ok; }
    });
  } catch (e) { console.warn(e); world = null; flat(); return; }
  authorReady.then(() => { if (AUTH.photo && world.setPortrait) world.setPortrait(AUTH.photo); });
  const want = BOOKS.findIndex(b => '#' + b.id === location.hash);
  $('#enter').onclick = async () => {
    await enter();
    if (want >= 0) { world.skipIntro(); party(true); choose(want); } else { world.intro(); greet(); }
  };
  if (new URLSearchParams(location.search).has('skip')) $('#enter').click();
}
start();
lblCheck();
$('#immBtn').onclick = goImmersive; $('#immX').onclick = () => world && world.immersive(false);
$('#vrBtn').onclick = async () => { if (!world) return; try { await world.enterXR(); } catch (e) { toast('The headset could not start. Please try again.'); } };
window.__shop = { party, choose, back, goStation, leaveStation, tour, endTour, sound, journey, get cur() { return cur; }, BOOKS };
