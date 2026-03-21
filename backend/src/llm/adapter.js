/**
 * Multi-LLM Provider Adapter
 * Unified interface for Claude, OpenAI/ChatGPT, Gemini, Mistral, and custom OpenAI-compatible APIs
 */

const { Readable } = require('stream');

// Provider base URLs
const PROVIDER_URLS = {
  claude: 'https://api.anthropic.com/v1',
  openai: 'https://api.openai.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  mistral: 'https://api.mistral.ai/v1'
};

/**
 * Main LLM call adapter - routes to correct provider implementation
 * @param {Object} params
 * @param {string} params.provider - 'claude' | 'openai' | 'gemini' | 'mistral' | 'custom'
 * @param {string} params.model - Model identifier
 * @param {string} params.apiKey - API key for the provider
 * @param {string} [params.baseUrl] - Custom base URL for 'custom' provider
 * @param {string} params.systemPrompt - System prompt
 * @param {Array} params.messages - Message history [{role, content}]
 * @param {boolean} [params.stream=false] - Whether to stream response
 * @param {number} [params.maxTokens=150] - Max tokens to generate
 * @returns {Promise<string|Readable>} - Response text or stream
 */
async function llmCall({
  provider,
  model,
  apiKey,
  baseUrl,
  systemPrompt,
  messages,
  stream = false,
  maxTokens = 150
}) {
  if (!apiKey) {
    throw new Error(`API key required for provider: ${provider}`);
  }

  if (!model) {
    throw new Error(`Model required for provider: ${provider}`);
  }

  switch (provider) {
    case 'claude':
      return callClaude({ model, apiKey, systemPrompt, messages, stream, maxTokens });
    case 'openai':
      return callOpenAICompat({
        model,
        apiKey,
        baseUrl: PROVIDER_URLS.openai,
        systemPrompt,
        messages,
        stream,
        maxTokens
      });
    case 'gemini':
      return callGemini({ model, apiKey, systemPrompt, messages, stream, maxTokens });
    case 'mistral':
      return callOpenAICompat({
        model,
        apiKey,
        baseUrl: PROVIDER_URLS.mistral,
        systemPrompt,
        messages,
        stream,
        maxTokens
      });
    case 'custom':
      if (!baseUrl) {
        throw new Error('baseUrl required for custom provider');
      }
      return callOpenAICompat({
        model,
        apiKey,
        baseUrl,
        systemPrompt,
        messages,
        stream,
        maxTokens
      });
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

/**
 * Call Anthropic Claude API
 */
async function callClaude({ model, apiKey, systemPrompt, messages, stream, maxTokens }) {
  const url = 'https://api.anthropic.com/v1/messages';
  
  // Convert messages to Claude format
  const claudeMessages = messages.map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.content
  }));

  const body = {
    model,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: claudeMessages,
    stream
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Claude API error: ${response.status} - ${error}`);
  }

  if (stream) {
    return parseClaudeStream(response.body);
  }

  const data = await response.json();
  return data.content?.[0]?.text || data.content || '';
}

/**
 * Parse Claude SSE stream into token stream
 */
function parseClaudeStream(responseBody) {
  const stream = new Readable({
    read() {}
  });

  const reader = responseBody.getReader();
  const decoder = new TextDecoder();

  (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
                stream.push(parsed.delta.text);
              }
            } catch (e) {
              // Ignore parse errors for non-JSON lines
            }
          }
        }
      }
    } catch (error) {
      stream.destroy(error);
    } finally {
      stream.push(null);
    }
  })();

  return stream;
}

/**
 * Call OpenAI-compatible API (works for OpenAI, Mistral, and custom providers)
 */
async function callOpenAICompat({ model, apiKey, baseUrl, systemPrompt, messages, stream, maxTokens }) {
  const url = `${baseUrl}/chat/completions`;

  const formattedMessages = [
    { role: 'system', content: systemPrompt },
    ...messages.map(m => ({
      role: m.role,
      content: m.content
    }))
  ];

  const body = {
    model,
    messages: formattedMessages,
    max_tokens: maxTokens,
    stream
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI-compatible API error: ${response.status} - ${error}`);
  }

  if (stream) {
    return parseOpenAIStream(response.body);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Parse OpenAI SSE stream into token stream
 */
function parseOpenAIStream(responseBody) {
  const stream = new Readable({
    read() {}
  });

  const reader = responseBody.getReader();
  const decoder = new TextDecoder();

  (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                stream.push(content);
              }
            } catch (e) {
              // Ignore parse errors for non-JSON lines
            }
          }
        }
      }
    } catch (error) {
      stream.destroy(error);
    } finally {
      stream.push(null);
    }
  })();

  return stream;
}

