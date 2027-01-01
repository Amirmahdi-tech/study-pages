// Continuous wire outlines for the ten cathodes. The glass stays still when a wire lights.
const wires = [
  'M0 -146C-111 -146 -111 146 0 146S111 -146 0 -146Z',
  'M-65 -84L9 -146V143M-54 144H70',
  'M-78 -66C-80 -171 77 -175 77 -72C77 -9 -56 67 -80 141H81',
  'M-75 -138H69L-16 -22C107 -39 104 143 0 145Q-62 146 -80 87',
  'M45 145V-143L-88 53H89',
  'M69 -140H-55L-73 -2C-4 -68 82 -16 78 62C75 159 -49 176 -78 91',
  'M50 -143C-91 -12 -115 144 0 144C103 144 104 -27 0 -27Q-54 -27 -77 31',
  'M-80 -139H81Q-22 0 -40 145',
  'M0 -9C-119 -53 -77 -146 0 -146C77 -146 119 -53 0 -9C-125 36 -85 145 0 145C85 145 125 36 0 -9Z',
  'M-50 143C91 12 115 -144 0 -144C-103 -144 -104 27 0 27Q54 27 77 -31',
]
const centers = [282, 697, 1164, 1580]
function lamp(digit, x) {
  return `<g transform="translate(${x} 313)">
    <ellipse rx="164" ry="279" fill="url(#litGlass)"/>
    <use href="#coldWires"/>
    <g class="cathode" data-digit="${digit}">
     <path d="${wires[digit]}" stroke="var(--gas)" stroke-width="40" opacity=".94" filter="url(#bloom)"/>
     <path d="${wires[digit]}" stroke="var(--gas)" stroke-width="25" filter="url(#heat)"/>
     <path d="${wires[digit]}" stroke="var(--edge)" stroke-width="16"/>
     <path d="${wires[digit]}" stroke="var(--core)" stroke-width="8"/>
    </g>
    <rect x="-114" y="-178" width="228" height="356" fill="url(#lattice)" opacity=".26"/>
  </g>`
}
function tubes(value) {
  // Splice an extra socket into the wooden base for 100–120 minute presets.
  const extra = value.length === 6 ? 416 : 0
  const digits = value.replace(':', '')
  const positions = extra ? [282, ...centers.map((x) => x + extra)] : centers
  const width = 1860 + extra
  return `<svg aria-hidden="true" viewBox="0 0 ${width} 846" class="valves" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <defs>
    <radialGradient id="litGlass"><stop stop-color="var(--gas)" stop-opacity=".48"/><stop offset=".76" stop-color="var(--gas)" stop-opacity=".14"/><stop offset="1" stop-color="var(--gas)" stop-opacity="0"/></radialGradient>
    <pattern id="lattice" width="30" height="34" patternUnits="userSpaceOnUse"><path d="M0 8L15 0L30 8V25L15 34L0 25Z" stroke="#241909" stroke-width="1.7"/></pattern>
    <filter id="bloom" x="-100%" y="-60%" width="300%" height="220%"><feGaussianBlur stdDeviation="24"/></filter>
    <filter id="heat" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
    <g id="coldWires" stroke="var(--edge)" stroke-width="3" opacity=".13">${wires.map((d) => `<path d="${d}"/>`).join('')}</g>
  </defs>
  <svg width="${extra ? 906 : 1860}" height="846" overflow="hidden"><image href="ui/tubes.webp" width="1860" height="846"/></svg>
  ${extra ? '<svg x="906" width="1370" height="846" viewBox="490 0 1370 846" overflow="hidden"><image href="ui/tubes.webp" width="1860" height="846"/></svg>' : ''}
  ${positions.map((x, i) => lamp(digits[i], x)).join('')}
  <g class="pilots" fill="var(--core)" stroke="var(--edge)" stroke-width="7" transform="translate(${extra + 931} 0)"><circle r="18" cy="282"/><circle r="18" cy="382"/></g>
  <g stroke-width="17">
    <path stroke="#362d28" d="M350 724H${width - 350}"/>
    <path class="sweep" stroke="var(--edge)" d="M350 724H${width - 350}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
  </g>
  <path d="M350 706H${width - 350}" stroke="#100905" stroke-width="48" stroke-dasharray="3 23" stroke-linecap="butt"/>
  </svg>`
}

