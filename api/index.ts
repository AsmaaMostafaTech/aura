import type { IncomingMessage, ServerResponse } from 'node:http';
import { getServerlessApp } from '../server/src/index';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getServerlessApp();
  return new Promise<void>((resolve, reject) => {
    res.once('finish', () => resolve());
    res.once('close', () => resolve());
    res.once('error', reject);
    app(req as never, res as never);
  });
}
