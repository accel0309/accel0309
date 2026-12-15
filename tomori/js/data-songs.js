/* BGM の楽譜（メロディ・コード）。この記録帳のために作ったオリジナルの曲。書き方は sound.js の頭を見てな */
(function (root) {
  'use strict';
  var S = {};
  S.bgm_snow = {
    chords: "Dm | G | Dm | C | F | G | Am | Am | Dm | G | F | C | Dm | Em | G | Dm",
    clearChords: "D | G | D | A | F#m | G | A | A | D | G | F#m | A | D | Em | G | D",
    melody: "A4:4 D5 F5 E5 | D5:2 B4:4 G4:4 | A4:4. D5:8 F5:4 A5:4 | G5:2. E5:4 | F5:4 A5 C6 A5 | B5:2 G5:4 D5:4 | E5:4. F5:8 E5:4 C5:4 | A4:2. R:4 | D5:4 F5 A5 D6 | B5:4. A5:8 G5:4 D5:4 | C6:4 A5 F5 A5 | G5:2. R:4 | F5:4. E5:8 D5:4 A4:4 | B4:4 E5 G5 B5 | A5:4. G5:8 D5:4 B4:4 | D5:2. R:4"
  };
  S.bgm_lamp = {
    chords: "F | Eb | Bb | F | F | Eb | Bb | Cm | Dm | Eb | F | Bb | Gm | Eb | F | F",
    melody: "C5:4 F5:8 G5:8 A5:4 F5:4 | G5:4. F5:8 Eb5:2 | D5:4 F5:8 Bb5:8 D6:4 Bb5:4 | A5:2. R:4 | C6:4 A5:8 F5:8 G5:4 A5:4 | Bb5:4. G5:8 Eb5:4 G5:4 | F5:4 D5:8 Bb4:8 D5:4 F5:4 | G5:2. R:4 | F5:4 A5 D6 C6 | Bb5:2 G5:4 Eb5:4 | A5:4. G5:8 F5:4 C5:4 | D5:2 F5:4 Bb5:4 | Bb5:4. A5:8 G5:4 D5:4 | Eb5:4 G5:8 Bb5:8 Eb6:4 C6:4 | A5:4 G5:8 F5:8 C5:4 Eb5:4 | F5:2. R:4"
  };
  S.bgm_forest = {
    chords: "G | A | G | A | Em | F#m | Bm | D | G | A | Bm | Em | G | A | D | G",
    melody: "D5:8 G5:8 A5:8 B5:4 A5:8 | C#6:4. A5:4 E5:8 | D5:8 G5:8 B5:8 D6:4 B5:8 | C#6:4. E6:4. | B5:8 G5:8 E5:8 G5:4 B5:8 | A5:4. F#5:4 C#5:8 | D5:8 F#5:8 B5:8 A5:4 F#5:8 | A5:2. | B5:8 C#6:8 D6:8 B5:4 G5:8 | A5:8 B5:8 C#6:8 E6:4 C#6:8 | D6:4. B5:4 F#5:8 | G5:4. E5:4. | D5:8 E5:8 G5:8 B5:4 C#6:8 | E6:4. C#6:4 A5:8 | F#5:4. A5:8 F#5:8 E5:8 | D5:2."
  };
  S.bgm_flower = {
    chords: "C | G7 | C | F | C | Am | D7 | G | C | C7 | F | Fm | C | G7 | C | C",
    melody: "E5:4 G5 C6 | B5:4. A5:8 G5:4 | E5:4 G5:8 E5:8 C5:4 | A5:2. | G5:4 C6 E6 | E6:4. D6:8 C6:4 | A5:4 F#5 C6 | B5:2. | C6:8 D6:8 E6:4 C6:4 | Bb5:4 G5 E5 | F5:8 G5:8 A5:4 C6:4 | Ab5:2. | G5:16 A5 G5 F#5 G5:4 E6:4 | D6:4. C6:8 B5:4 | C6:4 G5 E5 | C5:2."
  };
  S.bgm_wind = {
    chords: "A | A | D | E | A | F#m | Bm | E | A | A | D | E | F#m | D | E | A | D | A | D | E | F#m | D | Bm | E | A | A | D | E | F#m | D | E | A",
    melody: "E5:8 A5 B5 C#6 | E6:4 C#6:4 | B5:8 A5 F#5 A5 | B5:4. R:8 | C#6:8 E6 F#6 E6 | C#6:4 A5:4 | B5:8 C#6 B5 F#5 | E5:4. R:8 | E5:8 A5 B5 C#6 | E6:4 F#6:4 | E6:8 C#6 B5 A5 | B5:2 | A5:8 C#6 F#6 E6 | C#6:8 B5:8 A5:4 | B5:8 C#6 B5 E5 | A5:4. R:8 | F#5:8 A5:8 B5:4 | C#6:8 B5:8 A5:4 | F#5:8 A5 B5 E6 | E6:2 | F#6:8 E6 C#6 A5 | B5:8 A5:8 F#5:4 | B5:8 C#6:8 E6:4 | E6:4. R:8 | E5:8 A5 B5 C#6 | E6:4 C#6:4 | B5:8 A5 F#5 A5 | B5:4. E5:8 | F#5:8 A5 C#6 E6 | F#6:4 E6:4 | C#6:8 B5 E5 B5 | A5:4 R:4"
  };
  S.bgm_water = {
    chords: "Em | A | Em | A | G | D | A | A | Em | Bm | G | A | Em | D | A | Em",
    clearChords: "E | A | E | A | G#m | B7 | A | A | E | B | G#m | A | E | B7 | A | E",
    melody: "B4:4 E5 G5 F#5 | E5:2 C#5:4 A4:4 | B4:4. E5:8 G5:4 B5:4 | A5:2. R:4 | B5:4 D6 B5 G5 | A5:2 F#5:4 D5:4 | E5:4. F#5:8 E5:4 C#5:4 | E5:2. R:4 | G5:4 B5 E6 D6 | D6:2 B5:4 F#5:4 | G5:4. A5:8 B5:4 D6:4 | C#6:2. R:4 | B5:4 G5:8 E5:8 B5:4 G5:4 | F#5:4. E5:8 D5:4 A5:4 | C#6:4 A5 E5 C#5 | E5:2. R:4"
  };
  S.bgm_star = {
    chords: "D | G | D | A | D | G | A | D | Bm | G | D | A | G | A | D | D",
    melody: "A4:8 D5:8 F#5:8 A5:4 F#5:8 | G5:4 B5:8 D6:4 B5:8 | A5:4 F#5:8 D5:4 F#5:8 | E5:4. R:8 A4:8 C#5:8 | D5:8 F#5:8 A5:8 D6:4 A5:8 | B5:8 A5:8 G5:8 D5:4 G5:8 | A5:4 C#6:8 E6:4 C#6:8 | D6:4. R:4. | F#6:4 D6:8 B5:4 D6:8 | G6:4 D6:8 B5:4 G5:8 | F#6:4 E6:8 D6:4 A5:8 | C#6:4. A5:4. | B5:8 D6:8 B5:8 G5:4 B5:8 | C#6:8 E6:8 C#6:8 A5:4 C#6:8 | D6:4 A5:8 F#5:4 A5:8 | D5:4. R:4."
  };
  S.bgm_sand = {
    chords: "E | F | E | E | Am | Dm | F | E | Am | Dm | E | F | Dm | F | E | E",
    melody: "E5:8 F5 G#5 F5 E5:4 B4:4 | A5:8 G#5:8 F5:4 C6:4 A5:4 | B5:4. A5:8 G#5:4 F5:4 | E5:2. R:4 | A5:8 B5:8 C6:4 B5:8 A5:8 E5:4 | F5:8 G#5 A5 F5 D5:2 | C6:4 A5:8 F5:8 A5:4 G#5:4 | B5:2. R:4 | E6:8 D6:8 C6:4 A5:4 E5:4 | F5:4. G#5:8 A5:4 D6:4 | C6:8 B5 A5 G#5 F5 E5 G#5:4 | A5:2. R:4 | D6:8 C6 B5 A5 F5:4 D5:4 | C6:4. B5:8 A5:4 G#5:4 | F5:8 E5 F5 G#5 A5 G#5 F5 E5 | E5:2. R:4"
  };
  S.bgm_moon = {
    chords: "Bm | G | D | A | Bm | Em | F#m | F#m | G | A | D | Bm | Em | F#m | Bm | Bm",
    clearChords: "Bm | G | D | A | Bm | Em | F#m | F#m | G | A | D | Bm | Em | F#m | Bm | B",
    melody: "F#5:4 B5 D6 | D6:4. C#6:8 B5:4 | A5:2 F#5:4 | E5:2. | B5:4 D6 F#6 | E6:4. D6:8 B5:4 | C#6:4 A5 F#5 | C#6:2. | B5:4 D6 G6 | F#6:4. E6:8 C#6:4 | D6:4 A5 F#5 | B5:2. | G5:4 B5 E6 | C#6:4. B5:8 A5:4 | D6:4 C#6 F#5 | B5:2."
  };
  S.bgm_harvest = {
    chords: "G | G | D | D | D | D | G | G | G | G | C | C | G | D | G | G | C | C | G | G | D | D | G | G | G | G | C | C | G | D | G | G",
    melody: "D5:8 G5 B5 G5 | D6:4 B5:4 | A5:8 F#5 A5 D6 | C6:4 A5:4 | F#5:8 A5 D6 F#6 | E6:8 D6 C6 A5 | B5:8 D6 G5 B5 | G5:4 R:4 | D5:8 G5 B5 G5 | D6:4 G6:4 | E6:8 D6 C6 G5 | E5:4 G5:4 | D6:8 B5 G5 B5 | A5:8 B5 C6 F#5 | G5:8 B5 D6 B5 | G5:4 R:4 | E6:16 F6:16 E6:8 C6:8 G5:8 | E5:8 G5:8 C6:4 | D6:16 E6:16 D6:8 B5:8 G5:8 | D5:8 G5:8 B5:4 | C6:16 D6:16 C6:8 A5:8 F#5:8 | D5:8 F#5:8 A5:4 | B5:8 A5 G5 F#5 | G5:4 D5:4 | D5:8 G5 B5 G5 | D6:4 G6:4 | E6:8 D6 C6 G5 | E5:4 G5:4 | D6:8 B5 G5 B5 | A5:8 B5 C6 F#5 | G5:8 B5 D6 B5 | G5:4 R:4"
  };
  S.bgm_castle = {
    chords: "Cm | G/B | Cm | Ab | Fm | G | Cm | G | Cm | G7 | Ab | Cm | Fm | G | Cm | G7",
    clearChords: "C | G/B | C | F | F | G | C | G | C | G7 | F | C | F | G | C | G7",
    melody: "G5:4 Eb5:8 F5:8 G5:4 | D5:4. Eb5:8 D5:4 | C5:8 D5 Eb5 F5 G5:4 | C6:4. B5:8 Ab5:4 | Ab5:4 F5:8 G5:8 Ab5:4 | B4:4. C5:8 D5:4 | Eb5:8 D5 C5 D5 Eb5 G5 | D5:2. | G5:4 C6:8 B5:8 C6:4 | F5:4. Eb5:8 D5:4 | C5:8 Eb5 Ab5 G5 Ab5:4 | G5:2. | F5:8 G5 Ab5 C6 Ab5:4 | G5:4. F5:8 D5:4 | Eb5:4 C5 G4 | F5:4. D5:8 B4:4"
  };
  S.bgm_dragon = {
    chords: "Dm | Bb | F | A | Dm | Bb | Gm | A | Bb | A | F | Dm | Bb | A | Dsus4 | D",
    melody: "A4:4 D5:4. E5:8 F5:4 | D5:4. F5:8 Bb5:2 | A5:4 G5:8 F5:8 C5:2 | E5:2. R:4 | D6:4. C#6:8 A5:4 F5:4 | Bb5:4. A5:8 F5:4 D5:4 | G5:4 Bb5 D6 A5 | C#6:2. R:4 | D6:4. F6:8 D6:4 Bb5:4 | C#6:4. E6:8 C#6:4 A5:4 | A5:4 C6:8 E6:8 A6:4 G6:4 | F6:2 D6:4 A5:4 | Bb5:4 D6:8 Bb5:8 F5:4 Bb5:4 | C#6:4 E6:8 C#6:8 A5:4 C#6:4 | G5:2 A5:2 | F#5:2. R:4"
  };
  S.bgm_dragon_awake = {
    chords: "D | G | D | A | F#m | G | A | A | D | G | F#m | A | D | Em | G | D",
    melody: "A4:4 D5 F#5 E5 | D5:2 B4:4 G4:4 | A4:4. D5:8 F#5:4 A5:4 | G5:2. E5:4 | F#5:4 A5 C#6 A5 | B5:2 G5:4 D5:4 | E5:4. F#5:8 E5:4 C#5:4 | A4:2. R:4 | D5:4 F#5 A5 D6 | B5:4. A5:8 G5:4 D5:4 | C#6:4 A5 F#5 A5 | G5:2. R:4 | F#5:4. E5:8 D5:4 A4:4 | B4:4 E5 G5 B5 | A5:4. G5:8 D5:4 B4:4 | D5:2. R:4"
  };
  S.bgm_home = {
    chords: "G | D/F# | Em | C | G | Am7 | D | D7 | C | D | Bm | Em | C | D | G | G",
    melody: "B4:4 D5:8 G5:8 B5:4 A5:8 G5:8 | A5:4. F#5:8 D5:2 | E5:4 G5:8 B5:8 E6:4 D6:4 | G5:2. R:4 | D5:4 G5:8 A5:8 B5:4 D6:4 | C6:4. B5:8 A5:4 E5:4 | F#5:4 A5:8 D6:8 F#5:4 A5:4 | C6:2. R:4 | E6:4. D6:8 C6:4 G5:4 | F#5:4. G5:8 A5:2 | B5:4 D6:8 B5:8 F#5:4 D5:4 | E5:2. G5:4 | E5:4 G5:8 C6:8 E6:4 C6:4 | D6:4. C6:8 A5:4 F#5:4 | B5:4 A5:8 G5:8 D5:4 A5:4 | G5:2. R:4"
  };
  S.bgm_chest = {
    chords: "Bb | Gm | Eb | F | Bb | Gm | Cm | F | Eb | F | Dm | Gm | Eb | F | Bb | F",
    melody: "F5:8 R D5 F5 Bb5 R A5 Bb5 | G5:8 R D5 G5 Bb5:4 R:4 | G5:8 R Eb5 G5 Bb5 C6 Bb5 G5 | A5:4 F5 C5 R | D6:8 R Bb5 D6 F6 R D6 Bb5 | Bb5:8 A5 G5 F5 D5:4 R:4 | Eb5:8 G5 C6 Eb6 D6 C6 Bb5 G5 | A5:2 R:4 C5:4 | Eb5:8 G5 Bb5 G5 Eb6:4 D6:4 | C6:8 A5 F5 A5 C6:4 Eb6:4 | D6:8 C6 A5 F5 D5:4 F5:4 | G5:2. R:4 | Bb5:8 R G5 Bb5 Eb6 R D6 C6 | C6:8 R A5 C6 F6 R Eb6 C6 | D6:4 Bb5 F5 D5 | C5:4 A4 F4 R"
  };
  S.bgm_boss = {
    chords: "Am | Am | Am | F | G | E | Am | F | Dm | E | F | G | Am | Am | F | G | E | E7",
    melody: "R:1 | R:1 | A5:8 A5 C6 A5 E6 A5 D6 C6 | C6:4 A5:8 F5:8 R:8 F5:8 A5:4 | B5:8 B5 D6 B5 G6 B5 F6 D6 | E6:4. B5:8 G#5:4 E5:4 | A5:8 C6 E6 A6 G6 E6 C6 A5 | F5:8 A5 C6 F6 E6 C6 A5:4 | D6:4. C6:8 A5:4 F5:4 | G#5:4 B5 E6 D6 | C6:2 A5:4 F5:4 | D6:2 B5:4 G5:4 | E6:4. D6:8 C6:4 B5:4 | A5:2. R:4 | F5:8 G5 A5 C6 F6:4 E6:4 | G5:8 A5 B5 D6 G6:4 F6:4 | E6:8 D6 C6 B5 G#5 B5 E6 G#6 | E6:2. R:4"
  };
  S.bgm_review = {
    chords: "D | Bm | G | A | D | F#m | G | A | Bm | F#m | G | D | Em | A | D | A",
    melody: "A5:2 F#5:4 E5:4 | D5:2 F#5:4 B5:4 | A5:4. G5:8 D5:2 | E5:2. R:4 | F#5:4 A5 D6 C#6 | C#6:2 A5:4 F#5:4 | G5:4. A5:8 B5:4 D6:4 | C#6:2. R:4 | D6:4. C#6:8 B5:4 F#5:4 | A5:4. G#5:8 F#5:2 | B5:4. A5:8 G5:4 D5:4 | F#5:2. R:4 | G5:4 B5 E6 D6 | C#6:4. B5:8 A5:4 E5:4 | F#5:4 E5:8 D5:8 F#5:4 A5:4 | E5:2. R:4"
  };
  S.bgm_depart = {
    chords: "G | C | G | D | Em | C | D | D",
    melody: "D5:4 G5:4 A5:8 B5:8 D6:4 | E6:4. D6:8 C6:4 G5:4 | B5:4 A5:8 G5:8 D5:4 G5:4 | A5:2. R:4 | B5:4. A5:8 G5:4 E5:4 | C6:4. B5:8 A5:4 G5:4 | F#5:4 A5:8 D6:8 F#6:4 E6:4 | D6:2. R:4"
  };
  S.bgm_world = {
    chords: "C | Em | F | G | C | E7 | Am | D7 | F | G | Em | Am | Dm | G | C | G",
    melody: "G4:8 C5 E5 G5 C6:4. B5:8 | B5:4 G5:8 E5:8 B4:2 | A5:4. G5:8 F5:4 C5:4 | D5:2. R:4 | E5:4 G5:8 C6:8 E6:4 D6:4 | B5:4. G#5:8 E5:4 D5:4 | C5:8 E5 A5 C6 B5:4 A5:4 | F#5:2. R:4 | A5:8 C6 F6 C6 A5:4 F5:4 | B5:8 D6 G6 D6 B5:4 G5:4 | E6:4. D6:8 B5:4 G5:4 | A5:2. R:4 | F5:4 A5:8 D6:8 F6:4 E6:4 | D6:4. B5:8 G5:4 B5:4 | C6:4 G5 E5 G5 | D5:2. R:4"
  };
  S.jg_ending = {
    chords: "F | C/E | Dm | Am | Bb | F | Gm | C | Bb | C | Am | Dm | Gm | C | F | F",
    melody: "C5:4 F5:4 A5:4. G5:8 | G5:2 E5:4 C5:4 | D5:4 F5:4 A5:4. C6:8 | C6:2 A5:4 E5:4 | F5:4. G5:8 Bb5:4 D6:4 | C6:4. A5:8 F5:2 | G5:4 Bb5:4 D6:4 C6:8 Bb5:8 | G5:2. R:4 | D6:4. C6:8 Bb5:4 F5:4 | E6:4. D6:8 C6:4 G5:4 | E6:4. D6:8 C6:4 A5:4 | F6:2 D6:4 A5:4 | Bb5:4 D6:4 G6:4 F6:4 | E6:2. G5:4 | A5:1 | F5:1"
  };
  root.SCORES = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
