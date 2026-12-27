// The check against robots: opens the page of check/ in a frame and brings the pass that the server asks for on
// logging in, creating an account and recovering the password. The frame is only seen if it needs the person.

import { make } from './dom.js';

const WAIT_MS = 15000;
const PERSON_MS = 120000; // once it needs the person

// `check` is { url, key }, or null without one: then there is no pass to give. `place` is where the frame goes,
// and `onPerson()` runs when the person has something to do in it. `ask()` resolves to the pass, or rejects with
// { code: 'robot_check' }; `cancel()` leaves the one waiting.
export function createRobotCheck(check, place, onPerson) {
  if (!check) return { ask: async () => undefined, cancel() {} };
  const { origin } = new URL(check.url);
  let cancel = () => {};

  const ask = () =>
    new Promise((resolve, reject) => {
      cancel();
      const frame = make('iframe', { src: check.url, title: 'Comprobación de que no eres un robot', className: 'robot-check' });
      let timer;
      const end = (answer) => {
        clearTimeout(timer);
        removeEventListener('message', hear);
        frame.remove();
        answer();
      };
      const fail = () => end(() => reject({ code: 'robot_check' }));
      const wait = (ms) => {
        clearTimeout(timer);
        timer = setTimeout(fail, ms);
      };
      function hear({ data, source, origin: from }) {
        if (source !== frame.contentWindow || from !== origin) return;
        if (data?.type === 'ready') frame.contentWindow.postMessage({ type: 'start', key: check.key, theme: document.documentElement.dataset.theme }, origin);
        else if (data?.type === 'interactive') {
          frame.classList.add('needed');
          wait(PERSON_MS);
          onPerson();
        } else if (data?.type === 'pass' && typeof data.pass === 'string') end(() => resolve(data.pass));
        else if (data?.type === 'failed') fail();
      }
      cancel = fail;
      addEventListener('message', hear);
      wait(WAIT_MS);
      place.append(frame);
    });
  return { ask, cancel: () => cancel() };
}
