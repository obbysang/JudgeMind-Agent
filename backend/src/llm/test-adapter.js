/**
 * LLM Adapter Test Suite
 * Tests all 4 providers: Claude, OpenAI, Gemini, Mistral
 * Run with: node src/llm/test-adapter.js
 */

const { llmCall, getSupportedProviders, validateApiKey } = require('./adapter');

// Load environment variables
require('dotenv').config();

const TEST_PROMPT = 'Explain what makes a good software architecture in exactly 2 sentences.';

async function runTests() {
  console.log('=== JudgeMind LLM Adapter Test Suite ===\n');

  // Show supported providers
  console.log('Supported Providers:');
  const providers = getSupportedProviders();
  providers.forEach(p => {
    console.log(`  - ${p.name} (${p.id}): ${p.models.join(', ')}`);
  });
  console.log('');

  const results = {
    claude: { tested: false, success: false, error: null },
    openai: { tested: false, success: false, error: null },
    gemini: { tested: false, success: false, error: null },
    mistral: { tested: false, success: false, error: null }
  };

  // Test 1: Claude
  console.log('--- Test 1: Claude ---');
  if (process.env.TEST_ANTHROPIC_KEY) {
    try {
      console.log('Making test call to Claude...');
      const response = await llmCall({
        provider: 'claude',
        model: 'claude-sonnet-4-20250514',
        apiKey: process.env.TEST_ANTHROPIC_KEY,
        systemPrompt: 'You are a software architect. Be concise.',
        messages: [{ role: 'user', content: TEST_PROMPT }],
        stream: false,
        maxTokens: 100
      });
      console.log('✓ Claude response:', response.substring(0, 100) + '...\n');
      results.claude = { tested: true, success: true, error: null };
    } catch (error) {
      console.log('✗ Claude error:', error.message, '\n');
      results.claude = { tested: true, success: false, error: error.message };
    }
  } else {
    console.log('⚠ Skipped: TEST_ANTHROPIC_KEY not set\n');
  }

  // Test 2: OpenAI/ChatGPT
  console.log('--- Test 2: OpenAI/ChatGPT ---');
  if (process.env.TEST_OPENAI_KEY) {
    try {
      console.log('Making test call to OpenAI...');
      const response = await llmCall({
        provider: 'openai',
        model: 'gpt-4o-mini',
        apiKey: process.env.TEST_OPENAI_KEY,
        systemPrompt: 'You are a software architect. Be concise.',
        messages: [{ role: 'user', content: TEST_PROMPT }],
        stream: false,
        maxTokens: 100
      });
      console.log('✓ OpenAI response:', response.substring(0, 100) + '...\n');
      results.openai = { tested: true, success: true, error: null };
    } catch (error) {
      console.log('✗ OpenAI error:', error.message, '\n');
      results.openai = { tested: true, success: false, error: error.message };
    }
  } else {
    console.log('⚠ Skipped: TEST_OPENAI_KEY not set\n');
  }

  // Test 3: Gemini
  console.log('--- Test 3: Google Gemini ---');
  if (process.env.TEST_GEMINI_KEY) {
    try {
      console.log('Making test call to Gemini...');
      const response = await llmCall({
        provider: 'gemini',
        model: 'gemini-2.0-flash',
        apiKey: process.env.TEST_GEMINI_KEY,
        systemPrompt: 'You are a software architect. Be concise.',
        messages: [{ role: 'user', content: TEST_PROMPT }],
        stream: false,
        maxTokens: 100
      });
      console.log('✓ Gemini response:', response.substring(0, 100) + '...\n');
      results.gemini = { tested: true, success: true, error: null };
    } catch (error) {
      console.log('✗ Gemini error:', error.message, '\n');
      results.gemini = { tested: true, success: false, error: error.message };
    }
  } else {
    console.log('⚠ Skipped: TEST_GEMINI_KEY not set\n');
  }

  // Test 4: Mistral
  console.log('--- Test 4: Mistral AI ---');
  if (process.env.TEST_MISTRAL_KEY) {
    try {
      console.log('Making test call to Mistral...');
      const response = await llmCall({
        provider: 'mistral',
        model: 'mistral-large-latest',
        apiKey: process.env.TEST_MISTRAL_KEY,
        systemPrompt: 'You are a software architect. Be concise.',
        messages: [{ role: 'user', content: TEST_PROMPT }],
        stream: false,
        maxTokens: 100
      });
      console.log('✓ Mistral response:', response.substring(0, 100) + '...\n');
      results.mistral = { tested: true, success: true, error: null };
    } catch (error) {
      console.log('✗ Mistral error:', error.message, '\n');
      results.mistral = { tested: true, success: false, error: error.message };
    }
  } else {
    console.log('⚠ Skipped: TEST_MISTRAL_KEY not set\n');
  }

  // Test 5: Custom provider (OpenAI-compatible)
  console.log('--- Test 5: Custom Provider (OpenAI-compatible) ---');
  if (process.env.TEST_CUSTOM_KEY && process.env.TEST_CUSTOM_URL) {
    try {
      console.log('Making test call to custom provider...');
      const response = await llmCall({
        provider: 'custom',
        model: process.env.TEST_CUSTOM_MODEL || 'gpt-3.5-turbo',
        apiKey: process.env.TEST_CUSTOM_KEY,
        baseUrl: process.env.TEST_CUSTOM_URL,
        systemPrompt: 'You are a software architect. Be concise.',
        messages: [{ role: 'user', content: TEST_PROMPT }],
        stream: false,
        maxTokens: 100
      });
      console.log('✓ Custom provider response:', response.substring(0, 100) + '...\n');
      results.custom = { tested: true, success: true, error: null };
    } catch (error) {
      console.log('✗ Custom provider error:', error.message, '\n');
      results.custom = { tested: true, success: false, error: error.message };
    }
  } else {
    console.log('⚠ Skipped: TEST_CUSTOM_KEY or TEST_CUSTOM_URL not set\n');
  }

  // Test 6: API Key Validation
  console.log('--- Test 6: API Key Validation ---');
  if (process.env.TEST_OPENAI_KEY) {
    try {
      console.log('Testing API key validation...');
      const validation = await validateApiKey('openai', process.env.TEST_OPENAI_KEY, 'gpt-4o-mini');
      if (validation.valid) {
        console.log('✓ API key validation passed:', validation.response, '\n');
      } else {
        console.log('✗ API key validation failed:', validation.error, '\n');
      }
    } catch (error) {
      console.log('✗ Validation error:', error.message, '\n');
    }
  } else {
    console.log('⚠ Skipped: TEST_OPENAI_KEY not set\n');
  }

  // Summary
  console.log('=== Test Summary ===');
  const tested = Object.values(results).filter(r => r.tested);
  const passed = tested.filter(r => r.success);
  console.log(`Providers tested: ${tested.length}/4`);
  console.log(`Tests passed: ${passed.length}/${tested.length}`);

  if (tested.length === 0) {
    console.log('\n⚠ No API keys configured. Set the following environment variables:');
    console.log('  - TEST_ANTHROPIC_KEY');
    console.log('  - TEST_OPENAI_KEY');
    console.log('  - TEST_GEMINI_KEY');
    console.log('  - TEST_MISTRAL_KEY');
    console.log('\nCreate a .env file in the backend directory with these keys to run tests.');
  }

  // Return exit code based on results
  const allPassed = tested.length > 0 && tested.every(r => r.success);
  process.exit(allPassed ? 0 : 1);
}

runTests().catch(error => {
  console.error('Test suite failed:', error);
  process.exit(1);
});
