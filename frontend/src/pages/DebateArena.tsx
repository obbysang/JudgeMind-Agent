import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, Share2, FileText, AlertCircle } from 'lucide-react'
import { useDebateStore, type TranscriptTurn } from '../store/debateStore'
import { useAuthStore } from '../store/authStore'
import { api } from '../lib/api'
import AgentBubble from '../components/AgentBubble'
import VerdictCard from '../components/VerdictCard'
import { cn, AGENT_INFO } from '../lib/utils'

interface SSEEvent {
  event: string
  data: any
}

const ROUND_NAMES: Record<number, string> = {
  1: 'Opening Positions',
  2: 'Cross-Challenges',
  3: 'Rebuttals',
  4: 'Synthesis',
}

export default function DebateArena() {
  const { id: debateId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { accessToken } = useAuthStore()
  const {
    proposal,
    transcript,
    verdict,
    status,
    currentRound,
    activeAgent,
    setVerdict,
    setStatus,
    setCurrentRound,
    setActiveAgent,
    addTranscriptTurn,
    reset,
  } = useDebateStore()

  const [streamingContent, setStreamingContent] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [isSharing, setIsSharing] = useState(false)
  const eventSourceRef = useRef<EventSource | null>(null)
  const transcriptRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
    }
  }, [transcript, streamingContent])

  // Connect to SSE stream
  useEffect(() => {
    if (!debateId || !accessToken) return

    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
    const url = `${API_URL}/api/debate/${debateId}/stream`

    const eventSource = new EventSource(url, {
      withCredentials: true,
    })
    
    // Custom headers not supported by EventSource, so we use a workaround
    // The backend should check cookies for the refresh token
    eventSourceRef.current = eventSource

    eventSource.onopen = () => {
      setStatus('running')
      setError(null)
    }

    eventSource.onmessage = (event) => {
      if (event.data.startsWith(':ping')) return

      try {
        const data = JSON.parse(event.data)
        handleSSEEvent(data)
      } catch (err) {
        console.error('Failed to parse SSE data:', event.data)
      }
    }

    eventSource.onerror = (err) => {
      console.error('SSE error:', err)
      setError('Connection lost. The debate may have completed or encountered an error.')
      setStatus('error')
      eventSource.close()
    }

    return () => {
      eventSource.close()
    }
  }, [debateId, accessToken])

  const handleSSEEvent = (data: any) => {
    const eventType = data.event || data.type

    switch (eventType) {
      case 'round_start':
        setCurrentRound(data.round)
        break

      case 'agent_start':
        setActiveAgent(data.agent)
        setStreamingContent(prev => ({ ...prev, [data.agent]: '' }))
        break

      case 'agent_token':
        setStreamingContent(prev => ({
          ...prev,
          [data.agent]: (prev[data.agent] || '') + data.token
        }))
        break

      case 'agent_done':
        setActiveAgent(null)
        const turn: TranscriptTurn = {
          id: `${data.agent}-${Date.now()}`,
          agent: data.agent,
          round: data.round,
          content: data.full_text,
          timestamp: new Date().toISOString(),
        }
        addTranscriptTurn(turn)
        setStreamingContent(prev => {
          const next = { ...prev }
          delete next[data.agent]
          return next
        })
        break

      case 'round_done':
        // Round completed
        break

      case 'verdict_ready':
        setVerdict(data.verdict)
        break

      case 'done':
        setStatus('done')
        eventSourceRef.current?.close()
        break

      case 'error':
        setError(data.message)
        setStatus('error')
        eventSourceRef.current?.close()
        break
    }
  }

  const handleShare = async () => {
    if (!debateId) return
    setIsSharing(true)
    try {
      const response = await api.post(`/debate/${debateId}/share`)
      const { shareUrl } = response.data
      await navigator.clipboard.writeText(`${window.location.origin}${shareUrl}`)
      alert('Share link copied to clipboard!')
    } catch (err) {
      setError('Failed to generate share link')
    } finally {
      setIsSharing(false)
    }
  }

  const handleViewVerdict = () => {
    navigate(`/debate/${debateId}/verdict`)
  }

  // Group transcript by round
  const rounds = transcript.reduce((acc, turn) => {
    if (!acc[turn.round]) acc[turn.round] = []
    acc[turn.round].push(turn)
    return acc
  }, {} as Record<number, TranscriptTurn[]>)

  // Get agents for current round
  const currentRoundAgents = Object.keys(AGENT_INFO).filter(
    id => id !== 'synthesizer' || currentRound === 4
  )

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Debate Arena</h1>
          <p className="text-gray-400 text-sm truncate max-w-md">{proposal}</p>
        </div>
        <div className="flex items-center gap-2">
          {status === 'done' && (
            <>
              <button
                onClick={handleViewVerdict}
                className="btn-primary flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                View Full Verdict
              </button>
              <button
                onClick={handleShare}
                disabled={isSharing}
                className="btn-secondary flex items-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </>
          )}
          {status === 'running' && (
            <div className="flex items-center gap-2 text-accent">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Live</span>
            </div>
          )}
        </div>
      </div>

      {/* Round Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-400">
            {currentRound > 0 ? `Round ${currentRound} of 4` : 'Starting...'}
          </span>
          <span className="text-sm font-medium">
            {ROUND_NAMES[currentRound] || 'Initializing'}
          </span>
        </div>
        <div className="h-2 bg-surface-dark rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-accent"
            initial={{ width: 0 }}
            animate={{ width: `${(currentRound / 4) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <p className="text-red-400">{error}</p>
        </div>
      )}

      {/* Debate Transcript */}
      <div ref={transcriptRef} className="space-y-8 mb-8 max-h-[60vh] overflow-y-auto pr-2">
        {/* Completed rounds */}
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

        {/* Current round - streaming */}
        {currentRound > 0 && currentRound < 4 && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-px flex-1 bg-gray-800" />
              <span className="text-sm text-accent">
                Round {currentRound}: {ROUND_NAMES[currentRound]}
              </span>
              <div className="h-px flex-1 bg-gray-800" />
            </div>
            {currentRoundAgents.map((agentId) => {
              const hasCompleted = rounds[currentRound]?.some(t => t.agent === agentId)
              const isActive = activeAgent === agentId
              const streamContent = streamingContent[agentId] || ''

              if (hasCompleted) {
                const turn = rounds[currentRound].find(t => t.agent === agentId)
                return (
                  <AgentBubble
                    key={agentId}
                    agentId={agentId}
                    content={turn?.content || ''}
                    isActive={false}
                    isComplete={true}
                    isStreaming={false}
                  />
                )
              }

              return (
                <AgentBubble
                  key={agentId}
                  agentId={agentId}
                  content={streamContent}
                  isActive={isActive}
                  isComplete={false}
                  isStreaming={isActive}
                />
              )
            })}
          </div>
        )}
      </div>

      {/* Verdict */}
      <AnimatePresence>
        {verdict && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <VerdictCard verdict={verdict} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
