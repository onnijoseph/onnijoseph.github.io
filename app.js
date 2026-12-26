/* The ONNI Bookshop: interface, one account for every book, and "continue where you stopped". */
import { BOOKS, AUTHOR, isOpen } from './books.js';
import { createSound } from './sound.js';

const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROLES = ['Church member', 'Student', 'Professional', 'Entrepreneur', 'Pastor / Church leader', 'Parent', 'Other'];
const sound = createSound();
let world = null, cur = -1, user = null, profile = null, data = {}, busy = false;

/* ---------- reading positions: kept on this device and in the reader's account ---------- */
const localPos = id => { try { return JSON.parse(localStorage.getItem('onni-pos-' + id)) || null; } catch (e) { return null; } };
function posOf(b) { const a = localPos(b.id), c = data.progress && data.progress.pos && data.progress.pos[b.id]; if (a && c) return (a.t || 0) >= (c.t || 0) ? a : c; return a || c || null; }
function doneOf(b) { const p = data.progress || {}; const m = b.field ? (p[b.field] || {}).done : p.done; return m ? Object.values(m).filter(Boolean).length : 0; }
const enterUrl = b => { const p = posOf(b); return b.url + (p && p.h && p.h !== 'home' ? '#' + p.h : ''); };
function latest() { let best = null; BOOKS.forEach(b => { const p = posOf(b); if (p && p.h && p.h !== 'home' && isOpen(b) && (!best || p.t > best.p.t)) best = { b, p }; }); return best; }

/* ---------- Firebase: one sign-up opens every book ---------- */
let auth = null, db = null;
try { firebase.initializeApp(window.CCC_FIREBASE); auth = firebase.auth(); db = firebase.firestore(); } catch (e) { console.warn(e); }
async function loadUser(u) {
  user = u; data = {}; profile = null;
  if (u) { try { const s = await db.collection('users').doc(u.uid).get(); data = s.exists ? s.data() : {}; profile = data; } catch (e) { console.warn(e); } }
  paintAcc(); paintDock(); if (cur >= 0 && document.body.classList.contains('space')) paintPanel(cur);
}
if (auth) auth.onAuthStateChanged(loadUser);
const initials = s => (s || '').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '🙂';
function paintAcc() { const a = $('#acc'); if (user) { a.textContent = '👤 ' + initials(profile && profile.name || user.email); a.className = 'tb glass'; a.setAttribute('aria-label', 'My account'); } else { a.textContent = 'Sign up free'; a.className = 'tb gold'; a.removeAttribute('aria-label'); } }

/* ---------- dock, labels, chips ---------- */
function paintDock() {
  $('#chips').innerHTML = BOOKS.map((b, i) => `<button class="chip glass" data-i="${i}" style="--c:${b.cover[1]}"><i>${b.emoji}</i><span>${esc(b.short)}<small>${isOpen(b) ? (doneOf(b) ? doneOf(b) + ' / ' + b.chapters + ' read' : 'Open now') : 'Opens 31 Dec'}</small></span></button>`).join('');
  $('#labels').innerHTML = BOOKS.map((b, i) => `<button class="lbl" data-i="${i}" tabindex="-1"><b>${esc(b.short)}</b><span>${isOpen(b) ? (posOf(b) ? 'Continue' : 'Open now') : 'Opens 31 Dec'}</span></button>`).join('');
  const L = latest(), c = $('#cont');
  if (L) { c.classList.add('on'); c.href = enterUrl(L.b); c.querySelector('b').textContent = `${L.b.short}${L.p.l ? ' · ' + L.p.l : ''}`; } else c.classList.remove('on');
}
document.addEventListener('click', e => { const t = e.target.closest('[data-i]'); if (t && !busy) choose(+t.dataset.i); });

