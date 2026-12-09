// Runs the Vercel API locally on http://localhost:5001/api for development:
//   SB_POSTGRES_URL=... JWT_SECRET=... node server/dev.mjs
import http from 'node:http';
import { handle } from './app.mjs';

const port = Number(process.env.PORT) || 5001;

http
  .createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    handle(req, res);
  })
  .listen(port, () => console.log(`API listening on http://localhost:${port}/api`));
