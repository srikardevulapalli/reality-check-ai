import { motion } from 'framer-motion'
import { Lightbulb, Zap } from 'lucide-react'

export default function RecommendationCard({ recommendation, keyInsights }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="w-1.5 h-1.5 rounded-full bg-green-400" style={{ boxShadow: '0 0 6px #22c55e' }} />
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          What You Should Do
        </h3>
        <div className="flex-1 h-px bg-gradient-to-r from-green-900/40 to-transparent" />
      </div>

      {/* Main recommendation */}
      <div
        className="rounded-xl p-5 mb-5 border"
        style={{
          background: 'linear-gradient(135deg, rgba(34,197,94,0.07), rgba(6,182,212,0.04))',
          borderColor: 'rgba(34,197,94,0.22)',
        }}
      >
        <div className="flex gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(34,197,94,0.18)', border: '1px solid rgba(34,197,94,0.35)' }}
          >
            <Lightbulb size={15} className="text-green-400" />
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{recommendation}</p>
        </div>
      </div>

      {/* Key insights */}
      {keyInsights && keyInsights.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Key Insights to Keep in Mind
          </p>
          <div className="space-y-2">
            {keyInsights.map((insight, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.08 * i + 0.2 }}
                className="flex gap-3 items-start rounded-lg p-3 border"
                style={{ background: '#0a0a0f', borderColor: '#1a1a28' }}
              >
                <Zap size={13} className="text-green-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-slate-300 leading-snug">{insight}</p>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  )
}
