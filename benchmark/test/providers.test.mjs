import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createProvider} from '../providers.mjs';

// Every test injects a transport. No environment credentials or real HTTP.
const env = {
  OPENAI_API_KEY: 'fake-openai', ANTHROPIC_API_KEY: 'fake-anthropic',
  GEMINI_API_KEY: 'fake-google', DEEPSEEK_API_KEY: 'fake-deepseek',
  OPENROUTER_API_KEY: 'fake-openrouter'
};
const prompt = {system: 'Select an action.', user: 'Choose id.'};
const answer = '{"id":0}';
const chat = {
  choices: [{message: {content: answer}}], model: 'served-version',
  usage: {prompt_tokens: 90, completion_tokens: 7, cost: 0.001}
};
function settings(vendor, route = 'native') {
  return {model: {vendor, native: 'native-code', openrouter: vendor + '/item', litellm: 'local-alias'},
    route, env, maxOutputTokens: 64, timeoutMs: 500, fetchImpl: async () => assert.fail('unexpected call')};
}
async function simulate(options, data, headers) {
  const requests = [];
  const call = createProvider({...options, fetchImpl: async (url, init) => {
    requests.push({url, ...init, body: JSON.parse(init.body)});
    return Response.json(data, {headers});
  }});
  assert.equal(requests.length, 0);
  const response = await call(prompt);
  assert.equal(requests.length, 1);
  const request = requests[0];
  assert.equal(request.method, 'POST');
  assert.equal(request.redirect, 'error');
  assert.ok(request.signal instanceof AbortSignal);
  assert.ok(!JSON.stringify(request.body).includes('fake-'));
  assert.ok(!request.url.includes('fake-'));
  assert.ok(!('temperature' in request.body));
  return {request, response};
}

test('native OpenAI and DeepSeek use their own reasoning fields, limits and keys', async () => {
  for (const vendor of ['openai', 'deepseek']) {
    const {request, response} = await simulate(settings(vendor), chat);
    assert.equal(request.url, vendor === 'openai' ? 'https://api.openai.com/v1/chat/completions'
      : 'https://api.deepseek.com/chat/completions');
    assert.equal(request.headers.Authorization, 'Bearer fake-' + vendor);
    const {body} = request;
    assert.equal(body.model, 'native-code');
    assert.equal(body.messages[0].content, prompt.system);
    assert.equal(body.messages[1].content, prompt.user);
    if (vendor === 'openai') {
      assert.equal(body.reasoning_effort, 'none');
      assert.equal(body.max_completion_tokens, 64);
    } else {
      assert.equal(body.thinking.type, 'disabled');
      assert.equal(body.max_tokens, 64);
    }
    assert.deepEqual(response, {text: answer, inputTokens: 90, outputTokens: 7, reportedUSD: null,
      resolvedModel: 'served-version', upstream: vendor});
  }
});

