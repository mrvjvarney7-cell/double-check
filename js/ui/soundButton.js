// soundButton.js - the sound switch in the top bar, the same on every page that has one.

import { isSoundOn, setSoundOn } from '../look/sounds.js';
import { $ } from './dom.js';

export function bindSoundButton() {
  const btn = $('soundBtn');
  const draw = () => {
    const on = isSoundOn();
    btn.classList.toggle('off', !on);
    btn.title = on ? 'Sounds on (M)' : 'Sounds off (M)';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  btn.addEventListener('click', () => { setSoundOn(!isSoundOn()); draw(); });
  draw();
}