export function instrument(value, rest) {
  return `<div class="instrument${rest ? ' cooling' : ''}" dir="ltr"><time role="timer" aria-label="زمان باقی‌مانده">${value}</time>${tubes(value)}</div>`
}

export function drawTime(value, seconds, total, doc = document) {
  const face = doc.querySelector('.instrument')
  if (!face) return
  const digits = value.replace(':', '')
  if (face.querySelectorAll('.cathode').length !== digits.length) {
    face.querySelector('.valves').remove()
    face.insertAdjacentHTML('beforeend', tubes(value))
  }
  face.querySelectorAll('.cathode').forEach((wire, i) => {
    if (wire.dataset.digit === digits[i]) return
    wire.dataset.digit = digits[i]
    for (const path of wire.children) path.setAttribute('d', wires[digits[i]])
    if (
      !doc.documentElement.classList.contains('quiet') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      wire.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 180 })
  })
  const ratio = Math.max(0, Math.min(1, 1 - seconds / total))
  face.querySelector('.sweep').setAttribute('stroke-dashoffset', 1 - ratio)
  const route = doc.querySelector('.miniature')
  if (route) {
    const slider = route.querySelector('input')
    const position = slider ? (slider.valueAsNumber - 1) / (Number(slider.max) - 1) : ratio
    route.style.setProperty('--trip', position)
  }
}

// The engine's position is driven by the deadline, even after pausing or suspending a tab.
export function miniature(editable, length, max, fa) {
  const trees = Array.from(
    { length: 49 },
    (_, i) =>
      `<use href="#spruce" transform="translate(${i * 25} 54) scale(${0.25 + 0.62 * Math.abs(Math.cos(i * 0.84))})"/>`,
  ).join('')
  return `<div class="miniature" dir="ltr">
 ${
   editable
     ? `<div class="tripHint" dir="rtl">برای تنظیم دقیقه، قطار رو بکش</div>
 <input aria-label="مدت نوبت به دقیقه" aria-valuetext="${fa(length)} دقیقه" type="range" dir="rtl" min="1" max="${max}" value="${length}" data-act="distance">`
     : ''
 }
 <svg aria-hidden="true" viewBox="0 0 1200 68" preserveAspectRatio="none">
  <defs><path id="spruce" d="M0 -41L-9 -24H-5L-14 -12H-9L-16 0H16L9 -12H14L5 -24H9Z"/>
  <linearGradient id="sunset" x2="0" y2="1"><stop stop-color="#192a42"/><stop offset="1" stop-color="var(--horizon)"/></linearGradient></defs>
  <path fill="url(#sunset)" d="M0 0h1200v60H0z"/>
  <path fill="#27354b" d="M0 35L80 14L107 22L130 19L231 42L319 22L344 27L381 16L482 38L565 23L615 33L760 13L872 39L993 24L1027 31L1149 9L1200 29V63H0Z"/>
  <g fill="#142235">${trees}</g>
  <path stroke="#889195" d="M0 52H1200"/>
  <path stroke="#050f1b" stroke-width="5" stroke-dasharray="6 6" d="M0 56H1200"/>
 </svg>
 <span class="rails" aria-hidden="true"><svg class="steamTrain" viewBox="0 0 155 48">
  <defs><linearGradient id="boiler" x2="0" y2="1"><stop stop-color="#ffcd62"/><stop offset=".34" stop-color="#ca562a"/><stop offset="1" stop-color="#802c26"/></linearGradient></defs>
  <g stroke="#1a1520" stroke-linejoin="round" stroke-width="1.7" fill="url(#boiler)">
   <path d="M10 35V22Q10 17 15 17H49V8H71V39H5L1 44H16V35ZM23 17L20 7H17V3H32V7H29L27 17M45 8V5H74V8Z"/>
   <path d="M80 15H152V38H80Z"/>
   <path fill="#ffebac" d="M54 12h11v12H54Z M85 19H147V29H85Z"/>
   <path stroke-width="3" d="M78 14h76M96 16V31M109 16V31M122 16V31M135 16V31M6 37H152"/>
   <circle fill="#fff4a2" cx="10" cy="24" r="4"/>
   ${[20, 36, 52, 67, 91, 105, 128, 142].map((x) => `<circle fill="#271f28" stroke="#b57b52" cx="${x}" cy="40" r="6"/>`).join('')}
   <path stroke="#dab684" d="M20 40h46"/>
  </g></svg><i></i><i></i><i></i></span>
 </div>`
}
