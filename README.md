# Karaoke Book Reader

A read-aloud book reader for the web. Open any PDF and you see the real book pages while your device's voice reads them out loud, with each word lighting up karaoke-style as it's spoken.

## Features

- **Real pages:** shows the actual PDF page, with the spoken word highlighted in yellow
- **Tap to start:** tap any word to start reading from there
- **Text view:** switch to a clean text-only view for easier reading
- **Contents and bookmarks:** jump through the book's table of contents, or bookmark pages
- **Voices and speed:** pick any voice on your device and read at 0.75x to 2x
- **Remembers your spot:** picks up where you left off in each book (saved in your browser only)
- **Works like an app:** add it to your home screen, and it opens offline after the first visit
- **Private:** your PDFs never leave your device; nothing is uploaded anywhere

Keyboard: `Space` play/pause, `←` / `→` previous/next page, `Esc` close panels. On a phone, swipe left or right to turn pages.

## Run it

It's a single static page with no build step.

- **Online:** open the GitHub Pages link for this repo.
- **Locally:** from this folder run `python3 -m http.server 8000`, then open http://localhost:8000

## How it's built

- Plain HTML, CSS and JavaScript in `index.html`
- [pdf.js](https://mozilla.github.io/pdf.js/) (loaded from cdnjs) to draw pages and find each word's position
- The browser's built-in Web Speech API for the voice
- `localStorage` for reading position, bookmarks, voice and speed
- `manifest.webmanifest` and `sw.js` make it installable and usable offline

## Publish on GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch**, Branch: **main** / **(root)** → Save. The site appears at `https://<your-username>.github.io/karaoke-book-reader/` after a minute or two.
