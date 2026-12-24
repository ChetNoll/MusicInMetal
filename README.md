# Music in Metal: Owner & Maintainer Guide

This folder contains the complete static website for **Music in Metal** by **Chet Noll**.
It runs entirely on plain HTML, CSS, and vanilla JavaScript: no database, no server backend, no online checkout, no build step, and no external font/JS CDNs.

---

## 1. Previewing the Site on Your Computer

**Important:** Do **not** double-click `index.html` to preview the site. Over `file://`, browsers block loading `data/pieces.json` (showing an empty gallery) and YouTube blocks inline video embeds (Error 153 / "Video unavailable") because no web origin header is sent.

Instead, open a terminal (PowerShell, Command Prompt, or Mac Terminal) inside this folder and run:

```sh
python -m http.server 8000
```

Then open your web browser to **`http://localhost:8000`**. Press `Ctrl+C` when finished.

---

## 2. Folder Structure

```text
Website Build/
├── index.html              Home page (hero, gallery directory, featured works, artist intro)
├── available.html          Available works, composer filters, & collector installation guide
├── on-display.html         "In Galleries" page: exhibited works + dark-themed Google Maps of partner galleries
├── past.html               Archive of sold works & artist's personal collection
├── piece.html              Single piece template (?id=PIECE_ID) with audio, map, & print view
├── commissions.html        3-step commission guide, indicative scale/pricing, & inquiry email
├── studio.html             Inside the studio: interactive YouTube videos & 12-photo welding process
├── about.html              Artist statement, exhibitions & recitals, and curatorial inquiries
├── qr.html                 Print-friendly QR placard sheet (hidden from main navigation)
├── css/
│   └── styles.css          All colors, typography, dark map styling & white-paper print layouts
├── js/
│   ├── main.js             SITE_CONFIG (Gmail/email, custom domain, YouTube) & page logic
│   └── qrcode.js           Self-contained QR code SVG generator (no external API)
├── data/
│   ├── pieces.json         Single file driving every piece, composer, price, gallery & map pin
│   └── PIECE-TEMPLATE.json Ready-to-copy starter entry for adding a piece by hand
├── tools/
│   ├── add-from-folder.ps1 One-command Windows folder-drop importer (auto-rotates & sorts)
│   └── SAMPLE-info.txt     Sample plain-text note file for use with add-from-folder.ps1
└── assets/
    ├── images/
    │   ├── site/           Hero photo, artist portraits, process bench photo & favicon.svg
    │   ├── process/        12 Studio Process photos for the Studio page
    │   ├── exhibitions/    4 Exhibition & Recital photos for the About page
    │   └── pieces/         One subfolder per piece ID (01.jpg, 02.jpg, ...)
    └── audio/              Short compressed AAC excerpts (<id>.m4a)
```

---

## 3. Switching to Your Dedicated Gmail Inbox, Domain, or YouTube Links

Open **`js/main.js`** in any plain text editor and edit **only** the `SITE_CONFIG` block at the very top:

```js
const SITE_CONFIG = {
  INQUIRY_EMAIL: "commissions@musicinmetal.com",
  SITE_BASE_URL: "https://PLACEHOLDER-CUSTOM-DOMAIN.github.io/music-in-metal",
  YOUTUBE_CHANNEL_URL: "https://www.youtube.com/@KeyboardArt",
  YOUTUBE_VIDEO_URL: "https://www.youtube.com/watch?v=vS5If4p5Q5c",
};
```

- **`INQUIRY_EMAIL`**: The public inquiry address, `commissions@musicinmetal.com`, forwarded through the domain to the Gmail inbox behind it. Change this **one line** if that address ever changes. Every inquiry button, *Copy email address* button, commission button, exhibition inquiry button, and footer link updates automatically.
- **`SITE_BASE_URL`**: Controls **all** QR codes on `qr.html` (and internal `?studio=1` piece previews). Do **not** include a trailing slash. Once your custom domain is live, change this to e.g. `"https://musicinmetal.com"`.
- **`YOUTUBE_CHANNEL_URL`**: Paste your YouTube channel link to enable the YouTube link in the footer and on the Studio page.
- **`YOUTUBE_VIDEO_URL`**: Paste a single YouTube video URL (for example `https://www.youtube.com/watch?v=...`) to embed the featured video on both the Home page and the Studio page. Leave both blank (`""`) to hide the YouTube embeds and footer link completely.

---

## 4. Two Super-Easy Ways to Add a New Sculpture

> *Why doesn't the website automatically scan folders in the browser?*
> Static GitHub Pages hosting has no server backend to list directory contents on the fly. You get the exact same simplicity with either of these two workflows:

### Option A: Folder-Drop Importer (Windows PowerShell, Recommended)
1. Create a folder anywhere on your computer (e.g., `D:\NewPiece\Prelude in C`).
2. Put your photos inside a `photos` subfolder (or directly inside the folder).
3. Copy `tools/SAMPLE-info.txt` into the folder as **`info.txt`** and fill in Title, Composer, Status, ValuedAt, Dimensions, Description, etc.
4. *(Optional)* Drop one compressed `.m4a` audio excerpt inside the folder.
5. Run this command from inside `Website Build/`:
   ```powershell
   .\tools\add-from-folder.ps1 -Folder "D:\NewPiece\Prelude in C"
   ```
   The script automatically rotates photos upright, resizes them to fast 1600px JPEGs, sorts thumbnails smoothly by lighting and brightness, copies the audio excerpt, and appends the piece straight into `data/pieces.json`.

