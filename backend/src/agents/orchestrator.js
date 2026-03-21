/**
 * Debate Orchestrator
 * Manages the 4-round debate flow with streaming support
 */

const { v4: uuidv4 } = require('uuid');
const { Agent, SynthesizerAgent } = require('./factory');
const { DEBATE_AGENTS, getAgentPersona } = require('./personas');

class DebateOrchestrator {
  constructor({ redis, encryption }) {
    this.redis = redis;
    this.encryption = encryption;
  }

  /**
   * Initialize a new debate
   * @param {Object} params
   * @param {string} params.userId - User ID
   * @param {string} params.proposal - The proposal text
   * @param {Object} params.agentConfigs - Provider/model config for each agent
   * @returns {Promise<string>} - Debate ID
   */
  async initializeDebate({ userId, proposal, agentConfigs }) {
    const debateId = uuidv4();
    const config = {
      debateId,
      userId,
      proposal,
      agentConfigs,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    // Store in Redis
    await this.redis.set(
      `debate:${debateId}:config`,
      JSON.stringify(config),
      { EX: 7200 }
    );

    await this.redis.set(
      `debate:${debateId}:status`,
      'pending',
      { EX: 7200 }
    );

    await this.redis.set(
      `debate:${debateId}:transcript`,
      JSON.stringify([]),
      { EX: 7200 }
    );

    return debateId;
  }

  /**
   * Run the full debate with streaming
   * @param {string} debateId - Debate ID
   * @param {Function} sendEvent - SSE send function
   */
  async runDebate(debateId, sendEvent) {
    try {
      // Load debate config
      const configData = await this.redis.get(`debate:${debateId}:config`);
      if (!configData) {
        throw new Error('Debate not found');
      }

      const config = JSON.parse(configData);
      const { proposal, agentConfigs } = config;

      // Update status to running
      await this.redis.set(`debate:${debateId}:status`, 'running', { EX: 7200 });

      // Decrypt API keys and create agents
      const agents = await this.createAgents(agentConfigs);
      const synthesizer = await this.createSynthesizer(agentConfigs.synthesizer);

      const transcript = [];

      // === ROUND 1: Opening Positions (Parallel) ===
      await this.runRound1(debateId, proposal, agents, transcript, sendEvent);

      // === ROUND 2: Cross-Challenges (Sequential) ===
      await this.runRound2(debateId, proposal, agents, transcript, sendEvent);

      // === ROUND 3: Rebuttals (Sequential) ===
      await this.runRound3(debateId, proposal, agents, transcript, sendEvent);

      // === ROUND 4: Synthesis ===
      const verdict = await this.runSynthesis(debateId, proposal, synthesizer, transcript, sendEvent);

      // Save final debate to database
      await this.saveDebate(debateId, config, transcript, verdict);

      // Update status to done
      await this.redis.set(`debate:${debateId}:status`, 'done', { EX: 7200 });

      sendEvent('done', { debateId });

    } catch (error) {
      console.error('Debate error:', error);
      await this.redis.set(`debate:${debateId}:status`, 'error', { EX: 7200 });
      sendEvent('error', { message: error.message });
      throw error;
    }
  }

  /**
   * Round 1: All 5 agents in parallel
   */
  async runRound1(debateId, proposal, agents, transcript, sendEvent) {
    sendEvent('round_start', {
      round: 1,
      name: 'Opening Positions',
      agents: agents.map(a => a.getInfo())
    });

    // Create promises for all agents to respond in parallel
    const agentPromises = agents.map(async (agent) => {
      sendEvent('agent_start', {
        agent: agent.persona,
        round: 1
      });

      const stream = await agent.generateResponse({
        proposal,
        round: 1,
        transcript: [],
        stream: true
      });

      let fullText = '';

      // Stream tokens
      for await (const chunk of stream) {
        if (chunk) {
          fullText += chunk;
          sendEvent('agent_token', {
            agent: agent.persona,
            round: 1,
            token: chunk
          });
        }
      }

      // Add to transcript
      const turn = {
        id: uuidv4(),
        agent: agent.persona,
        round: 1,
        content: fullText.trim(),
        timestamp: new Date().toISOString()
      };
      transcript.push(turn);

      // Update Redis transcript
      await this.redis.set(
        `debate:${debateId}:transcript`,
        JSON.stringify(transcript),
        { EX: 7200 }
      );

      sendEvent('agent_done', {
        agent: agent.persona,
        round: 1,
        full_text: fullText.trim()
      });

      return turn;
    });

    // Wait for all agents to complete (they run in parallel)
    await Promise.all(agentPromises);

    sendEvent('round_done', { round: 1 });
  }

  /**
   * Round 2: Cross-challenges (Sequential for narrative tension)
   */
  async runRound2(debateId, proposal, agents, transcript, sendEvent) {
    sendEvent('round_start', {
      round: 2,
      name: 'Cross-Challenges',
      agents: agents.map(a => a.getInfo())
    });

    // Run sequentially to build tension
    for (const agent of agents) {
      sendEvent('agent_start', {
        agent: agent.persona,
        round: 2
      });

      const stream = await agent.generateResponse({
        proposal,
        round: 2,
        transcript: [...transcript], // Pass copy of current transcript
        stream: true
      });

      let fullText = '';

      for await (const chunk of stream) {
        if (chunk) {
          fullText += chunk;
          sendEvent('agent_token', {
            agent: agent.persona,
            round: 2,
            token: chunk
          });
        }
      }

      const turn = {
        id: uuidv4(),
        agent: agent.persona,
        round: 2,
        content: fullText.trim(),
        timestamp: new Date().toISOString()
      };
      transcript.push(turn);

      await this.redis.set(
        `debate:${debateId}:transcript`,
        JSON.stringify(transcript),
        { EX: 7200 }
      );

      sendEvent('agent_done', {
        agent: agent.persona,
        round: 2,
        full_text: fullText.trim()
      });
    }

    sendEvent('round_done', { round: 2 });
  }

  /**
   * Round 3: Rebuttals (Sequential)
   */
  async runRound3(debateId, proposal, agents, transcript, sendEvent) {
    sendEvent('round_start', {
      round: 3,
      name: 'Rebuttals',
      agents: agents.map(a => a.getInfo())
    });

    for (const agent of agents) {
      sendEvent('agent_start', {
        agent: agent.persona,
        round: 3
      });

      const stream = await agent.generateResponse({
        proposal,
        round: 3,
        transcript: [...transcript],
        stream: true
      });

      let fullText = '';

      for await (const chunk of stream) {
        if (chunk) {
          fullText += chunk;
          sendEvent('agent_token', {
            agent: agent.persona,
            round: 3,
            token: chunk
          });
        }
      }

      const turn = {
        id: uuidv4(),
        agent: agent.persona,
        round: 3,
        content: fullText.trim(),
        timestamp: new Date().toISOString()
      };
      transcript.push(turn);

      await this.redis.set(
        `debate:${debateId}:transcript`,
        JSON.stringify(transcript),
        { EX: 7200 }
      );

      sendEvent('agent_done', {
        agent: agent.persona,
        round: 3,
        full_text: fullText.trim()
      });
    }

    sendEvent('round_done', { round: 3 });
  }

  /**
   * Round 4: Synthesis
   */
  async runSynthesis(debateId, proposal, synthesizer, transcript, sendEvent) {
    sendEvent('round_start', {
      round: 4,
      name: 'Synthesis',
      agents: [{ name: 'The Synthesizer', persona: 'synthesizer' }]
    });

    sendEvent('agent_start', {
      agent: 'synthesizer',
      round: 4
    });

    const verdict = await synthesizer.generateVerdict({
      proposal,
      transcript: [...transcript]
    });

    sendEvent('agent_done', {
      agent: 'synthesizer',
      round: 4,
      full_text: 'Verdict generated'
    });

    sendEvent('verdict_ready', { verdict });
    sendEvent('round_done', { round: 4 });

    return verdict;
  }

  /**
   * Create agent instances with decrypted keys
   */
  async createAgents(agentConfigs) {
    const agents = [];

    for (const persona of DEBATE_AGENTS) {
      const config = agentConfigs[persona];
      if (!config) {
        throw new Error(`Missing config for agent: ${persona}`);
      }

      // Decrypt API key
      const apiKey = await this.encryption.decrypt(config.keyEnc, config.iv);

      agents.push(new Agent({
        persona,
        provider: config.provider,
        model: config.model,
        apiKey,
        baseUrl: config.baseUrl,
        maxTokens: 150
      }));
    }

    return agents;
  }

  /**
   * Create synthesizer agent
   */
  async createSynthesizer(config) {
    if (!config) {
      throw new Error('Missing synthesizer config');
    }

    const apiKey = await this.encryption.decrypt(config.keyEnc, config.iv);

    return new SynthesizerAgent({
      provider: config.provider,
      model: config.model,
      apiKey,
      baseUrl: config.baseUrl
    });
  }

  /**
   * Save completed debate to PostgreSQL
   */
  async saveDebate(debateId, config, transcript, verdict) {
    // This will be implemented when we set up the database
    // For now, store extended info in Redis
    const debateData = {
      id: debateId,
      userId: config.userId,
      proposal: config.proposal,
      agentConfig: config.agentConfigs,
      transcript,
      verdict,
      createdAt: config.createdAt,
      completedAt: new Date().toISOString()
    };

    await this.redis.set(
      `debate:${debateId}:complete`,
      JSON.stringify(debateData),
      { EX: 7200 }
    );

    return debateData;
  }

  /**
   * Get debate status
   */
  async getDebateStatus(debateId) {
    const status = await this.redis.get(`debate:${debateId}:status`);
    const transcript = await this.redis.get(`debate:${debateId}:transcript`);
    const complete = await this.redis.get(`debate:${debateId}:complete`);

    return {
      status: status || 'unknown',
      transcript: transcript ? JSON.parse(transcript) : [],
      complete: complete ? JSON.parse(complete) : null
    };
  }
}

module.exports = { DebateOrchestrator };
