# Choir Practice

![Choir Practice: a record, and the practice page on a phone looping bars 5 to 8](docs/images/cover-en.webp)

A phone-first practice player for choir singers. Catch up on a rehearsal you missed, learn your own part, or sing along with the full choir.

[Open the app](https://choir-practice-rouge.vercel.app/?lang=en) · [Design system](https://choir-practice-storybook.vercel.app/?path=/story/%E5%9F%BA%E7%A1%80--%E9%A2%9C%E8%89%B2) (Storybook, in Chinese) · [中文 README](README.md) · [Original PRD](docs/PRD.md) (Chinese) · [Design and product decisions](docs/decisions.md) (Chinese) · [Sharing, sign-in and database setup](docs/supabase.md) (Chinese)

Import a MuseScore or MusicXML file, choose a voice part and loop the hard bars. A leader can share a binder with a link and a 4-digit passcode. Singers need no account. Titles, lyrics and markings from an imported score stay in their original language.

![Four screens: binders, looping a few bars, sharing a binder, and a singer entering the passcode](docs/images/screens-en.webp)

## Getting started

1. Open the site and tap **Try demo**, or choose your own .mscz or MusicXML file. On a computer you can also drag files in. If the file is in WeChat, save it to the Files app on your iPhone first.
2. Scores live in binders. Tap **+** on the home page to make a binder and choose its cover, or to import scores. A score can be in several binders; change that under **⋯**, **Put in binders**. The same menu has sharing, versions, rename and delete. **Scores** at the bottom lists everything, and **Recent** sorts by day. Deleting a binder keeps its scores.
3. The first time you open a score, choose your part. Later scores remember it. Playback starts on **Boost mine**, and a tap on the icon at the bottom left switches to **Solo** or **Full choir**; hold it to choose. Tap a note to jump to it, swipe up or down to turn the page, and drag the short lines on the right to move quickly.
4. To loop, tap the loop icon, drag across a few bars and tap **Start loop**. For a passage that runs over many pages, tap **Select bars** and type the first and last bar numbers. A note outside the loop does not end it: tap the cross beside the range, or the loop icon. Tap the tempo at the bottom to set the BPM or follow the tempo changes in the score. The metronome only sounds during playback.
5. To rename a part, tap your part at the top right, then **Rename parts** at the bottom of the list. You can also give it an icon: lead, group or B-box. This only changes your device. Clear the name to go back to the original.

### Share with your choir

- **Share** under a binder's **⋯** shares the whole binder. To share only some scores, open the binder, tap the share icon at the top and tick them. Every binder has its own link, passcode and cover, and a score can be visible to singers in one binder and private in another. The first time, you sign in, name the binder and set a 4-digit passcode. Then copy the link and passcode and send both to your group. Every link has its own passcode, and the passcode is never part of the link. Links you made earlier are in the same place, under **Manage sharing**.
- Singers open the link without signing in. They can practise but not change anything. That works inside WeChat too, but signing in to share needs a normal browser.
- While the whole binder is shared, a newly imported score asks first whether singers should see it. You can keep any score to yourself from its **⋯** menu.

### On another device

Sign in with the same account from the person icon at the top right of the home or import page. Binders and scores you have shared download by themselves, and names, covers and new versions stay in sync. Scores you never shared stay on the first device, so import them again. Deleting a score on one device keeps the copy on the other. Once signed in, **Me** is in the bottom bar. It has the language, your shared links, sign out and delete account.

### When a score changes

Choose the new file under **⋯** → **Versions**, or import a file with the same name and tap **Update it**. The name, link and passcode stay the same, and singers get the new version the next time they open it. Each score keeps up to 10 versions that you can view and restore. Earlier versions stay in the sharer's own browser. Singers only see the current one.

### Add it to your Home Screen

In Safari, tap **Share** → **Add to Home Screen** for more reading space. If you cannot sign in from the Home Screen, sign in and share from Safari instead.

## What happens to your files

The browser unzips the .mscz or .mxl file and reads the score inside. It can also read .mscx and .musicxml directly. It then draws the staves and lyrics and plays them with a synthesised, piano-like sound. No AI is involved, you do not need MuseScore installed, and nothing is uploaded. A score only goes to Supabase when you choose to share it.

Imported scores and their original files are kept in your current browser (IndexedDB). Clearing the site data removes them. Shared scores can be downloaded again after you sign in; the rest have to be imported again, so keep your originals. The built-in demo, *Evening Breeze*, uses music and lyrics written for this project. Real test scores, recordings and deployment settings are not in the repository.

### What it supports

| Content | How it is handled today |
| --- | --- |
| Files | .mscz and .mscx from MuseScore 3 and 4, and MusicXML (.musicxml, .mxl). 1–1000 bars, with a limit of 12 MiB each for the file and the unzipped score |
| Key, time and rhythm | Read from the score, including key changes, meter changes, pickup bars and tuplets |
| Part list | Matches the score, with no splitting or merging. Staves with lyrics or a voice name count as voices, and the rest as accompaniment |
| Two voices on one staff | Drawn on one staff and played together. They cannot be heard separately yet |
| Lyrics | Up to two lines. Numbered notation appears in small type above the lyrics |
| Percussion | Vocal percussion and beatbox count as one part. Other percussion is only heard |
| Octave signs (8va, 8vb) | Played at the real pitch. Vocal staves are drawn there too |
| Repeats | Played once from start to end for now, with a notice when you open the score |
| Grace notes | Skipped for now, with a notice when you open the score |
| Dynamics, hairpins, ritardando | Not shown for now, and they do not affect playback |
| Sharing | All the formats above, up to 5 MB per score |
| PDF, images, MuseScore 2 or earlier | Not supported |

These rules are all in the code, so a new score needs no manual work. Unusual notation may still be incomplete, so listen through a score once before you share it.

Every format is first turned into the same standard score (see the top of `src/import.js`) and then handed to the player. Adding a format means writing one reader function. The interface stays the same.

## Development

Node.js 24.15 or a later 24.x is recommended. Run these in the repository folder:

```sh
npm ci
npm test
npm start
```

Open the [local preview](http://127.0.0.1:4183) in your browser. After a change, run `npm run build` and refresh. The local server only listens on the loopback address. Merging to `main` makes Vercel build and update the site.

`node tools/build.js --portfolio` writes `dist/Choir-Practice-EN.html`, a single-file English demo without accounts or sharing. You can also double-click the built `dist/index.html` to try a score quickly. There is no share button when it is opened this way.

### Design system (Storybook)

Online at [choir-practice-storybook.vercel.app](https://choir-practice-storybook.vercel.app/?path=/story/%E5%9F%BA%E7%A1%80--%E9%A2%9C%E8%89%B2). Merging to `main` updates it. To run it on your computer:

```sh
npm run storybook        # opens http://localhost:6006
npm run storybook:build  # writes a deployable storybook-static/
```

Components read their styles straight from the CSS in `src/`, and `tools/story-fixtures.js` takes their markup from the built pages. Run the command again after changing a page. Storybook is in Chinese.

| Folder | What is in it |
| --- | --- |
| `src/home.*` | Import, demo and continue practising |
| `src/library.js`, `src/folder.*` | Scores saved on the device and the binder home page |
| `src/versions.js` | Earlier versions, updating and restoring |
| `src/shelves.js` | Several binders: which score is where, covers, recent practice |
| `src/sheets.js` | Buttons and errors in the binder sheets |
| `src/import.js` | Unzipping, reading MuseScore files, the standard score and line breaks |
| `src/musicxml.js` | Reading MusicXML |
| `src/notation.js`, `src/player.*` | Parts, playback, tempo, metronome and gestures |
| `src/start.js`, `src/actions.js` | Page entry, local storage and share links |
| `src/sharing.js`, `supabase/migrations` | Sign-in, binder links and passcodes, and the page singers open |
| `src/welcome.css`, `src/privacy.js`, `src/privacy.css` | The sign-in page, and the privacy policy |
| `src/feedback.js`, `src/feedback.css` | The feedback form, and the page where the site owner reads it |
| `src/sync.js` | Downloading your uploaded scores to this device after you sign in |
| `src/loading.*`, `src/loading` | The download screen: record, staff and baton |
| `src/analytics.js` | Visit statistics, only on Vercel |
| `tools`, `tests` | Build, preview, and tests for the interface and database permissions |

A default local build has no Supabase client and no share button. Both appear when you build with `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` set (see [docs/supabase.md](docs/supabase.md)). To try the full flow without an account, run `node tests/fake-supabase.js`.

## License

The code, design and illustrations are public for reading and reference. All rights reserved, see [LICENSE](LICENSE). Fonts and third-party code keep their own licenses, listed in [THIRD-PARTY.md](THIRD-PARTY.md).
