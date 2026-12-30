# Cat Dash: Street Escape - sound credits

All sounds are packed into `sfx/sounds.mp3` (trimmed, filtered and level-matched).

| Sound | Source | Author | License |
|---|---|---|---|
| Dog barks (`bark1`, `bark2`) | Oculus Audio Pack 01 - `voice_animal_dog_bark` | Oculus VR, LLC (2015) | CC BY 4.0 - https://creativecommons.org/licenses/by/4.0/ |
| Dog growl | OpenGameArt "Dog Growl" | bonebrah | CC0 |
| Cat meow (`meowA`) | OpenGameArt "Baby Animals - Sounds Pack" (Meow) | Technopeasant | CC0 |
| Cat meows (`meowB`, `meowC`) | OpenGameArt "Cat Purr & Meow" | Kerzoven | CC0 |
| Oliver's meow (`sfx/cat-milo.mp3`) | OpenGameArt "Meow" | dino1489 | CC0 |
| Cleo's kitten meow (`sfx/cat-bella.mp3`) | OpenGameArt "Baby Animals - Sounds Pack" (Meow) | Technopeasant | CC0 |
| Dotty's purr-meow (`cat_mewpurr`) | OpenGameArt "Cat Purr & Meow" | Kerzoven | CC0 |
| Bagio's calm meow and Simba's double meow | Wikimedia Commons "Meow of a pleading cat.oga" - https://commons.wikimedia.org/wiki/File:Meow_of_a_pleading_cat.oga | Wikimedia Commons contributor | Public domain |
| Ryu's demanding meow | Wikimedia Commons "GettingOutImpatient.ogg" - https://commons.wikimedia.org/wiki/File:GettingOutImpatient.ogg | Wikimedia Commons contributor | Public domain |
| Marimba, bongos, shaker, woodblock, tambourine, bass drum | Versilian Community Sample Library (VCSL) | Versilian Studios / sgossner | CC0 |

The Oculus barks (CC BY 4.0) need credit; it is shown on the start screen. The per-cat clips were trimmed, filtered, lightly denoised and peak-normalised; they are played at their natural speed.
"Oculus Audio Pack 01" by Oculus VR, LLC, licensed under CC BY 4.0. Files were trimmed and converted.

## Movement, coin and menu sounds
- `sfx/moves.mp3` (steps, jump, landing, slide, side step, stumble, crash, coin, button, purchase, photo, power-up, gift, record) was generated with ElevenLabs sound effects in December 2026 on the project owner's paid Starter plan, then trimmed and level-matched.

## Character catchphrases
- Every voice (`sfx/voice-*.mp3`) was generated with ElevenLabs text-to-speech (Eleven v3) in December 2026 on the project owner's paid Starter plan, which includes a commercial licence. The earlier clips, made on a free plan, were all removed.
- Heroes: "Ziad" (kid), "Farida" (aria), "Mostafa" (leo), "Ghozlan" (maya), "Nadia" (nova), "Gamal" (dash). The train warning (`sfx/voice-evtrain_*.mp3`) uses the same voices.
- English heroes (`sfx/en/voice-*.mp3`, heard only when the game is in English): the same six voices speaking English, generated with Eleven v3 in December 2026 on the same paid plan, then cut into lines and level-matched. The street, the stadium and the cry of pain stay as they are in both languages.
- Street (`sfx/voice-st_*.mp3`): "Fardous Nashaat" (mother), "Nesma" (child), "Khaled" (passer-by), "Anas" (microbus), "Asmaa" (lady).
- If a hero clip can't load, the game falls back to the device's built-in speech voice (Web Speech API).
- The signature sound effects (street whistle, pop sparkle, rope whoosh, ninja swish, cosmic sweep, brass fanfare) are synthesized live with Web Audio in `js/audio.js`.
- Cleo's clip was re-filtered (lowpass 6 kHz) and turned down to remove clipping.

## Fonts and opening-screen art
- Cairo - Copyright The Cairo Project Authors (https://github.com/Gue3bara/Cairo) - SIL Open Font License 1.1 (`fonts/`).
- Lalezar - Copyright 2015 The Lalezar Project Authors (https://github.com/BornaIz/Lalezar) - SIL Open Font License 1.1 (`fonts/`).
- Lilita One - Copyright 2011 Juan Montoreano - SIL Open Font License 1.1 (`fonts/`).
- `img/*.webp` were rendered from the game's own 3D models and streets.
