// home.js - the front door and the engines page: the birds, the music and the colours the visitor chose.

import { applyAppTheme } from './look/themes.js';
import { bindMusicButton } from './look/music.js';
import { fillBirds } from './look/birds.js';

if (document.body.classList.contains('home')) { applyAppTheme(); bindMusicButton(document.getElementById('musicBtn')); }
fillBirds();
