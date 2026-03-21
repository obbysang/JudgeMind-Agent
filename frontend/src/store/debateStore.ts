import { create } from 'zustand'

export interface AgentConfig {
  provider: string
  model: string
  keyEnc: string
  iv: string
  baseUrl?: string
}

export interface AgentConfigs {
  investor: AgentConfig
  engineer: AgentConfig
  ethicist: AgentConfig
  enduser: AgentConfig
  skeptic: AgentConfig
  synthesizer: AgentConfig
}

export interface TranscriptTurn {
  id: string
  agent: string
  round: number
  content: string
  timestamp: string
}

export interface VerdictData {
  overall_score: number
  recommendation: 'BUILD' | 'REFINE' | 'ABANDON'
  consensus_summary: string
  dimensions: {
    innovation: number
    feasibility: number
    impact: number
    risk: number
    clarity: number
  }
  strongest_argument: string
  fatal_flaw: string
  agent_verdicts: Record<string, { score: number; summary: string }>
}

interface DebateState {
  currentDebateId: string | null
  proposal: string
  agentConfigs: AgentConfigs | null
  transcript: TranscriptTurn[]
  verdict: VerdictData | null
  status: 'idle' | 'pending' | 'running' | 'done' | 'error'
  currentRound: number
  activeAgent: string | null
  error: string | null
  
  setCurrentDebateId: (id: string | null) => void
  setProposal: (proposal: string) => void
  setAgentConfigs: (configs: AgentConfigs) => void
  addTranscriptTurn: (turn: TranscriptTurn) => void
  updateTranscriptTurn: (id: string, content: string) => void
  setVerdict: (verdict: VerdictData) => void
  setStatus: (status: DebateState['status']) => void
  setCurrentRound: (round: number) => void
  setActiveAgent: (agent: string | null) => void
  setError: (error: string | null) => void
  reset: () => void
}

const initialState = {
  currentDebateId: null,
  proposal: '',
  agentConfigs: null,
  transcript: [],
  verdict: null,
  status: 'idle' as const,
  currentRound: 0,
  activeAgent: null,
  error: null,
}

export const useDebateStore = create<DebateState>((set) => ({
  ...initialState,

  setCurrentDebateId: (id) => set({ currentDebateId: id }),
  
  setProposal: (proposal) => set({ proposal }),
  
  setAgentConfigs: (configs) => set({ agentConfigs: configs }),
  
  addTranscriptTurn: (turn) => set((state) => ({
    transcript: [...state.transcript, turn]
  })),
  
  updateTranscriptTurn: (id, content) => set((state) => ({
    transcript: state.transcript.map(turn =>
      turn.id === id ? { ...turn, content } : turn
    )
  })),
  
  setVerdict: (verdict) => set({ verdict }),
  
  setStatus: (status) => set({ status }),
  
  setCurrentRound: (round) => set({ currentRound: round }),
  
  setActiveAgent: (agent) => set({ activeAgent: agent }),
  
  setError: (error) => set({ error }),
  
  reset: () => set(initialState),
}))
