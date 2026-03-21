import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Brain, MessageSquare, Zap, BarChart3, ArrowRight, Github } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

export default function Landing() {
  const { isAuthenticated } = useAuthStore()

  return (
    <div className="min-h-screen bg-bg-dark">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-accent/5 to-transparent" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-32 relative">
          {/* Navigation */}
          <nav className="flex items-center justify-between mb-20">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <span className="font-display font-bold text-xl">JudgeMind</span>
            </div>
            <div className="flex items-center gap-4">
              {isAuthenticated ? (
                <Link to="/debate/new" className="btn-primary text-sm">
                  Start Debating
                </Link>
              ) : (
                <>
                  <Link to="/login" className="text-gray-400 hover:text-white transition-colors">
                    Sign in
                  </Link>
                  <Link to="/register" className="btn-primary text-sm">
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </nav>

          {/* Hero Content */}
          <div className="text-center max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
                Six minds.
                <br />
                <span className="text-accent">One truth.</span>
              </h1>
              <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto">
                Submit any proposal and watch six AI agents debate it from every angle. 
                Get an honest, structured verdict you can trust.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  to={isAuthenticated ? '/debate/new' : '/register'}
                  className="btn-primary flex items-center gap-2 text-lg"
                >
                  Start a Debate
                  <ArrowRight className="w-5 h-5" />
                </Link>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary flex items-center gap-2"
                >
                  <Github className="w-5 h-5" />
                  View on GitHub
                </a>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl font-bold mb-4">
              How JudgeMind Works
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              A structured debate process that ensures every angle is considered
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={MessageSquare}
              title="Live Debate"
              description="Watch AI agents argue in real-time. Each brings a unique perspective to challenge your proposal."
            />
            <FeatureCard
              icon={Zap}
              title="Multi-LLM"
              description="Use any LLM provider—Claude, GPT-4, Gemini, Mistral, or your own. No vendor lock-in."
            />
            <FeatureCard
              icon={BarChart3}
              title="Structured Verdict"
              description="Get quantified scores across 5 dimensions with a clear BUILD, REFINE, or ABANDON recommendation."
            />
          </div>
        </div>
      </section>

      {/* Agents */}
      <section className="py-24 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl font-bold mb-4">
              Meet Your Panel
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              Six specialized agents, each with a distinct value lens
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <AgentCard
              name="The Investor"
              role="Financial Analyst"
              color="#22C55E"
              question="Will this make money and grow?"
            />
            <AgentCard
              name="The Engineer"
              role="Technical Lead"
              color="#3B82F6"
              question="Can this actually be built?"
            />
            <AgentCard
              name="The Ethicist"
              role="Ethics Advisor"
              color="#A855F7"
              question="Should this exist?"
            />
            <AgentCard
              name="The End User"
              role="UX Researcher"
              color="#F97316"
              question="Will real people love this?"
            />
            <AgentCard
              name="The Skeptic"
              role="Devil's Advocate"
              color="#EF4444"
              question="What will most likely fail?"
            />
            <AgentCard
              name="The Synthesizer"
              role="Meta-Reasoner"
              color="#FF4D00"
              question="What is the honest truth?"
            />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 border-t border-gray-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-display text-4xl font-bold mb-6">
            Ready to put your ideas to the test?
          </h2>
          <p className="text-gray-400 text-lg mb-8">
            Join thousands of founders, product managers, and decision-makers 
            who use JudgeMind to validate their proposals.
          </p>
          <Link
            to={isAuthenticated ? '/debate/new' : '/register'}
            className="btn-primary text-lg inline-flex items-center gap-2"
          >
            Start Your First Debate
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-accent rounded flex items-center justify-center">
                <Brain className="w-4 h-4 text-white" />
              </div>
              <span className="font-display font-semibold">JudgeMind</span>
            </div>
            <p className="text-gray-500 text-sm">
              Open source. Multi-LLM. Production-ready.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <div className="card card-hover">
      <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center mb-4">
        <Icon className="w-6 h-6 text-accent" />
      </div>
      <h3 className="font-display font-semibold text-xl mb-2">{title}</h3>
      <p className="text-gray-400">{description}</p>
    </div>
  )
}

function AgentCard({ name, role, color, question }: { name: string; role: string; color: string; question: string }) {
  return (
    <div className="card card-hover">
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center mb-3"
        style={{ backgroundColor: `${color}20` }}
      >
        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: color }} />
      </div>
      <h3 className="font-semibold mb-1" style={{ color }}>{name}</h3>
      <p className="text-sm text-gray-500 mb-2">{role}</p>
      <p className="text-sm text-gray-400 italic">"{question}"</p>
    </div>
  )
}
