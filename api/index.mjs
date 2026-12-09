// Vercel serverless function: every /api/* request is rewritten here
// (see vercel.json) and routed by server/app.mjs.
import { handle } from '../server/app.mjs';

export default async function handler(req, res) {
  await handle(req, res);
}
