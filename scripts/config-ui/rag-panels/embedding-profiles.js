/**
 * Embedding profiles admin panel.
 */

/** UI-SPEC 12.7 and 12.9: the strings this panel adds; English is the fallback. */
const EMBEDDING_PROFILES_LABELS = {
  en: {
    'activate.button': "Activate",
    'activate.aria': "Activate {id}",
    'activate.title': "Activate {id}?",
    'activate.body': "This makes {id} the active embedding profile for every workspace in this deployment. Retrieval uses its vectors from then on.",
    'activate.noEvidence': "No comparison evidence is on file for this profile, so the server may refuse to activate it.",
    'activate.keep': "Keep current profile",
    'activate.confirm': "Activate profile",
    'activate.running': "Activating…",
    'activate.done': "{id} is now the active embedding profile.",
    'profile.languages': 'Languages: {list}',
    'profile.noLanguages': 'none declared',
    'profile.missingLanguage': 'Does not declare {language}, which this deployment supports.',
    'profile.warning': 'Warning:',
    'profile.serving': 'Served by: {mode}',
    'serving.hosted': 'hosted API (DeepInfra)',
    'serving.sidecar': 'the sidecar, in-house',
    'serving.title': '{model} serving',
    'serving.help':
      'Hosted API: document and query text is sent to the hosted API: to OpenRouter when the route below is OpenRouter, otherwise to DeepInfra with the existing DeepInfra key. Sidecar: text stays on your servers, and if the sidecar cannot be reached embedding fails; it never falls back to the hosted API. Both modes return the same vectors, so switching needs no re-embedding.',
    'RAG_BGE_M3_SERVING.opt.hosted': 'Hosted API',
    'RAG_BGE_M3_SERVING.opt.sidecar': 'Sidecar, in-house',
    'via.title': 'Hosted API route',
    'via.help':
      'With OpenRouter, document and query text is sent to OpenRouter (openrouter.ai) with the OpenRouter key, which passes it to DeepInfra; new vectors record host openrouter. Run npm run rag:embedding -- verify-route bge-m3 before using it with stored vectors.',
    'RAG_BGE_M3_VIA.opt.deepinfra': 'DeepInfra, as today',
    'RAG_BGE_M3_VIA.opt.openrouter': 'OpenRouter, pinned to DeepInfra',
    "panel.refresh": "Refresh",
    "panel.loading": "Loading embedding profiles…",
    "rollback.button": "Rollback active profile",
    "rollback.none": "There is no previous profile to roll back to.",
    "rollback.title": "Make {id} active again?",
    "rollback.body": "This returns every workspace in this deployment from {current} to {id}, the profile that was active before. Retrieval uses the vectors of {id} from then on.",
    "rollback.keep": "Keep current profile",
    "rollback.confirm": "Roll back to {id}",
    "rollback.running": "Rolling back…",
    "rollback.done": "{id} is the active embedding profile again.",
    "profile.active": "{id} (active)",
    "profile.summary": "{status} · {dims} dims · {completeness}",
    "status.available": "available",
    "status.backfilling": "backfilling",
    "status.active": "active",
    "status.retired": "retired",
    "completeness.measured": "{percent}% complete",
    "completeness.none": "not measured",
    "completeness.unavailable": "unavailable",
    "completeness.legacy_column": "stored in the legacy column",
    "evidence.yes": "Yes — evidence on file",
    "evidence.no": "No evidence",
    "serving.blockTitle": "Serving",
    "refusal.incomplete": "Some chunks have no vector for this profile yet. Finish the re-embed, then try again.",
    "refusal.incompleteCount": "{count} chunks have no vector for this profile yet. Finish the re-embed, then try again.",
    "refusal.eval_missing": "No comparison evidence is on file for this profile. Record the evidence with the embedding CLI, then try again.",
    "refusal.eval_failed": "The recorded comparison evidence did not pass the gate, so this profile cannot be activated.",
    "refusal.eval_stale": "The recorded comparison evidence no longer matches this profile. Record new evidence, then try again.",
    "refusal.model_mismatch": "The model of this profile does not match the vectors stored for it.",
    "refusal.pre_migration_missing": "A required database migration is missing. Apply the pending migrations, then try again.",
    "refusal.already_active": "This profile is already active.",
    "refusal.scoped_profile": "This profile is bound to document types and cannot become the profile for every workspace.",
    "refusal.no_previous": "There is no previous profile to roll back to.",
    "refusal.no_active": "No profile is active, so there is nothing to roll back.",
    "refusal.unknown_profile": "This profile no longer exists. Select Refresh to reload the list.",
    "refusal.unknown": "The server refused with {code}.",
    listSeparator: ', ',
  },
  zh: {
    'activate.button': "启用",
    'activate.aria': "启用 {id}",
    'activate.title': "启用 {id}？",
    'activate.body': "这会把 {id} 设为此部署中所有工作区的当前向量配置。此后检索将使用它的向量。",
    'activate.noEvidence': "此配置没有对比证据记录，服务器可能会拒绝启用。",
    'activate.keep': "保留当前配置",
    'activate.confirm': "启用配置",
    'activate.running': "正在启用…",
    'activate.done': "{id} 现在是当前的向量配置。",
    'profile.languages': '语言：{list}',
    'profile.noLanguages': '未声明',
    'profile.missingLanguage': '未声明支持{language}，而此部署支持该语言。',
    'profile.warning': '警告：',
    'profile.serving': '服务方式：{mode}',
    'serving.hosted': '托管 API（DeepInfra）',
    'serving.sidecar': '侧车服务（本地）',
    'serving.title': '{model} 服务方式',
    'serving.help':
      '托管 API：文档和查询文本会使用现有的 DeepInfra 密钥发送到 DeepInfra；下方线路选择 OpenRouter 时则发送到 OpenRouter。侧车服务：文本留在你的服务器上；侧车服务无法连接时向量化会失败，绝不会回退到托管 API。两种方式返回相同的向量，切换时无需重新向量化。',
    'RAG_BGE_M3_SERVING.opt.hosted': '托管 API',
    'RAG_BGE_M3_SERVING.opt.sidecar': '侧车服务（本地）',
    'via.title': '托管 API 线路',
    'via.help':
      '选择 OpenRouter 时，文档和查询文本会发送到 OpenRouter（openrouter.ai），使用 OpenRouter 密钥，再由它转给 DeepInfra；新向量记录主机 openrouter。在已有向量上使用之前，请先运行 npm run rag:embedding -- verify-route bge-m3。',
    'RAG_BGE_M3_VIA.opt.deepinfra': 'DeepInfra（与现在相同）',
    'RAG_BGE_M3_VIA.opt.openrouter': 'OpenRouter（固定使用 DeepInfra）',
    "panel.refresh": "刷新",
    "panel.loading": "正在加载向量配置…",
    "rollback.button": "回滚当前配置",
    "rollback.none": "没有可回滚到的上一个配置。",
    "rollback.title": "重新启用 {id}？",
    "rollback.body": "这会把此部署中所有工作区从 {current} 切回之前启用的 {id}。此后检索将使用 {id} 的向量。",
    "rollback.keep": "保留当前配置",
    "rollback.confirm": "回滚到 {id}",
    "rollback.running": "正在回滚…",
    "rollback.done": "{id} 已重新成为当前的向量配置。",
    "profile.active": "{id}（当前）",
    "profile.summary": "{status} · {dims} 维 · {completeness}",
    "status.available": "可用",
    "status.backfilling": "回填中",
    "status.active": "当前",
    "status.retired": "已停用",
    "completeness.measured": "已完成 {percent}%",
    "completeness.none": "未统计",
    "completeness.unavailable": "无法统计",
    "completeness.legacy_column": "存放在旧列中",
    "evidence.yes": "有，已记录证据",
    "evidence.no": "无证据",
    "serving.blockTitle": "服务方式",
    "refusal.incomplete": "部分切块还没有此配置的向量。请先完成重新向量化，然后再试。",
    "refusal.incompleteCount": "还有 {count} 个切块没有此配置的向量。请先完成重新向量化，然后再试。",
    "refusal.eval_missing": "此配置没有对比证据记录。请用向量配置命令行记录证据，然后再试。",
    "refusal.eval_failed": "已记录的对比证据未通过门槛，因此无法启用此配置。",
    "refusal.eval_stale": "已记录的对比证据与此配置不再一致。请记录新的证据，然后再试。",
    "refusal.model_mismatch": "此配置的模型与为它存储的向量不一致。",
    "refusal.pre_migration_missing": "缺少必需的数据库迁移。请先应用待执行的迁移，然后再试。",
    "refusal.already_active": "此配置已经是当前配置。",
    "refusal.scoped_profile": "此配置已绑定到文档类型，不能成为所有工作区的配置。",
    "refusal.no_previous": "没有可回滚到的上一个配置。",
    "refusal.no_active": "当前没有启用的配置，无法回滚。",
    "refusal.unknown_profile": "此配置已不存在。请选择“刷新”重新加载列表。",
    "refusal.unknown": "服务器拒绝了请求：{code}。",
    listSeparator: '、',
  },
  it: {
    'activate.button': "Attiva",
    'activate.aria': "Attiva {id}",
    'activate.title': "Attivare {id}?",
    'activate.body': "Questo rende {id} il profilo di embedding attivo per tutti gli spazi di lavoro di questa installazione. Da quel momento il recupero usa i suoi vettori.",
    'activate.noEvidence': "Per questo profilo non ci sono prove di confronto registrate, quindi il server potrebbe rifiutarne l’attivazione.",
    'activate.keep': "Mantieni il profilo attuale",
    'activate.confirm': "Attiva profilo",
    'activate.running': "Attivazione…",
    'activate.done': "{id} è ora il profilo di embedding attivo.",
    'profile.languages': 'Lingue: {list}',
    'profile.noLanguages': 'nessuna dichiarata',
    'profile.missingLanguage': 'Non dichiara {language}, che questa installazione supporta.',
    'profile.warning': 'Attenzione:',
    'profile.serving': 'Servito da: {mode}',
    'serving.hosted': 'API ospitata (DeepInfra)',
    'serving.sidecar': 'il sidecar, in sede',
    'serving.title': 'Servizio di {model}',
    'serving.help':
      "API ospitata: il testo di documenti e query viene inviato a DeepInfra con la chiave DeepInfra esistente, oppure a OpenRouter quando il percorso qui sotto è OpenRouter. Sidecar: il testo resta sui tuoi server e, se il sidecar non è raggiungibile, l'embedding non riesce; non ripiega mai sull'API ospitata. Entrambe le modalità restituiscono gli stessi vettori, quindi il cambio non richiede un nuovo embedding.",
    'RAG_BGE_M3_SERVING.opt.hosted': 'API ospitata',
    'RAG_BGE_M3_SERVING.opt.sidecar': 'Sidecar, in sede',
    'via.title': "Percorso dell'API ospitata",
    'via.help':
      "Con OpenRouter, il testo di documenti e query viene inviato a OpenRouter (openrouter.ai) con la chiave OpenRouter, che lo passa a DeepInfra; i nuovi vettori registrano l'host openrouter. Esegui npm run rag:embedding -- verify-route bge-m3 prima di usarlo con vettori già salvati.",
    'RAG_BGE_M3_VIA.opt.deepinfra': 'DeepInfra, come oggi',
    'RAG_BGE_M3_VIA.opt.openrouter': 'OpenRouter, vincolato a DeepInfra',
    "panel.refresh": "Aggiorna",
    "panel.loading": "Caricamento dei profili di embedding…",
    "rollback.button": "Ripristina il profilo precedente",
    "rollback.none": "Non c’è un profilo precedente da ripristinare.",
    "rollback.title": "Riattivare {id}?",
    "rollback.body": "Questo riporta tutti gli spazi di lavoro di questa installazione da {current} a {id}, il profilo attivo in precedenza. Da quel momento il recupero usa i vettori di {id}.",
    "rollback.keep": "Mantieni il profilo attuale",
    "rollback.confirm": "Ripristina {id}",
    "rollback.running": "Ripristino…",
    "rollback.done": "{id} è di nuovo il profilo di embedding attivo.",
    "profile.active": "{id} (attivo)",
    "profile.summary": "{status} · {dims} dimensioni · {completeness}",
    "status.available": "disponibile",
    "status.backfilling": "in riempimento",
    "status.active": "attivo",
    "status.retired": "ritirato",
    "completeness.measured": "completo al {percent}%",
    "completeness.none": "non misurato",
    "completeness.unavailable": "non disponibile",
    "completeness.legacy_column": "nella colonna legacy",
    "evidence.yes": "Sì, prove registrate",
    "evidence.no": "Nessuna prova",
    "serving.blockTitle": "Servizio",
    "refusal.incomplete": "Alcuni chunk non hanno ancora un vettore per questo profilo. Completa il nuovo embedding, poi riprova.",
    "refusal.incompleteCount": "{count} chunk non hanno ancora un vettore per questo profilo. Completa il nuovo embedding, poi riprova.",
    "refusal.eval_missing": "Per questo profilo non ci sono prove di confronto registrate. Registrale con la CLI degli embedding, poi riprova.",
    "refusal.eval_failed": "Le prove di confronto registrate non hanno superato la soglia, quindi questo profilo non può essere attivato.",
    "refusal.eval_stale": "Le prove di confronto registrate non corrispondono più a questo profilo. Registra nuove prove, poi riprova.",
    "refusal.model_mismatch": "Il modello di questo profilo non corrisponde ai vettori salvati per esso.",
    "refusal.pre_migration_missing": "Manca una migrazione del database necessaria. Applica le migrazioni in sospeso, poi riprova.",
    "refusal.already_active": "Questo profilo è già attivo.",
    "refusal.scoped_profile": "Questo profilo è associato a tipi di documento e non può diventare il profilo di tutti gli spazi di lavoro.",
    "refusal.no_previous": "Non c’è un profilo precedente da ripristinare.",
    "refusal.no_active": "Nessun profilo è attivo, quindi non c’è nulla da ripristinare.",
    "refusal.unknown_profile": "Questo profilo non esiste più. Seleziona Aggiorna per ricaricare l’elenco.",
    "refusal.unknown": "Il server ha rifiutato con {code}.",
    listSeparator: ', ',
  },
};