test('Claude uses Messages and sums billable input types once without returning thoughts', async () => {
  const data = {model: 'haiku', content: [{type: 'thinking', text: 'hidden'}, {type: 'text', text: answer}],
    usage: {input_tokens: 80, cache_read_input_tokens: 9, cache_creation_input_tokens: 1, output_tokens: 7}};
  const {request, response} = await simulate(settings('anthropic'), data);
  assert.equal(request.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(request.headers['x-api-key'], 'fake-anthropic');
  assert.equal(request.headers['anthropic-version'], '2023-06-01');
  assert.equal(request.body.system, prompt.system);
  assert.equal(request.body.max_tokens, 64);
  assert.equal(request.body.thinking.type, 'disabled');
  assert.deepEqual(request.body.messages, [{role: 'user', content: prompt.user}]);
  assert.deepEqual(response, {text: answer, inputTokens: 90, outputTokens: 7,
    reportedUSD: null, resolvedModel: 'haiku', upstream: 'anthropic'});
});

test('Gemini includes thought tokens exactly once and filters thought text', async () => {
  const data = {modelVersion: 'flash', candidates: [{content: {parts: [{thought: true, text: 'hidden'}, {text: answer}]}}],
    usageMetadata: {promptTokenCount: 90, candidatesTokenCount: 5, thoughtsTokenCount: 2, totalTokenCount: 97}};
  const {request, response} = await simulate(settings('google'), data);
  assert.equal(request.url, 'https://generativelanguage.googleapis.com/v1beta/models/native-code:generateContent');
  assert.equal(request.headers['x-goog-api-key'], 'fake-google');
  assert.equal(request.body.systemInstruction.parts[0].text, prompt.system);
  assert.equal(request.body.contents[0].parts[0].text, prompt.user);
  assert.equal(request.body.generationConfig.maxOutputTokens, 64);
  assert.deepEqual(response, {text: answer, inputTokens: 90, outputTokens: 7,
    reportedUSD: null, resolvedModel: 'flash', upstream: 'google'});
  delete data.usageMetadata.totalTokenCount;
  assert.equal((await simulate(settings('google'), data)).response.outputTokens, 7);
});

test('OpenRouter uses slugs, optional upstream labels and accounting from usage.cost', async () => {
  for (const vendor of ['openai', 'anthropic', 'google', 'deepseek']) {
    const {request, response} = await simulate(settings(vendor, 'openrouter'), {...chat, provider: 'server-A'});
    assert.equal(request.url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(request.headers.Authorization, 'Bearer fake-openrouter');
    assert.equal(request.body.model, vendor + '/item');
    assert.equal(request.body.max_tokens, 64);
    assert.deepEqual(request.body.reasoning, vendor === 'google' ? {effort: 'minimal'} : {enabled: false});
    assert.equal(response.reportedUSD, 0.001);
    assert.equal(response.upstream, 'server-A');
  }
});

test('LiteLLM uses local aliases, treats missing cost as unknown and preserves zero', async () => {
  for (const vendor of ['openai', 'anthropic', 'google', 'deepseek']) {
    const options = settings(vendor, 'litellm');
    const {request, response} = await simulate(options, chat, {'x-litellm-response-cost': '0.00032'});
    assert.equal(request.url, 'http://127.0.0.1:4000/v1/chat/completions');
    assert.ok(!('Authorization' in request.headers));
    assert.equal(request.body.model, 'local-alias');
    assert.equal(request.body.reasoning_effort, vendor === 'google' ? 'minimal' : 'none');
    assert.equal(response.reportedUSD, 0.00032);
    assert.equal((await simulate(options, chat)).response.reportedUSD, null);
    assert.equal((await simulate(options, chat, {'x-litellm-response-cost': '0'})).response.reportedUSD, 0);
  }
  const other = await simulate({...settings('google', 'litellm'), env: {
    LITELLM_BASE_URL: 'https://proxy.example/v1/', LITELLM_API_KEY: 'fake-proxy'}}, chat);
  assert.equal(other.request.url, 'https://proxy.example/v1/chat/completions');
  assert.equal(other.request.headers.Authorization, 'Bearer fake-proxy');
});

test('Refusals and malformed answers preserve usage; absent counters do not become zero', async () => {
  const options = settings('openai', 'openrouter');
  const refusal = await simulate(options, {...chat, choices: []});
  assert.equal(refusal.response.text, '');
  assert.equal(refusal.response.inputTokens, 90);
  assert.equal(refusal.response.reportedUSD, 0.001);
  const bad = await simulate(options, {choices: [{message: {content: 'not JSON'}}]});
  assert.deepEqual(bad.response, {text: 'not JSON', inputTokens: null, outputTokens: null, reportedUSD: null,
    resolvedModel: null, upstream: null});
});

test('Preflight rejects missing credentials and unsafe proxy destinations without a request', () => {
  for (const vendor of ['openai', 'anthropic', 'google', 'deepseek']) {
    assert.throws(() => createProvider({...settings(vendor), env: {}}), /Missing .*API_KEY/);
  }
  assert.throws(() => createProvider({...settings('openai', 'openrouter'), env: {}}), /OPENROUTER_API_KEY/);
  const proxy = settings('deepseek', 'litellm');
  assert.throws(() => createProvider({...proxy, env: {LITELLM_BASE_URL: 'https://proxy.example'}}), /LITELLM_API_KEY/);
  for (const url of ['http://proxy.example', 'https://key@proxy.example', 'https://proxy.example?v=1']) {
    assert.throws(() => createProvider({...proxy, env: {LITELLM_BASE_URL: url}}), /LITELLM_BASE_URL/);
  }
  assert.throws(() => createProvider(settings('openai', 'mock')), /Invalid route/);
});

test('HTTP/network/invalid response errors are sanitized and never retried', async () => {
  for (const [code, result] of [
    ['http_429', () => new Response('secret', {status: 429})],
    ['network', () => { throw new Error('secret'); }],
    ['invalid_response', () => new Response('secret')],
    ['invalid_response', () => Response.json({error: 'secret'})]
  ]) {
    let calls = 0;
    const call = createProvider({...settings('openai'), fetchImpl: async () => { calls++; return result(); }});
    await assert.rejects(call(prompt), e => e.code === code && !e.stack.includes('secret'));
    assert.equal(calls, 1);
  }
});

test('Timeout aborts transport and reports a distinct error', async () => {
  const call = createProvider({...settings('deepseek'), timeoutMs: 10, fetchImpl: (_url, {signal}) =>
    new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)))});
  await assert.rejects(call(prompt), {code: 'timeout'});
});
