/**
 * Agent Factory
 * Creates agent instances with configured LLM providers
 */

const { v4: uuidv4 } = require('uuid');
const { getAgentPersona } = require('./personas');
const { llmCall } = require('../llm/adapter');

class Agent {
  constructor({
    id,
    persona,
    provider,
    model,
    apiKey,
    baseUrl,
    maxTokens = 150
  }) {
    this.id = id || uuidv4();
    this.persona = persona;
    this.provider = provider;
    this.model = model;
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.maxTokens = maxTokens;
  }

  /**
   * Generate a response from this agent
   * @param {Object} params
   * @param {string} params.proposal - The proposal being debated
   * @param {number} params.round - Current round number
   * @param {Array} params.transcript - Previous debate turns
   * @param {boolean} params.stream - Whether to stream response
   * @returns {Promise<string|Stream>} - Response text or stream
   */
  async generateResponse({ proposal, round, transcript, stream = false }) {
    const persona = getAgentPersona(this.persona);
    
    // Build the system prompt with context
    const systemPrompt = this.buildSystemPrompt(persona, proposal, round, transcript);
    
    // Build message history from transcript
    const messages = this.buildMessages(transcript);

    // Call the LLM
    return llmCall({
      provider: this.provider,
      model: this.model,
      apiKey: this.apiKey,
      baseUrl: this.baseUrl,
      systemPrompt,
      messages,
      stream,
      maxTokens: this.maxTokens
    });
  }

  /**
   * Build the system prompt with debate context
   */
  buildSystemPrompt(persona, proposal, round, transcript) {
    let context = `${persona.systemPrompt}\n\n`;
    context += `THE PROPOSAL BEING DEBATED:\n${proposal}\n\n`;
    context += `CURRENT ROUND: ${round} of 3\n\n`;

    if (transcript && transcript.length > 0) {
      context += `PREVIOUS DEBATE TRANSCRIPT:\n`;
      transcript.forEach(turn => {
        const agentName = getAgentPersona(turn.agent)?.name || turn.agent;
        context += `${agentName}: ${turn.content}\n\n`;
      });
    }

    if (round === 2) {
      context += `\nYOUR TASK FOR ROUND 2: Review the Round 1 transcript above. Identify the WEAKEST argument from another agent. Challenge that agent's position directly. Be specific about why their argument is flawed.\n`;
    } else if (round === 3) {
      context += `\nYOUR TASK FOR ROUND 3: Respond to any challenges directed at you. Defend your position, acknowledge valid criticism if appropriate, or strengthen your argument.\n`;
    }

    return context;
  }

  /**
   * Build message array from transcript
   */
  buildMessages(transcript) {
    if (!transcript || transcript.length === 0) {
      return [];
    }

    // Group transcript by round for better context
    const messages = [];
    
    transcript.forEach(turn => {
      const agentName = getAgentPersona(turn.agent)?.name || turn.agent;
      messages.push({
        role: 'user',
        content: `${agentName}: ${turn.content}`
      });
    });

    return messages;
  }

  /**
   * Get agent info for display
   */
  getInfo() {
    const persona = getAgentPersona(this.persona);
    return {
      id: this.id,
      persona: this.persona,
      name: persona.name,
      role: persona.role,
      lens: persona.lens,
      color: persona.color,
      avatar: persona.avatar,
      provider: this.provider,
      model: this.model
    };
  }
}

class SynthesizerAgent extends Agent {
  constructor({ provider, model, apiKey, baseUrl }) {
    super({
      persona: 'synthesizer',
      provider,
      model,
      apiKey,
      baseUrl,
      maxTokens: 1000 // Synthesizer needs more tokens for JSON output
    });
  }

  /**
   * Generate the final verdict
   * @param {Object} params
   * @param {string} params.proposal - The original proposal
   * @param {Array} params.transcript - Full debate transcript (all 3 rounds)
   * @returns {Promise<Object>} - Parsed verdict JSON
   */
  async generateVerdict({ proposal, transcript }) {
    const persona = getAgentPersona('synthesizer');
    
    const systemPrompt = this.buildSynthesizerPrompt(persona, proposal, transcript);

    const response = await llmCall({
      provider: this.provider,
      model: this.model,
      apiKey: this.apiKey,
      baseUrl: this.baseUrl,
      systemPrompt,
      messages: [],
      stream: false,
      maxTokens: this.maxTokens
    });

    // Parse and validate the JSON response
    return this.parseVerdict(response);
  }

  buildSynthesizerPrompt(persona, proposal, transcript) {
    let context = `${persona.systemPrompt}\n\n`;
    context += `THE PROPOSAL:\n${proposal}\n\n`;
    context += `FULL DEBATE TRANSCRIPT (3 ROUNDS):\n\n`;

    // Organize transcript by round
    const rounds = {};
    transcript.forEach(turn => {
      if (!rounds[turn.round]) rounds[turn.round] = [];
      rounds[turn.round].push(turn);
    });

    Object.keys(rounds).sort().forEach(roundNum => {
      context += `=== ROUND ${roundNum} ===\n`;
      rounds[roundNum].forEach(turn => {
        const agentName = getAgentPersona(turn.agent)?.name || turn.agent;
        context += `${agentName}: ${turn.content}\n\n`;
      });
    });

    context += `\nBased on this complete debate, provide your structured JSON verdict. Remember to output ONLY valid JSON, no other text.`;

    return context;
  }

  parseVerdict(response) {
    try {
      // Try to extract JSON if wrapped in markdown code blocks
      let jsonStr = response.trim();
      
      if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.slice(7);
        if (jsonStr.endsWith('```')) {
          jsonStr = jsonStr.slice(0, -3);
        }
      } else if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.slice(3);
        if (jsonStr.endsWith('```')) {
          jsonStr = jsonStr.slice(0, -3);
        }
      }

      jsonStr = jsonStr.trim();
      const verdict = JSON.parse(jsonStr);

      // Validate required fields
      const required = ['overall_score', 'recommendation', 'consensus_summary', 'dimensions', 'strongest_argument', 'fatal_flaw', 'agent_verdicts'];
      for (const field of required) {
        if (!(field in verdict)) {
          throw new Error(`Missing required field: ${field}`);
        }
      }

      // Validate recommendation value
      const validRecommendations = ['BUILD', 'REFINE', 'ABANDON'];
      if (!validRecommendations.includes(verdict.recommendation)) {
        throw new Error(`Invalid recommendation: ${verdict.recommendation}`);
      }

      // Validate dimension scores
      const requiredDimensions = ['innovation', 'feasibility', 'impact', 'risk', 'clarity'];
      for (const dim of requiredDimensions) {
        if (!(dim in verdict.dimensions)) {
          throw new Error(`Missing dimension: ${dim}`);
        }
      }

      // Validate agent verdicts
      const requiredAgents = ['investor', 'engineer', 'ethicist', 'enduser', 'skeptic'];
      for (const agent of requiredAgents) {
        if (!(agent in verdict.agent_verdicts)) {
          throw new Error(`Missing agent verdict: ${agent}`);
        }
      }

      return verdict;
    } catch (error) {
      throw new Error(`Failed to parse verdict: ${error.message}. Raw response: ${response.substring(0, 500)}`);
    }
  }
}

module.exports = {
  Agent,
  SynthesizerAgent
};
