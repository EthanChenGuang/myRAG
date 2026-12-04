/**
 * Same-origin fetch helper for Config UI RAG admin panels (admin_session cookie forwarded by config-server).
 * One error mapping for every panel: 401 sign-in, 403 not an admin (or another workspace), 404 not available in this
 * deployment, 503 temporarily unavailable, other 5xx a server error with a next step, a thrown or timed-out request the
 * network sentence. Each sentence exists in en, zh and it.
 */

const RAG_FETCH_TIMEOUT_MS = 15000;

const RAG_FETCH_LABELS = {
  en: {
    'error.signIn':
      'Admin sign-in required. Sign in to the main myRAG app at {appUrl} (Settings → Admin tab), then reload the Config UI.',
    'error.forbidden':
      'Your account is signed in but is not an admin here. Ask an admin of this deployment or workspace to give you access, then reload the Config UI.',
    'error.workspace':
      'Your admin account is not a member of this workspace. Choose another workspace under Document Processing, Upload Destination.',
    'error.off':
      'This view is not available in this deployment: its switch is off or the main app does not have this route. Turn it on, restart the main app, then select Reload panel.',
    'error.server':
      'The server could not complete the request ({status}). Check that the Config UI server and the main app are running and look at their logs, then select Reload panel.',
    'error.unavailable': 'Service temporarily unavailable. Please retry in a moment.',
    'error.network': "Can't reach the Config UI server. Check that it is running, then reload.",
    'error.generic': 'Request failed ({status}).',
  },
  zh: {
    'error.signIn': '需要管理员登录。请在 {appUrl} 登录 myRAG 主应用（设置 → 管理员标签页），然后重新加载 Config UI。',
    'error.forbidden': '你的账号已登录，但不是这里的管理员。请让此部署或工作区的管理员为你开通权限，然后重新加载 Config UI。',
    'error.workspace': '你的管理员账号不是此工作区的成员。请在“文档处理 → 上传目标”中选择其他工作区。',
    'error.off': '此部署中没有此视图：它的开关已关闭，或主应用没有这个路由。请开启它并重启主应用，然后选择“重新加载面板”。',
    'error.server': '服务器无法完成请求（{status}）。请确认 Config UI 服务器和主应用正在运行并查看它们的日志，然后选择“重新加载面板”。',
    'error.unavailable': '服务暂时不可用，请稍后重试。',
    'error.network': '无法连接 Config UI 服务器。请确认它正在运行，然后重新加载。',
    'error.generic': '请求失败（{status}）。',
  },
  it: {
    'error.signIn':
      "Accesso amministratore richiesto. Accedi all'app myRAG principale su {appUrl} (Impostazioni → scheda Admin), poi ricarica la Config UI.",
    'error.forbidden':
      'Il tuo account ha effettuato l’accesso ma non è amministratore qui. Chiedi a un amministratore di questo deployment o spazio di lavoro di darti accesso, poi ricarica la Config UI.',
    'error.workspace':
      'Il tuo account amministratore non è membro di questo spazio di lavoro. Scegline un altro in Document Processing, Upload Destination.',
    'error.off':
      'Questa vista non è disponibile in questo deployment: il suo interruttore è spento oppure l’app principale non ha questa route. Attivalo, riavvia l’app principale, poi seleziona Ricarica pannello.',
    'error.server':
      'Il server non è riuscito a completare la richiesta ({status}). Verifica che il server della Config UI e l’app principale siano in esecuzione e controlla i loro log, poi seleziona Ricarica pannello.',
    'error.unavailable': 'Servizio temporaneamente non disponibile. Riprova tra poco.',
    'error.network': 'Impossibile raggiungere il server della Config UI. Verifica che sia in esecuzione, poi ricarica.',
    'error.generic': 'Richiesta non riuscita ({status}).',
  },
};

function resolveMainAppUrl() {
  if (typeof window !== 'undefined' && typeof window.getConfiguredMyRAGAppUrl === 'function') {
    const url = window.getConfiguredMyRAGAppUrl();
    if (url) return url;
  }
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin;
  }
  return 'http://localhost:3000';
}