const EMBEDDING_PROFILES_MODEL_NAME = 'BGE-M3';

/** UI-SPEC 6.1: the first two letters of navigator.language, zh or it, otherwise en. */
function embeddingProfilesLocale() {
  const language = typeof navigator !== 'undefined' && navigator && typeof navigator.language === 'string' ? navigator.language : '';
  const lang = language.slice(0, 2).toLowerCase();
  return lang === 'zh' || lang === 'it' ? lang : 'en';
}

function embeddingProfilesLabel(key, locale, vars) {
  const table = EMBEDDING_PROFILES_LABELS[locale] || EMBEDDING_PROFILES_LABELS.en;
  const text = table[key] !== undefined ? table[key] : EMBEDDING_PROFILES_LABELS.en[key];
  if (typeof text !== 'string' || !vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match));
}

function embeddingProfilesCodes(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((code) => typeof code === 'string' && code.length > 0);
}

/** The saved supported languages, from the Languages panel's hidden mirror (UI-SPEC 6.2.2). */
function embeddingProfilesChosenLanguages(doc) {
  const mirror = doc && typeof doc.getElementById === 'function' ? doc.getElementById('RAG_SUPPORTED_LANGUAGES') : null;
  const value = mirror && typeof mirror.value === 'string' ? mirror.value : '';
  return value.split(',').map((code) => code.trim()).filter(Boolean);
}

