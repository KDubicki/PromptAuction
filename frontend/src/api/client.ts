import axios, { isAxiosError } from 'axios'

import { clearAdminToken, getAdminToken, isPublicRequest } from '../auth'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api',
  timeout: 5000,
})

apiClient.interceptors.request.use((config) => {
  const token = getAdminToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

// An expired or forged token sends the admin to log in, and back to the same page after.
apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (
    isAxiosError(error) &&
    error.response?.status === 401 &&
    !isPublicRequest(error.config?.url) &&
    window.location.pathname !== '/login'
  ) {
    clearAdminToken()
    window.location.assign('/login?next=' + encodeURIComponent(window.location.pathname + window.location.search))
  }
  return Promise.reject(error)
})
