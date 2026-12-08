const http = require("node:http");
const fs = require("node:fs");

const home = fs.readFileSync("src/pages/home.html");
const about = fs.readFileSync("src/pages/about.html");
const css = fs.readFileSync("src/css/style.css");

http
  .createServer((req, res) => {
    if (req.url === "/layout.css") {
      res.writeHead(200, { "Content-Type": "text/css" });
      res.end(css);
    } 
      else if (req.url === "/components.css") {
      res.writeHead(200, { "Content-Type": "text/css" });
      res.end(css);
    }
    else if (req.url === "/responsive.css") {
      res.writeHead(200, { "Content-Type": "text/css" });
      res.end(css);
    }
    else if (req.url === "/about") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(about);
    } else {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(home);
    }
  })
  .listen(5000, () => console.log("App running at http://localhost:5000"));