/** A language's own name: the Languages panel's pack name when loaded, else Intl, else the code. */
function embeddingProfilesNativeName(code) {
  const rows = typeof window !== 'undefined' && window.languagesPanel && window.languagesPanel.view ? window.languagesPanel.view.rows : null;
  if (Array.isArray(rows)) {
    const row = rows.find((r) => r && r.code === code);
    if (row && typeof row.nativeName === 'string' && row.nativeName) return row.nativeName;
  }
  try {
    const name = new Intl.DisplayNames([code], { type: 'language' }).of(code);
    if (typeof name === 'string' && name && name !== code) return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
  } catch {
    // An unknown or malformed code keeps its code as the name.
  }
  return code;
}

function formatActivationRefusal(body) {
  if (body && typeof body.reason === 'string' && body.reason.length > 0) {
    return body.reason;
  }
  if (body && typeof body.error === 'string' && body.error.includes('activation_refused')) {
    return body.error;
  }
  return 'activation_refused: unknown';
}

/** The gate's reason code without its prefix: "activation_refused: incomplete" -> "incomplete". */
function embeddingProfilesReasonCode(body) {
  const raw = body && typeof body.reason === 'string' && body.reason ? body.reason : body && typeof body.error === 'string' ? body.error : '';
  const match = /^(?:activation|rollback)_refused:\s*([a-z_]+)/.exec(raw);
  return match ? match[1] : raw;
}