/* ---------- the book space panel ---------- */
let cdTimer = null;
function paintPanel(i) {
  const b = BOOKS[i], open = isOpen(b), p = posOf(b), done = doneOf(b), pct = Math.round(done / b.chapters * 100);
  const nav = `<div class="row" style="margin-top:8px"><button class="btn" id="prev" aria-label="Previous book">←</button><button class="btn" id="back">🏛️ <span class="wide">Back to the </span>shop</button><button class="btn" id="next" aria-label="Next book">→</button></div>`;
  let acts;
  if (!open) acts = `<div class="cd" id="cd"></div><div class="prog">Opens Thursday, 31 December 2026 at 00:00 West Africa Time. ${user ? 'Your account is ready: it will open for you automatically.' : 'Sign up now and it will open for you automatically.'}</div>${user ? '' : '<button class="btn main" id="signup">✨ Sign up free</button>'}`;
  else if (!user) acts = `<button class="btn main" id="signup">✨ Sign up free and read</button><button class="btn" id="signin">I already have an account</button><div class="prog" style="margin:6px 0 0">One account opens every book in the shop, on any phone or computer.</div>`;
  else acts = `${p && p.h && p.h !== 'home' ? `<a class="btn main" href="${esc(enterUrl(b))}" id="go">▶ Continue${p.l ? ': ' + esc(p.l) : ''}</a><a class="btn" href="${esc(b.url)}#home">📖 Open from the beginning</a>` : `<a class="btn main" href="${esc(b.url)}" id="go">📖 Enter the book</a>`}`;
  $('#panel').innerHTML = `<div class="k">${b.emoji} Book ${i + 1} of ${BOOKS.length}</div><h1>${esc(b.title)}</h1><p class="sub">${esc(b.sub)}</p><div class="by">${esc(AUTHOR)}</div>
    <p class="bl">${esc(b.blurb)}</p><ul>${b.feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
    ${user && open ? `<div class="bar"><i style="width:${pct}%"></i></div><div class="prog">${done} of ${b.chapters} ${b.unit}s read</div>` : ''}
    <div class="acts">${acts}</div>${nav}`;
  $('#back').onclick = back; $('#prev').onclick = () => hop(-1); $('#next').onclick = () => hop(1);
  const su = $('#signup'), si = $('#signin'); if (su) su.onclick = () => openAuth('up', i); if (si) si.onclick = () => openAuth('in', i);
  const go = $('#go'); if (go) go.onclick = e => { e.preventDefault(); leave(go.href); };
  clearInterval(cdTimer); if (!open) { const upd = () => { const s = Math.max(0, Math.floor((b.launch - Date.now()) / 1000)); if (!s) { clearInterval(cdTimer); paintPanel(i); paintDock(); return; } const two = n => String(n).padStart(2, '0'); const el = $('#cd'); if (el) el.innerHTML = [[Math.floor(s / 86400), 'Days'], [two(Math.floor(s / 3600) % 24), 'Hours'], [two(Math.floor(s / 60) % 60), 'Min'], [two(s % 60), 'Sec']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join(''); }; upd(); cdTimer = setInterval(upd, 1000); }
}
function leave(url) { flash(true); sound.open(); setTimeout(() => { location.href = url; }, 650); }
function flash(on, color) { const f = $('#flash'); if (color) f.style.background = color; f.classList.toggle('on', on); }

/* ---------- moving between the shop and the spaces ---------- */
function choose(i) {
  if (busy) return; const b = BOOKS[i]; busy = true; cur = i; sound.tap(); navigator.vibrate && navigator.vibrate(12);
  history.replaceState(null, '', '#' + b.id);
  if (!world) { document.body.classList.add('space'); paintPanel(i); busy = false; return; }
  world.focus(i, () => { flash(true, b.cover[2]); sound.open(); setTimeout(() => { world.enterSpace(b.id, b.theme === 'candles' || b.theme === 'kingdom' ? 0.85 : 0.55); sound.mood(b.theme); document.body.classList.remove('intro'); document.body.classList.add('space'); paintPanel(i); flash(false); busy = false; }, 600); });
}
function back() {
  if (busy || cur < 0) return; busy = true; flash(true, '#1a120c'); sound.mood('shop'); history.replaceState(null, '', location.pathname);
  setTimeout(() => { document.body.classList.remove('space'); if (world) world.backToShop(cur, () => { busy = false; }); else busy = false; flash(false); cur = -1; paintDock(); }, 550);
}
function hop(d) { const n = (cur + d + BOOKS.length) % BOOKS.length; if (!world) { cur = n; paintPanel(n); return; } busy = true; flash(true, BOOKS[n].cover[2]); setTimeout(() => { cur = n; history.replaceState(null, '', '#' + BOOKS[n].id); world.enterSpace(BOOKS[n].id, 0.7); sound.mood(BOOKS[n].theme); paintPanel(n); flash(false); busy = false; }, 550); }

/* ---------- account modal ---------- */
let tab = 'up', after = -1;
function openAuth(t, i = -1) { tab = t; after = i; paintModal(); $('#modal').classList.add('on'); }
function closeModal() { $('#modal').classList.remove('on'); }
const friendly = e => { const c = (e && e.code) || ''; return { 'auth/email-already-in-use': 'That email already has an account. Choose "Sign in" instead.', 'auth/invalid-email': 'That email address does not look right.', 'auth/weak-password': 'Please use at least 6 characters for your password.', 'auth/wrong-password': 'Email or password is not correct.', 'auth/invalid-credential': 'Email or password is not correct.', 'auth/invalid-login-credentials': 'Email or password is not correct.', 'auth/user-not-found': 'Email or password is not correct.', 'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.', 'auth/network-request-failed': 'No connection. Check your internet and try again.' }[c] || (e && e.message) || 'Something went wrong. Please try again.'; };
function paintModal(msg, bad) {
  const box = $('#mbox'), note = msg ? `<div class="msg${bad ? ' err' : ''}" role="status">${esc(msg)}</div>` : '';
  if (user) {
    box.innerHTML = `<button class="x" aria-label="Close" id="mx">×</button><h2 id="mTitle">Welcome back${profile && profile.name ? ', ' + esc(profile.name.split(' ')[0]) : ''} 👋</h2><p class="lead">Signed in as ${esc(user.email)}. Every book in the shop opens for you on this device, and each one remembers where you stopped.</p>${note}
      <div class="shelf">${BOOKS.map((b, i) => { const p = posOf(b); return `<a href="${isOpen(b) ? esc(enterUrl(b)) : '#'}" data-go="${i}"><span style="font-size:20px">${b.emoji}</span><b>${esc(b.short)}</b><span>${isOpen(b) ? (doneOf(b) + ' / ' + b.chapters + (p && p.l ? ' · ' + esc(p.l) : '')) : 'Opens 31 Dec'}</span></a>`; }).join('')}</div>
      <div class="row"><button class="btn" id="out">Sign out</button></div>`;
    $('#out').onclick = async () => { await auth.signOut(); closeModal(); toast('Signed out. See you soon 👋'); };
    box.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { const b = BOOKS[+a.dataset.go]; e.preventDefault(); if (isOpen(b)) leave(a.href); else { closeModal(); choose(+a.dataset.go); } });
  } else {
    const f = (id, l, type, ex = '') => `<label for="${id}">${l}<input id="${id}" type="${type}" ${ex}></label>`;
    box.innerHTML = `<button class="x" aria-label="Close" id="mx">×</button><h2 id="mTitle">One account, every book 📚</h2><p class="lead">Sign up once. After that, this device keeps you signed in for every book in the shop, and each book opens where you stopped.</p>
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
addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#modal').classList.contains('on')) closeModal(); else if (document.body.classList.contains('space')) back(); } });
$('#acc').onclick = () => openAuth(user ? 'in' : 'up');
let tt = null; function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3200); }
$('#snd').onclick = () => { const on = sound.toggle(); $('#snd').setAttribute('aria-pressed', on); $('#snd').firstChild.textContent = on ? '🔊' : '🔇'; };

/* ---------- start ---------- */
async function start() {
  paintDock(); paintAcc();
  const flat = () => { document.body.classList.add('flat'); document.body.classList.remove('intro'); $('#enter').onclick = () => { sound.init(); $('#door').classList.add('gone'); const w = BOOKS.findIndex(b => '#' + b.id === location.hash); if (w >= 0) choose(w); }; if (new URLSearchParams(location.search).has('skip')) $('#enter').click(); $('#flatGrid').innerHTML = BOOKS.map((b, i) => `<button data-i="${i}"><div class="cv" style="background:linear-gradient(135deg,${b.cover[0]},${b.cover[1]});color:${b.id === 'ccc' ? b.ink : '#fff'}"><i>${b.emoji}</i><b>${esc(b.title)}</b></div></button>`).join(''); };
  let mod = null;
  try { mod = await import('./scene.js'); } catch (e) { console.warn(e); }
  if (!mod || !mod.webglOK() || new URLSearchParams(location.search).has('flat')) { flat(); return; }
  try { await Promise.race([document.fonts.load('800 40px Fraunces'), new Promise(r => setTimeout(r, 1500))]); await document.fonts.load('italic 400 20px Fraunces').catch(() => {}); } catch (e) {}
  try {
    world = mod.createWorld($('#c'), BOOKS, AUTHOR, {
      onPick: i => choose(i),
      onHover: h => { document.querySelectorAll('.lbl').forEach((l, i) => l.classList.toggle('hv', i === h)); if (h >= 0) sound.tap(); },
      onFrame: pts => { const ls = document.querySelectorAll('.lbl'); pts.forEach((p, i) => { const l = ls[i]; if (!l) return; l.style.left = p.x + 'px'; l.style.top = p.y + 'px'; l.classList.toggle('lo', i % 2 === 1); l.style.opacity = p.vis ? 1 : 0; }); }
    });
  } catch (e) { console.warn(e); world = null; flat(); return; }
  const want = BOOKS.findIndex(b => '#' + b.id === location.hash);
  $('#enter').onclick = async () => {
    sound.init(); try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) {}
    $('#door').classList.add('gone'); document.body.classList.remove('intro');
    if (want >= 0) { world.skipIntro(); choose(want); } else world.intro();
  };
  if (new URLSearchParams(location.search).has('skip')) $('#enter').click();
}
start();
window.__shop = { choose, back, get cur() { return cur; }, BOOKS };