function ragFetchLocale(locale) {
  const raw = typeof locale === 'string' ? locale : typeof navigator !== 'undefined' && navigator ? navigator.language : '';
  const lang = typeof raw === 'string' ? raw.slice(0, 2).toLowerCase() : '';
  return lang === 'zh' || lang === 'it' ? lang : 'en';
}

/** One shared sentence in en, zh or it; {appUrl} defaults to the main app URL. */
function ragFetchLabel(key, locale, vars) {
  const loc = ragFetchLocale(locale);
  const text = (RAG_FETCH_LABELS[loc] && RAG_FETCH_LABELS[loc][key]) || RAG_FETCH_LABELS.en[key];
  if (text === undefined) return undefined;
  const filled = { appUrl: resolveMainAppUrl(), ...(vars || {}) };
  return text.replace(/\{(\w+)\}/g, (match, name) => (Object.prototype.hasOwnProperty.call(filled, name) ? String(filled[name] ?? '') : match));
}

/** The 403 sentence: the workspace one when the route refused the workspace (error "Forbidden"), else not an admin. */
function ragFetchForbiddenKey(body) {
  const err = body && typeof body === 'object' && typeof body.error === 'string' ? body.error.trim().toLowerCase() : '';
  return err === 'forbidden' ? 'error.workspace' : 'error.forbidden';
}

/** The sentence for an HTTP status (no body): 401, 403, 404, 503, other 5xx, anything else. */
function authMessage(status, appUrl = resolveMainAppUrl(), locale) {
  const vars = { appUrl, status };
  if (status === 401) return ragFetchLabel('error.signIn', locale, vars);
  if (status === 403) return ragFetchLabel('error.forbidden', locale, vars);
  if (status === 404) return ragFetchLabel('error.off', locale, vars);
  if (status === 503) return ragFetchLabel('error.unavailable', locale, vars);
  if (typeof status === 'number' && status >= 500) return ragFetchLabel('error.server', locale, vars);
  return ragFetchLabel('error.generic', locale, { ...vars, status: status || '?' });
}

function buildRagFetchInit(apiPath, init = {}) {
  const normalized = apiPath.startsWith('/') ? apiPath : `/api/rag/${apiPath}`;
  const url = normalized.startsWith('/api/rag/') ? normalized : `/api/rag/${normalized.replace(/^\/+/, '')}`;
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(init.headers || {}),
  };
  delete headers.Authorization;
  return {
    url,
    init: {
      ...init,
      credentials: 'same-origin',
      headers,
    },
  };
}

/**
 * Resolves { ok: true, status, body } or { ok: false, status, message, body }; a thrown or timed-out request resolves
 * { ok: false, thrown: true, status: 0, message, body: null } instead of rejecting. A caller's own signal is kept; without
 * one the request is aborted after 15 seconds.
 */
async function ragFetch(apiPath, init = {}) {
  const { url, init: requestInit } = buildRagFetchInit(apiPath, init);
  let timer = null;
  if (!requestInit.signal && typeof AbortController === 'function') {
    const controller = new AbortController();
    requestInit.signal = controller.signal;
    timer = setTimeout(() => controller.abort(), RAG_FETCH_TIMEOUT_MS);
  }
  let response;
  try {
    response = await fetch(url, requestInit);
  } catch {
    if (timer) clearTimeout(timer);
    return { ok: false, thrown: true, status: 0, message: ragFetchLabel('error.network'), body: null };
  }
  const status = response.status;
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (response.ok) return { ok: true, status, body };
  if (status === 403) return { ok: false, status, message: ragFetchLabel(ragFetchForbiddenKey(body)), body };
  if (status === 401 || status === 404 || status >= 500) return { ok: false, status, message: authMessage(status), body };
  const message = body && typeof body === 'object' && body.error ? String(body.error) : authMessage(status);
  return { ok: false, status, message, body };
}

if (typeof window !== 'undefined') {
  window.authMessage = authMessage;
  window.ragFetch = ragFetch;
  window.buildRagFetchInit = buildRagFetchInit;
  window.ragFetchLabel = ragFetchLabel;
  window.ragFetchForbiddenKey = ragFetchForbiddenKey;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RAG_FETCH_LABELS, RAG_FETCH_TIMEOUT_MS, authMessage, buildRagFetchInit, ragFetch, ragFetchLabel, ragFetchForbiddenKey };
}
