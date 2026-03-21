import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Loader2, Check, Trash2, Moon, Sun, AlertTriangle } from 'lucide-react'
import { userApi, providerApi } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { Encryption } from '../lib/encryption'

const PROVIDERS = [
  { id: 'claude', name: 'Claude', models: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514'] },
  { id: 'openai', name: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini'] },
  { id: 'gemini', name: 'Gemini', models: ['gemini-2.0-flash', 'gemini-1.5-pro'] },
  { id: 'mistral', name: 'Mistral', models: ['mistral-large-latest', 'mixtral-8x7b'] },
]

export default function Settings() {
  const queryClient = useQueryClient()
  const { logout, user } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'keys' | 'account'>('keys')

  const { data: settingsData, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => userApi.getSettings(),
    select: (res) => res.data,
  })

  const deleteKeyMutation = useMutation({
    mutationFn: (provider: string) => userApi.deleteKey(provider),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  })

  const deleteAccountMutation = useMutation({
    mutationFn: () => userApi.deleteAccount(),
    onSuccess: () => {
      logout()
      window.location.href = '/'
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    )
  }

  const savedKeys = settingsData?.keys || []

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="font-display text-3xl font-bold mb-2">Settings</h1>
      <p className="text-gray-400 mb-8">Manage your API keys and account preferences.</p>

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b border-gray-800">
        <button
          onClick={() => setActiveTab('keys')}
          className={`pb-3 text-sm font-medium transition-colors ${
            activeTab === 'keys' ? 'text-accent border-b-2 border-accent' : 'text-gray-400 hover:text-white'
          }`}
        >
          API Keys
        </button>
        <button
          onClick={() => setActiveTab('account')}
          className={`pb-3 text-sm font-medium transition-colors ${
            activeTab === 'account' ? 'text-accent border-b-2 border-accent' : 'text-gray-400 hover:text-white'
          }`}
        >
          Account
        </button>
      </div>

      {activeTab === 'keys' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="space-y-6">
            {PROVIDERS.map((provider) => {
              const savedKey = savedKeys.find((k: any) => k.provider === provider.id)
              return (
                <ApiKeyForm
                  key={provider.id}
                  provider={provider}
                  savedKey={savedKey}
                  onDelete={() => deleteKeyMutation.mutate(provider.id)}
                />
              )
            })}
          </div>
        </motion.div>
      )}

      {activeTab === 'account' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          {/* Account Info */}
          <div className="card">
            <h2 className="font-display font-semibold text-lg mb-4">Account Information</h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm text-gray-500">Email</label>
                <p className="text-white">{user?.email}</p>
              </div>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="card border-red-500/30">
            <h2 className="font-display font-semibold text-lg mb-4 text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Danger Zone
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Delete Account</p>
                  <p className="text-sm text-gray-500">Permanently delete your account and all data</p>
                </div>
                <button
                  onClick={() => {
                    if (confirm('Are you sure? This cannot be undone.')) {
                      deleteAccountMutation.mutate()
                    }
                  }}
                  disabled={deleteAccountMutation.isPending}
                  className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors flex items-center gap-2"
                >
                  {deleteAccountMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Delete
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  )
}

function ApiKeyForm({
  provider,
  savedKey,
  onDelete,
}: {
  provider: typeof PROVIDERS[0]
  savedKey?: { provider: string; model: string; hasKey: boolean }
  onDelete: () => void
}) {
  const queryClient = useQueryClient()
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState(savedKey?.model || provider.models[0])
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null)
  const [saving, setSaving] = useState(false)

  const handleTest = async () => {
    if (!apiKey) return
    setTesting(true)
    setTestResult(null)

    try {
      const result = await providerApi.validate(provider.id, apiKey, model)
      setTestResult(result.data.valid ? 'success' : 'error')
    } catch (err) {
      setTestResult('error')
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    if (!apiKey) return
    setSaving(true)

    try {
      await userApi.saveKey(provider.id, apiKey, model)
      queryClient.invalidateQueries({ queryKey: ['settings'] })
      setApiKey('')
      setTestResult(null)
    } catch (err) {
      alert('Failed to save key')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">{provider.name}</h3>
        {savedKey?.hasKey && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-green-400 flex items-center gap-1">
              <Check className="w-4 h-4" />
              Saved
            </span>
            <button
              onClick={onDelete}
              className="p-1 text-gray-500 hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-sm text-gray-500 mb-1 block">Model</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="input-field py-2 text-sm"
          >
            {provider.models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm text-gray-500 mb-1 block">API Key</label>
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value)
                setTestResult(null)
              }}
              placeholder={savedKey?.hasKey ? '••••••••' : 'Enter API key'}
              className="input-field py-2 text-sm flex-1"
            />
            <button
              onClick={handleTest}
              disabled={testing || !apiKey}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                testResult === 'success'
                  ? 'bg-green-500/20 text-green-400'
                  : testResult === 'error'
                  ? 'bg-red-500/20 text-red-400'
                  : 'bg-surface-dark border border-gray-700 hover:border-gray-600'
              }`}
            >
              {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Test'}
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !apiKey || testResult !== 'success'}
              className="btn-primary py-2 px-4 text-sm"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
