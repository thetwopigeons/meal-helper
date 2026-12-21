// Cloudflare Worker: serves the app, and /api/recipe for importing recipes from a web link.
import { onRequestGet } from '../functions/api/recipe';

interface Env { ASSETS: { fetch: (r: Request) => Promise<Response> } }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/recipe' && request.method === 'GET') return onRequestGet({ request });
    return env.ASSETS.fetch(request);
  },
};
