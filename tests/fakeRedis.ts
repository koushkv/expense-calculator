/** Minimal in-memory stand-in for the Upstash Redis REST API (only the commands the app uses). */
export function createFakeRedis() {
  const store = new Map<string, string>();
  let failNext = 0;

  function exec(cmd: string[]): unknown {
    const [name, ...args] = cmd;
    switch (name.toUpperCase()) {
      case 'GET':
        return store.get(args[0]) ?? null;
      case 'SET':
        store.set(args[0], args[1]);
        return 'OK';
      case 'MGET':
        return args.map((k) => store.get(k) ?? null);
      case 'DEL':
        return store.delete(args[0]) ? 1 : 0;
      case 'INCR': {
        const v = Number(store.get(args[0]) ?? 0) + 1;
        store.set(args[0], String(v));
        return v;
      }
      case 'EXPIRE':
        return 1;
      case 'EVAL': {
        // Emulates the compare-and-set script in api/sync.ts
        const [, , docKey, revKey, baseRev, doc] = args;
        const cur = store.get(revKey) ?? '0';
        if (cur !== baseRev) return [0, cur];
        const next = String(Number(cur) + 1);
        store.set(docKey, doc);
        store.set(revKey, next);
        return [1, next];
      }
      default:
        throw new Error(`Unsupported command ${name}`);
    }
  }

  async function fetchImpl(url: string | URL | Request, init?: RequestInit): Promise<Response> {
    if (failNext > 0) {
      failNext--;
      return new Response(JSON.stringify({ error: 'boom' }), { status: 500 });
    }
    const body = JSON.parse(String(init?.body ?? 'null'));
    if (String(url).endsWith('/pipeline')) {
      return Response.json((body as string[][]).map((c) => ({ result: exec(c) })));
    }
    return Response.json({ result: exec(body as string[]) });
  }

  return {
    store,
    fetch: fetchImpl,
    exec,
    failNextRequests(n: number) {
      failNext = n;
    },
  };
}
