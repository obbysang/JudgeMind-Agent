import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../lib/api'

interface User {
  id: string
  email: string
}

interface AuthState {
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshToken: () => Promise<boolean>
  setAccessToken: (token: string) => void
  clearError: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null })
        try {
          const response = await api.post('/auth/login', { email, password })
          const { user, accessToken } = response.data
          set({
            user,
            accessToken,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch (error: any) {
          set({
            error: error.response?.data?.error || 'Login failed',
            isLoading: false,
          })
          throw error
        }
      },

      register: async (email: string, password: string) => {
        set({ isLoading: true, error: null })
        try {
          const response = await api.post('/auth/register', { email, password })
          const { user, accessToken } = response.data
          set({
            user,
            accessToken,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch (error: any) {
          set({
            error: error.response?.data?.error || 'Registration failed',
            isLoading: false,
          })
          throw error
        }
      },

      logout: async () => {
        try {
          await api.post('/auth/logout')
        } catch (error) {
          // Ignore logout errors
        }
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
        })
      },

      refreshToken: async () => {
        try {
          const response = await api.post('/auth/refresh', {}, { withCredentials: true })
          const { accessToken } = response.data
          set({ accessToken, isAuthenticated: true })
          return true
        } catch (error) {
          set({
            user: null,
            accessToken: null,
            isAuthenticated: false,
          })
          return false
        }
      },

      setAccessToken: (token: string) => {
        set({ accessToken: token, isAuthenticated: true })
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'judgmind-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
)
