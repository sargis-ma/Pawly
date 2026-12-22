/* Pawly — species art in the "origami" style: every animal is folded from a few flat triangles,
 * in three shades of one colour (light / mid / dark). Replaces the 🐕🐈🦜… emoji.
 *  speciesIcon(k)  → inline <svg>, 1em square, so it sits wherever the emoji used to be (size it with CSS).
 *  SP_PARTS[k]     → the same animal split into parts (ears, head, face, eyes) for the animated mascot in welcome.js.
 *  speciesHead(k)  → the animal as it looks out from behind an edge (community.js): ears, eyes and a smile are groups
 *                    of their own, so CSS can make it blink, listen, smile (.happy) or sleep (.nap).
 * Grid: 64 × 64. Loaded before welcome.js and app.js. */

const SPECIES_KEYS = ['dog', 'cat', 'bird', 'rabbit', 'fish', 'reptile', 'rodent', 'other'];
const spPoly = (c, pts) => `<polygon fill="${c}" points="${pts}"/>`;
const SP_INK = '#1F1D1A', SP_PINK = '#F09AA3', SP_CREAM = '#FFF3DE', SP_CREAM2 = '#F1DEC0', SP_GOLD = '#F5B83D', SP_GOLD2 = '#D99A22';
// eye: dark dot with a small light highlight (keeps the animals friendly)
const spEye = (x, y, r) => `<circle fill="${SP_INK}" cx="${x}" cy="${y}" r="${r}"/><circle fill="#fff" cx="${(x + r * .36).toFixed(2)}" cy="${(y - r * .36).toFixed(2)}" r="${(r * .34).toFixed(2)}"/>`;
const spEyes = a => a.eyes.map(([x, y]) => spEye(x, y, a.eyeR)).join('');
const spEye1 = (x, y, r) => `<g class="eyes">${spEye(x, y, r)}</g>`;
// closed happy eyes instead of the open ones
const spSmile = eyes => `<g fill="none" stroke="${SP_INK}" stroke-width="2.2" stroke-linecap="round">${eyes.map(([x, y]) => `<path d="M${x - 3.4} ${y + 1.2}q3.4 -4.6 6.8 0"/>`).join('')}</g>`;
// two paws that hold on to the edge the animal looks out from
const spPaws = (light, dark) => [10, 43].map(x => spPoly(light, `${x},5 ${x + 3},1 ${x + 8},1 ${x + 11},5 ${x + 9.5},12 ${x + 1.5},12`) + spPoly(dark, `${x + 5.5},1 ${x + 8},1 ${x + 11},5 ${x + 9.5},12 ${x + 5.5},12`)).join('');

// Heads (the mascot animates ears and eyes). earsOnTop: the ears are drawn over the head (dog), not behind it.
const SP_PARTS = (() => {
  const dog = ['#F7A957', '#E8892E', '#B9611A'], cat = ['#D3D0DA', '#A9A5B4', '#7D7889'],
    rabbit = ['#DCD5EC', '#B9AED6', '#9488BD'], rodent = ['#F8BE7E', '#EA9440', '#C46F22'];
  return {
    dog: {earsOnTop: true, eyeR: 2.5, eyes: [[24.5, 26], [39.5, 26]],
      earL: spPoly(dog[2], '20,11 4,18 12,42') + spPoly(dog[1], '20,11 12,42 18,34'),
      earR: spPoly(dog[2], '44,11 60,18 52,42') + spPoly(dog[0], '44,11 52,42 46,34'),
      head: spPoly(dog[0], '20,11 32,9 32,53 22,51 14,30') + spPoly(dog[1], '44,11 32,9 32,53 42,51 50,30'),
      face: spPoly(SP_CREAM, '24,36 32,33 32,53 26,51') + spPoly(SP_CREAM2, '40,36 32,33 32,53 38,51') + spPoly(SP_INK, '27,41 37,41 32,46'),
      tongue: spPoly('#F07A8A', '30,47.5 34,47.5 33.4,51.5 30.6,51.5'), paws: spPaws(dog[0], dog[1])},
    cat: {eyeR: 2.7, eyes: [[23.5, 35], [40.5, 35]],
      earL: spPoly(cat[2], '10,28 13,7 28,21') + spPoly(cat[1], '13,7 20,15 28,21') + spPoly(SP_PINK, '14,13 15,22 22,19'),
      earR: spPoly(cat[1], '54,28 51,7 36,21') + spPoly(cat[0], '51,7 44,15 36,21') + spPoly(SP_PINK, '50,13 49,22 42,19'),
      head: spPoly(cat[0], '10,27 32,21 32,55 20,54 7,41') + spPoly(cat[1], '54,27 32,21 32,55 44,54 57,41') + spPoly(cat[2], '29.5,21.7 34.5,21.7 32,27.5'),
      face: spPoly('#F7F4F8', '23,45 32,40 32,55 27,54') + spPoly('#E7E2EA', '41,45 32,40 32,55 37,54') + spPoly(SP_PINK, '29,41 35,41 32,45'), paws: spPaws(cat[0], cat[1])},
    rabbit: {eyeR: 2.4, eyes: [[24, 41], [40, 41]],
      earL: spPoly(rabbit[0], '19,32 13,4 22,6') + spPoly(rabbit[1], '19,32 22,6 28,30') + spPoly(SP_PINK, '20,26 18,10 22,10 24,26'),
      earR: spPoly(rabbit[1], '45,32 51,4 42,6') + spPoly(rabbit[2], '45,32 42,6 36,30') + spPoly(SP_PINK, '44,26 46,10 42,10 40,26'),
      head: spPoly(rabbit[0], '18,30 32,29 32,58 14,52 9,42') + spPoly(rabbit[1], '46,30 32,29 32,58 50,52 55,42'),
      face: spPoly(rabbit[2], '26,48 32,45 32,58') + spPoly(SP_PINK, '29.5,46 34.5,46 32,49'), paws: spPaws(rabbit[0], rabbit[1])},
    rodent: {eyeR: 2.6, eyes: [[23.5, 31], [40.5, 31]],
      earL: spPoly(rodent[2], '13,22 14,12 21,11 26,17'),
      earR: spPoly(rodent[2], '51,22 50,12 43,11 38,17'),
      head: spPoly(rodent[0], '15,20 32,16 32,58 13,56 5,40') + spPoly(rodent[1], '49,20 32,16 32,58 51,56 59,40'),
      face: spPoly(SP_CREAM, '17,46 32,40 32,58 15,56') + spPoly(SP_CREAM2, '47,46 32,40 32,58 49,56') + spPoly(SP_PINK, '29.5,37 34.5,37 32,40.5'), paws: spPaws(rodent[0], rodent[1])},
  };
})();
const spHead = a => (a.earsOnTop ? '' : a.earL + a.earR) + a.head + (a.earsOnTop ? a.earL + a.earR : '') + a.face + spEyes(a);

