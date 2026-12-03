# Lesson Shots

**Capture frames from YouTube lectures, organise them into series, crop, reorder, annotate, and export everything as one PDF, all from a browser side panel.**

Built for students who watch recorded lessons and want clean study notes without pausing, alt-tabbing and pasting screenshots into a document.

<p align="center">
  <img src="docs/screenshots/00-lecture-page.png" alt="A YouTube lecture playing" width="52%">
  <img src="docs/screenshots/02-captured-shots.png" alt="Lesson Shots side panel with captured frames" width="22%">
</p>

> Screenshots in this README were taken with the real extension on MIT OpenCourseWare's *6.006 Introduction to Algorithms* lecture 1 (see [Credits](#credits)).

## Features

| | |
|---|---|
| **One-click capture** | Grabs the clean video frame at the video's native resolution (no player controls or overlays), straight from the playing video. |
| **Keyboard shortcut** | Capture without leaving the video (default `Alt+Shift+S`); change it any time from the panel. |
| **Series** | Group screenshots into named series (one per lesson, topic, exam...). Switch video and keep adding to the same series. |
| **Crop** | Drag-to-crop editor with resizable handles. "Restore original" brings the uncropped frame back. |
| **Reorder** | Drag the handle, or use the up/down buttons. |
| **Notes** | Add a caption to any screenshot; it is printed under the image in the PDF. |
| **Timestamps and links** | Every shot remembers its video title and time. Click the time to jump back to that exact moment; the PDF header links there too. |
| **Multi-select** | Tick several shots to delete them or move them to another series at once. |
| **Permanent delete** | Delete shots or whole series for good (always with a confirmation). |
| **PDF export** | One screenshot per page: current series, selected shots, or all series. Optional notes and title/timestamp header. |
| **Private and local** | Everything lives in your browser (IndexedDB). Nothing is uploaded anywhere. |
| **Light and dark** | Follows your browser's colour scheme. |

### Capture and organise

Create a series, play the lecture and press **Capture frame** (or your shortcut). Each shot shows its timestamp, video title and an optional note.

<p align="center"><img src="docs/screenshots/01-empty-series.png" alt="A new empty series" width="26%">&nbsp;&nbsp;<img src="docs/screenshots/02-captured-shots.png" alt="Captured frames with notes" width="26%">&nbsp;&nbsp;<img src="docs/screenshots/09-header.png" alt="Panel header with series picker, capture, PDF, shortcut and close buttons" width="26%"></p>

The header holds the series picker (add, rename, delete), **Capture frame**, **PDF**, the shortcut settings button, and a close button for when you are not using the panel.

### Crop

Press **Crop** on any shot. Drag to draw a new selection, drag inside to move it, drag the handles to resize.

<p align="center"><img src="docs/screenshots/03-crop-editor.png" alt="Crop editor" width="30%"></p>

### Select, move and delete

Tick checkboxes to act on several shots at once, then move them to another series or delete them. Deleting always asks first and cannot be undone.

<p align="center"><img src="docs/screenshots/04-select-and-move.png" alt="Selection bar" width="30%">&nbsp;&nbsp;<img src="docs/screenshots/05-delete-confirm.png" alt="Delete confirmation" width="30%"></p>

### Export to PDF

<p align="center"><img src="docs/screenshots/06-export-dialog.png" alt="Export dialog" width="30%">&nbsp;&nbsp;<img src="docs/screenshots/08-pdf-output.png" alt="Exported PDF" width="60%"></p>

The PDF has one screenshot per page, with the series name, video title and timestamp (linked to the video) on top and your note underneath. Tall (cropped) images automatically get a portrait page.

### Dark mode

<p align="center"><img src="docs/screenshots/07-dark-mode.png" alt="Dark mode" width="30%"></p>

## Install

Download the file for your browser from the [latest release](../../releases/latest).

### Chrome, Brave, Edge, Opera (`lesson-shots-chromium-*.zip`)

1. Unzip the archive to a folder you will keep (the browser loads the extension from it).
2. Open `chrome://extensions` (`brave://extensions`, `edge://extensions`, `opera://extensions`).
3. Turn on **Developer mode**, click **Load unpacked** and pick the unzipped folder.
4. Pin the extension and click its icon to open the side panel.

### Firefox 121+ (`lesson-shots-firefox-*.xpi`)

The `.xpi` is **not signed by Mozilla**, so release Firefox refuses to install it permanently. Options:

- **Temporary (any Firefox):** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on...** and choose the `.xpi`. It stays until you restart Firefox.
- **Permanent:** use Firefox Developer Edition, Nightly or ESR with `xpinstall.signatures.required` set to `false` in `about:config`, then drag the `.xpi` into the window; or sign it yourself through [addons.mozilla.org](https://addons.mozilla.org/developers/).

Open the panel from the toolbar button or *View > Sidebars > Lesson Shots*.

### Notes on browsers

- Chrome, Brave and Edge use the native side panel. If a browser lacks that API (some Opera versions), the panel opens as a small window instead.
- DRM-protected video (for example rentals) captures as a black frame; that is a browser restriction.
- Videos embedded in other websites are not captured; use the video on youtube.com.

## Usage

1. Open a YouTube lesson and click the extension icon to open the panel.
2. Create a series (the **+** button) and name it.
3. Press **Capture frame** or use the shortcut whenever the board or slide is worth keeping.
4. Add notes, crop, drag to reorder, delete what you do not need.
5. Press **PDF**, choose the scope and export.

Change the shortcut with the keyboard button in the panel header (it opens your browser's extension shortcut settings).

## Build from source

Requires Node.js 18+.

```bash
npm install
npm run build      # unpacked extension in dist/ (loads in Chromium and Firefox)
npm run package    # build + archives in release/ (chromium .zip and firefox .xpi)
```

Load `dist/` with *Load unpacked* during development, and reload the extension after each build.

### Project layout

```
src/                 React + Tailwind side panel (built with Vite)
  App.jsx            state, series, capture, export, drag and drop
  components/        ShotCard, Cropper, Dialog, ExportDialog
public/              copied as-is into dist/
  manifest.json      MV3 manifest (side_panel for Chromium, sidebar_action for Firefox)
  background.js      opens the panel, handles capture + shortcut
  content.js         reads the current video frame on youtube.com
  db.js              IndexedDB layer shared by background and panel
  pdf.js             dependency-free PDF writer
scripts/package.mjs  builds the per-browser release archives
docs/screenshots/    images used in this README
```

## Privacy

No accounts, no analytics, no network requests of its own. Screenshots, notes and series are stored locally in your browser profile and are removed when you delete them or uninstall the extension. The extension only runs on `youtube.com` pages.

## Credits

README screenshots show frames from *6.006 Introduction to Algorithms, Spring 2020, Lecture 1: Algorithms and Computation* (course instructors Erik Demaine, Jason Ku and Justin Solomon), courtesy of [MIT OpenCourseWare](https://ocw.mit.edu/), licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Icons by [Lucide](https://lucide.dev/). This project is not affiliated with YouTube, Google or MIT.

## License

[MIT](LICENSE) for the code. The lecture frames in `docs/screenshots` remain under the MIT OpenCourseWare license above.
