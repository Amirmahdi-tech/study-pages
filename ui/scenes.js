// Lightweight illustrations. All timers, counts and labels live in the HTML.
const skyPuff = '<path d="M1 26Q0 19 12 19Q15 7 29 10C39-8 63-1 65 14Q79 9 84 20Q95 20 96 26Z"/>'
const star = '<path d="M0 -7 Q1 -1 6 0 Q1 1 0 7 Q-1 1 -6 0 Q-1 -1 0 -7Z"/>'
const ray = (i) =>
  `<path transform="rotate(${6 * i} 150 150)" d="M150 26v${i % 5 ? 4 : 9}" stroke-width="${i % 5 ? 1.4 : 2.5}"/>`

export function dial() {
  return `<svg class="dial" viewBox="0 0 300 300" fill="none" aria-hidden="true">
    <circle cx="150" cy="150" r="139" stroke="var(--rim)" stroke-width="6"/>
    <g stroke="currentColor" opacity=".5" stroke-linecap="round">${Array.from({ length: 60 }, (_, i) => ray(i)).join('')}</g>
    <circle class="sweep" cx="150" cy="150" r="139" stroke="currentColor" pathLength="1" transform="rotate(-90 150 150)" stroke-linecap="round" stroke-width="7" stroke-dasharray="1" stroke-dashoffset="1"/>
    <g class="needle">
      <circle cx="150" cy="11" r="10" fill="currentColor" stroke="var(--surface)" stroke-width="2.5"/>
      <circle cx="150" cy="11" r="3.5" fill="var(--surface)"/>
    </g>
  </svg>`
}

export function drawTime(seconds, total) {
  const progress = Math.min(1, Math.max(0, 1 - seconds / total))
  const ring = document.querySelector('.sweep')
  const bar = document.querySelector('.timerProgress')
  if (ring) {
    ring.setAttribute('stroke-dashoffset', 1 - progress)
    document.querySelector('.needle').setAttribute('transform', `rotate(${360 * progress} 150 150)`)
  }
  if (bar) bar.style.transform = 'scaleX(' + progress + ')'
}

const forest = (n, x, y, spacing) =>
  Array.from({ length: n }, (_, i) => {
    const h = 0.6 + 0.35 * Math.sin(3 * i + 2) + 0.23 * Math.cos(i)
    return `<use href="#fir" transform="translate(${x + i * spacing} ${y + Math.sin(i * 0.28) * 17}) scale(${h})"/>`
  }).join('')

export function landscape() {
  return `<svg class="valley" aria-hidden="true" viewBox="0 0 1000 520" preserveAspectRatio="xMinYMax slice">
  <defs>
   <linearGradient id="sky" x2="0" y2="100%"><stop stop-color="var(--skyTop)"/><stop offset=".64" stop-color="var(--horizon)"/></linearGradient>
   <linearGradient id="water" x2="0" y2="100%"><stop stop-color="var(--lake)"/><stop offset="1" stop-color="var(--peak)"/></linearGradient>
   <g id="fir"><path d="M-3 6L-2 -22H-23L-9 -46H-18L-7 -67H-13L0 -103L12 -67H7L17 -46H11L23 -22H3L3 6Z"/></g>
   <g id="puff">${skyPuff}</g>
  </defs>
  <path fill="url(#sky)" d="M0 0h1000v520H0z"/>
  <g fill="#fff" opacity=".7" class="haze">
   <use href="#puff" transform="translate(-26 102) scale(1.18)"/>
   <use href="#puff" transform="translate(337 119) scale(1.68)"/>
   <use href="#puff" transform="translate(292 152) scale(.84)"/>
   <use href="#puff" transform="translate(816 68) scale(1.2)"/>
  </g>
  <g transform="translate(180 132)">
    <circle r="76" fill="var(--sun)" opacity=".15"/><circle r="59" fill="var(--sun)" opacity=".24"/>
    <circle r="44" fill="var(--sun)"/>
  </g>
  <g class="nightStars" fill="#fff6b5">${Array.from({ length: 24 }, (_, i) => `<g transform="translate(${30 + ((i * 71) % 951)} ${14 + ((i * 57) % 167)}) scale(${0.3 + (i % 4) * 0.16})">${star}</g>`).join('')}</g>
  <g fill="none" stroke="var(--pines)" stroke-width="2.8" stroke-linecap="round" class="gulls">
    <path d="M248 112q10 -2 15 6q4 -11 13 -12M286 96q6 -2 10 4q2 -7 9 -8M278 136q5 -1 8 4q3 -6 8 -7"/>
  </g>
  <path fill="var(--peak)" d="M0 183L52 164 128 233 166 207 223 233 298 183 331 195 386 153 404 167 420 164 536 269 640 211 726 254 867 155 1000 240V367H0Z"/>
  <path fill="#f4fdff" opacity=".74" d="M338 190l48 -37 18 14 16 -3 51 47 -48 -28 -21 8 -17 -13 -9 13 -6 -6 -25 12ZM265 205l33 -22 33 12 -28 -3 -9 8 -7 -3Z"/>
  <path fill="var(--ridge)" d="M0 187Q141 209 193 271L258 257 345 283Q400 224 517 213L641 246 801 204 1000 184V341H0Z"/>
  <path fill="url(#water)" d="M0 307h1000v213H0z"/>
  <path fill="var(--ridge)" opacity=".6" d="M0 256 117 273 281 317H0ZM374 311 532 271 586 265 787 320Z"/>
  <path fill="none" stroke="white" stroke-width="3" stroke-linecap="round" opacity=".46" d="M353 318h-39m-85 20h49m186 -12h-34m-58 22h40m-90 12h-38m-23 -42h28m42 14h-18m90 29h91m68 -23h60"/>
  <g fill="var(--trees)">
    <path d="M0 272Q88 295 155 373L291 415H0ZM318 412Q503 346 584 313Q837 212 1000 263V500H318Z"/>
    ${forest(12, 0, 337, 11)}${forest(26, 451, 382, 13)}
  </g>
  <g fill="var(--pines)">
    ${forest(12, 7, 414, 12)}${forest(14, 395, 459, 12)}
    <use href="#fir" transform="translate(30 432) scale(2.6)"/>
    <use href="#fir" transform="translate(92 440) scale(1.66)"/>
    <path d="M0 348Q88 388 198 430Q346 458 540 407T1000 302V520H0Z"/>
  </g>
  <path fill="var(--lawn)" d="M0 444Q144 366 415 443T1000 418V520H0Z"/>
  <path fill="var(--trees)" opacity=".5" d="M0 491Q226 448 346 478T610 481 1000 432V520H0Z"/>
  <g fill="#fff1a0">${Array.from({ length: 36 }, (_, i) => `<g transform="translate(${14 + i * 14} ${446 + 22 * Math.cos(2 * i) + 17 * Math.sin(i * 4)}) scale(${0.35 + (i % 4) * 0.15})">${star}</g>`).join('')}</g>
  </svg>`
}

