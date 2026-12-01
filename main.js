const { InstanceBase, runEntrypoint, InstanceStatus } = require('@companion-module/base')
const Jimp = require('jimp')

// Companion composites `imageBuffer` onto a hardcoded 72x58 canvas (72x72 minus
// the 14px status bar) no matter how large the real button is, so a buffer can
// never fill the button. `png64` is drawn into the button's content area
// instead, which is the whole button when the canvas decoration is "border".
// Rendering square at 4x the nominal 72px button and letting Companion scale it
// down keeps the hands crisp on 96x96 Stream Deck + XL keys.
const RENDER_SIZE = 288
const PX = RENDER_SIZE / 72

// Palette sampled from the reference button: muted, low-contrast tones rather
// than pure white on pure black. These are the defaults; the instance config
// can override each one. Stored in Jimp's `rrggbbaa` order.
const DEFAULT_COLORS = {
  background: 0x000000ff,
  hands: 0x609bb5bb,
  second: 0x7c2c2cff,
  ticks: 0xffffff55,
}

// Companion's colorpicker returns `ttrrggbb`, where `tt` is *transparency*
// (0 = opaque), while Jimp's setPixelColor wants `rrggbbaa`. Convert on the way
// in so a picked color renders as the color that was picked.
function fromCompanionColor(value) {
  const tt = (value >>> 24) & 0xff
  const r = (value >>> 16) & 0xff
  const g = (value >>> 8) & 0xff
  const b = value & 0xff
  return ((r << 24) | (g << 16) | (b << 8) | (255 - tt)) >>> 0
}

// The inverse, needed because the colorpicker `default` values are shown and
// saved in Companion's order.
function toCompanionColor(value) {
  const r = (value >>> 24) & 0xff
  const g = (value >>> 16) & 0xff
  const b = (value >>> 8) & 0xff
  const a = value & 0xff
  return (((255 - a) << 24) | (r << 16) | (g << 8) | b) >>> 0
}

// Same palette expressed in Companion's order, for the config field defaults.
const DEFAULT_CONFIG_COLORS = Object.fromEntries(
  Object.entries(DEFAULT_COLORS).map(([key, value]) => [key, toCompanionColor(value)])
)

function resolveColors(config) {
  const pick = (key) => {
    const value = config?.[key]
    return typeof value === 'number' && Number.isFinite(value)
      ? fromCompanionColor(value)
      : DEFAULT_COLORS[key]
  }
  return {
    background: pick('background'),
    hands: pick('hands'),
    second: pick('second'),
    ticks: pick('ticks'),
  }
}

// Time zones offered in the per-button dropdown. Intl.supportedValuesOf omits
// UTC, so add it explicitly, and make sure the host zone is present too.
const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
const TIME_ZONES = [...new Set(['UTC', LOCAL_TIME_ZONE, ...Intl.supportedValuesOf('timeZone')])]
const TIME_ZONE_CHOICES = TIME_ZONES.map((tz) => ({ id: tz, label: tz }))

// Read the wall-clock time in a specific zone. Intl.DateTimeFormat is the only
// way to do this without a dependency, and it handles DST correctly.
function getTimeParts(date, timeZone) {
  const local = () => ({
    hours: date.getHours(),
    minutes: date.getMinutes(),
    seconds: date.getSeconds(),
  })
  if (!timeZone) return local()
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    }).formatToParts(date)
    const get = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0)
    // hour12:false can report midnight as 24 in some locales.
    return { hours: get('hour') % 24, minutes: get('minute'), seconds: get('second') }
  } catch {
    // Unknown zone: fall back to the host clock rather than failing to render.
    return local()
  }
}

function drawLine(image, width, height, x0, y0, x1, y1, color) {
  let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1
  let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  while (true) {
    if (x0 >= 0 && x0 < width && y0 >= 0 && y0 < height) image.setPixelColor(color, x0, y0)
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * err
    if (e2 >= dy) { err += dy; x0 += sx }
    if (e2 <= dx) { err += dx; y0 += sy }
  }
}

function drawThickLine(image, width, height, x0, y0, x1, y1, color, thickness) {
  for (let t = -Math.floor(thickness / 2); t <= Math.floor(thickness / 2); t++) {
    const horiz = Math.abs(x1 - x0) > Math.abs(y1 - y0)
    drawLine(image, width, height,
      x0 + (horiz ? 0 : t), y0 + (horiz ? t : 0),
      x1 + (horiz ? 0 : t), y1 + (horiz ? t : 0), color)
  }
}

