// One small botanical drawing per calendar day. A blossom always means the goal was met.
const flowers = ['#ad443b', '#b45c1b', '#59579d', '#a03462', '#15667b', '#b68014', '#7b4f91']
export function specimen(day, minutes, goal) {
  const progress = Math.min(minutes / goal, 1)
  const seed = Math.round(Date.parse(day) / 86400000)
  const lean = seed % 2 ? 1 : -1
  const bloom = flowers[seed % flowers.length]
  const top = 39 - 24 * progress
  const bud = 24 + lean * 4
  const petals = 5 + (seed % 5)
  const leaves = Array.from({ length: 1 + Math.ceil(progress * 4) }, (_, i) => {
    const y = 49 - (i * (49 - top)) / (2 + progress * 4)
    const size = 1 - i * 0.095
    return `<g transform="translate(${24 + lean * (49 - y) * 0.13} ${y}) scale(${(i % 2 ? 1 : -1) * lean * size} ${size})">
      <path d="M0 0 Q4 -14 18 -11 Q14 1 0 0" fill="${i % 2 ? '#3b856e' : '#29645a'}"/>
      <path d="M0 0 Q8 -6 15 -10" fill="none" stroke="#cdd897" stroke-width=".9"/></g>`
  }).join('')
  const head =
    progress === 1
      ? Array.from(
          { length: petals },
          (_, i) =>
            `<ellipse rx="3.8" ry="${6 + (seed % 3)}" cy="-6" transform="rotate(${(360 * i) / petals})" fill="${bloom}" stroke="#fff7df" stroke-width=".65"/>`,
        ).join('') + '<circle r="4.2" fill="#f6bc48" stroke="#814817"/>'
      : `<path d="M0 0Q-7 -5 0 -12Q7 -6 0 0" fill="${progress > 0.6 ? bloom : '#74923b'}"/>`
  return `<svg viewBox="0 0 50 55" aria-hidden="true" class="sprig">
  ${minutes ? `<path d="M24 52 Q24 32 ${bud} ${top}" fill="none" stroke="#29645a" stroke-width="1.7"/>${leaves}<g transform="translate(${bud} ${top})">${head}</g>` : '<path d="M19 43Q24 47 31 41Q25 36 19 43" fill="#b7996e"/>'}
  <path d="M13 51Q25 49 37 51" fill="none" stroke="#916f45" stroke-linecap="round" stroke-width="1.5"/></svg>`
}