const EMBEDDING_PROFILES_REASON_KEYS = {
  incomplete: 'refusal.incomplete',
  eval_missing: 'refusal.eval_missing',
  eval_failed: 'refusal.eval_failed',
  eval_stale: 'refusal.eval_stale',
  eval_target_mismatch: 'refusal.eval_stale',
  eval_run_mismatch: 'refusal.eval_stale',
  eval_baseline_mismatch: 'refusal.eval_stale',
  model_mismatch: 'refusal.model_mismatch',
  pre_migration_missing: 'refusal.pre_migration_missing',
  already_active: 'refusal.already_active',
  scoped_profile: 'refusal.scoped_profile',
  no_previous: 'refusal.no_previous',
  no_active: 'refusal.no_active',
  unknown_profile: 'refusal.unknown_profile',
};

/** A refusal as a sentence: { known: true, text } for a known reason, else { known: false, code, text } with the code in a sentence. */
function activationRefusalSentence(result, locale) {
  const body = (result && result.body) || {};
  if (result && result.status === 404) return { known: true, text: embeddingProfilesLabel('refusal.unknown_profile', locale) };
  const code = embeddingProfilesReasonCode(body);
  if (code === 'incomplete' && Number.isFinite(body.missing_chunks)) {
    return { known: true, text: embeddingProfilesLabel('refusal.incompleteCount', locale, { count: body.missing_chunks }) };
  }
  const key = EMBEDDING_PROFILES_REASON_KEYS[code];
  if (key) return { known: true, text: embeddingProfilesLabel(key, locale) };
  const shown = code || 'unknown';
  return { known: false, code: shown, text: embeddingProfilesLabel('refusal.unknown', locale, { code: shown }) };
}

