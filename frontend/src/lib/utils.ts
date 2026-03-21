import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date): string {
  const d = new Date(date)
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str
  return str.slice(0, length) + '...'
}

export function getScoreColor(score: number): string {
  if (score >= 8) return 'text-green-400'
  if (score >= 6) return 'text-yellow-400'
  if (score >= 4) return 'text-orange-400'
  return 'text-red-400'
}

export function getRecommendationColor(rec: string): string {
  switch (rec) {
    case 'BUILD':
      return 'bg-green-500/20 text-green-400 border-green-500/30'
    case 'REFINE':
      return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    case 'ABANDON':
      return 'bg-red-500/20 text-red-400 border-red-500/30'
    default:
      return 'bg-gray-500/20 text-gray-400'
  }
}

export const AGENT_INFO: Record<string, { name: string; role: string; color: string; icon: string }> = {
  investor: {
    name: 'The Investor',
    role: 'Financial Analyst',
    color: '#22C55E',
    icon: 'TrendingUp',
  },
  engineer: {
    name: 'The Engineer',
    role: 'Technical Lead',
    color: '#3B82F6',
    icon: 'Code',
  },
  ethicist: {
    name: 'The Ethicist',
    role: 'Ethics Advisor',
    color: '#A855F7',
    icon: 'Scale',
  },
  enduser: {
    name: 'The End User',
    role: 'UX Researcher',
    color: '#F97316',
    icon: 'Users',
  },
  skeptic: {
    name: 'The Skeptic',
    role: 'Devil\'s Advocate',
    color: '#EF4444',
    icon: 'AlertTriangle',
  },
  synthesizer: {
    name: 'The Synthesizer',
    role: 'Meta-Reasoner',
    color: '#FF4D00',
    icon: 'Brain',
  },
}