/**
 * Call Google Gemini API
 */
async function callGemini({ model, apiKey, systemPrompt, messages, stream, maxTokens }) {
  // Format messages for Gemini
  const geminiMessages = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));

  // Add system prompt as first user message if present
  const contents = systemPrompt 
    ? [{ role: 'user', parts: [{ text: `System: ${systemPrompt}` }] }, ...geminiMessages]
    : geminiMessages;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const body = {
    contents,
    generationConfig: {
      maxOutputTokens: maxTokens
    }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Gemini API error: ${response.status} - ${error}`);
  }

  if (stream) {
    // Gemini streaming uses a different endpoint
    return callGeminiStream({ model, apiKey, systemPrompt, messages, maxTokens });
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
 * Call Gemini streaming endpoint
 */
async function callGeminiStream({ model, apiKey, systemPrompt, messages, maxTokens }) {
  const geminiMessages = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));

  const contents = systemPrompt 
    ? [{ role: 'user', parts: [{ text: `System: ${systemPrompt}` }] }, ...geminiMessages]
    : geminiMessages;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

  const body = {
    contents,
    generationConfig: {
      maxOutputTokens: maxTokens
    }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Gemini streaming API error: ${response.status} - ${error}`);
  }

  const stream = new Readable({
    read() {}
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            try {
              const parsed = JSON.parse(data);
              const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                stream.push(text);
              }
            } catch (e) {
              // Ignore parse errors
            }
          }
        }
      }
    } catch (error) {
      stream.destroy(error);
    } finally {
      stream.push(null);
    }
  })();

  return stream;
}

/**
 * Get list of supported providers
 */
function getSupportedProviders() {
  return [
    { id: 'claude', name: 'Anthropic Claude', models: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-3-5-sonnet-20241022'] },
    { id: 'openai', name: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'o1-mini', 'o1-preview'] },
    { id: 'gemini', name: 'Google Gemini', models: ['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash'] },
    { id: 'mistral', name: 'Mistral AI', models: ['mistral-large-latest', 'mixtral-8x7b', 'mistral-medium'] },
    { id: 'custom', name: 'Custom (OpenAI-compatible)', models: [] }
  ];
}

/**
 * Validate an API key by making a test call
 */
async function validateApiKey(provider, apiKey, model, baseUrl) {
  try {
    const testPrompt = 'Say "OK" and nothing else.';
    const response = await llmCall({
      provider,
      model: model || getDefaultModel(provider),
      apiKey,
      baseUrl,
      systemPrompt: 'You are a test validator.',
      messages: [{ role: 'user', content: testPrompt }],
      stream: false,
      maxTokens: 10
    });
    return { valid: true, response: response.trim() };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

/**
 * Get default model for a provider
 */
function getDefaultModel(provider) {
  const defaults = {
    claude: 'claude-sonnet-4-20250514',
    openai: 'gpt-4o',
    gemini: 'gemini-2.0-flash',
    mistral: 'mistral-large-latest'
  };
  return defaults[provider];
}

module.exports = {
  llmCall,
  getSupportedProviders,
  validateApiKey,
  getDefaultModel,
  PROVIDER_URLS
};