// Right to left, each plant represents a weekday. A complete goal opens its petals.
function plant(value, target, i) {
  const ratio = Math.min(value / target, 1)
  const x = 310 - i * 35,
    y = 188 + Math.sin((i * Math.PI) / 6) * 14
  const size = 0.58 + ratio * 0.55
  const blossom =
    ratio === 1
      ? `<g fill="${['#fff8cc', '#ffae86', '#ffe679'][i % 3]}">${Array.from({ length: 6 }, (_, a) => `<ellipse transform="rotate(${a * 60})" cy="-7" rx="5" ry="6"/>`).join('')}<circle r="5" fill="#e68935"/></g>`
      : value
        ? '<path fill="#ffba52" d="M0 4Q-8 0 -6 -11L-2 -8L0 -13L3 -8L7 -11Q8 1 0 4"/>'
        : ''
  return `<g transform="translate(${x} ${y}) scale(${size})">
   <ellipse rx="14" ry="4" fill="#306b4d" opacity=".35"/>
   <g class="sprout">
     <path d="M0 0V-24" fill="none" stroke="#297352" stroke-width="3"/>
     <path d="M0 -6Q-16 -4 -17 -20Q-1 -21 0 -6M0 -12Q1 -26 16 -25Q14 -12 0 -12" fill="#168455"/>
     <path fill="#7cc544" d="M0 -6L-17 -20Q-1 -21 0 -6M0 -12L16 -25Q14 -12 0 -12"/>
     <g transform="translate(0 -29)">${blossom}</g>
   </g>
  </g>`
}

