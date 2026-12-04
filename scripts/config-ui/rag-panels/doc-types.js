/**
 * Document type defaults panel and Config UI upload picker helpers.
 */

const DOC_TYPE_IDS = [
  'general',
  'financial_report',
  'contract_legal',
  'invoice_receipt',
  'product_technical',
  'scanned_image',
];

const DOC_TYPE_CHOICES = [...DOC_TYPE_IDS, 'auto'];

const CONFIG_UI_DOC_TYPE_LABELS = {
  en: {
    general: 'General',
    financial_report: 'Financial report',
    contract_legal: 'Contract & legal',
    invoice_receipt: 'Invoice & receipt',
    product_technical: 'Product & technical',
    scanned_image: 'Scanned image',
    auto: 'Auto-detect',
  },
  zh: {
    general: '通用文档',
    financial_report: '财务报告',
    contract_legal: '合同与法律',
    invoice_receipt: '发票与收据',
    product_technical: '产品与技术',
    scanned_image: '扫描图像',
    auto: '自动识别',
  },
  it: {
    general: 'Generale',
    financial_report: 'Report finanziario',
    contract_legal: 'Contratto e legale',
    invoice_receipt: 'Fattura e ricevuta',
    product_technical: 'Prodotto e tecnico',
    scanned_image: 'Immagine scansionata',
    auto: 'Rilevamento automatico',
  },
};

function detectUiLocale() {
  const lang = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').slice(0, 2);
  if (lang === 'zh' || lang === 'it') return lang;
  return 'en';
}

function docTypeLabelForLocale(id, locale) {
  const table = CONFIG_UI_DOC_TYPE_LABELS[locale] || CONFIG_UI_DOC_TYPE_LABELS.en;
  return table[id] || CONFIG_UI_DOC_TYPE_LABELS.en[id] || id;
}

function docTypesAccessControls() {
  if (typeof AccessGroupsQueueControls !== 'undefined') return AccessGroupsQueueControls;
  return typeof globalThis !== 'undefined' && globalThis.AccessGroupsQueueControls ? globalThis.AccessGroupsQueueControls : null;
}

function buildUploadForm(file, docType, pickerEnabled, item, picker) {
  const form = new FormData();
  form.append('file', file);
  if (pickerEnabled && docType) {
    form.append('doc_type', docType);
  }
  const access = docTypesAccessControls();
  const field = access && item ? access.uploadField(item, picker) : null;
  if (field) form.append('access', field);
  return form;
}

function buildDocTypeSelectOptions(selected, locale) {
  return DOC_TYPE_CHOICES.map((value) => ({
    value,
    label: docTypeLabelForLocale(value, locale),
    selected: value === selected,
  }));
}

async function fetchUploadPickerDefault(organizationId) {
  const params = new URLSearchParams({ source: 'config_upload' });
  if (organizationId) params.set('organizationId', organizationId);
  const result = await ragFetch(`doc-type-defaults?${params.toString()}`, { method: 'GET' });
  if (!result.ok) return { enabled: false, error: result.message };
  const body = result.body || {};
  return {
    enabled: Boolean(body.enabled),
    docType: body.docType || 'auto',
    origin: body.origin,
    tags: body.tags && typeof body.tags === 'object' ? body.tags : null,
    replaces: body.replaces && typeof body.replaces === 'object' ? body.replaces : null,
    error: null,
  };
}

const DOC_TYPES_PANEL_STATUS =
  typeof ragPanelSetStatus === 'function'
    ? ragPanelSetStatus
    : typeof require !== 'undefined'
      ? require('./panel-status.js').ragPanelSetStatus
      : null;

/** The per-source defaults the panel shows, in this order; any other source id the server returns is listed after them. */
const DOC_TYPES_SOURCE_KINDS = ['config_upload', 'chat_upload', 'nango', 'scraper', 'image_upload'];

