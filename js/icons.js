'use strict';
const paths = {
  sound: 'M4 24H14L27 13V47L14 36H4Z M35 22Q43 30 35 38 M41 15Q56 30 41 45 M47 8Q69 30 47 52',
  mute: 'M4 24H14L27 13V47L14 36H4Z M38 23L52 37 M52 23L38 37',
  settings:
    'M24 5H36L38 12 43 14 50 12 55 21 50 27V33L55 39 50 48 43 46 38 48 36 55H24L22 48 17 46 10 48 5 39 10 33V27L5 21 10 12 17 14 22 12Z M40 30A10 10 0 1 0 20 30A10 10 0 1 0 40 30',
  bag: 'M19 15V11Q19 3 30 3Q41 3 41 11V15M10 24Q8 11 16 11H44Q52 11 50 24L46 29H14ZM12 27L9 49Q9 54 15 54H45Q51 54 51 49L48 27M16 33V48H44V33M26 26H34V36H26ZM19 16H41',
  tree: 'M30 4L38 12 30 20 22 12ZM30 20V38M30 38L39 47 30 56 21 47ZM5 26L12 19 19 26 12 33ZM41 26L48 19 55 26 48 33ZM12 33Q12 44 22 46M48 33Q48 44 38 46M19 26L30 33 41 26',
  book: 'M30 15Q18 7 4 10V48Q18 45 30 53 43 45 56 48V10Q42 7 30 15V53M10 17L24 20M10 24L24 27M10 31L24 34M36 20L50 17M36 27L50 24M36 34L50 31',
  sword: 'M14 40L40 10 54 6 50 20 20 46ZM30 49L11 30M17 43L6 54M45 15L18 42M6 47L13 54',
  armor:
    'M20 7Q30 21 40 7L53 13 57 25 47 28 45 46 30 55 15 46 13 28 3 25 7 13ZM13 28L30 39 47 28M13 20L30 30 47 20M30 30V50',
  helm: 'M8 28Q8 6 30 5Q52 6 52 28L48 48 35 54 37 35 47 27 30 32 13 27 23 35 25 54 12 48Z M30 5V23M20 14L30 23 40 14',
  star: 'M30 3L37 20 55 14 40 29 55 45 36 40 30 57 24 40 5 45 20 29 5 14 23 20ZM30 20L37 30 30 40 23 30Z',
  heart: 'M30 52L8 29C-3 12 20 0 30 18C40 0 63 12 52 29ZM16 28H24L28 21 32 35 36 28H45',
  echo: 'M5 30L15 20V40L25 12V48L35 6V54L45 20V40L55 30',
  pulse: 'M4 30L21 24 30 4 39 24 56 30 39 36 30 56 21 36ZM14 15Q0 30 14 45M46 15Q60 30 46 45',
  close: 'M13 13L47 47M13 47L47 13',
  check: 'M8 32L23 47 52 14',
  map: 'M6 12L22 6 38 12 54 6V48L38 54 22 48 6 54ZM22 6V48M38 12V54',
};
function icon(k) {
  return (
    '<svg viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
const crest =
  '<svg viewBox="0 0 84 96"><defs><linearGradient id="metal" x2=".25" y2="1"><stop stop-color="#ffebac"/><stop offset=".48" stop-color="#d49e51"/><stop offset=".75" stop-color="#ffdfa1"/><stop offset="1" stop-color="#956230"/></linearGradient></defs><g fill="url(#metal)"><path d="M42 0L50 25 42 39 34 25ZM42 38L48 50 42 92 36 50ZM3 26L30 34 37 46 16 39ZM81 26L54 34 47 46 68 39ZM10 41L34 48 35 55 20 51ZM74 41L50 48 49 55 64 51ZM21 55L35 59 37 69Z M63 55L49 59 47 69Z"/><g stroke="url(#metal)" fill="none"><circle cx="42" cy="38" r="25" stroke-width="1.8"/><circle cx="42" cy="38" r="29"/><path d="M42 16L55 38 42 62 29 38Z" stroke-width="2"/></g><path d="M42 17L45 25 42 30 39 25Z" fill="#332212"/></g></svg>';
function ability(i) {
  const colors = ['#eb9236', '#39d7ff', '#b08aff', '#ff534e'],
    c = colors[i];
  const shapes = [
    '<path d="M2 53Q4 21 52 1Q22 18 12 40Q24 21 61 9Q20 32 17 56L12 49 8 57 9 43Z" fill="#ff9921"/><path d="M3 48Q15 13 53 1Q17 20 3 48M15 47Q25 23 61 9Q33 23 15 47" fill="#fffbc4"/><path d="M19 39L50 8 58 5 54 15 24 44Z" fill="#fff5c1" stroke="#ffe19b"/><path d="M22 41L56 8 25 44M11 36L16 34 31 48 30 54 23 46 13 55 9 51 18 42Z" fill="#99522b" stroke="#ffe393"/>',
    '<g fill="none" stroke="#a6fcff"><ellipse cx="30" cy="35" rx="27" ry="12" stroke-width="2"/><ellipse cx="30" cy="35" rx="20" ry="7"/><circle cx="30" cy="30" r="21" stroke-dasharray="12 4 6 14"/></g><path d="M30 0L33 24 50 10 38 29 60 33 37 36 50 51 33 40 30 60 27 40 9 50 23 36 0 33 23 29 10 12 27 24Z" fill="#6cffff"/><path d="M30 4L34 29 53 33 33 36 30 54 27 36 6 33 27 29Z" fill="white"/>',
    '<path d="M0 29L28 19 11 34 28 28 1 48 29 37 10 56 36 45 53 21 31 27 49 9Z" fill="#9966ff"/><path d="M6 35L31 15 23 27 45 19 28 39 32 32 13 44 22 30Z" fill="#e2c2ff"/><path d="M49 9L56 13 53 20 46 18ZM42 19L50 24 52 34 45 29 37 39 43 52 33 46 31 39 10 51 26 34 37 24 22 30 32 21Z" fill="#fff2ff"/>',
    '<path d="M24 12H36V22C62 39 40 55 30 55C20 55 -2 39 24 22Z" fill="#4e1323" stroke="#ffe4b0" stroke-width="2"/><path d="M16 36Q22 31 30 35T44 33C53 56 9 57 16 36Z" fill="#fa2835"/><path d="M19 37L27 26 23 37 24 47Z" fill="#ffa797"/><path d="M21 7H39V15H21ZM21 17H39V20H21Z" fill="#c78341" stroke="#ffdc8e"/><path d="M30 30L32 37 39 40 32 42 30 49 28 42 21 40 28 37Z" fill="#fff5c3"/>',
  ];
  return (
    '<svg viewBox="0 0 60 60"><defs><radialGradient id="bg' +
    i +
    '"><stop stop-color="' +
    c +
    '"/><stop offset="1" stop-color="' +
    c +
    '" stop-opacity=".08"/></radialGradient></defs><rect width="60" height="60" fill="url(#bg' +
    i +
    ')" opacity=".76"/>' +
    shapes[i] +
    '</svg>'
  );
}
function orbFrame() {
  const half =
    '<path d="M65 13C26 13 4 55 21 89L10 78 4 52 11 60 7 26 20 40 22 21 35 25 39 15 53 16 65 2Z" fill="#23232a"/><path d="M21 89L8 63 17 72 10 33 21 47 24 28 30 31 38 19 46 21 65 3 65 12C33 15 8 52 21 89Z" fill="url(#bronze)"/><path d="M65 119Q26 117 13 74L5 82 18 99 12 96 32 114 32 108 49 125 53 118 65 129Z" fill="url(#bronze)"/><path d="M13 84L32 103 25 100 43 114M12 40L19 55 17 45M31 28L25 46" stroke="#fcda95" fill="none"/>';
  return (
    '<svg viewBox="0 0 130 130"><defs><linearGradient id="bronze" x2=".25" y2="1"><stop stop-color="#f5db96"/><stop offset=".22" stop-color="#674632"/><stop offset=".45" stop-color="#dda75b"/><stop offset=".64" stop-color="#8b6039"/><stop offset=".84" stop-color="#e9bc76"/><stop offset="1" stop-color="#3a251b"/></linearGradient></defs><g stroke="#2c231d" stroke-width="1">' +
    half +
    '<g transform="translate(130 0) scale(-1 1)">' +
    half +
    '</g></g><circle cx="65" cy="65" r="51" stroke="url(#bronze)" fill="none" stroke-width="4"/><circle cx="65" cy="65" r="54" stroke="#ac8051" fill="none"/><path d="M65 3L72 12 65 22 58 12ZM65 109L72 118 65 128 58 118Z" fill="#322420" stroke="#f5ca80"/><path d="M65 7L68 12 65 17 62 12ZM65 113L68 118 65 124 62 118Z" fill="#ffdc89"/></svg>'
  );
}
