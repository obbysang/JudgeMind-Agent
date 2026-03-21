import { Routes, Route, Navigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useAuthStore } from './store/authStore'

// Pages
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import NewDebate from './pages/NewDebate'
import DebateArena from './pages/DebateArena'
import Verdict from './pages/Verdict'
import History from './pages/History'
import Share from './pages/Share'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'

// Components
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'

function App() {
  const { isAuthenticated } = useAuthStore()

  return (
    <AnimatePresence mode="wait">
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={
          isAuthenticated ? <Navigate to="/debate/new" /> : <Login />
        } />
        <Route path="/register" element={
          isAuthenticated ? <Navigate to="/settings" /> : <Register />
        } />
        <Route path="/share/:token" element={<Share />} />

        {/* Protected routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/debate/new" element={<NewDebate />} />
            <Route path="/debate/:id" element={<DebateArena />} />
            <Route path="/debate/:id/verdict" element={<Verdict />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AnimatePresence>
  )
}

export default App
