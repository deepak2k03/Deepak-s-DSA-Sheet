class ProviderVerificationError extends Error {
  constructor(errorCode, message, options = {}) {
    super(message);
    this.name = 'ProviderVerificationError';
    this.errorCode = errorCode;
    this.statusCode = options.statusCode || 503;
    this.retryAfterSeconds = options.retryAfterSeconds || null;
  }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const defaultHttpFetch = async (url, init = {}, timeoutMs = 8000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      headers: response.headers,
      text,
    };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new ProviderVerificationError(
        'NETWORK_FAILURE',
        'External verification request timed out.',
        { statusCode: 504 }
      );
    }
    throw new ProviderVerificationError(
      'NETWORK_FAILURE',
      'Unable to reach external coding platform.',
      { statusCode: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Bounded retry helper for transient 5xx/network failures ONLY.
 * Never retries 401/403/404/429 and never attempts to bypass Cloudflare or anti-bot gates.
 */
const executeWithBoundedBackoff = async (fn, options = {}) => {
  const maxRetries = Number.isInteger(options.maxRetries) ? options.maxRetries : 1;
  const baseDelayMs = Number.isInteger(options.baseDelayMs) ? options.baseDelayMs : 250;

  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const isTransient5xx =
        err instanceof ProviderVerificationError &&
        (err.errorCode === 'TRANSIENT_SERVER_ERROR' || err.errorCode === 'NETWORK_FAILURE');

      if (!isTransient5xx || attempt >= maxRetries) {
        throw err;
      }

      await delay(baseDelayMs * Math.pow(2, attempt));
    }
  }
  throw lastError;
};

module.exports = {
  ProviderVerificationError,
  defaultHttpFetch,
  executeWithBoundedBackoff,
};
