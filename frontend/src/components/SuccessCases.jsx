import { motion } from 'framer-motion'
import { Star, TrendingUp } from 'lucide-react'

export default function SuccessCases({ cases }) {
  if (!cases || cases.length === 0) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="w-1.5 h-1.5 rounded-full bg-amber-400" style={{ boxShadow: '0 0 6px #f59e0b' }} />
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          It Has Worked — Real Success Stories
        </h3>
        <div className="flex-1 h-px bg-gradient-to-r from-amber-900/40 to-transparent" />
      </div>

      <div className="space-y-3">
        {cases.map((c, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 * i + 0.2 }}
            className="flex gap-3 rounded-xl p-4 border"
            style={{
              background: 'rgba(245,158,11,0.05)',
              borderColor: 'rgba(245,158,11,0.2)',
            }}
          >
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
              style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)' }}
            >
              <Star size={13} className="text-amber-400" />
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{c}</p>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg"
        style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.15)' }}
      >
        <TrendingUp size={13} className="text-amber-400 flex-shrink-0" />
        <p className="text-xs text-amber-300/80">
          These are real patterns from people who navigated similar situations successfully.
        </p>
      </motion.div>
    </motion.div>
  )
}
