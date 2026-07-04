import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import {
  Brain, Search, CheckSquare, BarChart2, Lightbulb,
  ChevronDown, ChevronUp, Clock, CheckCircle, XCircle, Loader
} from 'lucide-react'

const STEP_META = {
  intent_analysis: { icon: Brain, color: '#4f8ef7', label: 'Intent Analysis' },
  web_search: { icon: Search, color: '#06b6d4', label: 'Web Search' },
  fact_evaluation: { icon: CheckSquare, color: '#a855f7', label: 'Fact Evaluation' },
  scoring: { icon: BarChart2, color: '#f59e0b', label: 'Scoring' },
  recommendation: { icon: Lightbulb, color: '#22c55e', label: 'Recommendation' },
}

function StatusIcon({ status }) {
  if (status === 'completed') return <CheckCircle size={16} className="text-green-400" />
  if (status === 'failed') return <XCircle size={16} className="text-red-400" />
  if (status === 'running') return (
    <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
      <Loader size={16} className="text-blue-400" />
    </motion.div>
  )
  return <div className="w-4 h-4 rounded-full border border-slate-600" />
}

function TraceCard({ step, index }) {
  const [expanded, setExpanded] = useState(false)
  const meta = STEP_META[step.step_name] || { icon: Brain, color: '#64748b', label: step.step_name }
  const Icon = meta.icon

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className="relative"
    >
      {/* Connector line */}
      {index > 0 && (
        <div
          className="absolute left-5 -top-4 w-0.5 h-4"
          style={{ background: `linear-gradient(to bottom, transparent, ${meta.color}40)` }}
        />
      )}

      <div
        className="rounded-xl border overflow-hidden"
        style={{
          borderColor: step.status === 'running' ? meta.color : '#22223a',
          background: step.status === 'running'
            ? `linear-gradient(135deg, #12121a, ${meta.color}08)`
            : '#12121a',
          boxShadow: step.status === 'running' ? `0 0 20px ${meta.color}20` : 'none',
          transition: 'all 0.3s',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none"
          onClick={() => step.status === 'completed' && setExpanded(!expanded)}
        >
          {/* Step indicator */}
          <div className="flex items-center gap-1.5">
            <div
              className="w-2 h-2 rounded-full"
              style={{
                background: meta.color,
                boxShadow: step.status !== 'pending' ? `0 0 8px ${meta.color}` : 'none',
              }}
            />
            <span className="text-xs text-slate-600 font-mono">S{index + 1}</span>
          </div>

          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: `${meta.color}20`, border: `1px solid ${meta.color}40` }}
          >
            <Icon size={14} style={{ color: meta.color }} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-200">{step.step_label}</span>
              {step.duration_ms && (
                <span className="flex items-center gap-1 text-xs text-slate-500 font-mono">
                  <Clock size={10} />
                  {step.duration_ms}ms
                </span>
              )}
            </div>
            {step.output_summary && (
              <p className="text-xs text-slate-500 truncate mt-0.5">{step.output_summary}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <StatusIcon status={step.status} />
            {step.status === 'completed' && step.details && (
              expanded ? <ChevronUp size={14} className="text-slate-500" /> : <ChevronDown size={14} className="text-slate-500" />
            )}
          </div>
        </div>

        {/* Expanded details */}
        <AnimatePresence>
          {expanded && step.details && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 border-t" style={{ borderColor: '#22223a' }}>
                <div className="mt-3 space-y-2">
                  {step.input_summary && (
                    <div className="flex gap-2">
                      <span className="text-xs text-slate-500 w-14 flex-shrink-0 mt-0.5">Input:</span>
                      <span className="text-xs text-slate-400 font-mono">{step.input_summary}</span>
                    </div>
                  )}
                  <div className="mt-2">
                    <pre
                      className="text-xs text-slate-400 font-mono rounded-lg p-3 overflow-x-auto max-h-48 overflow-y-auto"
                      style={{ background: '#0a0a0f', border: '1px solid #22223a' }}
                    >
                      {JSON.stringify(step.details, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

export default function TraceTimeline({ traces }) {
  if (!traces || traces.length === 0) return null

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" style={{ boxShadow: '0 0 6px #06b6d4' }} />
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Reasoning Trace</h3>
        <div className="flex-1 h-px bg-gradient-to-r from-cyan-900/40 to-transparent" />
        <span className="text-xs text-slate-500 font-mono">{traces.length} steps</span>
      </div>
      <div className="space-y-3">
        {traces.map((step, i) => (
          <TraceCard key={step.step_id} step={step} index={i} />
        ))}
      </div>
    </div>
  )
}