const SP_ART = (() => {
  const bird = ['#5CC08A', '#2FA36B', '#1E7A4E'], fish = ['#79B8F2', '#3B8FE0', '#2366B0'],
    reptile = ['#9BCB6E', '#64A64A', '#3F7A33'], paw = ['#8396DB', '#5B72C6', '#4056A1'];
  const art = Object.fromEntries(Object.entries(SP_PARTS).map(([k, a]) => [k, spHead(a)]));
  art.bird = spPoly(bird[2], '27,47 35,51 27,62 20,60') + spPoly(bird[0], '29,23 38,24 35,52 23,44') + spPoly(bird[1], '38,24 43,24 48,35 41,48 35,52') +
    spPoly(bird[2], '23,27 34,31 33,51 21,44') + spPoly(bird[0], '30,11 37,7 37,24 29,23') + spPoly(bird[1], '37,7 44,10 47,19 43,24 37,24') +
    spPoly(SP_GOLD, '46,13 56,18 46,21') + spPoly(SP_GOLD2, '46,21 56,18 48,25') + spEye1(40.5, 15.5, 2.3);
  art.fish = spPoly(fish[2], '44,32 59,15 54,32') + spPoly(fish[1], '44,32 54,32 59,49') + spPoly(fish[2], '20,17 31,8 33,19') +
    spPoly(fish[0], '5,32 26,14 46,32') + spPoly(fish[1], '5,32 46,32 26,50') + spPoly(SP_CREAM, '5,32 17,22 17,42') + spPoly('#E3EEF8', '5,32 17,32 17,42') +
    spPoly(fish[2], '24,40 34,38 30,47') + spEye1(12.5, 30, 2.3);
  art.reptile = spPoly(reptile[1], '49,35 61,31 59,40 49,41') + spPoly(reptile[0], '49,35 61,31 55,33') + spEye1(56, 35, 1.8) +
    spPoly(reptile[2], '13,44 22,44 15,53') + spPoly(reptile[2], '36,44 45,44 42,53') +
    spPoly(reptile[0], '7,43 16,23 28,43') + spPoly(reptile[1], '16,23 42,23 28,43') + spPoly(reptile[2], '28,43 42,23 51,43') + spPoly(SP_GOLD, '5,43 53,43 50,47 8,47');
  art.other = spPoly(paw[0], '21,35 32,33 32,58 11,51') + spPoly(paw[1], '43,35 32,33 32,58 53,51') +
    spPoly(paw[1], '9,21 16,17 18,29 10,31') + spPoly(paw[0], '20,10 27,7 30,19 23,22') + spPoly(paw[1], '44,10 37,7 34,19 41,22') + spPoly(paw[2], '55,21 48,17 46,29 54,31');
  return art;
})();

function speciesIcon(k){
  return `<svg class="sp-ic" viewBox="0 0 64 64" width="1em" height="1em" aria-hidden="true" focusable="false">${SP_ART[k] || SP_ART.other}</svg>`;
}

// Where the edge (a fence, a photo, a speech bubble) crosses the animal: y on the 64 grid. Birds, fish and turtles are drawn whole, with one eye.
const SP_EDGE = {dog: 49, cat: 50, rabbit: 54, rodent: 50, bird: 57, fish: 52, reptile: 47};
const SP_EYE1 = {bird: [40.5, 15.5], fish: [12.5, 30], reptile: [56, 35]};
const spKnown = k => SP_EDGE[k] ? k : 'rodent';   // «другое» looks out as a hamster, like the mascot on Home
function speciesHead(k){
  const key = spKnown(k), a = SP_PARTS[key], ears = a ? `<g class="ear l">${a.earL}</g><g class="ear r">${a.earR}</g>` : '';
  const art = a ? (a.earsOnTop ? a.head + ears : ears + a.head) + a.face + (a.tongue ? `<g class="tongue">${a.tongue}</g>` : '') + `<g class="eyes">${spEyes(a)}</g>` : SP_ART[key];
  return `<svg class="sph sph-${key}" style="--edge:${SP_EDGE[key]}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${art}<g class="smile">${spSmile(a ? a.eyes : [SP_EYE1[key]])}</g></svg>`;
}
