import { motion } from 'framer-motion'

const COLORS = {
  overthinking: { low: '#22c55e', mid: '#f59e0b', high: '#ef4444', label: 'Overthinking' },
  optimism: { low: '#22c55e', mid: '#f59e0b', high: '#f97316', label: 'Over-Optimism' },
  realism: { low: '#ef4444', mid: '#f59e0b', high: '#22c55e', label: 'Realism' },
}

function getColor(type, score) {
  const c = COLORS[type]
  if (type === 'realism') {
    if (score >= 70) return c.high
    if (score >= 40) return c.mid
    return c.low
  } else {
    if (score >= 70) return c.high
    if (score >= 40) return c.mid
    return c.low
  }
}

function getLabel(type, score) {
  if (type === 'overthinking') {
    if (score >= 70) return 'High'
    if (score >= 40) return 'Moderate'
    return 'Low'
  }
  if (type === 'optimism') {
    if (score >= 70) return 'High'
    if (score >= 40) return 'Moderate'
    return 'Low'
  }
  if (type === 'realism') {
    if (score >= 70) return 'Strong'
    if (score >= 40) return 'Moderate'
    return 'Weak'
  }
}

export default function ScoreGauge({ type, score, animated = true }) {
  const color = getColor(type, score)
  const label = getLabel(type, score)
  const config = COLORS[type]

  // SVG arc parameters
  const r = 54
  const cx = 70
  const cy = 70
  const startAngle = -210
  const endAngle = 30
  const totalAngle = endAngle - startAngle

  function polarToCart(cx, cy, r, angle) {
    const rad = (angle * Math.PI) / 180
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
  }

  function arcPath(cx, cy, r, start, end) {
    const s = polarToCart(cx, cy, r, start)
    const e = polarToCart(cx, cy, r, end)
    const large = end - start > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`
  }

  const targetAngle = startAngle + (score / 100) * totalAngle
  const trackPath = arcPath(cx, cy, r, startAngle, endAngle)
  const fillPath = arcPath(cx, cy, r, startAngle, Math.max(startAngle + 1, targetAngle))
  const needle = polarToCart(cx, cy, r - 8, targetAngle)

  return (
    <div className="flex flex-col items-center">
      <svg width="140" height="110" viewBox="0 0 140 110">
        {/* Track */}
        <path d={trackPath} fill="none" stroke="#22223a" strokeWidth="10" strokeLinecap="round" />
        {/* Fill */}
        <motion.path
          d={fillPath}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: 'easeOut', delay: 0.2 }}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
        {/* Needle dot */}
        <motion.circle
          cx={needle.x}
          cy={needle.y}
          r={5}
          fill={color}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.4, delay: 1.2 }}
          style={{ filter: `drop-shadow(0 0 8px ${color})` }}
        />
        {/* Score */}
        <motion.text
          x={cx}
          y={cy + 8}
          textAnchor="middle"
          fill={color}
          fontSize="22"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          {score}
        </motion.text>
        <text x={cx} y={cy + 24} textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="Inter, sans-serif">
          / 100
        </text>
      </svg>
      <div className="text-center -mt-2">
        <div className="text-xs font-semibold uppercase tracking-widest" style={{ color }}>
          {config.label}
        </div>
        <div className="text-xs text-slate-500 mt-0.5">{label}</div>
      </div>
    </div>
  )
}
