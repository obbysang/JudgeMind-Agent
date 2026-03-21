import { motion } from 'framer-motion'
import { TrendingUp, Code, Scale, Users, AlertTriangle, Brain } from 'lucide-react'
import { cn, AGENT_INFO } from '../lib/utils'

interface AgentBubbleProps {
  agentId: string
  content: string
  isActive: boolean
  isComplete: boolean
  isStreaming: boolean
}

const iconMap: Record<string, React.ElementType> = {
  investor: TrendingUp,
  engineer: Code,
  ethicist: Scale,
  enduser: Users,
  skeptic: AlertTriangle,
  synthesizer: Brain,
}

export default function AgentBubble({
  agentId,
  content,
  isActive,
  isComplete,
  isStreaming,
}: AgentBubbleProps) {
  const agent = AGENT_INFO[agentId]
  const Icon = iconMap[agentId] || Brain

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-xl border p-4 transition-all duration-300',
        isActive
          ? 'border-accent/50 bg-accent/5 shadow-lg shadow-accent/10'
          : isComplete
          ? 'border-gray-800 bg-surface-dark'
          : 'border-gray-800/50 bg-surface-dark/50 opacity-60'
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-3 mb-3">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `${agent.color}20` }}
        >
          <Icon className="w-5 h-5" style={{ color: agent.color }} />
        </div>
        <div>
          <h4 className="font-semibold text-sm" style={{ color: agent.color }}>
            {agent.name}
          </h4>
          <p className="text-xs text-gray-500">{agent.role}</p>
        </div>
        {isActive && (
          <motion.div
            className="ml-auto w-2 h-2 rounded-full bg-accent"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
        )}
      </div>

      {/* Content */}
      <div className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">
        {content || (isActive && isStreaming && <span className="animate-pulse">|</span>)}
        {isActive && isStreaming && content && (
          <span className="animate-stream text-accent">|</span>
        )}
      </div>
    </motion.div>
  )
}
