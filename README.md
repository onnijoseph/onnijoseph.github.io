# The Living Library

Every book by Engr. (Dr.) Joseph Yusuf ONNI, in one 3D library.
Live at https://onnijoseph.github.io/

- **A great hall to explore:** six books on a round table, the author's study, and a Coming Soon shelf. The window light follows the reader's time of day.
- **A world inside every book:** tap a book, it opens, and you step into its own world.
- **A voice guide:** a welcome, a guided tour and an introduction to every book, with subtitles. The guide speaks in an AI imitation of the author's voice, made with the author's permission.
- **Music played live in the browser:**
  - twelve instruments: piano, harp, strings, flute, choir, pipe organ, bells, kalimba, highlife guitar, French horn, bass, and talking drum with shaker;
  - three ways to listen: each world's own score, ready-made collections, or any instrument solo.
- **One account opens every book:** a device that has signed in once stays signed in, and every book remembers where the reader stopped.
- **The reader's journey:** levels, badges, a daily reading streak, and a shareable library card.
- **Daily Wisdom:** a verse and key line from the books each day, shareable as an image for WhatsApp Status.
- **Launch night:** when a book's countdown reaches zero, the library celebrates for a week. A fanfare plays and the voice guide announces the book. A "Now open" banner hangs in the hall, and fireworks fill a night sky over the book's world.
- **The Holy Bible (`bible/`):** a lectern in the grand hall opens the Bible in nine public-domain versions (KJV, NHEB, BSB, ASV, UKJV, Webster, YLT, BBE, Darby), with side-by-side reading, every version of a verse at once, highlights, search, a verse for each day and read aloud.
- **The Hymn Book (`hymns/`):** a pipe organ in the grand hall opens 2,783 hymns in five hymn books: the Celestial Church of Christ hymns (555 hymns, each in Yorùbá and English with a language switch), from the church hymn book compiled by Prophet Dele Bareck, with further hymns from the CCC Hymn Book app by Realdbeat and from CCC Lessons (ccclessons.com), and shared for members' use with the permission of the Shepherd-in-Charge, CCC City of Covenant; Classic Hymns of the Church (Open Hymnal Project), Hymns of the Ages (Musicam Ecclesiae, CC BY-NC 4.0 source), Echoes of Grace (typeset by Darren Kulp) and Sacred Songs and Solos (Ira D. Sankey). Tunes are compiled from the LilyPond and ABC sources and played live in four parts on organ, piano, strings, brass, harp or choir, with the words lighting up as they are sung. Celestial Church of Christ hymns are found by number and open in the CCC Hymns app.
- **Read aloud in every book:** each book can read itself aloud in the device's own voice, word by word on screen. Scripture, prayer, scenarios, questions and actions each have their own sound and light, scenarios pause for the reader's choice, and the reading carries on into the next chapter.
- **Installable as an app** on phones and computers, and quick to open on weak connections.

Files:
- `index.html`: the page
- `app.js`: the interface
- `scene.js`: the 3D hall and the worlds
- `sound.js`: the music
- `books.js`: the catalogue
- `wisdom.js`: Daily Wisdom
- `guide/`: the voice guide
- `sw.js` and `manifest.webmanifest`: the app
- `studio.html`: the author records the guide lines in their own voice
- `incense/`: The Incense That Refuses to Fall, served from this site
- `author/author.json`: the author's photo and short bio for the study (leave `photo` empty until a photo is added)

To preview launch night before it happens, add `?now=2026-12-31T00:10:00%2B01:00` to the address.
