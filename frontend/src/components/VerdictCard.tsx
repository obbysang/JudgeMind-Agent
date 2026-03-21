import { motion } from 'framer-motion'
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from 'recharts'
import { Check, AlertCircle, X, Lightbulb, AlertTriangle, Trophy } from 'lucide-react'
import { cn, getScoreColor, getRecommendationColor, AGENT_INFO } from '../lib/utils'
import type { VerdictData } from '../store/debateStore'

interface VerdictCardProps {
  verdict: VerdictData
}

export default function VerdictCard({ verdict }: VerdictCardProps) {
  const radarData = [
    { subject: 'Innovation', A: verdict.dimensions.innovation, fullMark: 10 },
    { subject: 'Feasibility', A: verdict.dimensions.feasibility, fullMark: 10 },
    { subject: 'Impact', A: verdict.dimensions.impact, fullMark: 10 },
    { subject: 'Risk', A: verdict.dimensions.risk, fullMark: 10 },
    { subject: 'Clarity', A: verdict.dimensions.clarity, fullMark: 10 },
  ]

  const RecommendationIcon = {
    BUILD: Check,
    REFINE: AlertCircle,
    ABANDON: X,
  }[verdict.recommendation]

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="card overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="font-display text-2xl font-bold mb-1">Final Verdict</h2>
          <p className="text-gray-400 text-sm">Synthesized from all agent perspectives</p>
        </div>
        <div
          className={cn(
            'inline-flex items-center gap-2 px-4 py-2 rounded-full border font-semibold',
            getRecommendationColor(verdict.recommendation)
          )}
        >
          <RecommendationIcon className="w-5 h-5" />
          {verdict.recommendation}
        </div>
      </div>

      {/* Score and Radar Chart */}
      <div className="grid md:grid-cols-2 gap-8 mb-8">
        {/* Overall Score */}
        <div className="flex flex-col items-center justify-center">
          <div className="text-center">
            <div className={cn('text-7xl font-display font-bold', getScoreColor(verdict.overall_score))}>
              {verdict.overall_score.toFixed(1)}
            </div>
            <p className="text-gray-500 mt-2">Overall Score</p>
          </div>
        </div>

        {/* Radar Chart */}
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData}>
              <PolarGrid stroke="#333" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#888', fontSize: 12 }} />
              <PolarRadiusAxis angle={90} domain={[0, 10]} tick={false} axisLine={false} />
              <Radar
                name="Score"
                dataKey="A"
                stroke="#FF4D00"
                strokeWidth={2}
                fill="#FF4D00"
                fillOpacity={0.3}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Dimension Scores */}
      <div className="grid grid-cols-5 gap-2 mb-8">
        {Object.entries(verdict.dimensions).map(([key, value]) => (
          <div key={key} className="text-center p-3 bg-bg-dark rounded-lg">
            <div className={cn('text-lg font-bold', getScoreColor(value))}>{value}</div>
            <div className="text-xs text-gray-500 capitalize">{key}</div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="mb-8">
        <h3 className="font-semibold mb-2 flex items-center gap-2">
          <Brain className="w-4 h-4 text-accent" />
          Consensus Summary
        </h3>
        <p className="text-gray-300 leading-relaxed">{verdict.consensus_summary}</p>
      </div>

      {/* Strongest Argument & Fatal Flaw */}
      <div className="grid md:grid-cols-2 gap-4 mb-8">
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
          <h3 className="font-semibold mb-2 flex items-center gap-2 text-green-400">
            <Trophy className="w-4 h-4" />
            Strongest Argument
          </h3>
          <p className="text-sm text-gray-300">{verdict.strongest_argument}</p>
        </div>
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <h3 className="font-semibold mb-2 flex items-center gap-2 text-red-400">
            <AlertTriangle className="w-4 h-4" />
            Fatal Flaw
          </h3>
          <p className="text-sm text-gray-300">{verdict.fatal_flaw}</p>
        </div>
      </div>

      {/* Agent Verdicts */}
      <div>
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-accent" />
          Agent Assessments
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(verdict.agent_verdicts).map(([agentId, data]) => {
            const agent = AGENT_INFO[agentId]
            return (
              <div key={agentId} className="bg-bg-dark rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium" style={{ color: agent.color }}>
                    {agent.name}
                  </span>
                  <span className={cn('font-bold', getScoreColor(data.score))}>
                    {data.score}
                  </span>
                </div>
                <p className="text-xs text-gray-500 line-clamp-2">{data.summary}</p>
              </div>
            )
          })}
        </div>
      </div>
    </motion.div>
  )
}
