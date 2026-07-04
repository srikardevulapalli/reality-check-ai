import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Activity, Cpu, RefreshCw, Quote } from 'lucide-react'

import ChatInput from './components/ChatInput'
import ScoreGauge from './components/ScoreGauge'
import VerdictBadge from './components/VerdictBadge'
import TraceTimeline from './components/TraceTimeline'
import FactCheckList from './components/FactCheckList'
import RecommendationCard from './components/RecommendationCard'
import SuccessCases from './components/SuccessCases'
import ActionPlan from './components/ActionPlan'

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'

export default function App() {
  const [loading, setLoading] = useState(false)
  const [traces, setTraces] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [currentQuery, setCurrentQuery] = useState(null)
  const abortRef = useRef(null)

  const updateTrace = useCallback((newStep) => {
    setTraces(prev => {
      const idx = prev.findIndex(t => t.step_id === newStep.step_id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = newStep
        return next
      }
      return [...prev, newStep]
    })
  }, [])

  const handleSubmit = useCallback(async ({ topic, user_statement }) => {
    // Cancel any in-flight request
    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setTraces([])
    setResult(null)
    setError(null)
    setCurrentQuery({ topic, user_statement })

    try {
      const resp = await fetch(`${BACKEND}/analyze/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, user_statement }),
        signal: controller.signal,
      })

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ detail: 'Request failed' }))
        throw new Error(err.detail || 'Server error')
      }

      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() // keep incomplete last line

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (!raw) continue
          try {
            const event = JSON.parse(raw)
            if (event.type === 'trace_update') {
              updateTrace(event.data)
            } else if (event.type === 'result') {
              setResult(event.data)
            } else if (event.type === 'error') {
              setError(event.data.message)
            }
          } catch (_) {}
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Something went wrong')
      }
    } finally {
      setLoading(false)
    }
  }, [updateTrace])

  const handleReset = () => {
    if (abortRef.current) abortRef.current.abort()
    setTraces([])
    setResult(null)
    setError(null)
    setCurrentQuery(null)
    setLoading(false)
  }

  const hasActivity = loading || traces.length > 0 || result || error

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#0a0a0f' }}>
      {/* Header */}
      <header
        className="border-b sticky top-0 z-50 backdrop-blur-lg"
        style={{ borderColor: '#12121a', background: 'rgba(10,10,15,0.90)' }}
      >
        {/* Quote bar */}
        <div
          className="border-b py-2 px-4 sm:px-6"
          style={{ borderColor: '#12121a', background: 'rgba(79,142,247,0.04)' }}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
            <Quote size={11} className="text-blue-500 flex-shrink-0 opacity-60" />
            <p className="text-xs text-center" style={{ color: '#7c9fd4', letterSpacing: '0.01em' }}>
              <em>Great dreams aren't killed by reality — they're refined by it.</em>
            </p>
            <Quote size={11} className="text-blue-500 flex-shrink-0 opacity-60 rotate-180" />
          </div>
        </div>

        {/* Main nav */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 flex items-center justify-between py-2.5">
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #4f8ef7, #a855f7)', boxShadow: '0 0 14px rgba(79,142,247,0.45)' }}
            >
              <Activity size={14} className="text-white" />
            </div>
            <div>
              <span className="font-bold text-slate-100 text-sm">Reality Check</span>
              <span className="font-bold text-sm" style={{ color: '#4f8ef7' }}> AI</span>
            </div>
            <span
              className="ml-1 text-xs px-2 py-0.5 rounded-full font-mono"
              style={{ background: '#12121a', color: '#4f8ef7', border: '1px solid #22223a' }}
            >
              beta
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <div className="hidden sm:flex items-center gap-1.5">
              <Cpu size={11} className="text-purple-400" />
              <span>Claude + Tavily</span>
            </div>
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
              style={{ background: '#12121a', border: '1px solid #1a1a28' }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
              <span className="text-slate-400">by <span className="text-slate-200 font-medium">Srikar Devulapalli</span></span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className={`grid gap-8 ${hasActivity ? 'lg:grid-cols-2' : 'max-w-2xl mx-auto'}`}>

          {/* Left: Input panel */}
          <div className="space-y-6">
            {/* Intro — hide after first query */}
            {!hasActivity && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center mb-8"
              >
                <h1 className="text-3xl font-bold text-slate-100 mb-3">
                  Are you{' '}
                  <span style={{ color: '#ef4444' }}>overthinking</span>,{' '}
                  <span style={{ color: '#f97316' }}>overly optimistic</span>,{' '}
                  or{' '}
                  <span style={{ color: '#22c55e' }}>realistic</span>?
                </h1>
                <p className="text-slate-400 text-sm max-w-md mx-auto leading-relaxed">
                  Paste your thinking on any topic. The AI searches the web, verifies facts, and gives you an evidence-based reality score with full reasoning traces.
                </p>
              </motion.div>
            )}

            <div
              className="rounded-2xl p-5 border"
              style={{ background: '#12121a', borderColor: '#1a1a28' }}
            >
              {hasActivity && (
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wider">Analyzing</p>
                    {currentQuery && (
                      <p className="text-sm font-semibold text-slate-200">{currentQuery.topic}</p>
                    )}
                  </div>
                  <button
                    onClick={handleReset}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors px-3 py-1.5 rounded-lg"
                    style={{ background: '#1a1a28' }}
                  >
                    <RefreshCw size={12} />
                    New Query
                  </button>
                </div>
              )}
              <ChatInput onSubmit={handleSubmit} loading={loading} />
            </div>

            {/* Live trace — shown in left panel during loading */}
            {(loading || (traces.length > 0 && !result)) && (
              <div
                className="rounded-2xl p-5 border"
                style={{ background: '#12121a', borderColor: '#1a1a28' }}
              >
                <TraceTimeline traces={traces} />
              </div>
            )}

            {error && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-xl p-4 border text-sm text-red-400"
                style={{ background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.2)' }}
              >
                {error}
              </motion.div>
            )}
          </div>

          {/* Right: Results panel */}
          {result && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="space-y-6 overflow-y-auto max-h-[calc(100vh-8rem)] pr-1"
            >
              {/* Scores */}
              <div
                className="rounded-2xl p-5 border"
                style={{ background: '#12121a', borderColor: '#1a1a28' }}
              >
                <div className="flex items-center gap-2 mb-5">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-400" style={{ boxShadow: '0 0 6px #4f8ef7' }} />
                  <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Reality Score</h3>
                  <div className="flex-1 h-px bg-gradient-to-r from-blue-900/40 to-transparent" />
                  <span className="text-xs text-slate-500 font-mono">
                    {result.total_duration_ms ? `${(result.total_duration_ms / 1000).toFixed(1)}s` : ''}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-5">
                  <ScoreGauge type="overthinking" score={result.scores.overthinking_score} />
                  <ScoreGauge type="optimism" score={result.scores.optimism_score} />
                  <ScoreGauge type="realism" score={result.scores.realism_score} />
                </div>

                <VerdictBadge
                  verdict={result.scores.verdict}
                  confidence={result.scores.verdict_confidence}
                  reasoning={result.scores.reasoning}
                  whyThisVerdict={result.scores.why_this_verdict}
                />
              </div>

              {/* Recommendation + Action Plan + Success Cases */}
              <div
                className="rounded-2xl p-5 border"
                style={{ background: '#12121a', borderColor: '#1a1a28' }}
              >
                <RecommendationCard
                  recommendation={result.recommendation}
                  keyInsights={result.key_insights}
                />
              </div>

              {/* Action Plan */}
              {result.action_steps?.length > 0 && (
                <div
                  className="rounded-2xl p-5 border"
                  style={{ background: '#12121a', borderColor: '#1a1a28' }}
                >
                  <ActionPlan steps={result.action_steps} />
                </div>
              )}

              {/* Success Cases */}
              {result.success_cases?.length > 0 && (
                <div
                  className="rounded-2xl p-5 border"
                  style={{ background: '#12121a', borderColor: '#1a1a28' }}
                >
                  <SuccessCases cases={result.success_cases} />
                </div>
              )}

              {/* Fact checks */}
              <div
                className="rounded-2xl p-5 border"
                style={{ background: '#12121a', borderColor: '#1a1a28' }}
              >
                <FactCheckList factChecks={result.fact_checks} />
              </div>

              {/* Trace (completed) */}
              <div
                className="rounded-2xl p-5 border"
                style={{ background: '#12121a', borderColor: '#1a1a28' }}
              >
                <TraceTimeline traces={result.traces} />
              </div>
            </motion.div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer
        className="mt-auto border-t py-5 px-4 sm:px-6"
        style={{ borderColor: '#12121a', background: 'rgba(10,10,15,0.6)' }}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div
              className="w-5 h-5 rounded-md flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #4f8ef7, #a855f7)' }}
            >
              <Activity size={10} className="text-white" />
            </div>
            <span className="text-xs text-slate-500">
              Reality Check AI — Built by{' '}
              <span className="text-slate-300 font-semibold">Srikar Devulapalli</span>
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span>Powered by Claude &amp; Tavily</span>
            <span className="w-px h-3 bg-slate-800" />
            <em className="text-slate-500 not-italic">
              "Dreamers who know the facts change the world."
            </em>
          </div>
        </div>
      </footer>
    </div>
  )
}
