// Thin wrappers around the TrueOffer API. In dev, Vite proxies /api to the Python server.
async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout ?? 15000);
  try {
    const res = await fetch(path, { ...options, signal: controller.signal });
    let body = null;
    try { body = await res.json(); } catch { /* not JSON */ }
    if (!res.ok) {
      const message = (body && (body.detail || body.error)) || `Request failed (${res.status})`;
      const err = new Error(message);
      err.status = res.status;
      err.body = body;
      throw err;
    }
    return body;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('The server took too long to answer.');
    if (e instanceof TypeError) throw new Error('Cannot reach the TrueOffer server. Start it with: python server/api.py');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const getHealth = () => request('/api/health');
export const getMetrics = () => request('/api/metrics');
export const getPipelineStatus = () => request('/api/pipeline/status');
export const runPipeline = () => request('/api/pipeline/run', { method: 'POST' });
export const analyzeText = (text, sender) =>
  request('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, sender: sender || '' }),
    timeout: 20000
  });