export function garden(values, target) {
  return `<svg class="garden" aria-hidden="true" viewBox="0 0 410 270">
   <defs>
    <linearGradient id="meadow" x2=".25" y2="1"><stop stop-color="#f7ed8b"/><stop offset="1" stop-color="#8dd04e"/></linearGradient>
    <linearGradient id="bark"><stop stop-color="#c98a51"/><stop offset=".6" stop-color="#86493c"/><stop offset="1" stop-color="#553c3f"/></linearGradient>
    <radialGradient id="leaf" cx=".32" cy=".18" r=".83"><stop stop-color="#e4ed71"/><stop offset=".51" stop-color="#83c344"/><stop offset="1" stop-color="#2f9a58"/></radialGradient>
    <g id="tree"><ellipse cy="-1" rx="20" ry="6" fill="#448552" opacity=".42"/><path d="M-5 1l3 -36h5L6 1Z" fill="url(#bark)"/><path d="M-28 -30Q-23 -83 -6 -93Q10 -109 26 -40Q37 -14 8 -12Q-26 -8 -28 -30" fill="url(#leaf)"/></g>
    <g id="sail"><path fill="#ffc84a" d="M0 0V-50L13 -46 9 -12 0 -6Z"/><path stroke="#824642" stroke-width="3" d="M0 -51V0"/><path stroke="#ffede2" stroke-width="3" d="M3 -41l8 3M3 -32l7 3M3 -22l6 2"/></g>
   </defs>
   <g fill="#fff" opacity=".8" class="haze"><g transform="translate(14 72) scale(.88)">${skyPuff}</g><g transform="translate(296 47) scale(.73)">${skyPuff}</g></g>
   <ellipse cx="203" cy="254" rx="108" ry="8" opacity=".13" fill="var(--ink)"/>
   <g class="island">
    <path d="M58 170L64 201L132 231 174 237 224 239 286 227 342 203 354 165Z" fill="url(#bark)"/>
    <path fill="#493946" opacity=".26" d="M63 184l69 27v19l-25 -12 -6 -20 -2 16 -18 -9Z M175 202l64 -2 -15 38 -38 -2Z M288 196l51 -17 -12 29 -42 17Z"/>
    <ellipse cx="206" cy="173" rx="153" ry="44" fill="#478d50"/>
    <ellipse cx="206" cy="164" rx="155" ry="46" fill="url(#meadow)"/>
    <use href="#tree" transform="translate(294 151) scale(.86)"/>
    <use href="#tree" transform="translate(325 162) scale(.55)"/>
    <use href="#tree" transform="translate(122 152) scale(1.04)"/>
    <use href="#tree" transform="translate(81 167) scale(.5)"/>
    <ellipse cx="210" cy="151" rx="76" ry="14" fill="#5a923b" opacity=".35"/>
    <path fill="#d6995c" d="M179 88h58l13 62q-43 14 -84 0Z"/>
    <path fill="#fff0cd" d="M179 88h41l5 66q-27 5 -59 -4Z"/>
    <path fill="#91453a" d="M185 154v-20a10 10 0 0 1 20 0v22"/>
    <path fill="#35628f" d="M228 116v-10a5 5 0 0 1 10 0v10zM180 112v-7a5 5 0 0 1 10 0v8Z"/>
    <path d="M162 88Q172 47 206 38Q240 47 254 88Q217 102 162 88" fill="#2c5798"/>
    <path d="M162 85Q174 44 206 38Q220 49 226 87Q183 91 162 85" fill="#4787eb"/>
    <g transform="translate(200 83)"><g class="rotor">${[28, 118, 208, 298].map((deg) => `<use href="#sail" transform="rotate(${deg})"/>`).join('')}<circle r="8" fill="#804136"/><circle r="5" fill="#ffe59c"/></g></g>
    <g fill="url(#leaf)"><circle cx="144" cy="148" r="15"/><circle cx="261" cy="151" r="19"/><circle cx="279" cy="154" r="10"/></g>
    ${values.map((v, i) => plant(v, target, i)).join('')}
   </g>
  </svg>`
}

// Each page borrows details from its own landscape. No pointer or scroll listeners.
export function atmosphere(section) {
  if (!section) return
  const campus = section.classList.contains('campusIntro')
  const night = document.documentElement.classList.contains('dark')
  const study = section.classList.contains('libraryIntro')
  const leaves = !night && !study
  const paint = campus ? ['#ee8d24', '#ffd138'] : ['#669b26', '#b3d954']
  section.insertAdjacentHTML(
    'afterbegin',
    `<div class="atmosphere" aria-hidden="true">
   ${
     leaves
       ? Array.from(
           { length: 5 },
           (
             _,
             i,
           ) => `<svg class="breeze" viewBox="0 0 36 22" style="left:${5 + i * 9}%;width:${10 + (i % 3) * 6}px;animation-delay:-${(i * 3.8 + 2).toFixed(2)}s;animation-duration:${10 + i * 2}s">
     <path fill="${paint[0]}" d="M0 19Q5 -7 35 4Q22 27 0 19Z"/><path fill="${paint[1]}" d="M0 19Q5 -7 35 4Q11 10 0 19"/>
   </svg>`,
         ).join('')
       : ''
   }
   ${Array.from({ length: 9 }, (_, i) => `<svg class="glint" viewBox="-8 -8 16 16" fill="${night || study ? '#fff2a0' : 'white'}" style="left:${2 + ((i * 19) % 51)}%;top:${night || study ? 12 + ((i * 57) % 70) : 72 + Math.sin(17 * i) * 18}%;width:${7 + (i % 3) * 4}px;animation-delay:-${i * 0.7}s">${star}</svg>`).join('')}
  </div>`,
  )
}

export function celebrate(button) {
  if (
    !button ||
    document.documentElement.classList.contains('quiet') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return
  const sparks = document.createElement('span')
  sparks.className = 'celebrate'
  sparks.setAttribute('aria-hidden', 'true')
  sparks.innerHTML = Array.from(
    { length: 9 },
    (_, i) => `<i style="--a:${40 * i}deg;--r:${i % 2 ? 24 : 32}px"></i>`,
  ).join('')
  button.append(sparks)
  sparks.addEventListener('animationend', () => sparks.remove(), { once: true })
}
