import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
})

// Request interceptor - add auth token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    
    // If 401 and not already retrying
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      
      // Try to refresh token
      const refreshed = await useAuthStore.getState().refreshToken()
      
      if (refreshed) {
        // Retry with new token
        const newToken = useAuthStore.getState().accessToken
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return api(originalRequest)
      }
    }
    
    return Promise.reject(error)
  }
)

// Debate API
export const debateApi = {
  start: (proposal: string, agentConfigs: any) =>
    api.post('/debate/start', { proposal, agentConfigs }),
  
  get: (id: string) =>
    api.get(`/debate/${id}`),
  
  list: (page = 1, limit = 20, search?: string) =>
    api.get('/debates', { params: { page, limit, search } }),
  
  delete: (id: string) =>
    api.delete(`/debate/${id}`),
  
  share: (id: string) =>
    api.post(`/debate/${id}/share`),
}

// Provider API
export const providerApi = {
  list: () =>
    api.get('/providers'),
  
  validate: (provider: string, apiKey: string, model?: string, baseUrl?: string) =>
    api.post('/providers/validate', { provider, apiKey, model, baseUrl }),
}

// User API
export const userApi = {
  getSettings: () =>
    api.get('/user/settings'),
  
  updateSettings: (settings: any) =>
    api.put('/user/settings', settings),
  
  saveKey: (provider: string, apiKey: string, model?: string) =>
    api.post('/user/keys', { provider, apiKey, model }),
  
  deleteKey: (provider: string) =>
    api.delete(`/user/keys/${provider}`),
  
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/user/change-password', { currentPassword, newPassword }),
  
  deleteAccount: () =>
    api.delete('/user/account'),
}

// Share API (public)
export const shareApi = {
  get: (token: string) =>
    axios.get(`${API_URL}/api/share/${token}`),
}