const DOC_TYPES_PANEL_LABELS = {
  en: {
    tenantDefault: 'Workspace default',
    'source.config_upload': 'Config UI upload',
    'source.chat_upload': 'Chat upload',
    'source.nango': 'Cloud connectors',
    'source.scraper': 'Web scraper',
    'source.image_upload': 'Image upload',
    'source.unknown': 'Source {code}',
    loading: 'Loading document type defaults…',
    saving: 'Saving…',
    saved: 'Defaults saved.',
    savedNone: 'Nothing was saved.',
    partial: 'Saved: {saved}. Not saved: {failed}. {message}',
    loadFirst: 'Load the defaults before saving.',
    failed: 'The request failed ({status}).',
    listSeparator: ', ',
  },
  zh: {
    tenantDefault: '工作区默认值',
    'source.config_upload': 'Config UI 上传',
    'source.chat_upload': '聊天上传',
    'source.nango': '云端连接器',
    'source.scraper': '网页抓取',
    'source.image_upload': '图片上传',
    'source.unknown': '来源 {code}',
    loading: '正在加载文档类型默认值…',
    saving: '正在保存…',
    saved: '默认值已保存。',
    savedNone: '没有保存任何内容。',
    partial: '已保存：{saved}。未保存：{failed}。{message}',
    loadFirst: '请先加载默认值再保存。',
    failed: '请求失败（{status}）。',
    listSeparator: '、',
  },
  it: {
    tenantDefault: 'Predefinito dello spazio di lavoro',
    'source.config_upload': 'Caricamento dalla Config UI',
    'source.chat_upload': 'Caricamento in chat',
    'source.nango': 'Connettori cloud',
    'source.scraper': 'Web scraper',
    'source.image_upload': 'Caricamento immagini',
    'source.unknown': 'Origine {code}',
    loading: 'Caricamento dei tipi di documento predefiniti…',
    saving: 'Salvataggio…',
    saved: 'Valori predefiniti salvati.',
    savedNone: 'Non è stato salvato nulla.',
    partial: 'Salvati: {saved}. Non salvati: {failed}. {message}',
    loadFirst: 'Carica i valori predefiniti prima di salvare.',
    failed: 'La richiesta non è riuscita ({status}).',
    listSeparator: ', ',
  },
};

function docTypesPanelLabel(key, locale, vars) {
  const table = DOC_TYPES_PANEL_LABELS[locale] || DOC_TYPES_PANEL_LABELS.en;
  const text = table[key] !== undefined ? table[key] : DOC_TYPES_PANEL_LABELS.en[key];
  if (typeof text !== 'string' || !vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match));
}

/** A source's name: the localized label for a known id, else a sentence with the id. */
function docTypesSourceName(kind, locale) {
  const known = docTypesPanelLabel('source.' + kind, locale);
  return typeof known === 'string' ? known : docTypesPanelLabel('source.unknown', locale, { code: kind });
}

function docTypesButtonBusy() {
  if (typeof ragUiButtonBusy === 'function') return ragUiButtonBusy;
  if (typeof require !== 'undefined') {
    try {
      return require('./rag-ui.js').ragUiButtonBusy;
    } catch {
      return null;
    }
  }
  return null;
}

class DocTypesPanel {
  constructor() {
    this.locale = detectUiLocale();
    this.organizationId = null;
    this.items = [];
    this.statusEl = null;
    this.formEl = null;
    this.tenantSelect = null;
    this.saveBtn = null;
    this.loaded = false;
    this.saving = false;
    this.loadSeq = 0;
  }

  t(key, vars) {
    return docTypesPanelLabel(key, this.locale, vars);
  }

  mount(root) {
    this.statusEl = root.querySelector('[data-rag-doc-types-status]');
    this.formEl = root.querySelector('[data-rag-doc-types-form]');
    this.tenantSelect = root.querySelector('[data-rag-doc-types-tenant]');
    const workspaceSelect = document.getElementById('workspace-selector');
    if (workspaceSelect) {
      workspaceSelect.addEventListener('change', () => {
        this.organizationId = workspaceSelect.value || null;
        this.load();
      });
      this.organizationId = workspaceSelect.value || null;
    }
    this.saveBtn = root.querySelector('[data-rag-doc-types-save]');
    if (this.saveBtn) this.saveBtn.addEventListener('click', () => this.save());
    root.querySelector('[data-rag-doc-types-refresh]')?.addEventListener('click', () => this.load());
    this.load();
  }

