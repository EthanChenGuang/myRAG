import * as dotenv from 'dotenv';
import { logger } from './logger';

/**
 * Environment Configuration Singleton
 * Loads and validates environment variables only once per process
 */
class EnvironmentConfig {
  private static instance: EnvironmentConfig;
  private initialized = false;
  private envVars: any = null;

  private constructor() {
    this.initializeEnvironment();
  }

  static getInstance(): EnvironmentConfig {
    if (!EnvironmentConfig.instance) {
      EnvironmentConfig.instance = new EnvironmentConfig();
    }
    return EnvironmentConfig.instance;
  }

  private initializeEnvironment() {
    if (this.initialized) return;

    // Note: Next.js automatically loads .env.local files
    // We don't need to manually load dotenv in Next.js apps
    // dotenv.config is only needed for scripts running outside Next.js

    // Check if we're in build phase
    const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

    // Initialize environment variables object
    this.envVars = {
      // Public variables (available in both client and server)
      NEXT_PUBLIC_DEFAULT_LANGUAGE: process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE || 'en',
      NEXT_PUBLIC_DEFAULT_THEME: process.env.NEXT_PUBLIC_DEFAULT_THEME || 'system',
      NEXT_PUBLIC_DEFAULT_BACKGROUND_IMAGE: process.env.NEXT_PUBLIC_DEFAULT_BACKGROUND_IMAGE || '',
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || '',
      NEXT_PUBLIC_WEB_SEARCH_ENABLED: process.env.NEXT_PUBLIC_WEB_SEARCH_ENABLED || '',
      NEXT_PUBLIC_SHOW_SUGGESTIONS: process.env.NEXT_PUBLIC_SHOW_SUGGESTIONS || 'true',
      NEXT_PUBLIC_SUGGESTION_GROUPS: process.env.NEXT_PUBLIC_SUGGESTION_GROUPS || '',
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
      NEXT_PUBLIC_STRIPE_PRICE_ID_PRO: process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_PRO || '',
      NEXT_PUBLIC_STRIPE_PRICE_ID_ENTERPRISE: process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_ENTERPRISE || '',
      NEXT_PUBLIC_CUSTOM_SMTP_ENABLED: process.env.NEXT_PUBLIC_CUSTOM_SMTP_ENABLED || 'false',
      NEXT_PUBLIC_SMTP_FROM_NAME: process.env.NEXT_PUBLIC_SMTP_FROM_NAME || `${process.env.NEXT_PUBLIC_APP_NAME || 'Proof'} Support`,
      NEXT_PUBLIC_SMTP_FROM_EMAIL: process.env.NEXT_PUBLIC_SMTP_FROM_EMAIL || 'support@example.com',
      NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME || 'Proof',
      NEXT_PUBLIC_SITE_TITLE: process.env.NEXT_PUBLIC_SITE_TITLE || '',
      NEXT_PUBLIC_FAVICON_URL: process.env.NEXT_PUBLIC_FAVICON_URL || '/favicon.ico',
      NEXT_PUBLIC_SIDEBAR_BUTTON_TEXT: process.env.NEXT_PUBLIC_SIDEBAR_BUTTON_TEXT || '',
      NEXT_PUBLIC_SIDEBAR_BUTTON_URL: process.env.NEXT_PUBLIC_SIDEBAR_BUTTON_URL || '',

      // Chat input border customization
      NEXT_PUBLIC_BORDER_WIDTH: process.env.NEXT_PUBLIC_CHAT_BORDER_WIDTH || process.env.NEXT_PUBLIC_BORDER_WIDTH || '2.5',
      NEXT_PUBLIC_BORDER_COLOR: process.env.NEXT_PUBLIC_CHAT_BORDER_COLOR || process.env.NEXT_PUBLIC_BORDER_COLOR || '#FF6417',
      NEXT_PUBLIC_BORDER_GRADIENT_ENABLED: process.env.NEXT_PUBLIC_CHAT_BORDER_GRADIENT_ENABLED || process.env.NEXT_PUBLIC_BORDER_GRADIENT_ENABLED || 'false',
      NEXT_PUBLIC_BORDER_GRADIENT_COLOR_1: process.env.NEXT_PUBLIC_CHAT_BORDER_GRADIENT_COLOR_1 || process.env.NEXT_PUBLIC_BORDER_GRADIENT_COLOR_1 || '#FF6417',
      NEXT_PUBLIC_BORDER_GRADIENT_COLOR_2: process.env.NEXT_PUBLIC_CHAT_BORDER_GRADIENT_COLOR_2 || process.env.NEXT_PUBLIC_BORDER_GRADIENT_COLOR_2 || '#FF1744',
      NEXT_PUBLIC_BORDER_ANIMATION_SPEED: process.env.NEXT_PUBLIC_CHAT_BORDER_ANIMATION_SPEED || process.env.NEXT_PUBLIC_BORDER_ANIMATION_SPEED || '14',
      NEXT_PUBLIC_BORDER_ENABLED: process.env.NEXT_PUBLIC_CHAT_BORDER_ENABLED || 'true',
      NEXT_PUBLIC_BORDER_LENGTH: process.env.NEXT_PUBLIC_CHAT_BORDER_LENGTH || '220',

      // Feature flags
      NEXT_PUBLIC_IMAGE_GENERATION_ENABLED: process.env.NEXT_PUBLIC_IMAGE_GENERATION_ENABLED || 'false',
      NEXT_PUBLIC_VIDEO_GENERATION_ENABLED: process.env.NEXT_PUBLIC_VIDEO_GENERATION_ENABLED || 'false',
      NEXT_PUBLIC_3D_GENERATION_ENABLED: process.env.NEXT_PUBLIC_3D_GENERATION_ENABLED || 'false',
      NEXT_PUBLIC_MCP_TOOLS_LIST_ENABLED: process.env.NEXT_PUBLIC_MCP_TOOLS_LIST_ENABLED || process.env.NEXT_PUBLIC_MCP_TOOLS_ENABLED || 'false',
      NEXT_PUBLIC_MCP_SYSTEM_ENABLED: process.env.NEXT_PUBLIC_MCP_SYSTEM_ENABLED || 'false',
      NEXT_PUBLIC_SHOW_SOURCES_ENABLED: process.env.NEXT_PUBLIC_SHOW_SOURCES_ENABLED || 'true',
      NEXT_PUBLIC_RAG_INGEST_REALTIME: process.env.NEXT_PUBLIC_RAG_INGEST_REALTIME || 'false',

      // Embed widget configuration
      NEXT_PUBLIC_EMBED_ENABLED: process.env.NEXT_PUBLIC_EMBED_ENABLED || 'false',
      NEXT_PUBLIC_EMBED_TITLE: process.env.NEXT_PUBLIC_EMBED_TITLE || `${process.env.NEXT_PUBLIC_APP_NAME || 'Proof'} Assistant`,
      NEXT_PUBLIC_EMBED_PRIMARY_COLOR: process.env.NEXT_PUBLIC_EMBED_PRIMARY_COLOR || '#FF6417',
      NEXT_PUBLIC_EMBED_POSITION: process.env.NEXT_PUBLIC_EMBED_POSITION || 'bottom-right',
      NEXT_PUBLIC_EMBED_AUTO_OPEN: process.env.NEXT_PUBLIC_EMBED_AUTO_OPEN || 'false',
      NEXT_PUBLIC_EMBED_GREETING: process.env.NEXT_PUBLIC_EMBED_GREETING || 'Hello! How can I help you today?',
      NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS: process.env.NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS || '*',
      NEXT_PUBLIC_EMBED_SUGGESTIONS_ENABLED: process.env.NEXT_PUBLIC_EMBED_SUGGESTIONS_ENABLED || 'true',
      NEXT_PUBLIC_EMBED_SUGGESTIONS: process.env.NEXT_PUBLIC_EMBED_SUGGESTIONS || '',

      // Reasoning/Thinking configuration
      NEXT_PUBLIC_REASONING_ENABLED: process.env.NEXT_PUBLIC_REASONING_ENABLED || 'false',
      NEXT_PUBLIC_DEFAULT_REASONING_EFFORT: process.env.NEXT_PUBLIC_DEFAULT_REASONING_EFFORT || 'medium',
      NEXT_PUBLIC_MAX_REASONING_TOKENS: process.env.NEXT_PUBLIC_MAX_REASONING_TOKENS || '8000',
      NEXT_PUBLIC_SHOW_REASONING_BY_DEFAULT: process.env.NEXT_PUBLIC_SHOW_REASONING_BY_DEFAULT || 'false',
      NEXT_PUBLIC_RAG_REASONING_ENABLED: process.env.NEXT_PUBLIC_RAG_REASONING_ENABLED || 'false',
      REASONING_COST_MULTIPLIER: process.env.REASONING_COST_MULTIPLIER || '1.5',

      // Deployment mode configuration
      // Note: We use NEXT_PUBLIC_ prefix so it's accessible in both client and server
      NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE || 'single-tenant',
      // Legacy alias for backward compatibility (server-side only)
      MYRAG_DEPLOYMENT_MODE: process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE || process.env.MYRAG_DEPLOYMENT_MODE || 'single-tenant',

      // Multi-tenant feature flags (optional in single-tenant mode)
      ENABLE_ORGANIZATIONS: process.env.ENABLE_ORGANIZATIONS === 'true',
      ENABLE_TEAM_INVITES: process.env.ENABLE_TEAM_INVITES === 'true',
      ENABLE_STORAGE_QUOTAS: process.env.ENABLE_STORAGE_QUOTAS === 'true',
      ENABLE_USAGE_ANALYTICS: process.env.ENABLE_USAGE_ANALYTICS === 'true',

      // Server-only variables (allow empty during build phase)
      OPENAI_API_KEY: process.env.OPENAI_API_KEY || (isBuildPhase ? '' : undefined) || '',
      OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
      GROQ_API_KEY: process.env.GROQ_API_KEY || '',
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || (isBuildPhase ? '' : undefined) || '',
      ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET || '',
      LLAMA_CLOUD_API_KEY: process.env.LLAMA_CLOUD_API_KEY || '',
      STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || '',
      STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || '',
      GMAIL_CONNECTED_ACCOUNT_ID: process.env.GMAIL_CONNECTED_ACCOUNT_ID || '',
      GMAIL_INTEGRATION_ID: process.env.GMAIL_INTEGRATION_ID || '',
      RESEND_API_KEY: process.env.RESEND_API_KEY || '',
      MCP_ZAPIER_ENDPOINT: process.env.MCP_ZAPIER_ENDPOINT || '',
      MYRAG_INTERNAL_API_KEY: process.env.MYRAG_INTERNAL_API_KEY || '',
      NEXT_PUBLIC_MCP_YOLO_MODE_ENABLED: process.env.NEXT_PUBLIC_MCP_YOLO_MODE_ENABLED || 'false',

      // WhatsApp Integration
      NEXT_PUBLIC_WHATSAPP_ENABLED: process.env.NEXT_PUBLIC_WHATSAPP_ENABLED || 'false',
      WHATSAPP_PROVIDER: process.env.WHATSAPP_PROVIDER || 'koyeb',
      KOYEB_BAILEYS_URL: process.env.KOYEB_BAILEYS_URL || '',
      KOYEB_API_KEY: process.env.KOYEB_API_KEY || '',
      FLYIO_BAILEYS_URL: process.env.FLYIO_BAILEYS_URL || '',
      FLYIO_API_KEY: process.env.FLYIO_API_KEY || '',
      WHATSAPP_WEBHOOK_SECRET: process.env.WHATSAPP_WEBHOOK_SECRET || '',
      WHATSAPP_WEBHOOK_ALLOW_UNSIGNED: process.env.WHATSAPP_WEBHOOK_ALLOW_UNSIGNED || '',
      WHATSAPP_WEBHOOK_URL: process.env.WHATSAPP_WEBHOOK_URL || '',
      WHATSAPP_MAX_SESSIONS_PER_USER: process.env.WHATSAPP_MAX_SESSIONS_PER_USER || '1',
      WHATSAPP_MESSAGE_QUEUE_SIZE: process.env.WHATSAPP_MESSAGE_QUEUE_SIZE || '100',

      // WhatsApp AI Configuration
      WHATSAPP_ENABLE_MCP: process.env.WHATSAPP_ENABLE_MCP || 'false',
      WHATSAPP_ENABLE_WEB_SEARCH: process.env.WHATSAPP_ENABLE_WEB_SEARCH || 'false',
      WHATSAPP_MAX_TOKENS: process.env.WHATSAPP_MAX_TOKENS || '4096',
      WHATSAPP_DEFAULT_MODEL: process.env.WHATSAPP_DEFAULT_MODEL || 'openai/gpt-4o-mini',

      // RAG system prompt
      RAG_SYSTEM_PROMPT: process.env.RAG_SYSTEM_PROMPT || '',
      RAG_PRE_CONTEXT: process.env.RAG_PRE_CONTEXT || '',
      RAG_POST_CONTEXT: process.env.RAG_POST_CONTEXT || '',

      // RAG configuration settings
      LLAMACLOUD_PARSING_MODE: process.env.LLAMACLOUD_PARSING_MODE || 'balanced',
      LLAMACLOUD_CHUNK_STRATEGY: process.env.LLAMACLOUD_CHUNK_STRATEGY || 'sentence',
      LLAMACLOUD_CHUNK_SIZE: process.env.LLAMACLOUD_CHUNK_SIZE || '768',
      LLAMACLOUD_CHUNK_OVERLAP: process.env.LLAMACLOUD_CHUNK_OVERLAP || '416',

      // Advanced LlamaParse configuration
      LLAMACLOUD_PARSE_MODE: process.env.LLAMACLOUD_PARSE_MODE || 'parse_page_with_agent',
      LLAMACLOUD_PARSE_MODEL: process.env.LLAMACLOUD_PARSE_MODEL || 'openai-gpt-4-1-mini',
      LLAMACLOUD_HIGH_RES_OCR: process.env.LLAMACLOUD_HIGH_RES_OCR || 'true',
      LLAMACLOUD_ADAPTIVE_LONG_TABLE: process.env.LLAMACLOUD_ADAPTIVE_LONG_TABLE || 'true',
      LLAMACLOUD_OUTLINED_TABLE_EXTRACTION: process.env.LLAMACLOUD_OUTLINED_TABLE_EXTRACTION || 'true',
      LLAMACLOUD_OUTPUT_TABLES_AS_HTML: process.env.LLAMACLOUD_OUTPUT_TABLES_AS_HTML || 'true',

      // RAG settings
      RAG_BEHAVIOR_MODE: process.env.RAG_BEHAVIOR_MODE || 'strict',
      RAG_ANSWER_STYLE: process.env.RAG_ANSWER_STYLE || 'classic',
      RAG_HISTORY_NOT_EVIDENCE: process.env.RAG_HISTORY_NOT_EVIDENCE || 'false',
      RAG_INITIAL_MATCH_COUNT: process.env.RAG_INITIAL_MATCH_COUNT,
      RAG_SIMILARITY_THRESHOLD: process.env.RAG_SIMILARITY_THRESHOLD,
      LLAMACLOUD_MULTIMODAL_PARSING: process.env.LLAMACLOUD_MULTIMODAL_PARSING || 'true',
      OPENAI_EMBEDDING_MODEL: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
      RAG_EVAL_ENDPOINT_ENABLED: process.env.RAG_EVAL_ENDPOINT_ENABLED || 'false',
      RAG_EVAL_SECRET: process.env.RAG_EVAL_SECRET || '',
      RAG_EVAL_ALLOWED_SCOPES: process.env.RAG_EVAL_ALLOWED_SCOPES || '',
      RAG_SIDECAR_URL: process.env.RAG_SIDECAR_URL || '',
      RAG_SIDECAR_SECRET: process.env.RAG_SIDECAR_SECRET || '',
      RAG_FINAL_RESULT_COUNT: process.env.RAG_FINAL_RESULT_COUNT || '25',
      RAG_PIPELINE: process.env.RAG_PIPELINE || 'legacy',
      RAG_RETRIEVAL_RUNTIME: process.env.RAG_RETRIEVAL_RUNTIME || 'ts',
      RAG_DISABLED_STAGES: process.env.RAG_DISABLED_STAGES || '',
      RAG_STAGE_TIMEOUTS: process.env.RAG_STAGE_TIMEOUTS || '',

      RAG_LEXICAL_SEARCH: process.env.RAG_LEXICAL_SEARCH || 'false',
      RAG_RERANKER: process.env.RAG_RERANKER || 'none',
      RAG_RERANK_TIER_CHAT: process.env.RAG_RERANK_TIER_CHAT || 'quality',
      RAG_RERANK_TIER_VOICE: process.env.RAG_RERANK_TIER_VOICE || 'fast',
      RAG_RERANK_VOYAGE_MODEL_BY_LANG: process.env.RAG_RERANK_VOYAGE_MODEL_BY_LANG || '',
      COHERE_API_KEY: process.env.COHERE_API_KEY || '',
      COHERE_BASE_URL: process.env.COHERE_BASE_URL || '',
      RAG_REFUSAL_THRESHOLD: process.env.RAG_REFUSAL_THRESHOLD || 'false',
      RAG_REFUSAL_FLOOR: process.env.RAG_REFUSAL_FLOOR || 'similarity',
      RAG_REFUSAL_FLOOR_TRANSLATED: process.env.RAG_REFUSAL_FLOOR_TRANSLATED || 'false',
      RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: process.env.RAG_REFUSAL_FLOOR_HISTORY_FALLBACK || 'false',
      RAG_REFUSAL_FLOOR_CALIBRATED: process.env.RAG_REFUSAL_FLOOR_CALIBRATED || 'false',
      RAG_CONTEXT_EDGE_ORDER: process.env.RAG_CONTEXT_EDGE_ORDER || 'false',
      RAG_CONTEXT_COMPRESSION: process.env.RAG_CONTEXT_COMPRESSION || 'false',
      RAG_CONTEXT_TOKEN_BUDGET: process.env.RAG_CONTEXT_TOKEN_BUDGET || '6000',
      RAG_PARENT_CHILD: process.env.RAG_PARENT_CHILD || 'false',
      RAG_HNSW_ITERATIVE_SCAN: process.env.RAG_HNSW_ITERATIVE_SCAN || 'off',
      RAG_DOC_ACCESS_GROUPS: process.env.RAG_DOC_ACCESS_GROUPS || 'off',
      RAG_EXACT_SCAN_CUTOFF: process.env.RAG_EXACT_SCAN_CUTOFF || '0',
      RAG_LEXICAL_TRANSLATION: process.env.RAG_LEXICAL_TRANSLATION || 'false',
      RAG_LEXICAL_DICTIONARY: process.env.RAG_LEXICAL_DICTIONARY || 'false',
      RAG_LEXICAL_STEM_IT: process.env.RAG_LEXICAL_STEM_IT || 'false',
      RAG_LEXICAL_SCORING: process.env.RAG_LEXICAL_SCORING || 'ts_rank_cd',
      RAG_LEXICAL_BM25_K1: process.env.RAG_LEXICAL_BM25_K1 || '1.2',
      RAG_LEXICAL_BM25_B: process.env.RAG_LEXICAL_BM25_B || '0.75',
      RAG_LEXICAL_DF_MODE: process.env.RAG_LEXICAL_DF_MODE || 'raw',
      RAG_RERANK_LOCAL_STATS: process.env.RAG_RERANK_LOCAL_STATS || 'pool',
      RAG_RERANK_LOCAL_IDF: process.env.RAG_RERANK_LOCAL_IDF || 'classic',
      RAG_LEXICAL_DF_CUTOFF: process.env.RAG_LEXICAL_DF_CUTOFF || 'off',
      RAG_LEXICAL_DF_CUTOFF_SHARE: process.env.RAG_LEXICAL_DF_CUTOFF_SHARE || '0.20',
      RAG_LEXICAL_DF_CUTOFF_KEEP: process.env.RAG_LEXICAL_DF_CUTOFF_KEEP || '2',
      RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: process.env.RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS || '1000',
      RAG_VERSION_SCOPE: process.env.RAG_VERSION_SCOPE || 'false',
      RAG_EMBED_VERSION_SCOPE: process.env.RAG_EMBED_VERSION_SCOPE || 'false',
      RAG_REFERENCE_KEYS: process.env.RAG_REFERENCE_KEYS || 'false',
      RAG_REFERENCE_EXPANSION: process.env.RAG_REFERENCE_EXPANSION || 'off',
      RAG_AS_OF_FILTER: process.env.RAG_AS_OF_FILTER || 'false',
      RAG_AS_OF_PROPOSE: process.env.RAG_AS_OF_PROPOSE || 'false',
      RAG_VERSION_SCOPE_DENSE: process.env.RAG_VERSION_SCOPE_DENSE || 'off',
      RAG_DENSE_STORAGE: process.env.RAG_DENSE_STORAGE || 'float4',
      RAG_TABLE_LOOKUP: process.env.RAG_TABLE_LOOKUP || 'false',
      RAG_DUP_CLUSTERS: process.env.RAG_DUP_CLUSTERS || 'false',
      RAG_RESULT_DIVERSITY: process.env.RAG_RESULT_DIVERSITY || 'off',
      RAG_IDENTIFIER_INDEX: process.env.RAG_IDENTIFIER_INDEX || 'false',
      RAG_IDENTIFIER_FILTER: process.env.RAG_IDENTIFIER_FILTER || 'false',
      RAG_TERMINOLOGY: process.env.RAG_TERMINOLOGY || 'false',
      RAG_TERMINOLOGY_DENSE: process.env.RAG_TERMINOLOGY_DENSE || 'false',
      RAG_TERMINOLOGY_MINING: process.env.RAG_TERMINOLOGY_MINING || 'false',
      RAG_RETRIEVAL_PARAMS_OVERRIDE: process.env.RAG_RETRIEVAL_PARAMS_OVERRIDE || '',
      RAG_EMBED_TENANT: process.env.RAG_EMBED_TENANT || '',
      RAG_EMBED_ACCESS_GROUP: process.env.RAG_EMBED_ACCESS_GROUP || '',
      RAG_VOICE_TOKEN_SECRET: process.env.RAG_VOICE_TOKEN_SECRET || '',
      RAG_VOICE_TOKEN_TTL_SECONDS: process.env.RAG_VOICE_TOKEN_TTL_SECONDS || '3600',
      RAG_RETRIEVE_TOKEN_SECRET: process.env.RAG_RETRIEVE_TOKEN_SECRET || '',
      VOICE_MAX_ACTIVE_ROOMS: process.env.VOICE_MAX_ACTIVE_ROOMS || '4',
      RAG_RETRIEVAL_BACKEND: process.env.RAG_RETRIEVAL_BACKEND || 'pgvector',
      RAG_RETRIEVAL_BACKEND_VOICE: process.env.RAG_RETRIEVAL_BACKEND_VOICE || 'pgvector',
      RAG_VECTOR_SYNC_SECRET: process.env.RAG_VECTOR_SYNC_SECRET || '',
      RAG_VECTOR_SYNC_MAX_LAG_SECONDS: process.env.RAG_VECTOR_SYNC_MAX_LAG_SECONDS || '300',
      WEAVIATE_URL: process.env.WEAVIATE_URL || '',
      WEAVIATE_API_KEY: process.env.WEAVIATE_API_KEY || '',
      WEAVIATE_READ_API_KEY: process.env.WEAVIATE_READ_API_KEY || '',
      QDRANT_URL: process.env.QDRANT_URL || '',
      QDRANT_API_KEY: process.env.QDRANT_API_KEY || '',
      QDRANT_READ_API_KEY: process.env.QDRANT_READ_API_KEY || '',
      LANGFUSE_ENABLED: process.env.LANGFUSE_ENABLED || 'false',
      LANGFUSE_PUBLIC_KEY: process.env.LANGFUSE_PUBLIC_KEY || '',
      LANGFUSE_SECRET_KEY: process.env.LANGFUSE_SECRET_KEY || '',
      LANGFUSE_BASE_URL: process.env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com',
      LANGFUSE_SAMPLE_RATE: process.env.LANGFUSE_SAMPLE_RATE || '0.1',
      LANGFUSE_CAPTURE_CONTENT: process.env.LANGFUSE_CAPTURE_CONTENT || 'false',
      LANGFUSE_REVIEW_SAMPLE_RATE: process.env.LANGFUSE_REVIEW_SAMPLE_RATE || '0',
      RAG_CITATIONS: process.env.RAG_CITATIONS || 'false',
      RAG_CLAUDE_CITATIONS: process.env.RAG_CLAUDE_CITATIONS || 'false',
      ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
      ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL || '',
      RAG_GROUNDEDNESS: process.env.RAG_GROUNDEDNESS || 'false',
      RAG_GROUNDEDNESS_VECTARA_OPT_IN: process.env.RAG_GROUNDEDNESS_VECTARA_OPT_IN || 'false',
      RAG_GROUNDEDNESS_TIMEOUT_MS: process.env.RAG_GROUNDEDNESS_TIMEOUT_MS || '20000',
      RAG_GROUNDEDNESS_MAX_PREMISE_TOKENS: process.env.RAG_GROUNDEDNESS_MAX_PREMISE_TOKENS || '3000',
      RAG_ANSWER_FEEDBACK: process.env.RAG_ANSWER_FEEDBACK || 'false',
      RAG_GROUNDEDNESS_VECTARA_MULTI_TENANT_ACK: process.env.RAG_GROUNDEDNESS_VECTARA_MULTI_TENANT_ACK || 'false',
      RAG_RETRIEVAL_LOG: process.env.RAG_RETRIEVAL_LOG || 'off',
      RAG_RETRIEVAL_LOG_RETENTION_DAYS: process.env.RAG_RETRIEVAL_LOG_RETENTION_DAYS || '30',
      RAG_REFUSAL_FEEDBACK: process.env.RAG_REFUSAL_FEEDBACK || 'false',
      RAG_EMBED_FEEDBACK: process.env.RAG_EMBED_FEEDBACK || 'false',
      RAG_EMBED_FEEDBACK_SECRET: process.env.RAG_EMBED_FEEDBACK_SECRET || '',
      RAG_SOURCE_OPEN_SIGNAL: process.env.RAG_SOURCE_OPEN_SIGNAL || 'false',
      RAG_DOMAIN_EXPERT_REVIEW: process.env.RAG_DOMAIN_EXPERT_REVIEW || 'false',
      RAG_MONITOR: process.env.RAG_MONITOR || 'false',
      RAG_MONITOR_WEBHOOK_URL: process.env.RAG_MONITOR_WEBHOOK_URL || '',
      RAG_MONITOR_WEBHOOK_SECRET: process.env.RAG_MONITOR_WEBHOOK_SECRET || '',
      RAG_KEEP_WARM: process.env.RAG_KEEP_WARM === 'true' ? 'true' : 'false',
      RAG_KEEP_WARM_SECRET: process.env.RAG_KEEP_WARM_SECRET || '',
      RAG_CONFIG_GATE: process.env.RAG_CONFIG_GATE || 'off',
      RAG_CONFIG_GATE_LIVE: process.env.RAG_CONFIG_GATE_LIVE || 'false',
      RAG_REPRESENTATIVE_SAMPLE: process.env.RAG_REPRESENTATIVE_SAMPLE || 'false',
      RAG_JUDGE_CALIBRATION_MULTI_TENANT_ACK: process.env.RAG_JUDGE_CALIBRATION_MULTI_TENANT_ACK || 'false',
      RAG_CONTEXT_TAGGING: process.env.RAG_CONTEXT_TAGGING || 'false',
      RAG_INJECTION_CHECK: process.env.RAG_INJECTION_CHECK || 'off',
      RAG_INJECTION_PROMPT_GUARD: process.env.RAG_INJECTION_PROMPT_GUARD || 'false',
      RAG_INJECTION_LAKERA: process.env.RAG_INJECTION_LAKERA || 'false',
      LAKERA_GUARD_API_KEY: process.env.LAKERA_GUARD_API_KEY || '',
      LAKERA_GUARD_BASE_URL: process.env.LAKERA_GUARD_BASE_URL || '',
      RAG_INJECTION_LAKERA_MULTI_TENANT_ACK: process.env.RAG_INJECTION_LAKERA_MULTI_TENANT_ACK || 'false',
      RAG_INJECTION_RULE_SET: process.env.RAG_INJECTION_RULE_SET || 'base',
      RAG_INJECTION_SEMANTIC: process.env.RAG_INJECTION_SEMANTIC || 'false',
      RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: process.env.RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK || 'false',
      RAG_TOOL_RESULT_GUARD: process.env.RAG_TOOL_RESULT_GUARD || 'off',
      NEXT_PUBLIC_RAG_IMAGE_ALLOWLIST: process.env.NEXT_PUBLIC_RAG_IMAGE_ALLOWLIST || 'false',
      NEXT_PUBLIC_RAG_SOURCE_LINKS: process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS || 'false',
      RAG_REGISTRY_TEXTS: process.env.RAG_REGISTRY_TEXTS || 'false',
      RAG_PARTIAL_ANSWER_RULE: process.env.RAG_PARTIAL_ANSWER_RULE || 'false',
      RAG_CONTEXT_RELEVANCE_RULE: process.env.RAG_CONTEXT_RELEVANCE_RULE || 'false',
      RAG_ENTITY_MISMATCH_REFUSAL: process.env.RAG_ENTITY_MISMATCH_REFUSAL || 'false',
      RAG_CITATION_PER_SENTENCE: process.env.RAG_CITATION_PER_SENTENCE || 'false',
      RAG_CLAIM_CHECK: process.env.RAG_CLAIM_CHECK || 'false',
      RAG_GROUNDEDNESS_LLM_JUDGE: process.env.RAG_GROUNDEDNESS_LLM_JUDGE || 'false',
      RAG_GROUNDEDNESS_JUDGE_MODEL: process.env.RAG_GROUNDEDNESS_JUDGE_MODEL || '',
      RAG_MAX_OUTPUT_TOKENS: process.env.RAG_MAX_OUTPUT_TOKENS || 'off',
      RAG_OUTPUT_GUARD: process.env.RAG_OUTPUT_GUARD || 'off',
      RAG_VERSION_LABELS: process.env.RAG_VERSION_LABELS || 'false',
      RAG_SECURITY_EVENTS: process.env.RAG_SECURITY_EVENTS || 'false',
      RAG_UPLOADER_ALERT_THRESHOLD: process.env.RAG_UPLOADER_ALERT_THRESHOLD || '0',
      RAG_UPLOADER_ALERT_WINDOW_HOURS: process.env.RAG_UPLOADER_ALERT_WINDOW_HOURS || '24',
      RAG_UPLOADER_HOLD: process.env.RAG_UPLOADER_HOLD || 'off',
      RAG_CALC_TOOL: process.env.RAG_CALC_TOOL || 'false',
      RAG_CALC_CHECK: process.env.RAG_CALC_CHECK || 'false',
      RAG_PROMPT_BUDGET: process.env.RAG_PROMPT_BUDGET || 'false',
      RAG_CONTEXT_OVERFLOW: process.env.RAG_CONTEXT_OVERFLOW || 'truncate',
      RAG_QUERY_LAYER: process.env.RAG_QUERY_LAYER || 'false',
      RAG_QUERY_FRAMEWORK: process.env.RAG_QUERY_FRAMEWORK || 'llamaindex',
      RAG_QUERY_LLM_MODEL: process.env.RAG_QUERY_LLM_MODEL || 'openai/gpt-4.1-nano',
      RAG_QUERY_LLM_PROVIDER_ORDER: process.env.RAG_QUERY_LLM_PROVIDER_ORDER || '',
      RAG_QUERY_CONDENSE: process.env.RAG_QUERY_CONDENSE || 'true',
      RAG_QUERY_EXPAND: process.env.RAG_QUERY_EXPAND || 'true',
      RAG_QUERY_DECOMPOSE: process.env.RAG_QUERY_DECOMPOSE || 'true',
      RAG_QUERY_TRANSLATE: process.env.RAG_QUERY_TRANSLATE || 'true',
      RAG_QUERY_DATE_NORMALIZE: process.env.RAG_QUERY_DATE_NORMALIZE || 'true',
      RAG_QUERY_HYDE: process.env.RAG_QUERY_HYDE || 'false',
      RAG_QUERY_TRANSLATE_DISABLED_PROFILES: process.env.RAG_QUERY_TRANSLATE_DISABLED_PROFILES || '',
      RAG_QUERY_VOICE_TRANSFORMS: process.env.RAG_QUERY_VOICE_TRANSFORMS || 'condense_history,normalize_dates',
      RAG_QUERY_HISTORY_FALLBACK: process.env.RAG_QUERY_HISTORY_FALLBACK || 'true',
      RAG_QUERY_DECOMPOSE_COMPLETENESS: process.env.RAG_QUERY_DECOMPOSE_COMPLETENESS || 'true',
      RAG_QUERY_SUBQ_FILTERS: process.env.RAG_QUERY_SUBQ_FILTERS || 'false',
      RAG_DECOMPOSED_ANSWER: process.env.RAG_DECOMPOSED_ANSWER || 'true',
      RAG_WHATSAPP_HISTORY: process.env.RAG_WHATSAPP_HISTORY || 'false',
      RAG_TRANSLATION_GLOSSARY: process.env.RAG_TRANSLATION_GLOSSARY || 'false',
      RAG_LANGID_SIDECAR: process.env.RAG_LANGID_SIDECAR || 'false',
      RAG_SPECULATIVE_RETRIEVAL: process.env.RAG_SPECULATIVE_RETRIEVAL || 'false',
      RAG_MODEL_ROUTING: process.env.RAG_MODEL_ROUTING || 'off',
      RAG_ROUTING_FAST_MODEL: process.env.RAG_ROUTING_FAST_MODEL || 'anthropic/claude-haiku-5.5',
      RAG_ROUTING_QUALITY_MODEL: process.env.RAG_ROUTING_QUALITY_MODEL || 'anthropic/claude-sonnet-5.5',
      RAG_SCOPE_GATE: process.env.RAG_SCOPE_GATE || 'false',
      RAG_SEMANTIC_CACHE: process.env.RAG_SEMANTIC_CACHE || 'off',
      RAG_SEMANTIC_CACHE_TTL: process.env.RAG_SEMANTIC_CACHE_TTL || '3600',
      RAG_SEMANTIC_CACHE_REFUSAL_TTL: process.env.RAG_SEMANTIC_CACHE_REFUSAL_TTL || '600',
      RAG_SEMANTIC_CACHE_MAX_DISTANCE: process.env.RAG_SEMANTIC_CACHE_MAX_DISTANCE || '0.05',
      RAG_SEMANTIC_CACHE_EMBED_STORE: process.env.RAG_SEMANTIC_CACHE_EMBED_STORE || 'false',
      REDIS_URL: process.env.REDIS_URL || '',
      RAG_INGEST_PIPELINE: process.env.RAG_INGEST_PIPELINE || 'legacy',
      RAG_PARSER: process.env.RAG_PARSER || 'llamaparse',
      RAG_PARSE_POLL_BUDGET_MS: process.env.RAG_PARSE_POLL_BUDGET_MS || '45000',
      RAG_DOC_TYPE_LLM_DETECT: process.env.RAG_DOC_TYPE_LLM_DETECT || 'false',
      RAG_INVOICE_LLM_EXTRACT: process.env.RAG_INVOICE_LLM_EXTRACT || 'false',
      RAG_EXACT_ID_LOOKUP: process.env.RAG_EXACT_ID_LOOKUP || 'false',
      RAG_SOURCE_RECHECK: process.env.RAG_SOURCE_RECHECK || 'false',
      RAG_SOURCE_RECONCILE_INTERVAL_DAYS: process.env.RAG_SOURCE_RECONCILE_INTERVAL_DAYS || '7',
      RAG_SOURCE_RECONCILE_MAX_AGE_DAYS: process.env.RAG_SOURCE_RECONCILE_MAX_AGE_DAYS || '7',
      RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE: process.env.RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE || '0.3',
      RAG_SOURCE_PURGE_DAILY_CAP: process.env.RAG_SOURCE_PURGE_DAILY_CAP || '0',
      RAG_PDF_IMAGE_CHUNKS: process.env.RAG_PDF_IMAGE_CHUNKS || 'false',
      RAG_INJECTION_SCAN: process.env.RAG_INJECTION_SCAN || 'off',
      RAG_EMBEDDING_PROFILES: process.env.RAG_EMBEDDING_PROFILES || 'off',
      RAG_DOMAIN_EMBEDDINGS: process.env.RAG_DOMAIN_EMBEDDINGS || 'off',
      RAG_DOMAIN_EMBEDDING_MAX_LEGS: process.env.RAG_DOMAIN_EMBEDDING_MAX_LEGS || '2',
      RAG_DOMAIN_EMBEDDING_TIMEOUT_MS: process.env.RAG_DOMAIN_EMBEDDING_TIMEOUT_MS || '800',
      RAG_ROLLOUTS: process.env.RAG_ROLLOUTS || 'false',
      RAG_QWEN_EMBED_FALLBACK: process.env.RAG_QWEN_EMBED_FALLBACK || 'openrouter',
      RAG_QWEN_EMBED_PRIMARY: process.env.RAG_QWEN_EMBED_PRIMARY || 'deepinfra',
      RAG_FINETUNE: process.env.RAG_FINETUNE === 'on' ? 'on' : 'off',
      RAG_FT_EMBED_API_KEY: process.env.RAG_FT_EMBED_API_KEY || '',
      RAG_FT_SLOT_A_BASE_URL: process.env.RAG_FT_SLOT_A_BASE_URL || '',
      RAG_FT_SLOT_A_MODEL: process.env.RAG_FT_SLOT_A_MODEL || '',
      RAG_FT_SLOT_A_QUERY_PROMPT: process.env.RAG_FT_SLOT_A_QUERY_PROMPT || '',
      RAG_FT_SLOT_A_DOCUMENT_PROMPT: process.env.RAG_FT_SLOT_A_DOCUMENT_PROMPT || '',
      RAG_FT_SLOT_B_BASE_URL: process.env.RAG_FT_SLOT_B_BASE_URL || '',
      RAG_FT_SLOT_B_MODEL: process.env.RAG_FT_SLOT_B_MODEL || '',
      RAG_FT_SLOT_B_QUERY_PROMPT: process.env.RAG_FT_SLOT_B_QUERY_PROMPT || '',
      RAG_FT_SLOT_B_DOCUMENT_PROMPT: process.env.RAG_FT_SLOT_B_DOCUMENT_PROMPT || '',
      RAG_OPENAI_EMBEDDINGS_VIA: process.env.RAG_OPENAI_EMBEDDINGS_VIA || 'openai',
      RAG_PARSE_ROUTING: process.env.RAG_PARSE_ROUTING || 'fixed',
      RAG_PARSER_ALLOW_CLOUD: process.env.RAG_PARSER_ALLOW_CLOUD || 'true',
      RAG_PARSE_PREMIUM_PAGE_BUDGET: process.env.RAG_PARSE_PREMIUM_PAGE_BUDGET || '0',
      RAG_PARSE_PREMIUM_MAX_PAGES_PER_DOC: process.env.RAG_PARSE_PREMIUM_MAX_PAGES_PER_DOC || '200',
      RAG_PARSE_ESCALATION: process.env.RAG_PARSE_ESCALATION || 'on',
      RAG_PARSE_VLM_DETECT: process.env.RAG_PARSE_VLM_DETECT || 'false',
      RAG_PARSE_VLM_MODEL: process.env.RAG_PARSE_VLM_MODEL || '',
      RAG_INGEST_ASYNC: process.env.RAG_INGEST_ASYNC || 'off',
      RAG_INGEST_WORKER_CONCURRENCY: process.env.RAG_INGEST_WORKER_CONCURRENCY || '2',
      RAG_INGEST_JOB_RETENTION_DAYS: process.env.RAG_INGEST_JOB_RETENTION_DAYS || '90',
      RAG_INGEST_MAINTENANCE_INTERVAL_SECONDS: process.env.RAG_INGEST_MAINTENANCE_INTERVAL_SECONDS || '3600',
      RAG_INGEST_MAINTENANCE: process.env.RAG_INGEST_MAINTENANCE || 'on',
      RAG_INGEST_EMBED_CHECKPOINT: process.env.RAG_INGEST_EMBED_CHECKPOINT || 'false',
      RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS: process.env.RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS || '110',
      RAG_PARSE_PROGRESSIVE: process.env.RAG_PARSE_PROGRESSIVE || 'false',
      RAG_EMBED_BATCH_MODE: process.env.RAG_EMBED_BATCH_MODE || 'sync',
      RAG_CHUNKING_PUBLISH_WRITE: process.env.RAG_CHUNKING_PUBLISH_WRITE || 'live',
      RAG_SUPPORTED_LANGUAGES: process.env.RAG_SUPPORTED_LANGUAGES || '',
      RAG_PRIMARY_LANGUAGE: process.env.RAG_PRIMARY_LANGUAGE || '',
      RAG_LANGUAGE_AWARE_INGEST: process.env.RAG_LANGUAGE_AWARE_INGEST || 'off',
      RAG_LANG_CONFIDENCE: process.env.RAG_LANG_CONFIDENCE || 'mapped',
      RAG_TABLE_HEADER_REPEAT: process.env.RAG_TABLE_HEADER_REPEAT || 'always',
      RAG_TABLE_ROW_SERIALIZATION: process.env.RAG_TABLE_ROW_SERIALIZATION || 'false',
      RAG_CAPTION_LANGUAGE: process.env.RAG_CAPTION_LANGUAGE || 'en',
      RAG_BGE_M3_SERVING: process.env.RAG_BGE_M3_SERVING || 'hosted',
      RAG_BGE_M3_VIA: process.env.RAG_BGE_M3_VIA || 'deepinfra',
      RAG_DOC_TRANSLATION: process.env.RAG_DOC_TRANSLATION || 'off',
      RAG_DOC_TRANSLATION_MODEL: process.env.RAG_DOC_TRANSLATION_MODEL || '',
      RAG_HIDDEN_TEXT_CHECK: process.env.RAG_HIDDEN_TEXT_CHECK || 'off',
      RAG_INGEST_LINK_CHECK: process.env.RAG_INGEST_LINK_CHECK || 'off',
      RAG_OUTPUT_LINK_ALLOWLIST: process.env.RAG_OUTPUT_LINK_ALLOWLIST || '',
      RAG_UPLOAD_APPROVAL: process.env.RAG_UPLOAD_APPROVAL || 'off',
      RAG_SCOPE_TAGS: process.env.RAG_SCOPE_TAGS || 'false',
      RAG_SCOPE_TAG_SUGGEST: process.env.RAG_SCOPE_TAG_SUGGEST || 'false',
      RAG_SUPERSESSION_DETECT: process.env.RAG_SUPERSESSION_DETECT || 'off',
      RAG_EFFECTIVE_DATES: process.env.RAG_EFFECTIVE_DATES || 'false',
      RAG_EFFECTIVE_DATE_LLM_EXTRACT: process.env.RAG_EFFECTIVE_DATE_LLM_EXTRACT || 'false',
      RAG_SECTION_RULES: process.env.RAG_SECTION_RULES || 'off',
      RAG_SECTION_OUTLINES: process.env.RAG_SECTION_OUTLINES || '',
      RAG_SECTION_PATH_FIT: process.env.RAG_SECTION_PATH_FIT || 'false',
      RAG_PAGE_BOILERPLATE: process.env.RAG_PAGE_BOILERPLATE || 'off',
      RAG_DOC_ATTRIBUTES: process.env.RAG_DOC_ATTRIBUTES || 'false',
      RAG_IMPORT_VALIDITY: process.env.RAG_IMPORT_VALIDITY || 'false',
      RAG_ATTRIBUTE_HEADER: process.env.RAG_ATTRIBUTE_HEADER || 'false',
      RAG_ATTRIBUTE_FILTER: process.env.RAG_ATTRIBUTE_FILTER || 'off',
      RAG_LEXICAL_QUANTITY: process.env.RAG_LEXICAL_QUANTITY || 'false',
      VOYAGE_API_KEY: process.env.VOYAGE_API_KEY || '',
      VOYAGE_BASE_URL: process.env.VOYAGE_BASE_URL || 'https://api.voyageai.com/v1',
      DEEPINFRA_API_KEY: process.env.DEEPINFRA_API_KEY || '',
      DEEPINFRA_BASE_URL: process.env.DEEPINFRA_BASE_URL || 'https://api.deepinfra.com/v1/openai',

      // Embed widget server configuration
      EMBED_RATE_LIMIT: process.env.EMBED_RATE_LIMIT || '100',
      EMBED_REQUIRE_AUTH: process.env.EMBED_REQUIRE_AUTH || 'false',

      // Image generation configuration
      IMAGE_GENERATION_PROVIDER: process.env.IMAGE_GENERATION_PROVIDER || 'openai', // 'openai' | 'fal' | 'replicate'
      USE_OPENAI_IMAGE: process.env.USE_OPENAI_IMAGE || 'false',
      USE_FAL_PROVIDER: process.env.USE_FAL_PROVIDER || 'false',
      OPENAI_IMAGE_QUALITY: process.env.OPENAI_IMAGE_QUALITY || 'auto',
      OPENAI_IMAGE_BACKGROUND: process.env.OPENAI_IMAGE_BACKGROUND || 'opaque',
      OPENAI_IMAGE_FORMAT: process.env.OPENAI_IMAGE_FORMAT || 'png',
      OPENAI_IMAGE_MODERATION: process.env.OPENAI_IMAGE_MODERATION || 'auto',
      FAL_API_KEY: process.env.FAL_API_KEY || '',
      REPLICATE_API_TOKEN: process.env.REPLICATE_API_TOKEN || '',

      // Web search configuration
      EXA_API_KEY: process.env.EXA_API_KEY || '',

      // Chat title generation configuration (pure AI approach)
      CHAT_TITLE_MODEL: process.env.CHAT_TITLE_MODEL || 'anthropic/claude-haiku-4.5',
      CHAT_TITLE_TEMPERATURE: process.env.CHAT_TITLE_TEMPERATURE || '0.5',
      CHAT_TITLE_MAX_TOKENS: process.env.CHAT_TITLE_MAX_TOKENS || '100',
      // Legacy variables (unused but kept for TypeScript compatibility)
      CHAT_TITLE_MULTIMODAL_MODEL: process.env.CHAT_TITLE_MULTIMODAL_MODEL || 'openai/gpt-4o',
      CHAT_TITLE_MULTIMODAL_TOKENS: process.env.CHAT_TITLE_MULTIMODAL_TOKENS || '75',
      CHAT_TITLE_ENABLE_VISION: process.env.CHAT_TITLE_ENABLE_VISION || 'false',
      CHAT_TITLE_SPECIALIZED_HANDLERS: process.env.CHAT_TITLE_SPECIALIZED_HANDLERS || 'false',

      // Audio/Voice configuration
      NEXT_PUBLIC_VOICE_PROVIDER: process.env.NEXT_PUBLIC_VOICE_PROVIDER || 'openai',
      NEXT_PUBLIC_TTS_DISABLED: process.env.NEXT_PUBLIC_TTS_DISABLED || 'false',
      NEXT_PUBLIC_STT_DISABLED: process.env.NEXT_PUBLIC_STT_DISABLED || 'false',
      NEXT_PUBLIC_AUDIO_AUTOPLAY: process.env.NEXT_PUBLIC_AUDIO_AUTOPLAY || 'false',

      // AI Model Provider configuration
      NEXT_PUBLIC_AI_PROVIDER: process.env.NEXT_PUBLIC_AI_PROVIDER || 'openrouter',
      NEXT_PUBLIC_OPENAI_MODELS: process.env.NEXT_PUBLIC_OPENAI_MODELS || JSON.stringify([
        { id: 'gpt-4.1-mini', displayName: 'GPT-4.1 Mini', contextLength: 1047576 },
        { id: 'gpt-4.1', displayName: 'GPT-4.1', contextLength: 1047576 },
        { id: 'o3', displayName: 'o3', contextLength: 200000 },
        { id: 'o4-mini', displayName: 'o4 Mini', contextLength: 200000 }
      ]),
      NEXT_PUBLIC_OPENROUTER_MODELS: process.env.NEXT_PUBLIC_OPENROUTER_MODELS || JSON.stringify([
        { id: 'anthropic/claude-sonnet-4.5', displayName: 'Claude Sonnet 4.5', isDefault: true, contextLength: 1000000 },
        { id: 'auto', displayName: 'Auto' },
        { id: 'openai/gpt-4.1-mini', displayName: 'GPT-4.1 Mini', contextLength: 1047576 },
        { id: 'openai/gpt-4.1', displayName: 'GPT-4.1', contextLength: 1047576 },
        { id: 'anthropic/claude-opus-4.1', displayName: 'Claude Opus 4.1', contextLength: 200000 },
        { id: 'anthropic/claude-opus-5.5', displayName: 'Claude Opus 5.5', anthropicId: 'claude-opus-5-5', supportsReasoning: true, reasoningMethod: 'effort', contextLength: 1000000 },
        { id: 'anthropic/claude-sonnet-5.5', displayName: 'Claude Sonnet 5.5', anthropicId: 'claude-sonnet-5-5', supportsReasoning: true, reasoningMethod: 'effort', contextLength: 1000000 },
        { id: 'anthropic/claude-haiku-5.5', displayName: 'Claude Haiku 5.5', anthropicId: 'claude-haiku-5-5', supportsReasoning: true, reasoningMethod: 'effort', contextLength: 1000000 },
        { id: 'google/gemini-2.5-flash-lite', displayName: 'Gemini 2.5 Flash Lite', contextLength: 1048576 },
        { id: 'google/gemini-3.8-flash', displayName: 'Gemini 3.8 Flash', contextLength: 1048576 },
        { id: 'meta-llama/llama-4-maverick', displayName: 'Llama 4 Maverick', isOpenSource: true, contextLength: 524288 },
        { id: 'cognitivecomputations/dolphin-mistral-24b-venice-edition:free', displayName: 'Venice: Uncensored', isFree: true, isOpenSource: true, isUncensored: true }
      ]),
      NEXT_PUBLIC_GROQ_MODELS: process.env.NEXT_PUBLIC_GROQ_MODELS || JSON.stringify([
        { id: 'llama3-8b-8192', displayName: 'Llama 3 8B', isOpenSource: true, contextLength: 8192 },
        { id: 'llama3-70b-8192', displayName: 'Llama 3 70B', isOpenSource: true, contextLength: 8192 },
        { id: 'mixtral-8x7b-32768', displayName: 'Mixtral 8x7B', isOpenSource: true },
        { id: 'gemma-7b-it', displayName: 'Gemma 7B', isOpenSource: true },
        { id: 'llama3-groq-70b-8192-tool-use-preview', displayName: 'Llama 3 Groq 70B Tool Use', isOpenSource: true },
        { id: 'deepseek-r1-distill-llama-70b', displayName: 'DeepSeek R1 Distill Llama 70B', isOpenSource: true, supportsReasoning: true, reasoningMethod: 'both' }
      ]),

      // ElevenLabs configuration
      ELEVENLABS_API_KEY: process.env.ELEVENLABS_API_KEY || '',
      ELEVENLABS_VOICE_ID: process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL', // Default: Sarah voice
      ELEVENLABS_MODEL_ID: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
      ELEVENLABS_VOICE_STABILITY: process.env.ELEVENLABS_VOICE_STABILITY || '0.5',
      ELEVENLABS_SIMILARITY_BOOST: process.env.ELEVENLABS_SIMILARITY_BOOST || '0.5',
      ELEVENLABS_SPEAKER_BOOST: process.env.ELEVENLABS_SPEAKER_BOOST || 'true',
      ELEVENLABS_VOICE_SPEED: process.env.ELEVENLABS_VOICE_SPEED || '1.0',

      // LiveKit Configuration
      LIVEKIT_URL: process.env.LIVEKIT_URL || '',
      LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY || '',
      LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET || '',

      // Nango Integration (Document Connectors) - Uses Connect Sessions
      NEXT_PUBLIC_NANGO_ENABLED: process.env.NEXT_PUBLIC_NANGO_ENABLED || 'false',
      NANGO_SECRET_KEY: process.env.NANGO_SECRET_KEY || '',
      NANGO_WEBHOOK_SECRET: process.env.NANGO_WEBHOOK_SECRET || '',
      NANGO_HOST: process.env.NANGO_HOST || 'https://api.nango.dev',
      NANGO_SUPPORTED_FILE_TYPES: process.env.NANGO_SUPPORTED_FILE_TYPES || 'pdf,doc,docx,txt,md,html,pptx,xlsx',
      NANGO_MAX_FILES_PER_SYNC: process.env.NANGO_MAX_FILES_PER_SYNC || '100',
      NANGO_SYNC_INTERVAL_HOURS: process.env.NANGO_SYNC_INTERVAL_HOURS || '1',
      NEXT_PUBLIC_NANGO_SHAREPOINT_ENABLED: process.env.NEXT_PUBLIC_NANGO_SHAREPOINT_ENABLED || 'false',
      NANGO_SHAREPOINT_INTEGRATION_KEY: process.env.NANGO_SHAREPOINT_INTEGRATION_KEY || '',
      NANGO_ONEDRIVE_INTEGRATION_KEY: process.env.NANGO_ONEDRIVE_INTEGRATION_KEY || '',

      // Connectors Management Configuration
      NEXT_PUBLIC_CONNECTORS_ENABLED: process.env.NEXT_PUBLIC_CONNECTORS_ENABLED || 'true',
      CONNECTORS_SHOW_ON_DASHBOARD: process.env.CONNECTORS_SHOW_ON_DASHBOARD || 'true',

      // Firecrawl Web Scraping Configuration
      NEXT_PUBLIC_FIRECRAWL_ENABLED: process.env.NEXT_PUBLIC_FIRECRAWL_ENABLED || 'false',
      NEXT_PUBLIC_WEB_SCRAPER_SHOW_ON_DASHBOARD: process.env.NEXT_PUBLIC_WEB_SCRAPER_SHOW_ON_DASHBOARD || 'true',
      FIRECRAWL_API_KEY: process.env.FIRECRAWL_API_KEY || '',

      FIRECRAWL_ONLY_MAIN_CONTENT: process.env.FIRECRAWL_ONLY_MAIN_CONTENT || 'true',
      FIRECRAWL_WAIT_FOR_JS: process.env.FIRECRAWL_WAIT_FOR_JS || '2000',
    } as const;

    this.performValidation();
    this.initialized = true;
    logger.startup('ENV', 'Environment configuration initialized');
  }

