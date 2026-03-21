import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Share2, Download, Loader2 } from 'lucide-react'
import { debateApi } from '../lib/api'
import VerdictCard from '../components/VerdictCard'
import AgentBubble from '../components/AgentBubble'
import type { VerdictData, TranscriptTurn } from '../store/debateStore'

interface DebateData {
  id: string
  proposal: string
  transcript: TranscriptTurn[]
  verdict: VerdictData
  createdAt: string
}

export default function Verdict() {
  const { id: debateId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [debate, setDebate] = useState<DebateData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSharing, setIsSharing] = useState(false)

  useEffect(() => {
    if (!debateId) return

    const fetchDebate = async () => {
      try {
        const response = await debateApi.get(debateId)
        setDebate(response.data)
      } catch (err: any) {
        setError(err.response?.data?.error || 'Failed to load debate')
      } finally {
        setLoading(false)
      }
    }

    fetchDebate()
  }, [debateId])

  const handleShare = async () => {
    if (!debateId) return
    setIsSharing(true)
    try {
      const response = await debateApi.share(debateId)
      const { shareUrl } = response.data
      await navigator.clipboard.writeText(`${window.location.origin}${shareUrl}`)
      alert('Share link copied to clipboard!')
    } catch (err) {
      setError('Failed to generate share link')
    } finally {
      setIsSharing(false)
    }
  }

  const handleExport = () => {
    if (!debate) return

    const data = {
      proposal: debate.proposal,
      verdict: debate.verdict,
      transcript: debate.transcript,
      exportedAt: new Date().toISOString(),
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `judgmind-verdict-${debateId}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    )
  }

  if (error || !debate) {
    return (
      <div className="text-center py-12">
        <p className="text-red-400 mb-4">{error || 'Debate not found'}</p>
        <button onClick={() => navigate('/history')} className="btn-primary">
          Back to History
        </button>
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
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            disabled={isSharing}
            className="btn-secondary flex items-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            Share
          </button>
          <button
            onClick={handleExport}
            className="btn-secondary flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Proposal */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card mb-8"
      >
        <h2 className="font-display font-semibold text-lg mb-2">Original Proposal</h2>
        <p className="text-gray-300 whitespace-pre-wrap">{debate.proposal}</p>
        <p className="text-sm text-gray-500 mt-4">
          Debated on {new Date(debate.createdAt).toLocaleDateString()}
        </p>
      </motion.div>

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
    </div>
  )
}