function buildProfileRowView(profile, options) {
  const chosen = embeddingProfilesCodes(options && options.chosenLanguages);
  const languages = embeddingProfilesCodes(profile.supportedLanguages);
  const declared = new Set(languages);
  const locale = (options && options.locale) || 'en';
  const label = (key, vars) => embeddingProfilesLabel(key, locale, vars);
  const completeness = profile.completeness;
  let completenessText = '';
  if (completeness && completeness.state === 'measured') {
    completenessText = label('completeness.measured', { percent: completeness.percent ?? 0 });
  } else if (completeness && completeness.state) {
    completenessText = label('completeness.' + completeness.state) || String(completeness.state);
  } else {
    completenessText = label('completeness.none');
  }
  const statusCode = String(profile.status || 'unknown');
  return {
    id: String(profile.id || ''),
    summary: label('profile.summary', { status: label('status.' + statusCode) || statusCode, dims: profile.dims || '?', completeness: completenessText }),
    evidence: profile.has_evidence ? label('evidence.yes') : label('evidence.no'),
    hasEvidence: Boolean(profile.has_evidence),
    status: String(profile.status || ''),
    languages,
    missingLanguages: chosen.filter((code) => !declared.has(code)),
    servingMode: profile.servingMode === 'hosted' || profile.servingMode === 'sidecar' ? profile.servingMode : null,
  };
}

const EMBEDDING_PROFILES_CONFIRM =
  typeof ragUiConfirmDialog === 'function'
    ? ragUiConfirmDialog
    : typeof require !== 'undefined'
      ? require('./rag-ui.js').ragUiConfirmDialog
      : null;

const EMBEDDING_PROFILES_PANEL_STATUS =
  typeof ragPanelSetStatus === 'function'
    ? ragPanelSetStatus
    : typeof require !== 'undefined'
      ? require('./panel-status.js').ragPanelSetStatus
      : null;

class EmbeddingProfilesPanel {
  constructor() {
    this.listEl = null;
    this.statusEl = null;
    this.profiles = [];
    this.activeId = null;
    this.locale = embeddingProfilesLocale();
  }

  t(key, vars) {
    return embeddingProfilesLabel(key, this.locale, vars);
  }

