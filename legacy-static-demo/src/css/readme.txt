PURPOSE
Every stylesheet for the app belongs in this folder. CSS is not kept in the
project root; root-level files are configuration/runtime files such as App.ts,
package.json, and tsconfig.json.

CURRENT FILES
- layout.css    : page shell styles used by both pages: body font/spacing/colors,
                  header h1 spacing, main max-width, footer spacing/color.
- components.css: reserved for reusable UI styles (buttons, cards, nav widgets,
                  etc.). Currently empty.
- responsive.css: reserved for media queries and breakpoint rules. Currently empty.

HOW STYLES REACH THE BROWSER
Both pages in src/pages link to /layout.css from their <head>. Static files are
only exposed through routes defined in App.ts.

CURRENT MISMATCH TO BE AWARE OF
App.ts reads src/css/style.css and serves it at /style.css, but style.css does
not exist in this folder. The pages request /layout.css instead, and App.ts has
no /layout.css route yet, so the stylesheet is not actually being delivered.
Fix by aligning the names: either change App.ts to read/serve layout.css at
/layout.css, or change the page links to /style.css and add style.css here.

ORGANIZATION GUIDE
- Put global page structure in layout.css.
- Put shared component rules in components.css.
- Put breakpoint overrides in responsive.css.
- Add a route in App.ts whenever a new CSS file should be served.

See also: src/pages/readme.txt (pages that use these styles).
