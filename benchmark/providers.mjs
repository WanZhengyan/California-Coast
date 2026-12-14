// No network work at import or construction time. One request per invocation.
const endpoints = {
  openai:    ['https://api.openai.com/v1/chat/completions', 'OPENAI_API_KEY'],
  anthropic: ['https://api.anthropic.com/v1/messages', 'ANTHROPIC_API_KEY'],
  google:    ['https://generativelanguage.googleapis.com/v1beta/models/', 'GEMINI_API_KEY'],
  deepseek:  ['https://api.deepseek.com/chat/completions', 'DEEPSEEK_API_KEY'],
  openrouter:['https://openrouter.ai/api/v1/chat/completions', 'OPENROUTER_API_KEY']
};

function proxyEndpoint(env) {
  let base;
  try {
    base = new URL(env.LITELLM_BASE_URL || 'http://127.0.0.1:4000/v1');
  } catch {
    throw new Error('Invalid LITELLM_BASE_URL');
  }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname);
  if (base.username || base.password || base.search || base.hash ||
      !(base.protocol === 'https:' || (local && base.protocol === 'http:'))) {
    throw new Error('LITELLM_BASE_URL needs HTTPS outside loopback and cannot contain credentials, a query or a fragment');
  }
  return [base.href.replace(/\/+$/, '') + '/chat/completions', 'LITELLM_API_KEY', local];
}

function requestBody(api, vendor, model, limit, {system, user}) {
  const messages = [{role: 'system', content: system}, {role: 'user', content: user}];
  switch (api) {
    case 'anthropic':
      return {model, system, messages: [messages[1]], max_tokens: limit, thinking: {type: 'disabled'}};
    case 'google':
      return {
        systemInstruction: {parts: [{text: system}]},
        contents: [{role: 'user', parts: [{text: user}]}],
        generationConfig: {maxOutputTokens: limit}
      };
    case 'deepseek':
      return {model, messages, max_tokens: limit, thinking: {type: 'disabled'}};
    case 'openai':
      return {model, messages, max_completion_tokens: limit, reasoning_effort: 'none'};
    case 'openrouter':
      return {model, messages, max_tokens: limit,
        reasoning: vendor === 'google' ? {effort: 'minimal'} : {enabled: false}};
    case 'litellm':
      return {model, messages, max_tokens: limit, reasoning_effort: vendor === 'google' ? 'minimal' : 'none'};
  }
}

const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
const sumCounts = (...parts) => parts.every(n => count(n) !== null)
  ? count(parts.reduce((total, n) => total + n, 0)) : null;
const label = s => typeof s === 'string' && s.trim() ? s : null;
const joinParts = (parts, keep) => Array.isArray(parts)
  ? parts.filter(p => typeof p?.text === 'string' && keep(p)).map(p => p.text).join('')
  : '';

function normalize(api, data, headers) {
  const usage = data.usage ?? {};
  let text = data.choices?.[0]?.message?.content;
  let inputTokens = count(usage.prompt_tokens);
  let outputTokens = count(usage.completion_tokens);
  let cost = null;
  if (api === 'anthropic') {
    text = joinParts(data.content, p => p.type === 'text');
    // Claude reports newly submitted input separately from cache reads/writes.
    inputTokens = sumCounts(usage.input_tokens, usage.cache_read_input_tokens ?? 0,
      usage.cache_creation_input_tokens ?? 0);
    outputTokens = count(usage.output_tokens);
  } else if (api === 'google') {
    text = joinParts(data.candidates?.[0]?.content?.parts, p => !p.thought);
    const meta = data.usageMetadata ?? {};
    inputTokens = count(meta.promptTokenCount);
    // With no tools, the difference includes both visible and thinking tokens.
    outputTokens = inputTokens !== null && count(meta.totalTokenCount) !== null
      ? count(meta.totalTokenCount - inputTokens)
      : sumCounts(meta.candidatesTokenCount, meta.thoughtsTokenCount ?? 0);
  } else if (api === 'openrouter') {
    cost = usage.cost;
  } else if (api === 'litellm') {
    const value = headers?.get?.('x-litellm-response-cost');
    if (value?.trim()) cost = Number(value);
  }
  return {
    text: typeof text === 'string' ? text : '',
    inputTokens, outputTokens,
    reportedUSD: Number.isFinite(cost) && cost >= 0 ? cost : null,
    resolvedModel: label(data.modelVersion ?? data.model),
    upstream: api === 'litellm' || api === 'openrouter' ? label(data.provider) : api
  };
}

function failure(code) {
  return Object.assign(new Error('Provider request failed (' + code + ')'), {code});
}

export function createProvider({route, model, maxOutputTokens = 128, timeoutMs = 30000,
  env = process.env, fetchImpl = globalThis.fetch}) {
  const {vendor} = model;
  if (!['native', 'litellm', 'openrouter'].includes(route) ||
      !['openai', 'anthropic', 'google', 'deepseek'].includes(vendor) || !label(model[route])) {
    throw new Error('Invalid route, vendor or model identifier');
  }
  if (!count(maxOutputTokens) || !count(timeoutMs) || timeoutMs > 2147483647) {
    throw new Error('Invalid maxOutputTokens or timeoutMs');
  }
  const api = route === 'native' ? vendor : route;
  const name = model[route];
  const [endpoint, keyName, optional] = api === 'litellm' ? proxyEndpoint(env) : endpoints[api];
  const key = env[keyName]?.trim();
  if (!key && !optional) throw new Error('Missing ' + keyName);
  const url = api === 'google' ? endpoint + encodeURIComponent(name) + ':generateContent' : endpoint;
  const headers = {'Content-Type': 'application/json'};
  if (api === 'google') headers['x-goog-api-key'] = key;
  else if (api === 'anthropic') {
    headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
  } else if (key) headers.Authorization = 'Bearer ' + key;

  return async prompt => {
    const body = JSON.stringify(requestBody(api, vendor, name, maxOutputTokens, prompt));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      // Do not relay response bodies, URLs or exception details into the run logs.
      let response;
      try {
        response = await fetchImpl(url, {method: 'POST', headers, body, redirect: 'error', signal: controller.signal});
      } catch {
        throw failure(controller.signal.aborted ? 'timeout' : 'network');
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw failure('http_' + response.status);
      }
      let data;
      try {
        data = await response.json();
      } catch {
        throw failure(controller.signal.aborted ? 'timeout' : 'invalid_response');
      }
      if (!data || typeof data !== 'object' || data.error || Array.isArray(data)) throw failure('invalid_response');
      // A refusal, empty message or malformed model answer can still be billable.
      return normalize(api, data, response.headers);
    } finally {
      clearTimeout(timer);
    }
  };
}