  mount(root) {
    this.listEl = root.querySelector('[data-rag-profiles-list]');
    this.statusEl = root.querySelector('[data-rag-profiles-status]');
    const refresh = root.querySelector('[data-rag-profiles-refresh]');
    if (refresh) {
      refresh.textContent = this.t('panel.refresh');
      refresh.addEventListener('click', () => this.load());
    }
    this.rollbackBtn = root.querySelector('[data-rag-profiles-rollback]');
    if (this.rollbackBtn) {
      this.rollbackBtn.textContent = this.t('rollback.button');
      this.rollbackBtn.addEventListener('click', () => this.confirmRollback());
    }
    this.syncRollback();
    this.mountServing();
    this.load();
  }

  /** UI-SPEC 6.10: the `bge` settings group moves under the list; it edits .env.local and needs no admin session. */
  mountServing() {
    const group = document.querySelector('[data-rag-settings-group="bge"]');
    if (!group || !this.listEl || !this.listEl.parentElement) return;
    const host = document.createElement('div');
    host.className = 'min-w-0 mt-6 border-t border-base-300 pt-6';
    const title = document.createElement('h4');
    title.className = 'text-base font-semibold mb-4 text-balance';
    title.textContent = this.t('serving.blockTitle');
    host.appendChild(title);
    host.appendChild(group);
    this.listEl.parentElement.appendChild(host);
    this.localizeServing(group);
  }

  /** The control's title with the model name kept untranslated. */
  fillModelLabel(node) {
    const [before, after] = String(this.t('serving.title')).split('{model}');
    const name = document.createElement('span');
    name.setAttribute('translate', 'no');
    name.textContent = EMBEDDING_PROFILES_MODEL_NAME;
    node.replaceChildren(before || '', name, after || '');
  }

  localizeServing(group) {
    for (const node of Array.from(group.querySelectorAll('[data-rag-i18n]'))) {
      const key = node.getAttribute('data-rag-i18n');
      if (key === 'serving.title') this.fillModelLabel(node);
      else if (key === 'serving.help') node.textContent = this.t('serving.help');
      else if (this.locale !== 'en' && EMBEDDING_PROFILES_LABELS[this.locale][key] !== undefined) node.textContent = this.t(key);
    }
  }

  /** text: a sentence, or a node (an unknown code inside a sentence). */
  setStatus(text, isError, options) {
    const render = () => {
      if (!this.statusEl) return;
      if (text && typeof text === 'object') this.statusEl.replaceChildren(text);
      else this.statusEl.textContent = text || '';
      this.statusEl.classList.toggle('text-error', Boolean(isError));
    };
    if (EMBEDDING_PROFILES_PANEL_STATUS) EMBEDDING_PROFILES_PANEL_STATUS(this.statusEl, render, isError, options);
    else render();
  }

  async request(path, init) {
    try {
      return (await ragFetch(path, init)) || { ok: false, thrown: true, status: 0, body: null };
    } catch {
      return { ok: false, thrown: true, status: 0, body: null };
    }
  }

  failureText(result) {
    if (result && typeof result.message === 'string' && result.message) return result.message;
    return typeof authMessage === 'function' ? authMessage((result && result.status) || 0) : '';
  }

  /** The profile a rollback makes active: the active profile's previous one, when it is still listed. */
  rollbackTarget() {
    const active = this.profiles.find((p) => p && p.id === this.activeId);
    const previous = active && typeof active.previous_active_id === 'string' ? active.previous_active_id : null;
    return previous && this.profiles.some((p) => p && p.id === previous) ? previous : null;
  }

  syncRollback() {
    if (!this.rollbackBtn || this.rollingBack) return;
    const target = this.rollbackTarget();
    this.rollbackBtn.disabled = !target;
    if (target) this.rollbackBtn.removeAttribute('title');
    else this.rollbackBtn.setAttribute('title', this.t('rollback.none'));
  }

  async load() {
    this.setStatus(this.t('panel.loading'), false);
    if (this.listEl) this.listEl.replaceChildren();
    const result = await this.request('admin/embedding-profiles?completeness=true', { method: 'GET' });
    if (!result.ok) {
      this.profiles = [];
      this.activeId = null;
      this.syncRollback();
      this.setStatus(this.failureText(result), true);
      return;
    }
    this.activeId = result.body && result.body.active;
    this.profiles = (result.body && result.body.profiles) || [];
    this.render();
    this.syncRollback();
    this.setStatus('', false);
  }

