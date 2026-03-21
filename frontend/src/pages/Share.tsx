import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Brain, Loader2, AlertCircle, ArrowRight } from 'lucide-react'
import { shareApi } from '../lib/api'
import VerdictCard from '../components/VerdictCard'
import AgentBubble from '../components/AgentBubble'
import type { VerdictData, TranscriptTurn } from '../store/debateStore'

interface SharedDebate {
  id: string
  proposal: string
  transcript: TranscriptTurn[]
  verdict: VerdictData
  createdAt: string
}

export default function Share() {
  const { token } = useParams<{ token: string }>()
  const [debate, setDebate] = useState<SharedDebate | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    const fetchDebate = async () => {
      try {
        const response = await shareApi.get(token)
        setDebate(response.data)
      } catch (err: any) {
        setError(err.response?.data?.error || 'Shared debate not found or expired')
      } finally {
        setLoading(false)
      }
    }

    fetchDebate()
  }, [token])

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-dark flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    )
  }

  if (error || !debate) {
    return (
      <div className="min-h-screen bg-bg-dark flex items-center justify-center px-4">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="font-display text-2xl font-bold mb-2">Debate Not Found</h1>
          <p className="text-gray-400 mb-6">{error || 'This shared debate may have expired.'}</p>
          <Link to="/" className="btn-primary inline-flex items-center gap-2">
            Go Home
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  // Group transcript by round
  const rounds = debate.transcript.reduce((acc, turn) => {
    if (!acc[turn.round]) acc[turn.round] = []
    acc[turn.round].push(turn)
    return acc
  }, {} as Record<number, TranscriptTurn[]>)

  const ROUND_NAMES: Record<number, string> = {
    1: 'Opening Positions',
    2: 'Cross-Challenges',
    3: 'Rebuttals',
  }

  return (
    <div className="min-h-screen bg-bg-dark">
      {/* Banner */}
      <div className="bg-accent/10 border-b border-accent/20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-accent" />
            <span className="font-display font-semibold">JudgeMind</span>
          </div>
          <Link to="/register" className="text-sm text-accent hover:underline">
            Create your own debate →
          </Link>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Proposal */}
          <div className="card mb-8">
            <h2 className="font-display font-semibold text-lg mb-2">Original Proposal</h2>
            <p className="text-gray-300 whitespace-pre-wrap">{debate.proposal}</p>
            <p className="text-sm text-gray-500 mt-4">
              Debated on {new Date(debate.createdAt).toLocaleDateString()}
            </p>
          </div>

          {/* Verdict */}
          <VerdictCard verdict={debate.verdict} />

          {/* Full Transcript */}
          <div className="mt-8">
            <h2 className="font-display font-semibold text-xl mb-4">Full Transcript</h2>
            <div className="space-y-8">
              {Object.entries(rounds).map(([roundNum, turns]) => (
                <div key={roundNum} className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="h-px flex-1 bg-gray-800" />
                    <span className="text-sm text-gray-500">
                      Round {roundNum}: {ROUND_NAMES[parseInt(roundNum)]}
                    </span>
                    <div className="h-px flex-1 bg-gray-800" />
                  </div>
                  {turns.map((turn) => (
                    <AgentBubble
                      key={turn.id}
                      agentId={turn.agent}
                      content={turn.content}
                      isActive={false}
                      isComplete={true}
                      isStreaming={false}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* CTA */}
          <div className="mt-12 text-center">
            <p className="text-gray-400 mb-4">Want to debate your own ideas?</p>
            <Link to="/register" className="btn-primary inline-flex items-center gap-2">
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
