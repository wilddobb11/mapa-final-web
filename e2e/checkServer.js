// The address of the check against robots for the tests: a stand-in that answers as told, without Internet, or
// the real page of check/ with a key of Cloudflare for tests, which needs it.

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

export const CHECK_URL = 'http://127.0.0.1:55398/';
export const CHECK_KEY = '1x00000000000000000000AA'; // always gives a pass

const standIn = (answers) => `<!doctype html><script>
  addEventListener('message', ({ source, origin }) => {
    if (source === parent) for (const answer of ${JSON.stringify(answers)}) parent.postMessage(answer, origin);
  });
  parent.postMessage({ type: 'ready' }, '*');
</script>`;
const MODES = {
  pass: standIn([{ type: 'pass', pass: 'stand-in' }]),
  failed: standIn([{ type: 'failed' }]),
  silent: standIn([]),
  person: standIn([{ type: 'interactive' }]),
  real: readFileSync('check/index.html', 'utf8'),
};

// { mode, close() }: `mode` is one of the above and can be changed at any time.
export function serveCheck() {
  const self = { mode: 'pass', close: () => web.close() };
  const web = createServer((_, res) => res.setHeader('Content-Type', 'text/html; charset=utf-8').end(MODES[self.mode])).listen(55398, '127.0.0.1');
  return self;
}
