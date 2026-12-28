import { getServerlessApp } from '../server/dist/index.js';

export default async function handler(req, res) {
  const app = await getServerlessApp();
  return new Promise((resolve, reject) => {
    res.once('finish', () => resolve());
    res.once('close', () => resolve());
    res.once('error', reject);
    app(req, res);
  });
}