### Option B: Copy & Paste Template (Manual, Works on Mac or Windows)
1. Drop web-sized JPEGs (1200 to 1600px wide) into `assets/images/pieces/<piece-id>/01.jpg`, `02.jpg`, etc.
2. *(Optional)* Drop a short AAC `.m4a` excerpt into `assets/audio/<piece-id>.m4a` (or set `"audio": null`).
3. Copy the block inside **`data/PIECE-TEMPLATE.json`**, paste it at the bottom of **`data/pieces.json`** (before the closing `]`, separated by a comma), and edit the text.
   - Set `"aspect": "panoramic"` on extra-wide pieces so their card image displays uncropped inside a dark mat.
   - Set `"composer"` explicitly so the composer filter bar on `available.html` groups the work cleanly.
   - Set `"youtubeUrl"` to link the tasteful "Listen to the full performance on YouTube" button right below the piece's music player (opens in a new tab).
   - Wrap any musical work title in `*asterisks*` inside `"subtitle"` to force italics manually (common classical titles like *Gaspard de la nuit* and *Jeux d'eau* are also italicized automatically).

### Moving a piece when it sells or goes on display
Change its **`status`** field in `data/pieces.json` to one of three values:
- `"available"`: Shows on **Available** with `"Valued at"`, pre-filled inquiry email button, and Copy Email button.
- `"on-display"`: Shows on **On Display** with a dark-themed **embedded Google Map**, gallery website link, and out-of-region artist inquiry link. Include `"location"` with `venue`, `city`, `address`, and `url`.
- `"past"`: Shows on **Past Work** as an archive entry with no price and no acquisition button (plus a quiet commission link).

### Editing page headings, intro text, or colors
- Every HTML file marks editable areas with clear `<!-- EDITABLE SECTION: ... -->` comments.
- Every color and font lives at the top of **`css/styles.css`** inside `:root { ... }` with plain-English comments.

---

## 5. Stable Piece URLs, Printable Fact Sheets, & QR Codes

Every piece has a permanent URL format:

```text
https://YOUR-DOMAIN/piece.html?id=PIECE_ID
```

- **Printable collector fact sheet:** Visitors or designers can print any `piece.html?id=...` page directly from their browser; the built-in print stylesheet switches automatically to clean dark text on white paper.
- **Internal QR preview on a piece page:** Public visitors do not see placeholder QR warnings on piece pages. To preview an individual piece's placard QR card yourself, add `&studio=1` to its URL (for example `piece.html?id=ondine-climax&studio=1`).
- **Full printable QR sheet:** Open **`qr.html`** directly (it is intentionally hidden from the main navigation).

> **Do NOT print QR codes while the red warning banner is showing on `qr.html`.**
> The warning stays visible whenever `SITE_BASE_URL` contains `github.io` or a placeholder. It disappears automatically once `SITE_BASE_URL` is updated to your confirmed custom `https://` domain.

---

## 6. Publishing on GitHub Pages

1. Push **only the contents of `Website Build/`** to your GitHub repository (never upload private source folders, drafts, `.pages`, `.pdf`, `.xlsx`, `.MOV`, or `*- Full.m4a` files).
2. In GitHub, open **Settings -> Pages**.
3. Under **Build and deployment -> Source**, choose **Deploy from a branch** -> **`main`** -> **`/ (root)`**, then click **Save**.
4. Your site will publish at your `github.io` URL. All links use relative paths so it works cleanly at both a project URL and a custom domain.

### When to add a `CNAME` file
This build intentionally does **not** include a `CNAME` file yet because `musicinmetal.com` is not confirmed. Adding `CNAME` early can make your `github.io` preview URL unreachable. Add a single-line `CNAME` file containing the confirmed domain **only after**:
1. The domain is registered.
2. DNS points to GitHub Pages.
3. The custom domain is entered and verified in **Settings -> Pages**.
4. *(Optional)* Once live at your custom domain, follow the Search Engine Launch Checklist below.

---

## 7. Search Engine Launch Checklist (SEO)

Every public page already includes keyword-focused titles, meta descriptions, Open Graph / Twitter share cards, Schema.org JSON-LD (`WebSite`, `Person`, `CollectionPage`, `ArtGallery`, `FAQPage`, and dynamic `VisualArtwork` + `AudioObject` on piece pages), and `robots.txt` (blocking internal `qr.html` and helper files from search results).

Once your confirmed custom domain (such as `https://musicinmetal.com`) is live:
1. Open **`sitemap-TEMPLATE.xml`**, replace `https://YOUR-CONFIRMED-DOMAIN.com` with your real `https://` domain, and rename the file to **`sitemap.xml`**.
2. Open **`robots.txt`** and uncomment the `Sitemap:` line using your confirmed domain.
3. Verify your domain in **Google Search Console** and submit `sitemap.xml`.
4. *(Recommended)* Update the `og:image` paths in the HTML `<head>` tags to full `https://` URLs once the custom domain is live so link previews display reliably across all social platforms.

