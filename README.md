# Karaoke Book Reader

A read-aloud book reader for the web. Open any PDF and you see the real book pages while your device's voice reads them out loud, with each word lighting up karaoke-style as it's spoken.

## Features

- **Real pages:** shows the actual PDF page, with the spoken word highlighted in yellow
- **Tap to start:** tap any word to start reading from there
- **Text view:** switch to a clean text-only view for easier reading
- **Contents and bookmarks:** jump through the book's table of contents, or bookmark pages
- **Voices and speed:** pick any voice on your device (Enhanced and Premium voices are listed first, with a Test button) and read at 0.75x to 2x
- **Library:** every PDF you open is saved on your device, so you can reopen it from the Library (top left) or remove it
- **Remembers your spot:** picks up where you left off in each book (saved in your browser only)
- **Works like an app:** add it to your home screen, and it opens offline after the first visit
- **Private:** your PDFs never leave your device; nothing is uploaded anywhere

Keyboard: `Space` play/pause, `←` / `→` previous/next page, `Esc` close panels. On a phone, swipe left or right to turn pages.

## Better voices on iPhone, iPad and Mac

Download a higher-quality voice in **Settings → Accessibility → Spoken Content → Voices** (pick one marked Enhanced or Premium). Then fully close Safari or the home-screen app and reopen it so the new voice appears in the reader's Voice menu. Siri voices and Personal Voice aren't available to web apps.

## Run it

It's a single static page with no build step.

- **Online:** open the GitHub Pages link for this repo.
- **Locally:** from this folder run `python3 -m http.server 8000`, then open http://localhost:8000

## How it's built

- Plain HTML, CSS and JavaScript in `index.html`
- [pdf.js](https://mozilla.github.io/pdf.js/) (loaded from cdnjs) to draw pages and find each word's position
- The browser's built-in Web Speech API for the voice
- IndexedDB for the saved books (asks the browser to keep them), `localStorage` for reading position, bookmarks, voice and speed
- `manifest.webmanifest` and `sw.js` make it installable and usable offline

## Publish on GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch**, Branch: **main** / **(root)** → Save. The site appears at `https://<your-username>.github.io/karaoke-book-reader/` after a minute or two.

## Pick the built-in voices

Hear the candidate offline voices at [voices.html](https://gruiz9595-art.github.io/karaoke-book-reader/voices.html).
