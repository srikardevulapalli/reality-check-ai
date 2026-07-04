import { useState } from 'react'
import { motion } from 'framer-motion'
import { Send, Zap } from 'lucide-react'

const EXAMPLES = [
  { topic: 'Startup', statement: 'I want to quit my job and start an AI startup. Most startups fail but mine will succeed because I have a unique idea that nobody else has thought of. I just need funding.' },
  { topic: 'Investing', statement: "I'm worried that the stock market is about to crash and I should move everything to cash. Every time markets are high they crash, and right now everything feels overvalued." },
  { topic: 'AI & Jobs', statement: "AI will replace all programmers within 2 years. There's literally no point in learning to code anymore. I'm thinking of switching careers entirely." },
  { topic: 'Health & Fitness', statement: "I've been going to the gym for 2 weeks and I'm not seeing any results. I think I'm just not built to be fit and my genetics won't allow me to lose weight." },
  { topic: 'Real Estate', statement: "Real estate always goes up. I'm planning to take a huge loan to buy multiple investment properties. It's basically risk-free long term." },
]

export default function ChatInput({ onSubmit, loading }) {
  const [topic, setTopic] = useState('')
  const [statement, setStatement] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!topic.trim() || !statement.trim() || loading) return
    onSubmit({ topic: topic.trim(), user_statement: statement.trim() })
  }

  const fillExample = (ex) => {
    setTopic(ex.topic)
    setStatement(ex.statement)
  }

  return (
    <div className="space-y-4">
      {/* Examples */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Try an example</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.topic}
              onClick={() => fillExample(ex)}
              disabled={loading}
              className="text-xs px-3 py-1.5 rounded-full border transition-all hover:border-blue-500 hover:text-blue-400 disabled:opacity-40"
              style={{ borderColor: '#22223a', background: '#12121a', color: '#94a3b8' }}
            >
              {ex.topic}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Topic */}
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">
            Topic
          </label>
          <input
            type="text"
            value={topic}
            onChange={e => setTopic(e.target.value)}
            placeholder="e.g. Startup, Investing, AI, Career..."
            disabled={loading}
            className="w-full rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none transition-all focus:ring-2"
            style={{
              background: '#12121a',
              border: '1px solid #22223a',
              '--tw-ring-color': '#4f8ef740',
            }}
          />
        </div>

        {/* Statement */}
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">
            Explain your thoughts with sufficient context
          </label>
          <textarea
            value={statement}
            onChange={e => setStatement(e.target.value)}
            placeholder="Describe your current thinking, plans, worries, or beliefs about this topic..."
            rows={4}
            disabled={loading}
            maxLength={2000}
            className="w-full rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 outline-none transition-all resize-none focus:ring-2"
            style={{
              background: '#12121a',
              border: '1px solid #22223a',
              '--tw-ring-color': '#4f8ef740',
            }}
          />
          <div className="flex justify-end mt-1">
            <span className="text-xs text-slate-600 font-mono">{statement.length}/2000</span>
          </div>
        </div>

        {/* Submit */}
        <motion.button
          type="submit"
          disabled={loading || !topic.trim() || !statement.trim()}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all"
          style={{
            background: loading || !topic.trim() || !statement.trim()
              ? '#22223a'
              : 'linear-gradient(135deg, #4f8ef7, #a855f7)',
            color: loading || !topic.trim() || !statement.trim() ? '#64748b' : 'white',
            cursor: loading || !topic.trim() || !statement.trim() ? 'not-allowed' : 'pointer',
            boxShadow: !loading && topic.trim() && statement.trim() ? '0 0 20px rgba(79,142,247,0.3)' : 'none',
          }}
        >
          {loading ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              >
                <Zap size={16} />
              </motion.div>
              Analyzing...
            </>
          ) : (
            <>
              <Send size={16} />
              Reality Check
            </>
          )}
        </motion.button>
      </form>
    </div>
  )
}