  private performValidation() {
    // Skip validation during build phase
    const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

    // Validate required environment variables on the server side only (skip during build)
    if (typeof window === 'undefined' && !isBuildPhase) {
      const requiredServerVars = [
        'OPENAI_API_KEY',
        'SUPABASE_SERVICE_ROLE_KEY',
      ] as const;

      for (const envVar of requiredServerVars) {
        if (!this.envVars[envVar]) {
          // Only throw errors at runtime, not during build
          if (process.env.NODE_ENV === 'production') {
            logger.error('ENV', `${envVar} is required on the server but not set`);
          } else {
            throw new Error(`${envVar} is required on the server`);
          }
        }
      }
    }

    // Validate required public variables
    const requiredPublicVars = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY'
    ] as const;

    // Only throw validation errors in development
    if (process.env.NODE_ENV === 'development') {
      for (const envVar of requiredPublicVars) {
        if (!this.envVars[envVar]) {
          logger.error('ENV', `${envVar} is required but not set`);
        }
      }

      // Log critical validation errors only
      if (typeof window === 'undefined' && !this.envVars.OPENROUTER_API_KEY) {
        logger.warn('ENV', 'OPENROUTER_API_KEY is missing - some features may not work');
      }
    }
  }

  getEnv() {
    if (!this.initialized) {
      this.initializeEnvironment();
    }
    return this.envVars;
  }
}

// Create singleton instance and export environment variables
const envConfig = EnvironmentConfig.getInstance();
export const env = envConfig.getEnv();

// Helper function to get the application name
export function getAppName(): string {
  return process.env.NEXT_PUBLIC_APP_NAME || env.NEXT_PUBLIC_APP_NAME || 'Proof';
}

// Embed widget title (falls back to "<app name> Assistant")
export function getEmbedTitle(): string {
  return process.env.NEXT_PUBLIC_EMBED_TITLE || `${getAppName()} Assistant`;
}

// Helper function to get the site title (falls back to app name if not set)
export function getSiteTitle(): string {
  const siteTitle = process.env.NEXT_PUBLIC_SITE_TITLE || env.NEXT_PUBLIC_SITE_TITLE;
  return siteTitle || getAppName();
}

// Helper function to get the favicon URL
export function getFaviconUrl(): string {
  return process.env.NEXT_PUBLIC_FAVICON_URL || env.NEXT_PUBLIC_FAVICON_URL || '/favicon.ico';
}

export type Env = typeof env;
