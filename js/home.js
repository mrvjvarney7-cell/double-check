// home.js - the front door and the engines page: the three birds, and the colours the visitor chose.

import { applyAppTheme } from './look/themes.js';
import { fillBirds } from './look/birds.js';

if (document.body.classList.contains('home')) applyAppTheme();
fillBirds();
