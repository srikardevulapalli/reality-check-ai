import { motion } from 'framer-motion'
import { useState } from 'react'
import { CheckCircle, XCircle, AlertCircle, HelpCircle, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react'

const VERDICT_CONFIG = {
  accurate: { icon: CheckCircle, color: '#22c55e', label: 'Accurate', bg: 'rgba(34,197,94,0.1)', border: 'rgba(34,197,94,0.25)' },
  inaccurate: { icon: XCircle, color: '#ef4444', label: 'Inaccurate', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.25)' },
  partially_accurate: { icon: AlertCircle, color: '#f59e0b', label: 'Partial', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.25)' },
  unverifiable: { icon: HelpCircle, color: '#64748b', label: 'Unclear', bg: 'rgba(100,116,139,0.1)', border: 'rgba(100,116,139,0.25)' },
}

const BIAS_COLORS = {
  too_negative: '#ef4444',
  too_positive: '#f97316',
  balanced: '#22c55e',
}

function FactCard({ fc, index }) {
  const [expanded, setExpanded] = useState(false)
  const cfg = VERDICT_CONFIG[fc.verdict] || VERDICT_CONFIG.unverifiable
  const Icon = cfg.icon
  const confidence = Math.round((fc.confidence || 0) * 100)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
      className="rounded-xl border overflow-hidden"
      style={{ background: '#12121a', borderColor: '#1a1a28' }}
    >
      <div
        className="flex items-start gap-3 p-4 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        {/* Verdict icon */}
        <div
          className="mt-0.5 p-1.5 rounded-lg flex-shrink-0"
          style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
        >
          <Icon size={14} style={{ color: cfg.color }} />
        </div>

        <div className="flex-1 min-w-0">
          {/* Claim text */}
          <p className="text-sm text-slate-200 leading-snug font-medium">{fc.claim_text}</p>

          {/* Badges row */}
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span
              className="text-xs px-2 py-0.5 rounded-full font-semibold"
              style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}
            >
              {cfg.label}
            </span>
            <span
              className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: '#1a1a28', color: BIAS_COLORS[fc.bias_direction] || '#64748b' }}
            >
              {fc.bias_direction?.replace('_', ' ')}
            </span>
            <span className="text-xs text-slate-500 font-mono">{confidence}% confidence</span>
          </div>

          {/* Reality summary preview */}
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">
            {expanded ? fc.reality_summary : `${fc.reality_summary?.slice(0, 120)}${fc.reality_summary?.length > 120 ? '...' : ''}`}
          </p>
        </div>

        <button className="text-slate-600 mt-0.5 flex-shrink-0">
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Expanded sources */}
      {expanded && fc.sources && fc.sources.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="border-t px-4 pb-4"
          style={{ borderColor: '#22223a' }}
        >
          <div className="mt-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Sources
            </p>
            <div className="space-y-2">
              {fc.sources.map((src, i) => (
                <div key={i} className="rounded-lg p-3" style={{ background: '#0a0a0f', border: '1px solid #22223a' }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-300 truncate">{src.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{src.snippet?.slice(0, 200)}</p>
                    </div>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-shrink-0 text-blue-400 hover:text-blue-300 transition-colors"
                      onClick={e => e.stopPropagation()}
                    >
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <p className="text-xs text-slate-500">
                <span className="text-slate-400 font-medium">Search query:</span>{' '}
                <span className="font-mono">{fc.search_query}</span>
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  )
}

export default function FactCheckList({ factChecks }) {
  if (!factChecks || factChecks.length === 0) return null

  const counts = factChecks.reduce((acc, fc) => {
    acc[fc.verdict] = (acc[fc.verdict] || 0) + 1
    return acc
  }, {})

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <div className="w-1.5 h-1.5 rounded-full bg-purple-400" style={{ boxShadow: '0 0 6px #a855f7' }} />
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Claim Verification</h3>
        <div className="flex-1 h-px bg-gradient-to-r from-purple-900/40 to-transparent" />
      </div>

      {/* Summary row */}
      <div className="flex gap-3 mb-4">
        {Object.entries(VERDICT_CONFIG).map(([key, cfg]) => {
          const count = counts[key] || 0
          if (count === 0) return null
          return (
            <div
              key={key}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs"
              style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}
            >
              <cfg.icon size={11} />
              <span className="font-medium">{count} {cfg.label}</span>
            </div>
          )
        })}
      </div>

      <div className="space-y-2">
        {factChecks.map((fc, i) => (
          <FactCard key={fc.claim_id} fc={fc} index={i} />
        ))}
      </div>
    </div>
  )
}
