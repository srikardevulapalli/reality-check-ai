import { motion } from 'framer-motion'
import { CheckCircle2, Circle } from 'lucide-react'
import { useState } from 'react'

export default function ActionPlan({ steps }) {
  const [checked, setChecked] = useState(new Set())

  if (!steps || steps.length === 0) return null

  const toggle = (i) => {
    setChecked(prev => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }

  const progress = Math.round((checked.size / steps.length) * 100)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 }}
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" style={{ boxShadow: '0 0 6px #06b6d4' }} />
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Your Action Plan</h3>
        <div className="flex-1 h-px bg-gradient-to-r from-cyan-900/40 to-transparent" />
        <span className="text-xs text-slate-500 font-mono">{checked.size}/{steps.length} done</span>
      </div>

      {/* Progress bar */}
      <div className="mb-4 h-1.5 rounded-full overflow-hidden" style={{ background: '#1a1a28' }}>
        <motion.div
          className="h-full rounded-full"
          style={{ background: 'linear-gradient(90deg, #06b6d4, #4f8ef7)' }}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      <div className="space-y-2">
        {steps.map((step, i) => {
          const done = checked.has(i)
          // Parse "Step N: ..." label from the text if present
          const match = step.match(/^Step\s+\d+:\s*/i)
          const label = match ? step.slice(match[0].length) : step

          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.07 * i + 0.2 }}
              className="flex gap-3 rounded-xl p-3.5 border cursor-pointer select-none transition-all"
              style={{
                background: done ? 'rgba(6,182,212,0.08)' : '#12121a',
                borderColor: done ? 'rgba(6,182,212,0.3)' : '#1a1a28',
              }}
              onClick={() => toggle(i)}
            >
              {/* Step number + check */}
              <div className="flex-shrink-0 flex items-center gap-2 mt-0.5">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold font-mono"
                  style={{
                    background: done ? 'rgba(6,182,212,0.2)' : '#22223a',
                    color: done ? '#06b6d4' : '#64748b',
                    border: `1px solid ${done ? 'rgba(6,182,212,0.4)' : '#2d2d48'}`,
                  }}
                >
                  {i + 1}
                </div>
                {done
                  ? <CheckCircle2 size={15} className="text-cyan-400" />
                  : <Circle size={15} className="text-slate-600" />
                }
              </div>

              <p
                className="text-sm leading-snug transition-colors"
                style={{ color: done ? '#94a3b8' : '#e2e8f0', textDecoration: done ? 'line-through' : 'none' }}
              >
                {label}
              </p>
            </motion.div>
          )
        })}
      </div>

      {checked.size === steps.length && steps.length > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mt-3 text-center py-3 rounded-xl text-sm font-semibold"
          style={{ background: 'rgba(6,182,212,0.12)', color: '#06b6d4', border: '1px solid rgba(6,182,212,0.25)' }}
        >
          All steps checked — you've got a plan.
        </motion.div>
      )}
    </motion.div>
  )
}
