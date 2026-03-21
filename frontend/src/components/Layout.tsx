import { Outlet, Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Brain, History, Settings, Plus, LogOut } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

export default function Layout() {
  const location = useLocation()
  const { logout, user } = useAuthStore()

  const isActive = (path: string) => location.pathname.startsWith(path)

  return (
    <div className="min-h-screen bg-bg-dark">
      {/* Header */}
      <header className="border-b border-gray-800 bg-bg-dark/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/debate/new" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <span className="font-display font-bold text-xl">JudgeMind</span>
            </Link>

            {/* Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              <NavLink to="/debate/new" active={isActive('/debate/new')}>
                <Plus className="w-4 h-4" />
                <span>New Debate</span>
              </NavLink>
              <NavLink to="/history" active={isActive('/history')}>
                <History className="w-4 h-4" />
                <span>History</span>
              </NavLink>
              <NavLink to="/settings" active={isActive('/settings')}>
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </NavLink>
            </nav>

            {/* User */}
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-400 hidden sm:block">
                {user?.email}
              </span>
              <button
                onClick={logout}
                className="p-2 text-gray-400 hover:text-white transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface-dark border-t border-gray-800 z-50">
        <div className="flex justify-around py-3">
          <MobileNavLink to="/debate/new" active={isActive('/debate/new')}>
            <Plus className="w-5 h-5" />
            <span className="text-xs">New</span>
          </MobileNavLink>
          <MobileNavLink to="/history" active={isActive('/history')}>
            <History className="w-5 h-5" />
            <span className="text-xs">History</span>
          </MobileNavLink>
          <MobileNavLink to="/settings" active={isActive('/settings')}>
            <Settings className="w-5 h-5" />
            <span className="text-xs">Settings</span>
          </MobileNavLink>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  )
}

function NavLink({ to, active, children }: { to: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-accent/10 text-accent'
          : 'text-gray-400 hover:text-white hover:bg-surface-dark'
      }`}
    >
      {children}
    </Link>
  )
}

function MobileNavLink({ to, active, children }: { to: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className={`flex flex-col items-center gap-1 px-4 py-2 transition-colors ${
        active ? 'text-accent' : 'text-gray-400'
      }`}
    >
      {children}
    </Link>
  )
}
