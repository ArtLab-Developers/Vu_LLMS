PURPOSE
All webpages for the app live in this folder. Each file here is a complete HTML
document (doctype + html + head + body), not just a fragment.

CURRENT FILES
- home.html : default page shown at "/" by App.ts. Has header/nav, main content,
              and footer. Links to /layout.css.
- about.html: shown at "/about" by App.ts. Simple content with a link back home.
              Also links to /layout.css.

HOW PAGES ARE SERVED
Routing is handled in the project root file App.ts, not inside this folder.
App.ts reads these files at startup with fs.readFileSync and sends them based on
req.url:
- "/about"    -> about.html
- anything else -> home.html (fallback)

To add a page:
1. Create a new .html file in this folder.
2. Add a matching route in App.ts.
3. Link any stylesheet you need from the page <head>.

NOTES
The project folder is named "Angular-01 LMS", but the current implementation is
plain Node.js + TypeScript with static HTML files; Angular is not installed yet.
This folder can still hold page components later if a component framework is
added. For now, plain HTML files are the supported format.

See also: src/css/readme.txt (styles) and src/components/readme.txt (shared UI).
