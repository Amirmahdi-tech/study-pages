// The four samples are walnut, leather, aged brass and rag paper. Each
// finished material gets its own UV map so grain and lettering stay put.
export async function deskSources() {
  return Promise.all(
    ['materials', 'lilies'].map(async (file) => {
      const img = new Image()
      img.src = new URL(file + '.webp', import.meta.url).href
      await img.decode()
      return img
    }),
  )
}
const tau = Math.PI * 2
export function sample(c, img, n, w, h, filter = 'none') {
  const s = img.width / 2
  c.save()
  c.filter = filter
  c.drawImage(img, (n % 2) * s + 6, Math.floor(n / 2) * s + 6, s - 12, s - 12, 0, 0, w, h)
  c.restore()
}
function foil(c) {
  const gold = c.createLinearGradient(0, 0, c.canvas.width, c.canvas.height)
  ;['#c29145', '#f2ce73', '#fff6bd', '#ad692d', '#f8d792', '#bf7934'].forEach((color, i) =>
    gold.addColorStop(i / 5, color),
  )
  c.fillStyle = c.strokeStyle = gold
}
function flower(c, x, y, r, n) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.lineWidth = 1.7 / r
  for (let i = 0; i < n; i++) {
    c.rotate(tau / n)
    c.beginPath()
    c.moveTo(0, -0.16)
    c.bezierCurveTo(-0.088, -0.45, -0.3, -0.53, 0, -0.9)
    c.bezierCurveTo(0.3, -0.53, 0.088, -0.45, 0, -0.16)
    c.stroke()
    c.beginPath()
    c.ellipse(0, -0.65, 0.043, 0.142, 0, 0, tau)
    c.fill()
    c.beginPath()
    c.arc(0, -0.95, 0.023, 0, tau)
    c.fill()
  }
  c.restore()
}
export function calfskin(c, img, tone, cover) {
  const { width: w, height: h } = c.canvas
  sample(c, img, 1, w, h, 'grayscale(1) brightness(180%)')
  c.fillStyle = tone
  c.globalCompositeOperation = 'multiply'
  c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'source-over'
  const binding = c.createLinearGradient(0, 0, w, 0)
  for (const [p, v] of [
    [0, '#160d0bba'],
    [0.035, '#f7ecbe30'],
    [0.057, '#100a0766'],
    [0.069, '#ffeeaa0f'],
    [0.72, '#160b0900'],
    [1, '#150c0990'],
  ])
    binding.addColorStop(p, v)
  if (cover) {
    c.fillStyle = binding
    c.fillRect(0, 0, w, h)
  }
  foil(c)
  const l = cover ? 59 : 23
  for (const i of [0, 7, 25, 30]) {
    c.lineWidth = i === 7 ? 3 : 1.6
    c.strokeRect(l + i, 23 + i, w - l - 23 - 2 * i, h - 46 - i * 2)
  }
  c.setLineDash([6, 4])
  c.lineWidth = 1.3
  c.strokeRect(l - 12, 10, w - l + 2, h - 20)
  c.setLineDash([])
  for (const x of [l + 68, w - 91]) {
    for (const y of [91, h - 91]) flower(c, x, y, 38, 10)
  }
  if (!cover) return
  const mx = (w + l - 23) / 2,
    my = h / 2
  for (let i = 0; i < 34; i++) {
    for (const x of [l + 16, w - 39]) {
      c.beginPath()
      c.arc(x, 40 + (i * (h - 80)) / 33, 3, 0, tau)
      c.fill()
    }
  }
  for (const r of [173, 180, 202, 210, 28, 57]) {
    c.beginPath()
    c.arc(mx, my, r, 0, tau)
    c.lineWidth = r === 180 ? 6 : 2
    c.stroke()
  }
  flower(c, mx, my, 185, 16)
  flower(c, mx, my, 60, 12)
  for (const s of [-1, 1]) {
    flower(c, mx, my + 266 * s, 55, 10)
    c.save()
    c.translate(mx, my + 266 * s)
    c.scale(1, s)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.beginPath()
      c.moveTo(14, 31)
      c.bezierCurveTo(32, 75, 126, 23, 199, 51)
      c.bezierCurveTo(159, 19, 97, 45, 108, 6)
      c.bezierCurveTo(118, -22, 150, 17, 121, 18)
      c.stroke()
      c.restore()
    }
    c.restore()
  }
}
export function stackEdges(c) {
  c.fillStyle = '#ead3a1'
  c.fillRect(0, 0, 512, 128)
  for (let y = 0; y < 128; y++) {
    c.fillStyle =
      y % 11 === 0
        ? '#41281077'
        : y % 5 === 0
          ? '#fff4cdbc'
          : 'rgba(77,45,18,' + (0.16 + 0.14 * Math.sin(4 * y)) + ')'
    c.fillRect(0, y, 512, 0.9)
  }
  const g = c.createLinearGradient(0, 0, 0, 128)
  ;['#331200bb', '#4c211426', '#ffefdb26', '#60332122', '#412514bf'].forEach((color, i) =>
    g.addColorStop(i / 4, color),
  )
  c.fillStyle = g
  c.fillRect(0, 0, 512, 128)
}

