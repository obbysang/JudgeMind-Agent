/**
 * Agent Orchestrator Test
 * Tests the 4-round debate flow
 * Run with: node src/agents/test-orchestrator.js
 */

const { DebateOrchestrator } = require('./orchestrator');

// Mock Redis for testing
class MockRedis {
  constructor() {
    this.data = new Map();
  }

  async get(key) {
    return this.data.get(key) || null;
  }

  async set(key, value, options) {
    this.data.set(key, value);
  }
}

// Mock encryption for testing
class MockEncryption {
  async decrypt(keyEnc, iv) {
    // In test mode, assume keys are stored plaintext
    return keyEnc;
  }
}

// Test proposal
const TEST_PROPOSAL = `
We propose building "EcoTrack" - a mobile app that uses AI to scan product barcodes
and instantly show the environmental impact, carbon footprint, and ethical sourcing
information. Users can set sustainability goals, track their progress, and share
achievements with friends. Revenue comes from affiliate links to eco-friendly
alternatives and premium features for businesses wanting to showcase their products.
`;

async function runTest() {
  console.log('=== JudgeMind Agent Orchestrator Test ===\n');

  // Check for API keys
  const anthropicKey = process.env.TEST_ANTHROPIC_KEY;
  const openaiKey = process.env.TEST_OPENAI_KEY;

  if (!anthropicKey && !openaiKey) {
    console.log('⚠ No API keys configured. Set TEST_ANTHROPIC_KEY or TEST_OPENAI_KEY to run tests.');
    console.log('Creating a .env file in the backend directory with these keys.');
    process.exit(0);
  }

  const redis = new MockRedis();
  const encryption = new MockEncryption();
  const orchestrator = new DebateOrchestrator({ redis, encryption });

  // Configure agents
  const agentConfigs = {
    investor: {
      provider: openaiKey ? 'openai' : 'claude',
      model: openaiKey ? 'gpt-4o-mini' : 'claude-sonnet-4-20250514',
      keyEnc: openaiKey || anthropicKey,
      iv: 'test-iv'
    },
    engineer: {
      provider: openaiKey ? 'openai' : 'claude',
      model: openaiKey ? 'gpt-4o-mini' : 'claude-sonnet-4-20250514',
      keyEnc: openaiKey || anthropicKey,
      iv: 'test-iv'
    },
    ethicist: {
      provider: openaiKey ? 'openai' : 'claude',
      model: openaiKey ? 'gpt-4o-mini' : 'claude-sonnet-4-20250514',
      keyEnc: openaiKey || anthropicKey,
      iv: 'test-iv'
    },
    enduser: {
      provider: openaiKey ? 'openai' : 'claude',
      model: openaiKey ? 'gpt-4o-mini' : 'claude-sonnet-4-20250514',
      keyEnc: openaiKey || anthropicKey,
      iv: 'test-iv'
    },
    skeptic: {
      provider: openaiKey ? 'openai' : 'claude',
      model: openaiKey ? 'gpt-4o-mini' : 'claude-sonnet-4-20250514',
      keyEnc: openaiKey || anthropicKey,
      iv: 'test-iv'
    },
    synthesizer: {
      provider: openaiKey ? 'openai' : 'claude',
      model: openaiKey ? 'gpt-4o' : 'claude-sonnet-4-20250514',
      keyEnc: openaiKey || anthropicKey,
      iv: 'test-iv'
    }
  };

  console.log('Test Proposal:');
  console.log(TEST_PROPOSAL);
  console.log('\nAgent Configuration:');
  Object.entries(agentConfigs).forEach(([agent, config]) => {
    console.log(`  ${agent}: ${config.provider} / ${config.model}`);
  });
  console.log('');

  try {
    // Initialize debate
    console.log('Initializing debate...');
    const debateId = await orchestrator.initializeDebate({
      userId: 'test-user',
      proposal: TEST_PROPOSAL,
      agentConfigs
    });
    console.log(`✓ Debate initialized: ${debateId}\n`);

    // Event tracking
    const events = [];
    const sendEvent = (event, data) => {
      events.push({ event, data, time: Date.now() });
      
      // Print key events
      if (event === 'round_start') {
        console.log(`\n=== ROUND ${data.round}: ${data.name} ===`);
      } else if (event === 'agent_start') {
        const agentName = data.agent.charAt(0).toUpperCase() + data.agent.slice(1);
        process.stdout.write(`${agentName}: `);
      } else if (event === 'agent_token') {
        process.stdout.write(data.token);
      } else if (event === 'agent_done') {
        console.log('\n[Done]\n');
      } else if (event === 'round_done') {
        console.log(`[Round ${data.round} complete]\n`);
      } else if (event === 'verdict_ready') {
        console.log('\n=== VERDICT ===');
        console.log(JSON.stringify(data.verdict, null, 2));
      } else if (event === 'done') {
        console.log('\n[Debate complete]');
      } else if (event === 'error') {
        console.log('\n[Error:', data.message, ']');
      }
    };

    // Run debate
    console.log('Starting debate...\n');
    const startTime = Date.now();
    
    await orchestrator.runDebate(debateId, sendEvent);
    
    const duration = Date.now() - startTime;

    // Summary
    console.log('\n=== Test Summary ===');
    console.log(`Duration: ${(duration / 1000).toFixed(1)}s`);
    console.log(`Total events: ${events.length}`);
    
    const roundStarts = events.filter(e => e.event === 'round_start');
    const agentStarts = events.filter(e => e.event === 'agent_start');
    const agentTokens = events.filter(e => e.event === 'agent_token');
    const verdictReady = events.find(e => e.event === 'verdict_ready');

    console.log(`Rounds completed: ${roundStarts.length}/4`);
    console.log(`Agent responses: ${agentStarts.length}/6`);
    console.log(`Tokens streamed: ${agentTokens.length}`);
    console.log(`Verdict generated: ${verdictReady ? 'Yes' : 'No'}`);

    if (verdictReady) {
      const v = verdictReady.data.verdict;
      console.log(`\nOverall Score: ${v.overall_score}/10`);
      console.log(`Recommendation: ${v.recommendation}`);
      console.log(`Consensus: ${v.consensus_summary.substring(0, 100)}...`);
    }

    console.log('\n✓ Orchestrator test completed successfully');
    process.exit(0);

  } catch (error) {
    console.error('\n✗ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

runTest().catch(error => {
  console.error('Test suite failed:', error);
  process.exit(1);
});
