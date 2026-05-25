const STROKE = '#1e2329'
const STROKE_W = 2.5

const SHAPE_TYPES = [
  'circle-blue',
  'circle-outline',
  'triangle-orange',
  'triangle-blue',
  'circle-orange',
  'ring',
  'square-grey',
  'ball-lines',
  'cone-stack',
  'circle-pale',
  'circle-dots',
  'lines-horizontal',
]

/** Forme doar pe margini — distribuție aerisită, fără logo și fără zona hero */
function isNearLogo(left, top, typeIndex) {
  const type = SHAPE_TYPES[typeIndex % SHAPE_TYPES.length]
  const isRound = type.startsWith('circle') || type === 'ring'
  return isRound && parseFloat(left) < 18 && parseFloat(top) < 22
}

function buildEdgeShapes() {
  const shapes = []
  let n = 0
  const add = (zone, left, top, size, typeIndex) => {
    if (isNearLogo(left, top, typeIndex)) {
      return
    }
    shapes.push({
      key: `geo-${n++}`,
      type: SHAPE_TYPES[typeIndex % SHAPE_TYPES.length],
      zone,
      left,
      top,
      size,
    })
  }

  const leftSlots = [
    ['2%', '12%'],
    ['5%', '20%'],
    ['1%', '28%'],
    ['6%', '38%'],
    ['3%', '48%'],
    ['5%', '58%'],
    ['2%', '68%'],
    ['7%', '78%'],
    ['4%', '88%'],
  ]
  leftSlots.forEach(([left, top], i) => {
    add('left', left, top, 20 + (i % 3) * 10, i)
    add('left', `${8 + (i % 2) * 2}%`, top, 14 + (i % 2) * 8, i + 4)
  })

  const rightSlots = [
    ['93%', '12%'],
    ['96%', '20%'],
    ['91%', '28%'],
    ['95%', '38%'],
    ['92%', '48%'],
    ['97%', '58%'],
    ['94%', '68%'],
    ['88%', '78%'],
    ['96%', '88%'],
  ]
  rightSlots.forEach(([left, top], i) => {
    add('right', left, top, 18 + (i % 3) * 9, i + 1)
    add('right', `${88 + (i % 2)}%`, top, 12 + (i % 3) * 6, i + 6)
  })

  ;[
    ['top', '3%', '4%'],
    ['top', '8%', '6%'],
    ['top', '12%', '3%'],
    ['top', '82%', '5%'],
    ['top', '90%', '3%'],
    ['top', '96%', '7%'],
  ].forEach(([zone, left, top], i) => {
    add(zone, left, top, 16 + (i % 3) * 6, i + 2)
  })

  ;[
    ['bottom', '4%', '91%'],
    ['bottom', '10%', '93%'],
    ['bottom', '82%', '90%'],
    ['bottom', '90%', '92%'],
    ['bottom', '96%', '88%'],
  ].forEach(([zone, left, top], i) => {
    add(zone, left, top, 16 + (i % 3) * 8, i + 8)
  })

  return shapes
}

const SHAPES = buildEdgeShapes()

function bobTiming(index) {
  const duration = 5 + (index % 5) * 0.9
  const delay = (index % 9) * 0.5
  return { duration, delay }
}

function GeometricShape({ type, patternId }) {
  switch (type) {
    case 'circle-blue':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="#8cb8ff" stroke={STROKE} strokeWidth={STROKE_W} />
        </svg>
      )
    case 'circle-orange':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#f05a28" stroke={STROKE} strokeWidth={STROKE_W} />
        </svg>
      )
    case 'circle-outline':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="#ffffff" stroke={STROKE} strokeWidth={STROKE_W} />
        </svg>
      )
    case 'circle-pale':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="20" fill="#eef3ff" stroke={STROKE} strokeWidth={STROKE_W} />
        </svg>
      )
    case 'circle-dots':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse">
              <circle cx="3" cy="3" r="1.2" fill="#1f4fd6" opacity="0.35" />
            </pattern>
          </defs>
          <circle cx="32" cy="32" r="26" fill={`url(#${patternId})`} stroke={STROKE} strokeWidth={STROKE_W} />
        </svg>
      )
    case 'triangle-orange':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M32 10L54 52H10L32 10z" fill="#f05a28" stroke={STROKE} strokeWidth={STROKE_W} strokeLinejoin="round" />
        </svg>
      )
    case 'triangle-blue':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M32 14L50 50H14L32 14z" fill="#1f4fd6" stroke={STROKE} strokeWidth={STROKE_W} strokeLinejoin="round" />
        </svg>
      )
    case 'ring':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#ffffff" stroke={STROKE} strokeWidth={STROKE_W} />
          <circle cx="32" cy="32" r="12" fill="none" stroke="#1f4fd6" strokeWidth={STROKE_W} />
        </svg>
      )
    case 'square-grey':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="14" y="14" width="36" height="36" fill="#c5d4e8" stroke={STROKE} strokeWidth={STROKE_W} />
        </svg>
      )
    case 'ball-lines':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#f05a28" stroke={STROKE} strokeWidth={STROKE_W} />
          <path d="M14 32h36M32 14v36" stroke={STROKE} strokeWidth="2" />
          <path d="M18 18c6 5 22 5 28 0M18 46c6-5 22-5 28 0" stroke={STROKE} strokeWidth="1.8" />
        </svg>
      )
    case 'lines-horizontal':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <g stroke={STROKE} strokeWidth="2" strokeLinecap="round" opacity="0.45">
            <line x1="8" y1="20" x2="56" y2="20" />
            <line x1="8" y1="32" x2="56" y2="32" />
            <line x1="8" y1="44" x2="56" y2="44" />
          </g>
        </svg>
      )
    case 'cone-stack':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M20 48h24" stroke={STROKE} strokeWidth={STROKE_W} strokeLinecap="round" />
          <path d="M26 48L32 22L38 48z" fill="#8cb8ff" stroke={STROKE} strokeWidth={STROKE_W} strokeLinejoin="round" />
          <path d="M30 48L32 32L34 48z" fill="#1f4fd6" stroke={STROKE} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      )
    default:
      return null
  }
}

export default function WelcomeGeometricBackground() {
  return (
    <div className="welcome-geo-bg" aria-hidden="true">
      {SHAPES.map((shape, index) => {
        const { duration, delay } = bobTiming(index)
        return (
          <div
            key={shape.key}
            data-zone={shape.zone}
            className="welcome-geo-bg__shape"
            style={{
              left: shape.left,
              top: shape.top,
              width: shape.size,
              height: shape.size,
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
              opacity: 0.14 + (index % 5) * 0.02,
            }}
          >
            <GeometricShape
              type={shape.type}
              patternId={shape.type === 'circle-dots' ? `welcome-dots-${shape.key}` : undefined}
            />
          </div>
        )
      })}
    </div>
  )
}
