import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Loader2, Sparkles, Check, AlertCircle } from 'lucide-react'
import { debateApi, providerApi } from '../lib/api'
import { useDebateStore, type AgentConfigs } from '../store/debateStore'
import { Encryption } from '../lib/encryption'

const PROVIDERS = [
  { id: 'claude', name: 'Claude', models: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514'] },
  { id: 'openai', name: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini'] },
  { id: 'gemini', name: 'Gemini', models: ['gemini-2.0-flash', 'gemini-1.5-pro'] },
  { id: 'mistral', name: 'Mistral', models: ['mistral-large-latest', 'mixtral-8x7b'] },
]

const AGENTS = [
  { id: 'investor', name: 'Investor' },
  { id: 'engineer', name: 'Engineer' },
  { id: 'ethicist', name: 'Ethicist' },
  { id: 'enduser', name: 'End User' },
  { id: 'skeptic', name: 'Skeptic' },
  { id: 'synthesizer', name: 'Synthesizer' },
]

export default function NewDebate() {
  const navigate = useNavigate()
  const { setCurrentDebateId, setProposal, setAgentConfigs } = useDebateStore()
  
  const [proposal, setProposalInput] = useState('')
  const [configs, setConfigs] = useState<Record<string, { provider: string; model: string; apiKey: string }>>(
    () => Object.fromEntries(AGENTS.map(a => [a.id, { provider: 'openai', model: 'gpt-4o-mini', apiKey: '' }]))
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [validating, setValidating] = useState<string | null>(null)
  const [validated, setValidated] = useState<Record<string, boolean>>({})

  const charCount = proposal.length
  const maxChars = 5000

  const handleConfigChange = (agentId: string, field: string, value: string) => {
    setConfigs(prev => ({
      ...prev,
      [agentId]: { ...prev[agentId], [field]: value }
    }))
    // Clear validation when config changes
    setValidated(prev => ({ ...prev, [agentId]: false }))
  }

  const validateKey = async (agentId: string) => {
    const config = configs[agentId]
    if (!config.apiKey) {
      setError(`API key required for ${agentId}`)
      return
    }

    setValidating(agentId)
    setError(null)

    try {
      const result = await providerApi.validate(
        config.provider,
        config.apiKey,
        config.model
      )

      if (result.data.valid) {
        setValidated(prev => ({ ...prev, [agentId]: true }))
      } else {
        setError(`Invalid API key for ${agentId}: ${result.data.error}`)
      }
    } catch (err: any) {
      setError(`Validation failed: ${err.response?.data?.error || err.message}`)
    } finally {
      setValidating(null)
    }
  }

  const applyPreset = (preset: string) => {
    const updates: Record<string, any> = {}
    
    switch (preset) {
      case 'all-claude':
        AGENTS.forEach(a => {
          updates[a.id] = { provider: 'claude', model: 'claude-sonnet-4-20250514', apiKey: '' }
        })
        break
      case 'all-gpt':
        AGENTS.forEach(a => {
          updates[a.id] = { provider: 'openai', model: 'gpt-4o', apiKey: '' }
        })
        break
      case 'mixed':
        AGENTS.forEach((a, i) => {
          const provider = PROVIDERS[i % PROVIDERS.length]
          updates[a.id] = { provider: provider.id, model: provider.models[0], apiKey: '' }
        })
        break
    }
    
    setConfigs(updates)
    setValidated({})
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (proposal.length < 10) {
      setError('Proposal must be at least 10 characters')
      return
    }

    // Check all agents have API keys
    const missingKeys = AGENTS.filter(a => !configs[a.id].apiKey)
    if (missingKeys.length > 0) {
      setError(`API keys required for: ${missingKeys.map(a => a.name).join(', ')}`)
      return
    }

    setIsSubmitting(true)

    try {
      // Encrypt all API keys
      const encryption = new Encryption()
      const encryptedConfigs: AgentConfigs = {} as AgentConfigs

      for (const agent of AGENTS) {
        const config = configs[agent.id]
        const encrypted = encryption.encrypt(config.apiKey)
        encryptedConfigs[agent.id as keyof AgentConfigs] = {
          provider: config.provider,
          model: config.model,
          keyEnc: encrypted.keyEnc,
          iv: encrypted.iv,
        }
      }

      // Start debate
      const response = await debateApi.start(proposal, encryptedConfigs)
      const { debateId } = response.data

      // Update store
      setCurrentDebateId(debateId)
      setProposal(proposal)
      setAgentConfigs(encryptedConfigs)

      // Navigate to debate arena
      navigate(`/debate/${debateId}`)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to start debate')
      setIsSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold mb-2">Start a New Debate</h1>
        <p className="text-gray-400 mb-8">
          Submit your proposal and configure the AI agents that will debate it.
        </p>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Proposal */}
          <div className="card">
            <label className="block text-sm font-medium mb-2">Your Proposal</label>
            <textarea
              value={proposal}
              onChange={(e) => setProposalInput(e.target.value)}
              className="input-field min-h-[200px] resize-none"
              placeholder="Describe your idea, business plan, product feature, or any proposal you want evaluated..."
              maxLength={maxChars}
            />
            <div className="flex justify-between mt-2 text-sm">
              <span className="text-gray-500">
                {charCount.toLocaleString()} / {maxChars.toLocaleString()} characters
              </span>
              {charCount < 10 && (
                <span className="text-gray-500">Minimum 10 characters</span>
              )}
            </div>
          </div>

          {/* Agent Configuration */}
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-display font-semibold text-lg">Agent Configuration</h2>
                <p className="text-sm text-gray-400">Configure LLM provider for each agent</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('all-claude')}
                  className="px-3 py-1.5 text-sm bg-surface-dark border border-gray-700 rounded-lg hover:border-gray-600"
                >
                  All Claude
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('all-gpt')}
                  className="px-3 py-1.5 text-sm bg-surface-dark border border-gray-700 rounded-lg hover:border-gray-600"
                >
                  All GPT-4o
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('mixed')}
                  className="px-3 py-1.5 text-sm bg-surface-dark border border-gray-700 rounded-lg hover:border-gray-600"
                >
                  Mix Providers
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {AGENTS.map((agent) => (
                <div key={agent.id} className="grid sm:grid-cols-4 gap-3 p-3 bg-bg-dark rounded-lg">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{agent.name}</span>
                  </div>
                  
                  <select
                    value={configs[agent.id].provider}
                    onChange={(e) => handleConfigChange(agent.id, 'provider', e.target.value)}
                    className="input-field py-2 text-sm"
                  >
                    {PROVIDERS.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  
                  <select
                    value={configs[agent.id].model}
                    onChange={(e) => handleConfigChange(agent.id, 'model', e.target.value)}
                    className="input-field py-2 text-sm"
                  >
                    {PROVIDERS.find(p => p.id === configs[agent.id].provider)?.models.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={configs[agent.id].apiKey}
                      onChange={(e) => handleConfigChange(agent.id, 'apiKey', e.target.value)}
                      className="input-field py-2 text-sm flex-1"
                      placeholder="API key"
                    />
                    <button
                      type="button"
                      onClick={() => validateKey(agent.id)}
                      disabled={validating === agent.id || !configs[agent.id].apiKey}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        validated[agent.id]
                          ? 'bg-green-500/20 text-green-400'
                          : 'bg-surface-dark border border-gray-700 hover:border-gray-600'
                      }`}
                    >
                      {validating === agent.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : validated[agent.id] ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        'Test'
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-red-400">{error}</p>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting || proposal.length < 10}
            className="btn-primary w-full flex items-center justify-center gap-2 text-lg py-4"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Starting Debate...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Start Debate
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  )
}