  render() {
    if (!this.listEl) return;
    this.listEl.replaceChildren();
    const chosenLanguages = embeddingProfilesChosenLanguages(document);
    for (const profile of this.profiles) {
      const view = buildProfileRowView(profile, { chosenLanguages, locale: this.locale });
      const row = document.createElement('article');
      row.className = 'border border-base-300 rounded-lg p-4 mb-3';

      const title = document.createElement('h4');
      title.className = 'font-semibold break-words';
      title.textContent = view.id === this.activeId ? this.t('profile.active', { id: view.id }) : view.id;
      row.appendChild(title);

      const meta = document.createElement('p');
      meta.className = 'text-sm';
      meta.textContent = view.summary;
      row.appendChild(meta);

      const evidence = document.createElement('p');
      evidence.className = 'text-xs text-base-content/70';
      evidence.textContent = view.evidence;
      row.appendChild(evidence);

      row.appendChild(this.languagesLine(view.languages));
      for (const code of view.missingLanguages) row.appendChild(this.missingLanguageLine(code));
      if (view.servingMode) {
        const serving = document.createElement('p');
        serving.className = 'text-xs text-base-content/70';
        serving.textContent = this.t('profile.serving', { mode: this.t(`serving.${view.servingMode}`) });
        row.appendChild(serving);
      }

      if (view.id !== this.activeId) {
        const activateBtn = document.createElement('button');
        activateBtn.type = 'button';
        activateBtn.className = 'btn btn-sm btn-primary mt-2';
        activateBtn.textContent = this.t('activate.button');
        activateBtn.setAttribute('aria-label', this.t('activate.aria', { id: view.id }));
        activateBtn.addEventListener('click', () => this.confirmActivate(view.id, view.hasEvidence, activateBtn));
        row.appendChild(activateBtn);
      }

      this.listEl.appendChild(row);
    }
  }

  languageName(code) {
    const name = document.createElement('span');
    name.setAttribute('lang', code);
    name.textContent = embeddingProfilesNativeName(code);
    return name;
  }

  /** "Languages: 中文 (zh), English (en)": native names with `lang`, then the code. */
  languagesLine(codes) {
    const line = document.createElement('p');
    line.className = 'text-xs text-base-content/70 break-words';
    const [before, after] = String(this.t('profile.languages')).split('{list}');
    const parts = [before || ''];
    if (codes.length === 0) parts.push(this.t('profile.noLanguages'));
    codes.forEach((code, index) => {
      if (index > 0) parts.push(this.t('listSeparator'));
      const codeEl = document.createElement('span');
      codeEl.setAttribute('translate', 'no');
      codeEl.textContent = code;
      parts.push(this.languageName(code), ' (', codeEl, ')');
    });
    parts.push(after || '');
    line.replaceChildren(...parts);
    return line;
  }

  missingLanguageLine(code) {
    const line = document.createElement('p');
    line.className = 'flex items-start gap-1 text-xs min-w-0 break-words';
    line.setAttribute('data-rag-profile-warning', '');
    const icon = document.createElement('i');
    icon.className = 'bi bi-exclamation-triangle text-warning shrink-0';
    icon.setAttribute('aria-hidden', 'true');
    const word = document.createElement('span');
    word.className = 'font-medium';
    word.textContent = this.t('profile.warning');
    const [before, after] = String(this.t('profile.missingLanguage')).split('{language}');
    const sentence = document.createElement('span');
    sentence.className = 'min-w-0';
    sentence.replaceChildren(word, ' ', before || '', this.languageName(code), after || '');
    line.replaceChildren(icon, sentence);
    return line;
  }

  /** Activation changes retrieval for every workspace: it runs only after a confirmation naming the profile. */
  async confirmActivate(profileId, hasEvidence, opener) {
    if (!EMBEDDING_PROFILES_CONFIRM) return;
    const body = [this.t('activate.body', { id: profileId })];
    if (!hasEvidence) body.push(this.t('activate.noEvidence'));
    let error = null;
    const confirmed = await EMBEDDING_PROFILES_CONFIRM(document, {
      title: this.t('activate.title', { id: profileId }),
      body,
      keepLabel: this.t('activate.keep'),
      confirmLabel: this.t('activate.confirm'),
      runningLabel: this.t('activate.running'),
      opener,
      fallbackFocus: this.statusEl,
      onConfirm: async () => {
        error = await this.activate(profileId);
        return error ? { keepOpen: true, message: error } : null;
      },
    });
    if (!confirmed) return;
    await this.load();
    this.setStatus(this.t('activate.done', { id: profileId }), false, { toast: true });
  }

