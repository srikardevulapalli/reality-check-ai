import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import { Brain, TrendingUp, Target, Shuffle, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react'

const VERDICTS = {
  overthinking: {
    label: 'Overthinking',
    subtitle: "Your fears are larger than the evidence supports",
    nudge: "That's okay — knowing this is the first step to recalibrating.",
    icon: Brain,
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.12)',
    border: 'rgba(239,68,68,0.3)',
    glow: 'rgba(239,68,68,0.15)',
  },
  overly_optimistic: {
    label: 'Overly Optimistic',
    subtitle: "You're underweighting specific, measurable risks",
    nudge: "Your optimism is a strength — channeling it with better data will make it unstoppable.",
    icon: TrendingUp,
    color: '#f97316',
    bg: 'rgba(249,115,22,0.12)',
    border: 'rgba(249,115,22,0.3)',
    glow: 'rgba(249,115,22,0.15)',
  },
  realistic: {
    label: 'Realistic',
    subtitle: "Your view is well-calibrated to the evidence",
    nudge: "You're starting from a solid foundation — now let's sharpen your edge.",
    icon: Target,
    color: '#22c55e',
    bg: 'rgba(34,197,94,0.12)',
    border: 'rgba(34,197,94,0.3)',
    glow: 'rgba(34,197,94,0.15)',
  },
  mixed: {
    label: 'Mixed Picture',
    subtitle: "You have realistic views in some areas, blind spots in others",
    nudge: "Mixed results mean you're thinking carefully — let's clarify the specific gaps.",
    icon: Shuffle,
    color: '#a855f7',
    bg: 'rgba(168,85,247,0.12)',
    border: 'rgba(168,85,247,0.3)',
    glow: 'rgba(168,85,247,0.15)',
  },
}

export default function VerdictBadge({ verdict, confidence, reasoning, whyThisVerdict }) {
  const [showWhy, setShowWhy] = useState(true)
  const v = VERDICTS[verdict] || VERDICTS.mixed
  const Icon = v.icon
  const pct = Math.round((confidence || 0) * 100)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="rounded-2xl border overflow-hidden"
      style={{
        background: v.bg,
        borderColor: v.border,
        boxShadow: `0 0 40px ${v.glow}`,
      }}
    >
      {/* Header */}
      <div className="p-5">
        <div className="flex items-start gap-3">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: v.bg, border: `1.5px solid ${v.border}` }}
          >
            <Icon size={22} style={{ color: v.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-2 mb-1">
              <span className="font-bold text-xl" style={{ color: v.color }}>
                {v.label}
              </span>
              <span
                className="text-xs px-2.5 py-0.5 rounded-full font-mono font-semibold"
                style={{ background: v.bg, color: v.color, border: `1px solid ${v.border}` }}
              >
                {pct}% confident
              </span>
            </div>
            <p className="text-sm text-slate-300">{v.subtitle}</p>
            <p className="text-xs mt-1" style={{ color: v.color, opacity: 0.85 }}>{v.nudge}</p>
          </div>
        </div>
      </div>

      {/* Why this verdict — expandable */}
      {whyThisVerdict && (
        <div style={{ borderTop: `1px solid ${v.border}` }}>
          <button
            className="w-full flex items-center justify-between px-5 py-3 text-left transition-opacity hover:opacity-80"
            onClick={() => setShowWhy(!showWhy)}
          >
            <div className="flex items-center gap-2">
              <HelpCircle size={13} style={{ color: v.color }} />
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: v.color }}>
                Why did we arrive at this?
              </span>
            </div>
            {showWhy
              ? <ChevronUp size={13} className="text-slate-500" />
              : <ChevronDown size={13} className="text-slate-500" />}
          </button>

          <AnimatePresence>
            {showWhy && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="px-5 pb-4">
                  <p className="text-sm text-slate-300 leading-relaxed">{whyThisVerdict}</p>
                  {reasoning && reasoning !== whyThisVerdict && (
                    <p className="text-xs text-slate-500 mt-2 leading-relaxed italic">{reasoning}</p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  )
}