  setStatus(text, isError, options) {
    const render = () => {
      if (!this.statusEl) return;
      this.statusEl.textContent = text || '';
      this.statusEl.classList.toggle('text-error', Boolean(isError));
    };
    if (DOC_TYPES_PANEL_STATUS) DOC_TYPES_PANEL_STATUS(this.statusEl, render, isError, options);
    else render();
  }

  /** Save is usable only after a successful load and while no save runs. */
  syncSave() {
    if (this.saveBtn && !this.saving) this.saveBtn.disabled = !this.loaded;
  }

  async request(path, init) {
    try {
      const result = await ragFetch(path, init);
      return result || { ok: false, thrown: true, status: 0, body: null };
    } catch {
      return { ok: false, thrown: true, status: 0, body: null };
    }
  }

  errorText(result) {
    if (result && typeof result.message === 'string' && result.message) return result.message;
    if (typeof authMessage === 'function' && result && (result.status === 401 || result.status === 403 || result.status === 0)) {
      return authMessage(result.status);
    }
    return this.t('failed', { status: (result && result.status) || '?' });
  }

  async load() {
    const seq = ++this.loadSeq;
    this.loaded = false;
    this.syncSave();
    this.setStatus(this.t('loading'), false);
    if (this.formEl) this.formEl.replaceChildren();
    const params = new URLSearchParams();
    if (this.organizationId) params.set('organizationId', this.organizationId);
    const query = params.toString();
    const result = await this.request(`admin/doc-type-defaults${query ? `?${query}` : ''}`, { method: 'GET' });
    if (seq !== this.loadSeq) return;
    if (!result.ok) {
      this.setStatus(this.errorText(result), true);
      return;
    }
    this.items = (result.body && result.body.items) || [];
    this.renderForm();
    this.loaded = true;
    this.syncSave();
    this.setStatus('', false);
  }

  sourceKinds() {
    const extra = [];
    for (const item of this.items) {
      const kind = item && typeof item.source_kind === 'string' ? item.source_kind : '';
      if (!kind || kind === 'tenant' || item.source_ref || DOC_TYPES_SOURCE_KINDS.includes(kind) || extra.includes(kind)) continue;
      extra.push(kind);
    }
    return [...DOC_TYPES_SOURCE_KINDS, ...extra];
  }

  sourceLabel(kind) {
    const known = DOC_TYPES_PANEL_LABELS.en['source.' + kind];
    if (typeof known === 'string') return this.t('source.' + kind);
    const [before, after] = String(this.t('source.unknown')).split('{code}');
    const code = document.createElement('code');
    code.className = 'font-mono text-xs';
    code.setAttribute('translate', 'no');
    code.textContent = kind;
    const span = document.createElement('span');
    span.replaceChildren(before || '', code, after || '');
    return span;
  }

  buildSelect(id, name, kind, value) {
    const select = document.createElement('select');
    select.id = id;
    select.name = name;
    select.className = 'select select-bordered w-full';
    select.dataset.sourceKind = kind;
    for (const option of buildDocTypeSelectOptions(value, this.locale)) {
      const el = document.createElement('option');
      el.value = option.value;
      el.textContent = option.label;
      if (option.selected) el.selected = true;
      select.appendChild(el);
    }
    return select;
  }

  renderForm() {
    if (!this.formEl) return;
    this.formEl.replaceChildren();
    const tenantRow = this.items.find((row) => row.source_kind === 'tenant');
    const tenantSelectId = 'rag-doc-type-tenant';
    const tenantLabel = document.createElement('label');
    tenantLabel.className = 'label';
    tenantLabel.htmlFor = tenantSelectId;
    tenantLabel.setAttribute('for', tenantSelectId);
    tenantLabel.textContent = this.t('tenantDefault');
    const tenantSelect = this.buildSelect(tenantSelectId, 'tenant_doc_type', 'tenant', tenantRow ? tenantRow.doc_type : 'auto');
    tenantSelect.classList.add('mb-4');
    this.formEl.appendChild(tenantLabel);
    this.formEl.appendChild(tenantSelect);

    for (const kind of this.sourceKinds()) {
      const row = this.items.find((item) => item.source_kind === kind && !item.source_ref);
      const wrap = document.createElement('div');
      wrap.className = 'mb-3';
      const selectId = `rag-doc-type-${kind.replace(/[^a-z0-9-]/gi, '-')}`;
      const label = document.createElement('label');
      label.className = 'label';
      label.htmlFor = selectId;
      label.setAttribute('for', selectId);
      const text = this.sourceLabel(kind);
      if (typeof text === 'string') label.textContent = text;
      else label.replaceChildren(text);
      wrap.appendChild(label);
      wrap.appendChild(this.buildSelect(selectId, kind, kind, row ? row.doc_type : 'auto'));
      this.formEl.appendChild(wrap);
    }
    this.tenantSelect = tenantSelect;
  }