function diagram(c, type) {
  c.save()
  c.translate(256, 232)
  c.lineWidth = 1.7
  c.strokeStyle = '#1a4652'
  c.lineWidth = 3
  c.fillStyle = '#417780'
  if (type === 0) {
    // A small armillary illustration with an inclined ecliptic.
    for (const r of [127, 120, 104]) {
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.stroke()
    }
    for (let i = 0; i < 72; i++) {
      c.rotate(tau / 72)
      c.fillRect(-1, 106, 2, i % 3 ? 6 : 12)
    }
    c.rotate(-0.58)
    for (let i = 1; i < 5; i++) {
      c.beginPath()
      c.ellipse(0, 0, 100, 23 * i, 0, 0, tau)
      c.stroke()
    }
    c.fillStyle = '#b07e30'
    for (let i = 0; i < 24; i++) {
      c.rotate(tau / 24)
      c.fillRect(-1, 22, 2, 11)
    }
    c.beginPath()
    c.arc(0, 0, 17, 0, tau)
    c.fill()
  } else if (type === 1) {
    for (let i = 0; i < 10; i++) {
      c.rotate(tau / 10)
      c.beginPath()
      c.moveTo(0, -122)
      for (const a of [0.2, 0.3, 0.5]) c.lineTo(122 * Math.sin(a * tau), -122 * Math.cos(a * tau))
      c.stroke()
      c.beginPath()
      c.arc(0, -122, 7, 0, tau)
      c.fill()
    }
  } else {
    c.strokeStyle = '#705746'
    for (let i = -3; i <= 3; i++) {
      c.save()
      c.rotate(i * 0.18)
      c.beginPath()
      c.ellipse(0, 0, 144, 72, 0, 0, tau)
      c.stroke()
      c.restore()
    }
    c.fillRect(-179, -1, 358, 2)
    c.fillRect(-1, -124, 2, 248)
  }
  c.restore()
}
export function journalPage(c, img, side, type) {
  const w = 512,
    h = 704
  sample(c, img, 3, w, h, 'saturate(.65)')
  c.strokeStyle = '#976542'
  c.lineWidth = 2
  c.strokeRect(32, 30, w - 64, h - 60)
  c.strokeRect(37, 35, w - 74, h - 70)
  c.fillStyle = '#55392b'
  c.textAlign = 'center'
  c.font = 'bold 26px Vazir'
  c.fillText(
    (side > 0
      ? ['گردش ستارگان', 'رأس‌ها و یال‌ها', 'هندسهٔ منحنی‌ها']
      : ['یادداشت‌های رصد', 'مسیرهای گراف', 'مقطع‌های مخروطی'])[type],
    256,
    78,
  )
  c.fillRect(128, 91, 256, 1.7)
  if (side > 0) diagram(c, type)
  const caption = [
    'سیاره‌ها در مدارهای بیضی به دور خورشید می‌گردند. خورشید در یکی از دو کانون این بیضی قرار دارد. هرچه فاصلهٔ سیاره از خورشید کمتر شود، تندتر حرکت می‌کند.',
    'یک گراف از چند رأس و یال‌های میان آن‌ها تشکیل می‌شود. در شکل بالا هر نقطه یک رأس است. برای پیدا کردن درجهٔ هر رأس، سرهای یال‌هایی را بشمار که به آن رسیده‌اند.',
    'با تغییر زاویهٔ صفحهٔ برش، شکل مقطع مخروط تغییر می‌کند. اگر صفحه با قاعده موازی باشد، مقطع یک دایره است. با یک برش مایل می‌توان بیضی به دست آورد.',
  ]
  const notes = [
    [
      'هر شب در ساعت یکسان به آسمان نگاه کن و جای یک سیاره را نسبت به ستاره‌های دوردست روی کاغذ علامت بزن. بعد از چند شب، موقعیت‌های ثبت‌شده را به هم وصل کن.',
      'قانون سوم کپلر برای مدارهای گرد یک ستاره، دورهٔ تناوب را به اندازهٔ مدار مربوط می‌کند. در این رابطه، جرم سیاره را در برابر جرم ستاره ناچیز فرض کرده‌ایم.',
      'اگر نیم‌محور بزرگ مدار دو برابر شود، دورهٔ گردش چند برابر خواهد شد؟ نسبت دوره‌ها را پیش از جای‌گذاری عددها بنویس.',
    ],
    [
      'از یکی از رأس‌ها شروع کن و با عبور از یک یال به رأس دیگری برو. حالا مسیرت را تا رسیدن به یک رأس تازه ادامه بده. وقتی هیچ رأسی تکرار نشود، یک مسیر ساده داری.',
      'در هر گراف بدون جهت، هر یال دو سر دارد و دو بار در مجموع درجه‌ها شمرده می‌شود. بنابراین مجموع درجه‌های همهٔ رأس‌ها همیشه عددی زوج است.',
      'اگر یک یال را برداریم، مجموع درجه‌ها چقدر تغییر می‌کند؟ مثالی بکش که در آن حذف یک یال، گراف را به دو بخش جدا تبدیل کند.',
    ],
    [
      'دو نقطه را روی کاغذ علامت بزن. دو سر یک نخ را به آن‌ها وصل کن. با نوک مداد نخ را کشیده نگه دار و روی کاغذ حرکت بده. رد مداد یک بیضی می‌سازد.',
      'این دو نقطه کانون‌های بیضی‌اند. مجموع فاصله‌های هر نقطه از بیضی تا دو کانون مقداری ثابت است و با طول محور بزرگ برابر است.',
      'اگر دو کانون را به هم نزدیک کنی، شکل منحنی چه تغییری می‌کند؟ حالتی را بررسی کن که هر دو کانون روی یک نقطه قرار می‌گیرند.',
    ],
  ]
  c.direction = 'rtl'
  c.textAlign = 'right'
  c.font = '500 21px Vazir'
  let y = side > 0 ? 409 : 132
  const lines = side > 0 ? [caption[type]] : notes[type]
  for (const [i, para] of lines.entries()) {
    let line = ''
    for (const word of para.split(' ')) {
      if (c.measureText(line + ' ' + word).width > 390) {
        c.fillText(line, 451, y)
        y += 31
        line = ''
      }
      line += (line ? ' ' : '') + word
    }
    c.fillText(line, 451, y)
    y += 41
    if (i === 0 && side < 0) {
      c.save()
      c.direction = 'ltr'
      c.textAlign = 'center'
      c.font = 'italic 23px serif'
      c.fillStyle = '#963d25'
      c.fillText(['T² = 4π²a³ / GM', 'Σ deg(v) = 2 |E|', 'x² / a² + y² / b² = 1'][type], 256, y)
      c.restore()
      y += 41
    }
  }
  c.textAlign = 'center'
  c.font = '18px Vazir'
  c.fillText(side > 0 ? '۲۱' : '۲۲', 256, 663)
  const g = c.createLinearGradient(side > 0 ? 0 : w, 0, side > 0 ? w : 0, 0)
  ;[
    [0, '#42200bd9'],
    [0.1, '#5d341539'],
    [0.25, '#fff4c811'],
    [0.78, '#4a321205'],
    [1, '#6a421a22'],
  ].forEach(([p, v]) => g.addColorStop(p, v))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
