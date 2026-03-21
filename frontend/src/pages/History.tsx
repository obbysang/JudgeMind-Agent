import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Search, Trash2, Loader2, FileText, ExternalLink } from 'lucide-react'
import { debateApi } from '../lib/api'
import { cn, getRecommendationColor, getScoreColor } from '../lib/utils'

interface Debate {
  id: string
  proposal: string
  overallScore?: number
  recommendation?: string
  createdAt: string
}

export default function History() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [deleting, setDeleting] = useState<string | null>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['debates', page, search],
    queryFn: () => debateApi.list(page, 20, search || undefined),
    select: (res) => res.data,
  })

  const debates = data?.debates || []
  const pagination = data?.pagination

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this debate?')) return
    
    setDeleting(id)
    try {
      await debateApi.delete(id)
      refetch()
    } catch (err) {
      alert('Failed to delete debate')
    } finally {
      setDeleting(null)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    refetch()
  }

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="font-display text-3xl font-bold mb-2">Debate History</h1>
      <p className="text-gray-400 mb-8">Review your past debates and their verdicts.</p>

      {/* Search */}
      <form onSubmit={handleSearch} className="mb-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search debates..."
            className="input-field pl-12"
          />
        </div>
      </form>

      {/* Debates List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      ) : debates.length === 0 ? (
        <div className="text-center py-12 card">
          <FileText className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="font-semibold text-lg mb-2">No debates yet</h3>
          <p className="text-gray-400 mb-4">Start your first debate to see it here.</p>
          <button onClick={() => navigate('/debate/new')} className="btn-primary">
            Start a Debate
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {debates.map((debate: Debate, index: number) => (
            <motion.div
              key={debate.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card card-hover flex flex-col sm:flex-row sm:items-center gap-4"
            >
              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-gray-300 truncate mb-2">{debate.proposal}</p>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-gray-500">
                    {new Date(debate.createdAt).toLocaleDateString()}
                  </span>
                  {debate.overallScore !== undefined && (
                    <span className={cn('font-semibold', getScoreColor(debate.overallScore))}>
                      {debate.overallScore.toFixed(1)}/10
                    </span>
                  )}
                  {debate.recommendation && (
                    <span className={cn(
                      'px-2 py-0.5 rounded text-xs font-medium',
                      getRecommendationColor(debate.recommendation)
                    )}>
                      {debate.recommendation}
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate(`/debate/${debate.id}/verdict`)}
                  className="p-2 text-gray-400 hover:text-white transition-colors"
                  title="View verdict"
                >
                  <ExternalLink className="w-5 h-5" />
                </button>
                <button
                  onClick={() => handleDelete(debate.id)}
                  disabled={deleting === debate.id}
                  className="p-2 text-gray-400 hover:text-red-400 transition-colors"
                  title="Delete"
                >
                  {deleting === debate.id ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Trash2 className="w-5 h-5" />
                  )}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 bg-surface-dark border border-gray-700 rounded-lg disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-gray-400">
            Page {page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
            disabled={page === pagination.totalPages}
            className="px-4 py-2 bg-surface-dark border border-gray-700 rounded-lg disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}