  sourceName(kind) {
    return kind === 'tenant' ? this.t('tenantDefault') : docTypesSourceName(kind, this.locale);
  }

  async save() {
    if (!this.formEl || this.saving) return;
    if (!this.loaded) {
      this.setStatus(this.t('loadFirst'), true);
      return;
    }
    const selects = Array.from(this.formEl.querySelectorAll('select[data-source-kind]'));
    this.saving = true;
    const busy = docTypesButtonBusy();
    let restore = () => {};
    if (this.saveBtn && busy) restore = busy(document, this.saveBtn, this.t('saving'), []);
    else if (this.saveBtn) {
      this.saveBtn.disabled = true;
      restore = () => {};
    }
    this.setStatus(this.t('saving'), false);
    const saved = [];
    let failure = null;
    try {
      for (const select of selects) {
        const kind = select.dataset.sourceKind;
        const result = await this.request('admin/doc-type-defaults', {
          method: 'PUT',
          body: JSON.stringify({ organizationId: this.organizationId, sourceKind: kind, docType: select.value }),
        });
        if (!result.ok) {
          failure = { kind, result };
          break;
        }
        saved.push(kind);
      }
    } finally {
      restore();
      this.saving = false;
      this.syncSave();
    }
    if (failure) {
      const sep = this.t('listSeparator');
      const message = this.errorText(failure.result);
      if (saved.length === 0) {
        this.setStatus(`${this.t('savedNone')} ${message}`, true);
        return;
      }
      const notSaved = selects.map((s) => s.dataset.sourceKind).filter((k) => !saved.includes(k));
      this.setStatus(
        this.t('partial', {
          saved: saved.map((k) => this.sourceName(k)).join(sep),
          failed: notSaved.map((k) => this.sourceName(k)).join(sep),
          message,
        }),
        true,
      );
      return;
    }
    await this.load();
    if (this.loaded) this.setStatus(this.t('saved'), false, { toast: true });
  }
}

/** One panel per page: later menu clicks only reload it, so Save and the workspace listener are bound once. */
function initDocTypesPanel() {
  const root = document.getElementById('rag-administration-doc-types');
  if (!root) return;
  if (window.docTypesPanel instanceof DocTypesPanel) {
    window.docTypesPanel.load();
    return;
  }
  const panel = new DocTypesPanel();
  window.docTypesPanel = panel;
  panel.mount(root);
}

function bindDocTypesPanel() {
  document.querySelectorAll('[data-tab="rag-administration"]').forEach((link) => {
    if (link.getAttribute('data-doc-types-bound')) return;
    link.setAttribute('data-doc-types-bound', '1');
    link.addEventListener('click', () => initDocTypesPanel());
  });
}

if (typeof window !== 'undefined') {
  window.buildUploadForm = buildUploadForm;
  window.buildDocTypeSelectOptions = buildDocTypeSelectOptions;
  window.fetchUploadPickerDefault = fetchUploadPickerDefault;
  window.docTypeLabelForLocale = docTypeLabelForLocale;
  window.initDocTypesPanel = initDocTypesPanel;
  document.addEventListener('DOMContentLoaded', () => bindDocTypesPanel());
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CONFIG_UI_DOC_TYPE_LABELS,
    DOC_TYPE_CHOICES,
    DOC_TYPES_PANEL_LABELS,
    buildDocTypeSelectOptions,
    buildUploadForm,
    docTypeLabelForLocale,
    docTypesSourceName,
  };
}