# DEV TINUADE website source code

Latest version: five pages, an accessible sliding hero and five portfolio projects.

## Included pages
- Home: index.html
- Services: services/index.html
- Work: work/index.html
- About: about/index.html
- Contact: contact/index.html

## Technology
Plain HTML, CSS and JavaScript, served and built with Vite.
All page content is editable. Shared styles are in public/assets/style.css and shared
behaviour (header, menu, reveals, hero slider, filters, project brief) is in public/assets/app.js.
Google Fonts (Manrope, DM Sans, Instrument Serif) load online; system fonts are fallbacks.

## Preview locally
Open a terminal in the project folder and run:

    npm install
    npm run dev

Open the localhost URL printed by Vite. Stop the server with Ctrl+C.
Run `npm run build` to generate all five pages in `dist`.
Use a local server rather than double-clicking index.html because links and
assets use paths starting from the site root.
VS Code Live Server also works when this folder is the workspace root.

## Publish on Netlify
For manual deployment, run `npm run build` and upload the `dist` folder.
For a Git-connected site, use `npm run build` as the build command and
`dist` as the publish directory. The included netlify.toml supplies these settings.
All five routes have their own index.html, so an SPA redirect is unnecessary.

## Before replacing your current website
Update the canonical URL in each HTML page and the website origin in
sitemap.xml and robots.txt to your final domain (for example,
https://devtinuade.netlify.app). Review contact details and project URLs.
The contact form uses one Netlify Function (see Connection to the workspace). WhatsApp,
email, phone and Instagram links work without it.

## Hero and motion
The homepage hero is a four-slide carousel written in vanilla JavaScript. It autoplays every
6.5 seconds, pauses on hover, keyboard focus and hidden tabs, and supports arrows, dots,
swipe and left/right arrow keys. Reduced-motion visitors get manual navigation only.
The intro loader and sound toggle have been removed; content is visible immediately with
short, calm reveal animations. Favicons, the Open Graph image and the transparent logo live
under public (logo.png, fav-icon-*.png, og-image.png).

## Workflow features
- Services: "Not sure where to start?" links to Contact with services preselected
  (/contact/?service=website, or several: ?service=google,ads).
- Work: project filters (All, Websites, Portals & apps, Education), set by data-cats on each card.
- Contact: "Send enquiry" delivers the project brief to the private workspace (see below);
  WhatsApp and email open the visitor's own app instead and store nothing.
- Every page ends with a link to the next page.

## Connection to the workspace (my-website-monitor)
This is the public site; my-website-monitor is the owner's private operations app.

    visitor -> /api/enquiries (netlify/functions/enquiries.mjs) -> private Netlify Blobs store
    workspace -> collects every few minutes -> Clients > Enquiries -> held copy is erased

The workspace always calls this site, never the other way round, so it can stay on a private
computer and enquiries wait safely while it is off.

Setup: in Netlify, Site configuration > Environment variables, add WORKSPACE_SYNC_TOKEN with
the same value as SITE_ENQUIRIES_TOKEN in the workspace's .env, then redeploy. Until then
"Send enquiry" points visitors to WhatsApp and email. Never put the token in this repository
or in browser code. Plain `npm run dev` does not run the function; use the deployed site.

## Portfolio
RealJoy Schools, StudyPal AI, RealJoy Lesson Note Portal, ATAS-LASU and
Yakoyo Restaurant. Descriptions and project links live in work/index.html.
The Home page has two featured projects.

## Managed content (Operations Centre publishing)
Portfolio, services, articles, announcements, testimonials and company
information are managed in the private workspace (Website Management) and
published here as committed JSON files under `content/`:

    content/portfolio.json   content/services.json   content/articles.json
    content/announcements.json   content/testimonials.json   content/site.json

`npm run build` first runs `scripts/generate-content.mjs`, which turns those
files into `public/assets/content.js` (`window.SITE_CONTENT`), static article
pages under `public/articles/<slug>/`, an articles index, and sitemap entries.
`public/assets/app.js` renders services/projects/testimonials/announcements
from SITE_CONTENT when present and falls back to the hardcoded HTML if not,
so published edits appear after the next Netlify deploy (a push to main).
Do not hand-edit content/*.json for routine updates — publish from the
Operations Centre so drafts, reviews and history stay consistent. Media used
by published content is committed under `public/uploads/`.

## Editing
Change content in the page HTML files. Shared navigation and footer markup
appear in all five files, so update every page when changing either.
Shared parts include the header, mobile menu and footer.
Change the cache version (?v=5) on the stylesheet and script URLs when necessary.
The build copies public/assets into dist/assets automatically.

The previous React UI remains in src as an inactive reference. The local
ui-backup-*.zip archive preserves the previous source, assets, and configuration.
Only the root HTML pages and public assets are used by the active site.
