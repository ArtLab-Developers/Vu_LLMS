PURPOSE
This folder is intended for reusable layout and UI components shared across the
app: headers, navigation, footers, cards, buttons, and similar pieces. The idea
is to keep common markup in one place instead of duplicating it in every page.

CURRENT STATE
There are no component files yet; only this readme exists. Shared markup is
currently written directly into the pages:
- src/pages/home.html contains its own header, nav, main, and footer.
- src/pages/about.html is a standalone page with a heading, text, and a link.

HOW IT FITS THE CURRENT APP
The app is currently a Node.js + TypeScript static-file server (see App.ts in the
project root). It does not compile or compose components automatically; it just
sends HTML files from src/pages. That means anything placed in this folder will
be unused until some rendering/component layer is introduced.

IF COMPONENTS ARE ADDED
- Store shared UI pieces here and use them from the page files instead of
  copying markup into each page.
- Keep page-level documents in src/pages.
- Style shared UI in src/css/components.css; keep page shell rules in
  src/css/layout.css and responsive overrides in src/css/responsive.css.
- Expose any new assets through routes in App.ts if they must be fetched by
  the browser.

See also: src/pages/readme.txt and src/css/readme.txt.