async function renderClock(colors, timeZone) {
  const size = RENDER_SIZE
  const image = new Jimp(size, size, colors.background)
  const cx = size / 2
  const cy = size / 2
  const radius = size / 2 - 2 * PX
  const tickLength = Math.max(4 * PX, Math.round(radius * 0.22))
  const now = new Date()

  for (let i = 0; i < 12; i++) {
    const angle = (i * 30 - 90) * (Math.PI / 180)
    const x1 = Math.round(cx + Math.cos(angle) * radius)
    const y1 = Math.round(cy + Math.sin(angle) * radius)
    const x2 = Math.round(cx + Math.cos(angle) * (radius - tickLength))
    const y2 = Math.round(cy + Math.sin(angle) * (radius - tickLength))
    drawThickLine(image, size, size, x1, y1, x2, y2, colors.ticks, 2 * PX)
  }

  const { hours: rawHours, minutes, seconds } = getTimeParts(now, timeZone)
  const hours = rawHours % 12

  const hourAngle = ((hours + minutes / 60) * 30 - 90) * (Math.PI / 180)
  drawThickLine(image, size, size, cx, cy,
    Math.round(cx + Math.cos(hourAngle) * radius * 0.55),
    Math.round(cy + Math.sin(hourAngle) * radius * 0.55),
    colors.hands, Math.max(2 * PX, Math.round(radius * 0.11)))

  const minAngle = ((minutes + seconds / 60) * 6 - 90) * (Math.PI / 180)
  drawThickLine(image, size, size, cx, cy,
    Math.round(cx + Math.cos(minAngle) * radius * 0.82),
    Math.round(cy + Math.sin(minAngle) * radius * 0.82),
    colors.hands, Math.max(2 * PX, Math.round(radius * 0.08)))

  const hub = Math.max(PX, Math.round(radius * 0.09))

  // Second hands usually carry a short counterweight past the pivot, so draw
  // this one from a tail on the opposite side of the center out to the tip.
  const secAngle = (seconds * 6 - 90) * (Math.PI / 180)
  const secTail = radius * 0.16
  drawThickLine(image, size, size,
    Math.round(cx - Math.cos(secAngle) * secTail),
    Math.round(cy - Math.sin(secAngle) * secTail),
    Math.round(cx + Math.cos(secAngle) * radius * 0.92),
    Math.round(cy + Math.sin(secAngle) * radius * 0.92),
    colors.second, 2 * PX)

  for (let ddx = -hub; ddx <= hub; ddx++)
    for (let ddy = -hub; ddy <= hub; ddy++)
      if (ddx * ddx + ddy * ddy <= hub * hub) image.setPixelColor(colors.hands, cx + ddx, cy + ddy)

  const png = await image.getBufferAsync(Jimp.MIME_PNG)
  return `data:image/png;base64,${png.toString('base64')}`
}

class AnalogClockInstance extends InstanceBase {
  constructor(internal) {
    super(internal)
  }

  async init(config) {
    this.config = this._backfillConfig(config)
    this.updateStatus(InstanceStatus.Ok)
    this._defineFeedbacks()
    this._definePresets()
    this._startTick()
  }

  // Companion only seeds field defaults on an instance's first init, so an
  // instance created before a color field existed keeps undefined for it and
  // the settings page paints that as opaque black. Fill in anything missing.
  _backfillConfig(config) {
    const merged = { ...(config ?? {}) }
    let changed = false
    for (const [key, value] of Object.entries(DEFAULT_CONFIG_COLORS)) {
      if (typeof merged[key] !== 'number' || !Number.isFinite(merged[key])) {
        merged[key] = value
        changed = true
      }
    }
    if (changed) this.saveConfig(merged)
    return merged
  }

  async destroy() {
    if (this._interval) clearInterval(this._interval)
  }

  async configUpdated(config) {
    this.config = config ?? {}
    this.checkFeedbacks('clock_display')
  }

  getConfigFields() {
    return [
      {
        type: 'colorpicker',
        id: 'background',
        label: 'Background Color',
        default: DEFAULT_CONFIG_COLORS.background,
        returnType: 'number',
        enableAlpha: true,
        width: 6,
      },
      {
        type: 'colorpicker',
        id: 'hands',
        label: 'Hour & Minute Hand Color',
        default: DEFAULT_CONFIG_COLORS.hands,
        returnType: 'number',
        enableAlpha: true,
        width: 6,
      },
      {
        type: 'colorpicker',
        id: 'second',
        label: 'Second Hand Color',
        default: DEFAULT_CONFIG_COLORS.second,
        returnType: 'number',
        enableAlpha: true,
        width: 6,
      },
      {
        type: 'colorpicker',
        id: 'ticks',
        label: 'Tick Color',
        default: DEFAULT_CONFIG_COLORS.ticks,
        returnType: 'number',
        enableAlpha: true,
        width: 6,
      },
    ]
  }

  _defineFeedbacks() {
    this.setFeedbackDefinitions({
      clock_display: {
        name: 'Analog Clock',
        description: 'Displays a live analog clock',
        type: 'advanced',
        options: [
          {
            type: 'dropdown',
            id: 'timezone',
            label: 'Time Zone',
            default: LOCAL_TIME_ZONE,
            choices: TIME_ZONE_CHOICES,
            allowCustom: true,
            tooltip:
              'Time zone this button displays. Set per button, so two buttons can show different zones.',
          },
        ],
        callback: async (feedback) => {
          try {
            const timeZone = feedback?.options?.timezone
            return { png64: await renderClock(resolveColors(this.config), timeZone) }
          } catch (e) {
            this.log('error', `Clock render error: ${e.message}`)
            return {}
          }
        }
      }
    })
  }

  _definePresets() {
    this.setPresetDefinitions({
      analog_clock: {
        type: 'button',
        category: 'Clock',
        name: 'Analog Clock',
        style: { text: '', size: 'auto', color: 0xaaaaff, bgcolor: 0x000000, show_topbar: false },
        previewStyle: { text: '' },
        feedbacks: [{ feedbackId: 'clock_display', options: { timezone: LOCAL_TIME_ZONE } }],
        steps: [{ down: [], up: [] }],
      },
    })
  }

  _startTick() {
    this._interval = setInterval(() => {
      this.checkFeedbacks('clock_display')
    }, 1000)
  }
}

runEntrypoint(AnalogClockInstance, [])