  /** A failed activate or rollback as one sentence: the gate's reason for 404 and 409, else the request's own message. */
  refusalText(result) {
    if (result.status === 409 || result.status === 404) return activationRefusalSentence(result, this.locale).text;
    return this.failureText(result) || activationRefusalSentence(result, this.locale).text;
  }

  /** Returns null on success, else the sentence to show. */
  async activate(profileId) {
    const result = await this.request(`admin/embedding-profiles/${encodeURIComponent(profileId)}/activate`, {
      method: 'POST',
      body: '{}',
    });
    return result.ok ? null : this.refusalText(result);
  }

  /** Rollback switches every workspace back to the previous profile: it runs only after a confirmation naming that profile. */
  async confirmRollback() {
    const target = this.rollbackTarget();
    if (!target) {
      this.setStatus(this.t('rollback.none'), true);
      return;
    }
    if (!EMBEDDING_PROFILES_CONFIRM || this.rollingBack) return;
    this.rollingBack = true;
    let failure = null;
    let restored = target;
    let confirmed = false;
    try {
      confirmed = await EMBEDDING_PROFILES_CONFIRM(document, {
        title: this.t('rollback.title', { id: target }),
        body: [this.t('rollback.body', { id: target, current: this.activeId || '' })],
        keepLabel: this.t('rollback.keep'),
        confirmLabel: this.t('rollback.confirm', { id: target }),
        runningLabel: this.t('rollback.running'),
        opener: this.rollbackBtn,
        fallbackFocus: this.statusEl,
        onConfirm: async () => {
          const result = await this.request('admin/embedding-profiles/rollback', { method: 'POST', body: '{}' });
          if (result.ok) {
            if (result.body && typeof result.body.restored === 'string' && result.body.restored) restored = result.body.restored;
            return null;
          }
          failure = result;
          const refusal = activationRefusalSentence(result, this.locale);
          if (result.status === 409 && !refusal.known) return null;
          return { keepOpen: true, message: this.refusalText(result) };
        },
      });
    } finally {
      this.rollingBack = false;
    }
    if (failure && failure.status === 409) {
      const refusal = activationRefusalSentence(failure, this.locale);
      if (!refusal.known) {
        this.setStatus(this.codeSentence(refusal.code), true);
        return;
      }
    }
    if (!confirmed) {
      this.syncRollback();
      return;
    }
    await this.load();
    this.setStatus(this.t('rollback.done', { id: restored }), false, { toast: true });
  }

  /** An unknown refusal code in monospace inside the sentence (ragUiCodeSentence), plain text without the helper. */
  codeSentence(code) {
    const helper =
      typeof ragUiCodeSentence === 'function'
        ? ragUiCodeSentence
        : typeof require !== 'undefined'
          ? require('./rag-ui.js').ragUiCodeSentence
          : null;
    const template = this.t('refusal.unknown');
    return helper ? helper(document, this.locale, code, template) : this.t('refusal.unknown', { code });
  }
}

function initEmbeddingProfilesPanel() {
  const root = document.getElementById('rag-administration-profiles');
  if (!root) return;
  if (window.embeddingProfilesPanel instanceof EmbeddingProfilesPanel) {
    window.embeddingProfilesPanel.load();
    return;
  }
  const panel = new EmbeddingProfilesPanel();
  panel.mount(root);
  window.embeddingProfilesPanel = panel;
}

function bindEmbeddingProfilesPanel() {
  document.querySelectorAll('[data-tab="rag-administration"]').forEach((link) => {
    if (link.getAttribute('data-profiles-bound')) return;
    link.setAttribute('data-profiles-bound', '1');
    link.addEventListener('click', () => initEmbeddingProfilesPanel());
  });
}

if (typeof window !== 'undefined') {
  window.initEmbeddingProfilesPanel = initEmbeddingProfilesPanel;
  window.formatActivationRefusal = formatActivationRefusal;
  document.addEventListener('DOMContentLoaded', () => bindEmbeddingProfilesPanel());
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildProfileRowView, formatActivationRefusal, activationRefusalSentence, EMBEDDING_PROFILES_LABELS };
}