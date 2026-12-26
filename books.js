/* The Living Library: the catalogue. Each book keeps its own site; the shop opens it. */
export const AUTHOR = 'Engr. (Dr.) Joseph Yusuf ONNI';
export const BOOKS = [
  { id: 'ccc', field: null, theme: 'celestial', emoji: '📜', chapters: 30, unit: 'chapter',
    title: 'The Celestial Church of Christ Constitution', short: 'Celestial Constitution',
    sub: 'An Annotated Study Guide and Leadership Manual',
    url: 'https://onnijoseph.github.io/ccc-study-guide/', launch: 1798671600000,
    cover: ['#f4f1e8', '#1f4f8f', '#c99a2e'], ink: '#123056',
    blurb: 'The constitution of the Celestial Church of Christ, opened article by article: what it says, why it matters and how leaders and members can live it. With a foreword by A/M/S/E Emmanuel Afolabi.',
    feats: ['📖 Five volumes, thirty chapters', '🎨 27 illustrations', '⚖️ Fourfold Sorter game', '🗓️ Course planner for classes', '🖨️ 135-page printable edition', '🔊 Read aloud with sound and light'] },
  { id: 'kp', field: 'kp', theme: 'kingdom', emoji: '👑', chapters: 28, unit: 'chapter',
    title: 'Kingdom Principles', short: 'Kingdom Principles',
    sub: 'The Constitution, Culture, and Governance of Heaven on Earth',
    url: 'https://onnijoseph.github.io/kingdom-principles/',
    cover: ['#3d2466', '#241338', '#d9b45a'], ink: '#fff6dc',
    blurb: 'How the kingdom of God is governed, what its culture looks like and how its citizens live on earth. Twenty-eight chapters walked through by a cast of thirteen people facing real decisions.',
    feats: ['📚 Six parts, 28 chapters', '🎯 28 practical scenarios', '🎭 A cast of 13 characters', '🏅 XP points and badges', '🖨️ 250-page printable edition', '🔊 Read aloud with sound and light'] },
  { id: 'si', field: 'si', theme: 'field', emoji: '🌾', chapters: 42, unit: 'parable',
    title: 'Seeds of Increase', short: 'Seeds of Increase',
    sub: 'The Parables of Jesus and True Prosperity',
    url: 'https://onnijoseph.github.io/seed-of-increase/',
    cover: ['#2e4a1f', '#1b2e12', '#e3c06a'], ink: '#fbf3d8',
    blurb: 'Forty-two parables of Jesus, read as a farmer reads a field: sowing, waiting, tending and harvest. Each one ends in a decision and practical steps for the heart, the home and the work.',
    feats: ['🌱 42 parables in six parts', '🎯 42 practical scenarios', '🛠️ 126 practical applications', '🌾 My field tracker', '🖨️ 341-page printable edition', '🔊 Read aloud with sound and light'] },
  { id: 'bw', field: 'bw', theme: 'temple', emoji: '🏛️', chapters: 31, unit: 'chapter',
    title: 'Built by Wisdom', short: 'Built by Wisdom',
    sub: 'The Book of Proverbs as Your Blueprint for Lasting Success',
    url: 'https://onnijoseph.github.io/built-with-wisdom/',
    cover: ['#5a1e2b', '#3a1119', '#f3dc9a'], ink: '#fff4e6',
    blurb: 'Thirty-one chapters for thirty-one chapters of Proverbs: a month-long blueprint for the heart, the home and the work, raised on the seven pillars of wisdom. Dedicated to the martyrs all over the world.',
    feats: ['🏛️ 31 chapters in six parts', '🎯 31 practical scenarios', '⚖️ Two paths in every chapter', '🗓️ 31-day success plan', '🖨️ 320-page printable edition', '🔊 Read aloud with sound and light'] },
  { id: 'sw', field: 'sw', theme: 'candles', emoji: '🕊️', chapters: 40, unit: 'chapter',
    title: 'Songs in White', short: 'Songs in White',
    sub: 'The Book of Psalms in the Life of the Celestial Church of Christ',
    url: 'https://onnijoseph.github.io/songs-in-white/',
    cover: ['#1c3a6b', '#0f1f3d', '#f3dc9a'], ink: '#f3f6fb',
    blurb: 'Forty psalms prayed and lived through the order of service, the Celestial week, the church year and the passages of life. With a calendar of psalms and a guide to all 150.',
    feats: ['🕊️ 40 psalms in six settings', '🔥 200 prayer points', '🎯 40 practical scenarios', '📜 Guide to all 150 psalms', '🖨️ 368-page printable edition', '🔊 Read aloud with sound and light'] },
  { id: 'inc', field: 'inc', theme: 'throne', emoji: '🔥', chapters: 15, unit: 'vision',
    title: 'The Incense That Refuses to Fall', short: 'The Incense',
    sub: 'A Celestial Vision of the Throne and the Worshipper',
    url: 'https://onnijoseph.github.io/incense/',
    cover: ['#2a1e5c', '#120c30', '#ffd27a'], ink: '#fff6dc',
    blurb: 'Fifteen visions of the throne room, the white garment, the midnight bell, the incense and the prayer circle, each followed by an honest word from the author’s own walk. For every watcher who has stood barefoot in the prayer circle while the world was asleep.',
    feats: ['👁️ 15 visions in five parts', '🔥 75 prayer points', '🎯 15 practical scenarios', '🌙 15 nights of watching', '🖨️ 189-page printable edition', '🔊 Read aloud with sound and light'] }
];
/* A test clock: ?now=2026-12-31T00:05:00%2B01:00 shows the library as it will be at that moment. */
const NOW_OFF = (() => { try { const q = new URLSearchParams(location.search).get('now'); return q ? Date.parse(q) - Date.now() : 0; } catch (e) { return 0; } })();
export const now = () => Date.now() + (NOW_OFF || 0);
export const isOpen = b => !b.launch || now() >= b.launch;
/* The launch celebration runs for a week after a book opens. */
export const CELEBRATE_DAYS = 7;
export const celebrating = () => BOOKS.find(b => b.launch && now() >= b.launch && now() < b.launch + CELEBRATE_DAYS * 864e5) || null;
/* Books still to come: add { title, sub, emoji } here and they appear on the Coming Soon shelf. */
export const UPCOMING = [];
