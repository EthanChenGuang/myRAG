export { runRetrieval, runStage, deriveStatus, StageError } from './pipeline';
export type { StageSpec, StageOutcome } from './pipeline';
export { parseRetrievalFilters, requestsCurrentVersions } from './query/filters';
export { resolveScopesFilter, ScopeFilterError } from './query/scopes';
export { AttributeFilterError, checkExplicitAttributeFilter } from './retrieval/attributes';
export { deleteTenantRuleData } from './ingest/rules/tenant-delete';
export type { TenantRuleDataDeleteResult } from './ingest/rules/tenant-delete';
export type { RetrievalFilterInput } from './backend/types';
export { LEXICAL_VERSION } from './lexical/chunk-text';
export { RERANK_TEXT_VERSION } from './rerank/types';
export { countTokens } from './ingest/text/tokens';
export { countNul, stripNul, stripNulDeep } from './ingest/nul-text';
export { isQueryLayerEnabled, isSemanticCacheActive, isV2Pipeline, voiceServerCondenses } from './v2/switch';
export { isSmallTalkResult } from './v2/result';
export { buildHistoryWindow } from './query/history';
export type { HistoryWindowLimits } from './query/history';
export { queryTurnInputs, ragTurnMetadataFromPlan } from './query/turn-metadata';
export type { QueryTurnInputs, RagTurnMetadata } from './query/turn-metadata';
export { loadRagConfig, effectiveLexicalVersion, CORE_STAGES, OPTIONAL_STAGES, PROFILE_STAGE_DEFAULTS } from './config';
export type { RagConfig, StageName } from './config';
export { currentAsOfFilter, currentAttributeFilterMode, currentContextTokenBudget, currentLexicalVersion, currentModelRouting, currentModelRoutingConfig } from './deps';
export { createTraceCollector } from './trace/collector';
export type { TraceCollector, StageEntry } from './trace/collector';
export { isTraceId } from './trace/collector';
export type { TraceCacheState, TraceTiming } from './trace/collector';
export { withFirstTextDelta, awaitPreGenerationDelay, setPreGenerationDelayForTests, resetPreGenerationDelayForTests, traceCacheState } from './trace/ttft';
export { postLangfuseScores } from './trace/scores';
export type { LangfuseScoreInput, PostScoresResult } from './trace/scores';
export { finishTrace } from './trace/finish';
export type { FinishTraceOptions } from './trace/finish';
export { isTenantScope, scopeKey } from './tenant/scope';
export { evalScope } from './tenant/eval';
export type { EvalScopeInput, EvalScopeOutcome } from './tenant/eval';
export type { TenantScope } from './tenant/scope';
export {
  ACCESS_ADMIN_HASH,
  accessGroupsEnabled,
  accessScopeTiming,
  accessTableFilter,
  bodyNamesAccessGroups,
  embedAccessGroup,
  resolveAccessScope,
  uploadAccessKeys,
} from './tenant/access';
export { scopeAccessFilter } from './tenant/access';
export { getAccessStartupVerdict, syncAccessEnforcementNow, verifyAccessGroupsStartup } from './tenant/access-startup';
export type { AccessStartupStatus, AccessStartupVerdict } from './tenant/access-startup';
export { createCitationRecheck, recordSecurityEvent, scheduleSecurityEvent, visibleChunkIds, visibleDocumentIds } from './access/visibility';
export type { SecurityEventInput, VisibilityOptions, VisibilityResult } from './access/visibility';
export { ACCESS_GROUPS_REASONS, AccessGroupsError, accessReasonOf } from './access/errors';
export type { AccessGroupsReason, AccessServiceDeps } from './access/errors';
export {
  ACCESS_CANDIDATES_MAX,
  ACCESS_GROUP_KEY_RE,
  ACCESS_GROUP_NAME_MAX,
  ACCESS_GROUPS_PAGE_SIZE,
  addMember,
  createGroup,
  deleteGroup,
  groupImpact,
  listGroups,
  listMembers,
  memberCandidates,
  myGroups,
  removeMember,
  renameGroup,
} from './access/groups';
export type {
  AccessGroup,
  AccessGroupDeleteResult,
  AccessGroupImpact,
  AccessGroupListItem,
  AccessGroupMember,
  AccessGroupPage,
  AccessGroupRef,
  AccessGroupSource,
  AccessMemberCandidate,
  MyAccessGroups,
} from './access/groups';
export {
  ACCESS_DOCUMENTS_MAX_IDS,
  ACCESS_DOCUMENTS_PAGE_SIZE,
  documentAccessCounts,
  documentAudiences,
  listAccessDocuments,
  setDocumentsAccess,
  setUploadAccess,
} from './access/documents';
export type {
  AccessAudienceKind,
  AccessDocumentCounts,
  AccessDocumentFilter,
  AccessDocumentPage,
  DocumentAudience,
  DocumentsAccessInput,
  SetDocumentsAccessResult,
  UploadAccessOutcome,
} from './access/documents';
export {
  UPLOAD_ACCESS_FIELD,
  UPLOAD_ACCESS_MAX_GROUPS,
  accessKeysForGroupKeys,
  checkUploadAccess,
  parseUploadAccessField,
} from './access/upload';
export type { CheckUploadAccessInput, GroupKeysResult, ParsedUploadAccessField, UploadAccessCheck, UploadAccessField } from './access/upload';
export { accessStatus, runAccessDrift, syncAccessStatus } from './access/status';
export type { AccessDriftRow, AccessEmbedGroupStatus, AccessStatus, AccessStatusDeps } from './access/status';
export {
  applyConnectorAccess,
  connectorFailClosedCounts,
  deleteConnectorMap,
  listConnectorMap,
  listSharingRules,
  matchConnectorMembers,
  setConnectorMap,
  setSharingRule,
  CONNECTOR_MAX_ADDRESSES,
  CONNECTOR_MAX_PRINCIPALS,
  CONNECTOR_PROVIDERS,
} from './access/connector';
export type {
  ApplyConnectorAccessInput,
  ConnectorAccessReason,
  ConnectorAccessResult,
  ConnectorFailClosedCount,
  ConnectorMapKind,
  ConnectorMapOutcome,
  ConnectorMapPage,
  ConnectorMapRow,
  ConnectorPrincipal,
  ConnectorProvider,
  SetConnectorMapInput,
  SetSharingRuleInput,
  SharingRuleKind,
  SharingRuleOutcome,
  SharingRuleRow,
} from './access/connector';
export { UNKNOWN_ACCESS_SET, accessSetsFor } from './access/sets';
export { cachedSourceDocumentIds } from './cache/sources';
export type {
  AccessIdentity,
  AccessScopeRefusalReason,
  ResolveAccessScopeInput,
  ResolveAccessScopeResult,
  UploadAccessChoice,
  UploadAccessResult,
} from './tenant/access';
export type { ScopeAccessFilter } from './tenant/access';
export { invalidateReferenceRules, loadReferenceRules } from './references/load';
export { referenceKeysParams } from './references/params';
export type { LoadedReferenceRules, LoadReferenceRulesOptions } from './references/load';
export { getTerminologyAliasMap } from './terminology/aliases';
export type { TerminologyAliasMap } from './terminology/aliases';
export {
  deleteReferenceAlias,
  deleteReferenceRules,
  deleteTenantReferenceData,
  getReferenceRules,
  importReferenceAliases,
  listReferenceAliases,
  referenceFailureAnswer,
  referenceKeysEnabled,
  saveReferenceRules,
  testReferenceRules,
} from './references/service';
export type {
  ReferenceAdminInput,
  ReferenceAliasCursor,
  ReferenceAliasImportCounts,
  ReferenceAliasItem,
  ReferenceFailure,
  ReferenceLimitName,
  ReferenceTestResult,
  StoredReferenceRules,
  TenantReferenceDataDeleteResult,
} from './references/service';
export { getTerminologyLexicon, TerminologyUnavailableError } from './terminology/lexicon';
export type { TerminologyLexicon, TerminologyLexiconOptions } from './terminology/lexicon';
export {
  createEntry as createTerminologyEntry,
  deleteEntry as deleteTerminologyEntry,
  getVersions as getTerminologyVersions,
  listAudit as listTerminologyAudit,
  listEntries as listTerminologyEntries,
  setSuppression as setTerminologySuppression,
  terminologyEnabledLanguages,
  updateEntry as updateTerminologyEntry,
} from './terminology/admin';
export { exportTerminology, importKey as terminologyImportKey, importTerminology } from './terminology/import';
export type {
  TerminologyExportResult,
  TerminologyImportFormat,
  TerminologyImportInput,
  TerminologyImportMode,
  TerminologyImportResult,
} from './terminology/import';
export { previewTerminology } from './terminology/preview';
export type { TerminologyPreviewInput, TerminologyPreviewResult } from './terminology/preview';
export { TERMINOLOGY_CSV_COLUMNS, parseTerminologyCsv, serializeTerminologyCsv } from './terminology/csv';
export type { TerminologyCsvError, TerminologyCsvParseResult, TerminologyCsvRow } from './terminology/csv';
export { decideTerminologyCandidate, listTerminologyCandidates } from './terminology/candidates';
export type { DecideTerminologyCandidateResult, ListTerminologyCandidatesResult, TerminologyCandidate } from './terminology/candidates';
export type {
  TerminologyAdminEntry,
  TerminologyAdminFailed,
  TerminologyAdminFailure,
  TerminologyAuditItem,
  TerminologyEntryInput,
  TerminologyLayerVersion,
} from './terminology/admin';
export { RetrievalBackendError } from './backend/supabase-rpc';
export { getRetrievalBackend, resetRetrievalBackendForTests, setRetrievalBackendForTests } from './backend/registry';
export { createPgvectorBackend } from './backend/pgvector';
export { getV2StartupVerdict, resetV2StartupForTests, verifyV2Startup } from './v2/startup';
export { verifyLanguageSettingsAtStartup, verifyLanguagesAgainstEmbeddingProfileAtStartup } from './lang/startup';
export type { V2StartupVerdict, V2StartupStatus } from './v2/startup';
export { embedText, embedBatch } from './embeddings/openai';
export {
  getActiveProfile,
  refreshActiveProfile,
  getBackfillingProfiles,
  getStartupVerdict,
  verifyActiveEmbeddingProfileAtStartup,
  isEmbeddingProfilesEnabled,
  LEGACY_PROFILE,
  ProfileUnavailableError,
} from './embeddings/active-profile';
export type {
  EmbeddingProfile,
  EmbeddingProfileState,
  ProfileUnavailableReason,
  StartupMismatchReason,
  StartupVerdict,
} from './embeddings/active-profile';
export {
  getEmbeddingProfileStatus,
  activateEmbeddingProfile,
  rollbackEmbeddingProfile,
  setEmbeddingProfileStatus,
} from './embeddings/profile-ops';
export type {
  ActivateResult,
  EmbeddingProfileStatus,
  ProfileRefusal,
  RollbackResult,
  SetStatusResult,
} from './embeddings/profile-ops';
export {
  listChunkingProfiles,
  getChunkingCoverage,
  getChunkingProfileState,
  createChunkingProfile,
  recordChunkingDecision,
  activateChunkingProfile,
  rollbackChunkingProfile,
  ChunkingActivationRefused,
  ChunkingInputError,
} from './chunking/profile-ops';
export type {
  ChunkingCoverageRow,
  ChunkingProfileRecord,
  ChunkingProfileState,
  CreateChunkingProfileInput,
} from './chunking/profile-ops';
export { validateChunkingProfile } from './chunking/validate';
export type { ChunkingFinding, ChunkingValidationContext, ChunkingValidationResult } from './chunking/validate';
export { getChunkingSweepReport, getChunkingDecisions, ChunkingReportInvalid } from './chunking/report';
export type { ChunkingReportCode } from './chunking/report';
export { refusalCalibrationStatus, currentRefusalCalibrationStatus, currentRefusalCalibrationInputs } from './refusal/status';
export type { RefusalCalibrationStatus } from './refusal/status';
export { judgeCalibrationStatus, currentJudgeCalibrationStatus } from './judge/calibration-status';
export type { JudgeCalibrationStatus, JudgeCalibrationWarning, JudgeCalibrationCellView } from './judge/calibration-status';
export { exportCalibrationCases, judgeCalibrationMultiTenantAck } from './judge/calibration-export';
export type { CalibrationCase, CalibrationExport, CalibrationExportResult } from './judge/calibration-export';
export { AnswerCheckRequestSchema, readAnswerCheck, saveAnswerCheck } from './judge/answer-check';
export type { AnswerCheck, AnswerCheckFailure, AnswerCheckResult, AnswerCheckVerdicts } from './judge/answer-check';
export { pendingCells, proposedPendingCells, PENDING_KEY_CATEGORIES, PENDING_KEYS } from './refusal/pending';
export type { CellPending, PendingAlert, PendingChangeRecord, PendingCells } from './refusal/pending';
export type {
  Candidate,
  HistoryTurn,
  LogChannel,
  LogContext,
  LogOutcome,
  LogOutcomeValue,
  Profile,
  RetrievalCacheContext,
  RetrievalOptions,
  RetrievalResult,
  RetrievalStatus,
  RunRetrievalInput,
  StageFailureReason,
  StageOverrides,
  StageRecord,
  StageRunStatus,
} from './types';
export { resolveTenantScope } from './tenant/resolve-chat';
export type { ResolveTenantScopeInput, TenantResolveFailure, TenantResolveResult } from './tenant/resolve-chat';
export { isOrganizationMember } from './tenant/membership';
export { submitAnswerFeedback } from './generation/feedback';
export { listReviewCandidates } from './trace/review-candidates';
export type { ListReviewCandidatesResult } from './trace/review-candidates';
export type { SubmitAnswerFeedbackDeps, SubmitAnswerFeedbackInput, SubmitAnswerFeedbackResult } from './generation/feedback';
export { resolveAdminWorkspaceScope, nangoOwnerScope } from './tenant/ingest-scope';
export type {
  IngestScopeResult,
  NangoOwnerScopeInput,
  ResolveAdminWorkspaceScopeInput,
} from './tenant/ingest-scope';
export { resolveEmbedScope, parseTenantKey } from './tenant/embed';
export type { EmbedScopeFailure, EmbedScopeResult, ResolveEmbedScopeInput, TenantKey } from './tenant/embed';
export { mintVoiceToken, verifyVoiceToken, defaultVoiceTtlSeconds, VOICE_TOKEN_AUDIENCE } from './tenant/voice-token';
export type { MintVoiceTokenInput, MintVoiceTokenResult, VerifyVoiceTokenResult, VoiceTokenPayload } from './tenant/voice-token';
export { resolveVoiceScope, VOICE_SCOPE_HEADER } from './tenant/voice';
export type { ResolveVoiceScopeInput, VoiceScopeResult } from './tenant/voice';
export { assembleContext } from './context/assemble';
export type { AssembleInput, AssembleOutput, AssemblyCandidate, AssemblyDocumentRow } from './context/assemble';
export { fetchAssemblyRows } from './context/fetch-rows';
export { detectMixedVersions, versionConflictTrace, type VersionConflict } from './context/version-conflicts';
export type { AssemblyRows } from './context/fetch-rows';
export type {
  CitationLabel,
  CitationLabeler,
  ContextBlock,
  KeptBy,
  KeptChunk,
  RagMode,
  ReferencedSection,
  ReferencedState,
  SourceImage,
  UsedDocument,
} from './types';
export type { VoiceResult, VoiceResults, VoiceSourceImage } from './context/voice';
export { untaggedVoiceContext } from './context/voice';
export {
  assertQuestionLast,
  finalizePromptBudget,
  groupHistoryTurns,
  planPromptBudget,
  PromptOrderError,
  type BudgetMessage,
  type FinalizeResult,
  type PromptBudgetPlan,
} from './context/prompt-budget';
export { modelContextLength, modelFamily } from './context/model-window';
export {
  currentDocumentTokenTarget,
  OPENROUTER_COMPRESSION_OFF,
  PROMPT_BUDGET_EXCEEDED,
  promptTooLongText,
} from './context/prompt-budget-route';
export { defaultQueryContext } from './query/temporal-query-detector';
export { deriveVoiceKeywords } from './voice/keyword-fallback';
export { createEnhancedRAGPrompt } from './generation/prompt';
export {
  extractTemporaryDocuments,
  withTemporaryDocuments,
  TEMPORARY_DOCUMENT_MAX_CHARS,
  type TemporaryDocument,
} from './generation/temporary-documents';
export { answerStructureFor, answerStructureStage, decomposedAnswerEffective, decomposedAnswerFor } from './generation/decomposed-turn';
export { isOutOfScopeResult, scopeGateNoticeFor, type ScopeNotice } from './generation/scope-notice';
export {
  initialModelRoute,
  resolveRequestedModel,
  routeModel,
  type ModelRouteDecision,
  type ModelRouteTrace,
  type RequestedModelResolution,
} from './generation/model-router';
export { effectiveQueryParams } from './query/query-params';
export type { DecomposedAnswerInput } from './generation/decomposed-answer';
export type { AnswerStructure } from './generation/answer-structure';
export {
  answerLanguageInstruction,
  answerLanguageOptions,
  appendAnswerLanguage,
  contextLanguages,
  type AnswerLanguageOptions,
} from './generation/answer-language';
export {
  emptyReplyText,
  kbUnavailableLanguage,
  kbUnavailableText,
  knowledgeBaseUnavailableLanguage,
  knowledgeBaseUnavailableMessage,
  LEGACY_NO_INFORMATION_EN,
  LEGACY_NO_INFORMATION_ES,
  noInformationLanguage,
  noInformationText,
  noKnowledgeBaseResponse,
  noKnowledgeBaseResponseLanguage,
  legacyRefusalLanguage,
  refusalTextTurn,
  type RefusalLanguageInput,
} from './generation/messages';
export { readAnswerConfig, type AnswerConfig } from './generation/answer-config';
export {
  answerReserveTokens,
  decideOutputCap,
  effectiveMaxOutputTokens,
  outputCapFloor,
  resolveOutputCap,
  type OutputCapDecision,
} from './generation/output-cap';
export { CLAUDE_MAX_OUTPUT_TOKENS } from './generation/citations/claude';
export { NO_ANSWER_SENTINEL } from './generation/sentinel';
export { entityRefusalModel } from './generation/entity-refusal-model';
export { checkEntityMismatch, type EntityMismatchKind } from './generation/entity-mismatch';
export {
  answerFinishFields,
  answerTraceFields,
  createAnswerTurn,
  parseBodyChannel,
  type AnswerChannel,
  type AnswerTurn,
  type OutputGuardTurnSources,
  type TextsSource,
} from './generation/answer-turn';
export { guardChannelReply, guardSummaryText, guardVoiceTranscript } from './security/channel-reply-guard';
export { applyAnswerPipelineToText, createCalcCheckSink, type AnswerTextPipelineResult, type CalcCheckRun, type CalcCheckSink } from './generation/answer-transforms';
export { buildSentenceRecords } from './generation/sentences-record';
export { attributeSourceChunks } from './security/security-events';
export { formatGuardedLinks, linkUsageInstructions } from './security/link-section';
export type { ChannelReplyGuardInput, ChannelReplyGuardResult, SummaryGuardInput, VoiceTranscriptMessage } from './security/channel-reply-guard';
export { recordOutputGuardEvents } from './security/security-events';
export { resolveAnswerLanguage, previousTurnLanguage, type AnswerLanguageSource } from './lang/answer-language';
// Phase 5.2.1 D-76, D-87: the voice calculation route and the voice-rag calculation offer and prompt budget.
export { evaluateCalc } from './calc/evaluate';
export { runCalcChecks } from './calc/check-step';
export { calcBlocksFromRetrieval, calcFallbackLanguages, calcReviewIds, calcToolSources } from './calc/blocks';
export { operandsInSources } from './calc/check';
export {
  loadVoiceCalcSources,
  loadVoiceCalcBlocks,
  voiceCalcSources,
  labelTaggedVoiceContext,
  labelledUntaggedVoiceContext,
  MAX_VOICE_CALC_SOURCES,
  CALC_REQUEST_JSON_SCHEMA,
  type VoiceCalcSource,
} from './calc/voice-sources';
export { factorFor, promptBudgetConfig } from './context/prompt-budget-config';
export { prepareRefine, narrowToFirstBatch, runRefine, splitIntoBatches, swapDocuments } from './context/refine';
export type { PreparedRefine, RefineOutcome, RefineRequest } from './context/refine';
export { fixedText } from './lang/texts';
export { identifierSuggestionMessage } from './generation/messages';
export { IDENTIFIER_NOT_FOUND } from './v2/result';
export type { IdentifierFilterSummary } from './types';
export { readFeedbackLoopConfig } from './feedback-loop/config';
export { EMBED_FEEDBACK_AUDIENCE, mintEmbedFeedbackToken, verifyEmbedFeedbackToken } from './feedback-loop/embed-token';
export type { EmbedFeedbackTokenClaims } from './feedback-loop/embed-token';
export { readGenerationConfig } from './generation/config';
export { detectLanguage } from './lang/detect';
export type { Language } from './lang/registry';
export type { GenerationConfig } from './generation/config';
export { createCitationSession } from './generation/citations/session';
export type {
  CitationCapabilities,
  CitationFinishMetadata,
  CitationAccessCheck,
  CitationSession,
  CitationSessionInput,
  ClaudeStartInput,
  HistoryMessage,
} from './generation/citations/session';
export { mintAnswerId, scheduleAnswerFinish, scheduleCalcReviewEnqueue, shouldPersistAnswer } from './generation/answer-finish';
export type { AnswerFinishDeps, AnswerFinishInput, AnswerPendingContext, ShouldPersistAnswerInput } from './generation/answer-finish';
export { groundednessEligibility, scoreAnswerGroundedness } from './generation/groundedness';
export type {
  AnswerGroundedness,
  GroundednessEligibility,
  GroundednessEligibilityInput,
  ScoreAnswerGroundednessDeps,
  ScoreAnswerGroundednessInput,
} from './generation/groundedness';
export { claudeTurnEligibility, preRetrievalCitations, selectCitationStrategy } from './generation/citations/strategy';
export { buildAliasMap, createCitationLabeler } from './generation/citations/blocks';
export { buildCalculateTool, CALCULATE_TOOL_NAME, isServerCalculateTool } from './generation/calc-tool';
export { modelBlocksTools, turnCanUseTools } from './generation/tool-capability';
export { mayOfferCalc, shouldOfferCalcTool } from './calc/signal';
export { createCalcTraceHolder } from './calc/trace-holder';
export type { CalcTraceHolder } from './calc/trace-holder';
export { observeCalc, type CalcObserved } from './calc/observe';
export { CLAUDE_FIRST_TOKEN_TIMEOUT_MS, errorStatusOf, fallbackReasonFor, firstTokenGate } from './generation/citations/fallback';
export type { FallbackReason, FirstTokenGateResult } from './generation/citations/fallback';
export type {
  CitationRagMode,
  CitationStrategyId,
  CitationTurn,
  ClaudeIneligibleReason,
  ClaudeTurnEligibility,
  ClaudeTurnFacts,
} from './generation/citations/strategy';
export { repairOwnerMembership } from './tenant/repair-owner';
export type { RepairOwnerMembershipInput } from './tenant/repair-owner';
export { resolveDocumentRefs } from './refs/resolve';
export type { ResolveDocumentRefsInput, ResolvedDocumentRefs } from './refs/resolve';
export type { DocumentPartRef, DocumentRefsInput } from './types';
export { assembleOverviewContext, OVERVIEW_QUERY } from './context/overview';
export type { OverviewChunk, OverviewContext } from './context/overview';
export { requireRagAdmin, isAdminUser, verifyRagUser } from './tenant/admin';
export type { RagAdminDb, RagAdminResult, RequireRagAdminInput } from './tenant/admin';
export {
  ingest,
  resumeIngest,
  getIngestStatus,
  currentIngestConfig,
  unifiedIngestRefusal,
  buildSourceKey,
} from './ingest';
export type { IngestConfig } from './ingest/config';
export type {
  IngestInput,
  IngestOptions,
  IngestOrigin,
  IngestResult,
  IngestSource,
  IngestStatus,
  IngestStatusView,
  ResumeIngestOptions,
} from './ingest';
export { loadIngestConfig } from './ingest/config';
export {
  UPLOAD_APPROVAL_REQUIRES_UNIFIED,
  UploadApprovalRequiresUnifiedError,
  approvalRequiresUnified,
  assertLegacyWriteAllowed,
  legacyApprovalRefusal,
  legacyWriteRefused,
} from './ingest/approval/legacy-refusal';
export { assertCloudAllowed, CloudRefused } from './ingest/guard/cloud-budget';
export { strictPlainText } from './ingest/parsers/plain-text';
export { appendLlamaparseLanguages, legacyLlamaparseLanguages } from './ingest/routing/effective-settings';
export {
  LANGUAGE_AWARE_REQUIRES_UNIFIED,
  LanguageAwareIngestError,
  assertLegacySplitterAllowed,
  currentLegacyUploadRoute,
  legacyUploadRoute,
} from './ingest/routing/language-aware-routing';
export type { LegacyUploadRoute } from './ingest/routing/language-aware-routing';
export { findInvoices } from './retrieval/invoices';
export type { FindInvoicesDeps, InvoiceFilters, InvoiceHit } from './retrieval/invoices';
export { runChunkingBuildStep } from './ingest/rechunk/build-step';
export type { ChunkingBuildStepOptions } from './ingest/rechunk/build-step';
export { RechunkInputError, RechunkDatabaseError } from './ingest/rechunk/run';
export type { RechunkReport } from './ingest/rechunk/run';
export { getIngestStatusReport, STALE_PROCESSING_MS } from './ingest/status';
export type { IngestStatusReport } from './ingest/status';
export { IngestLedgerError, deleteJob, getJobForScope, listJobs, listJobsPage, retryJob } from './ingest/ledger';
export { runIngestionMaintenance } from './ingest/maintenance';
export type { JobsPage, ListJobsArgs } from './ingest/ledger';
export { PARSE_TIERS, ParseAdminError, listTierBounds, readBudgetView, setTierOverride } from './ingest/parse-admin';
export type { BudgetTenantUsage, BudgetView, ParseTierName, SetTierOverrideInput, TierBoundsItem, TierBoundsPair, TierOverrideView } from './ingest/parse-admin';
export { listQuarantine } from './ingest/quarantine-admin';
export { releaseQuarantined } from './ingest/quarantine-admin';
export { deleteQuarantined, listNotChecked } from './ingest/quarantine-admin';
export type {
  DeleteQuarantinedResult,
  ListQuarantineInput,
  ListNotCheckedResult,
  ListQuarantineResult,
  NotCheckedItem,
  QuarantineActionInput,
  QuarantineFailure,
  QuarantineItem,
  ReleaseQuarantinedResult,
} from './ingest/quarantine-admin';
export {
  addExemption,
  approveUpload,
  exemptionChoices,
  listExemptions,
  listPendingUploads,
  rejectUpload,
  removeExemption,
} from './ingest/approval/admin';
export type {
  AddExemptionResult,
  ApprovalFailure,
  ApproveUploadResult,
  ExemptionChoice,
  PendingUpload,
  RejectUploadResult,
  UploadExemption,
  UserDisplay,
} from './ingest/approval/admin';
export {
  createVocabularyEntry,
  DOCUMENT_VIEWS,
  listDocumentsWithScopes,
  listVocabulary,
  MAX_DOCUMENT_SCOPES,
  normalizeScopeValue,
  SCOPE_DIMENSIONS,
  scopeTagsEnabled,
  setDocumentScopes,
  updateVocabularyEntry,
} from './ingest/scopes/admin';
export type {
  DocumentView,
  ListDocumentsWithScopesResult,
  ListVocabularyResult,
  ScopeDimension,
  ScopeSuggestionItem,
  TaggedDocument,
  ScopeFailure,
  SetDocumentScopesResult,
  VocabularyEntry,
  VocabularyEntryResult,
} from './ingest/scopes/admin';
export { activeUploadVocabulary, uploadScopesEnabled, validateUploadScopes, warnUploadScopesIgnored } from './ingest/scopes/upload';
export type { UploadScopeFailure, UploadVocabularyEntry, ValidateUploadScopesResult } from './ingest/scopes/upload';
export { attributesFormField, uploadAttributesRefusal, validateUploadAttributes } from './ingest/attributes/apply';
export type { UploadAttributesRefusal, ValidateUploadAttributesResult } from './ingest/attributes/apply';
export {
  confirmSupersession,
  dismissSupersession,
  listSupersession,
  replacesConfirmedAtOnce,
  replacesEnabled,
  undoSupersession,
  validateUploadReplaces,
} from './ingest/versions/admin';
export type {
  SupersessionAdminFailure,
  SupersessionDocumentView,
  SupersessionEntry,
  UploadReplacesFailure,
  ValidateUploadReplacesResult,
} from './ingest/versions/admin';
export {
  AUTO_APPLY_MIN_CONFIDENCE,
  MAX_QUERY_LENGTH as MAX_EFFECTIVE_DATES_QUERY_LENGTH,
  MAX_VERSION_LABEL_LENGTH,
  applyEffectiveDates,
  decideEffectiveDateProposal,
  dismissEffectiveDateProposal,
  listEffectiveDateProposals,
  recordExtractedEffectiveDates,
  todayUtc as effectiveDatesTodayUtc,
} from './ingest/versions/effective-dates';
export type {
  ApplyEffectiveDatesResult,
  CurrentEffectiveDates,
  DismissEffectiveDateProposalResult,
  EffectiveDateDecision,
  EffectiveDateProposalInput,
  EffectiveDatesFailure,
  EffectiveDatesItem,
  ListEffectiveDateProposalsResult,
  RecordExtractedEffectiveDatesResult,
  StoredEffectiveDateProposal,
} from './ingest/versions/effective-dates';
export { checkUploadValidity, uploadValidityOutsideIngest, validateImportValidity, type ImportValidity } from './ingest/versions/import-validity';
export { getTranslationSettings, languageDocumentCounts, setTranslationSettings, translationCoverage, validateTranslationTargets, MAX_TRANSLATION_TARGETS } from './ingest/translate/settings';
export type {
  LanguageDocumentCount,
  SetTranslationSettingsInput,
  TranslationCoverageRow,
  TranslationSettingsError,
  TranslationSettingsFailure,
  TranslationSettingsView,
} from './ingest/translate/settings';
export { docTypePickerEnabled, resolvePickerDefault, listDocTypeDefaults, setDocTypeDefault, DocTypeDefaultsError, DOC_TYPE_DEFAULT_SOURCE_KINDS, DOC_TYPE_IDS, DOC_TYPE_CHOICES } from './ingest/profiles/doc-type-defaults';
export type { DocTypeChoice, DocTypeDefaultRow, DocTypeDefaultSourceKind, PickerDefault, SetDocTypeDefaultInput } from './ingest/profiles/doc-type-defaults';
export { getEmbeddingProfileCompleteness, embeddingProfileListFacts } from './embeddings/profile-ops';
export type { ProfileCompleteness, EmbeddingProfileListFacts } from './embeddings/profile-ops';
export {
  listBindings,
  createBinding,
  setBindingStatus,
  activateBinding,
  rollbackBinding,
  deactivateBinding,
  getBindingCompleteness,
} from './embeddings/binding-ops';
export type {
  ActivateBindingResult,
  BindingCompleteness,
  BindingListEntry,
  BindingRefusal,
  CreateBindingResult,
  DeactivateBindingResult,
  RollbackBindingResult,
  SetBindingStatusResult,
} from './embeddings/binding-ops';
export { isDomainEmbeddingsEnabled, listProfileScopes, BINDING_DOC_TYPES } from './embeddings/bindings';
export type { BindingStatus } from './embeddings/bindings';
export { listEmbeddingProfiles } from './embeddings/active-profile';
export { INGEST_SOURCES } from './ingest/types';
export { changeDocumentType } from './ingest/change-doc-type';
export { enqueueIngest, submitIngest } from './ingest/enqueue';
export type { EnqueueIngestOptions, EnqueueResult } from './ingest/enqueue';
export { scheduleIngestWake } from './ingest/wake';
export { loadQueueConfig, queueConfigFromProcessEnv } from './ingest/queue-config';
export type { QueueConfig } from './ingest/queue-config';
export { handleAdvance } from './ingest/callbacks/advance';
export { handleParseExternal } from './ingest/callbacks/parse-external';
export { handleDetectVlm } from './ingest/callbacks/detect-vlm';
export { handleTranslateCallback } from './ingest/callbacks/translate';
export { checkSidecarSecret, SIDECAR_SECRET_HEADER } from './ingest/callbacks/internal-auth';
export type { ChangeDocumentTypeFailure, ChangeDocumentTypeInput, ChangeDocumentTypeResult } from './ingest/change-doc-type';
export { scopeForAdminDocument, AdminDocumentScopeError } from './tenant/ingest-scope';
export type { AdminDocumentScopeInput } from './tenant/ingest-scope';
export { softDeleteLineage } from './ingest/soft-delete';
export { recomputeDirtyDupClusters } from './dedupe/cluster';
export type { RecomputeOutcome } from './dedupe/cluster';
export {
  createIdentifierPattern,
  deleteIdentifierPattern,
  IDENTIFIER_PATTERN_LIMITS,
  IdentifierPatternError,
  listIdentifierPatterns,
  testIdentifierPatterns,
  updateIdentifierPattern,
} from './identifiers/patterns';
export type {
  IdentifierPatternDraft,
  IdentifierPatternErrorCode,
  IdentifierPatternFinding,
  IdentifierPatternFindingCode,
  IdentifierPatternRow,
  IdentifierTestMatch,
  IdentifierTestResult,
} from './identifiers/patterns';
export { contentIdentifierNorms } from './retrieval/identifiers';
export { removeDocumentObjects } from './ingest/remove-document-objects';
export type { DocumentObjectRow } from './ingest/remove-document-objects';
export type { SoftDeleteResult, SoftDeleteFailure } from './ingest/soft-delete';
export { isPurgeTombstoned, purgeDocumentAsAdmin, purgeLineage, PURGE_ADMIN_REASON_CODES, rescrubRecentPurges, retryPendingPurgeObjects, reverifyPurgeAsAdmin, listPurgeRecords, verifyPurge } from './ingest/purge';
export type { PurgeActor, PurgeAdminReasonCode, PurgeCheck, PurgeCheckResult, PurgeDocumentAsAdminInput, PurgeFailure, PurgeLineageResult, PurgeReason, PurgeReasonCode, RescrubResult, RetryPendingResult, VerifyPurgeInput, VerifyPurgeResult, PurgeRecord, ListPurgeRecordsResult, ReverifyPurgeResult } from './ingest/purge';
export { escapeTags, REFERENCE_NOTICE, TOOL_RESULT_NOTICE, TOOL_RESULT_SENTENCE } from './context/wrap';
export { readSecurityConfig } from './security/config';
export {
  acknowledgeSecurityAlert,
  checkItemDetails,
  checkReasonOf,
  holdUploader,
  linkPreviewStatus,
  listSecurityAlerts,
  listSecurityEvents,
  listSecurityUploaders,
  readSecuritySettings,
  releaseUploaderHold,
  resolveAdminTenants,
  SECURITY_EVENT_SOURCES,
} from './security/security-admin';
export type { ReviewSnapshotReader, SecurityActor, SecurityAdminDb, SecurityFailure } from './security/security-admin';
export { injectionTraceVersions } from './security/injection-check';
export type { ToolResultGuardMode } from './security/config';
export { escapeToolOutput, scanToolOutput, wrapToolResultsForPrompt } from './security/tool-results';
export { FingerprintImpactError, computeFingerprintCoverage, computeFingerprintImpact, isSettingName } from './ingest/fingerprint/impact';
export type { FingerprintCoverage, PendingRebuild, RebuildStart } from './ingest/fingerprint/impact';
export {
  RebuildInputError,
  RebuildNotFound,
  RebuildRefused,
  RebuildUnavailable,
  activateRebuild,
  getRebuildRun,
  listRebuildRuns,
  recordRebuildEvidence,
  rollbackRebuild,
  startRebuild,
} from './ingest/rebuild/run';
export type { RebuildActivation, RebuildRunRow, RebuildRunState, StartRebuildResult } from './ingest/rebuild/run';
export { MECHANISM_COMMANDS } from './ingest/fingerprint/impact';
export { REBUILDABLE_MECHANISMS, isRebuildableMechanism } from './ingest/rebuild/plan';
export {
  effectiveLogMode,
  readTenantFeedbackSettings,
  setTenantFeedbackSettings,
  TENANT_RETRIEVAL_LOG_LEVELS,
} from './feedback-loop/settings';
export type { TenantFeedbackSettingsRow, TenantRetrievalLog } from './feedback-loop/settings';
export { purgeRetrievalLog, PurgeError } from './feedback-loop/purge';
export type { PurgeCounts } from './feedback-loop/purge';
export { isMiningWindowError, miningDisabledReason, MiningError, parseMiningDate, runMining } from './feedback-loop/mining';
export { computeFeedbackLoopStats, isStatsWindowError, MAX_STATS_WINDOW_DAYS, StatsError } from './feedback-loop/stats';
export {
  getReviewItem,
  getReviewItemWithSource,
  attachReviewSources,
  getReviewItemChunks,
  grantDomainExpert,
  isReviewItemId,
  listDomainExperts,
  listReviewItems,
  listReviewItemsWithSource,
  REVIEW_PAGE_SIZE,
  ReviewListQuerySchema,
  revokeDomainExpert,
  validateGrantTenantKey,
} from './feedback-loop/review-access';
export type { DomainExpertGrant, ReviewChunk, ReviewListQuery } from './feedback-loop/review-access';
export { openReviewSession, REVIEW_NO_STORE, reviewNotFound, reviewUnavailable } from './feedback-loop/review-route';
export { recordSourceOpened, setRefusalVote, SOURCE_OPENED_CAP } from './feedback-loop/votes';
export type { RecordSourceOpenedResult, SetRefusalVoteResult } from './feedback-loop/votes';
export {
  openRetrievalRequest,
  RETRIEVAL_NO_STORE,
  retrievalNotFound,
  retrievalUnavailable,
  traceHash,
} from './feedback-loop/retrieval-route';
export { LabelRequestSchema, normalizeQuoteText, validateAndSaveLabel } from './feedback-loop/labels';
export type { EvidenceFailureReason, LabelRequest, SaveLabelResult } from './feedback-loop/labels';
export { REVIEW_SEARCH_POOL, ReviewSearchRequestSchema, searchForReviewItem } from './feedback-loop/review-search';
export {
  buildExport,
  EXPORT_KINDS,
  exportDictionary,
  exportGolden,
  exportTraining,
  GoldenExportLineSchema,
  markExported,
  MarkExportedRequestSchema,
} from './feedback-loop/exports';
export type { ExportKind, GoldenExportLine, MarkExportedRequest, MarkItem, MarkResult } from './feedback-loop/exports';
export type { ReviewSearchHit, ReviewSearchRequest, ReviewSearchResult } from './feedback-loop/review-search';
export { hashSystemPromptTemplate } from './cache/keys';
export { cacheSourcesFromResult, scheduleCacheStore, storeCacheAnswerNow, type CacheStoreOutcome } from './cache/store-after';
export { sourceDocumentFields, type SourceDocumentFields } from './context/source-fields';
export { createSourcePageLookup, sourcePagesByDocument, type SourcePageField } from './context/source-page';
export { parseSourcePage, sourceLinksEnabled, sourceLinksLimits, type SourceLinksLimits } from './source-links/config';
export {
  originalKindOf,
  resolveOpenableOriginals,
  signOriginal,
  type OpenableOriginal,
  type OriginalKind,
  type ResolveOpenableOriginalsInput,
  type SourceLinksDb,
} from './source-links/resolve';
export type { CacheStoreFacts, CacheStoreSource, ScheduleCacheStoreInput } from './cache/store-after';
export { cacheHitMetadata, streamCachedAnswer } from './cache/hit-stream';
export { clearTenantSemanticCache, SEMANTIC_CACHE_ADMIN_TIMEOUT_MS } from './cache/admin';
export type { ClearSemanticCacheError, ClearSemanticCacheOptions, ClearSemanticCacheResult } from './cache/admin';
export { isCacheHitResult } from './v2/result';
export { topkRedundancy } from './v2/diversify';
export type { AlsoIn } from './types';
export {
  deleteBoilerplateRule,
  deleteSectionRuleSet,
  listBoilerplateRules,
  listSectionRuleSets,
  pageBoilerplateEnabled,
  RULE_FAILURE_REASONS,
  RULE_LIMIT_NAMES,
  saveBoilerplateRule,
  saveSectionRuleSet,
  sectionRulesEnabled,
  TENANT_RULE_LIMITS,
} from './ingest/rules/service';
export type {
  BoilerplateRuleResult,
  DeleteRuleResult,
  ListBoilerplateRulesResult,
  ListSectionRuleSetsResult,
  RuleAdminInput,
  RuleFailure,
  RuleFailureReason,
  RuleLimitName,
  SectionRuleSetResult,
  StoredBoilerplateRule,
  StoredSectionRuleSet,
} from './ingest/rules/service';
export { deleteAttributeDefinition, docAttributesEnabled, listAttributeDefinitions, upsertAttributeDefinition } from './ingest/attributes/schema';
export type {
  AttributeAdminError,
  AttributeAdminFailure,
  AttributeAdminInput,
  AttributeDefinitionEntry,
  AttributeDefinitionInput,
  DeleteAttributeDefinitionResult,
  ListAttributeDefinitionsResult,
  UpsertAttributeDefinitionResult,
} from './ingest/attributes/schema';
export {
  adminTenantKeys,
  claimEvalRunRequests,
  closeEvalRunRequest,
  decodeEvalRunCursor,
  EVAL_RUN_CLAIM_MAX,
  EVAL_RUN_PAGE_MAX,
  EvalRunResultSummarySchema,
  listEvalRunRequests,
  ReasonCodeSchema,
  requestTenantNightly,
  type EvalRunRequest,
} from './config-gate/eval-run-requests';
export { attributeHeaderEnabled, getHeaderTemplate, listStaleHeaderDocuments, setHeaderTemplate } from './ingest/attributes/header';
export type {
  GetHeaderTemplateResult,
  HeaderTemplate,
  HeaderTemplateError,
  HeaderTemplateFailure,
  ListStaleHeaderDocumentsResult,
  SetHeaderTemplateResult,
  StaleHeaderDocument,
} from './ingest/attributes/header';
export { renderPendingHeaders } from './ingest/attributes/apply';
export { isSecretName, RAG_AFFECTING_NAMES, ragAffectingDiff, ragSettingsCanonical, ragSettingsHash } from './config-gate/settings-hash';
export type { SettingValues } from './config-gate/settings-hash';
export {
  buildChangeRecord,
  cachedCheck,
  CHECK_CACHE_MS,
  CHECK_DIR,
  decideSave,
  insertChangeRecord,
  latestCheck,
  listChangeRecords,
  normaliseGateMode,
  OVERRIDE_REASON_MAX,
  OVERRIDE_REASON_MIN,
  readCheck,
  writeCheck,
} from './config-gate/gate-core';
export type { BuildChangeRecordInput, ChangeRecordClient, ChangeRecordRow, DecideSaveOptions, RagGateInput, SaveDecision } from './config-gate/gate-core';
export { monitorSettings } from './monitor/config';
export type { MonitorSettings, MonitorEnvInput } from './monitor/config';
export { storeSourceMonitorAlert } from './monitor/source-alert';
export type { SourceAlertKind } from './monitor/source-alert';
export { runDaily } from './monitor/daily';
export type { RunDailyOptions, RunDailyResult } from './monitor/daily';
export { deliverAlerts, deliverStoredAlerts, signWebhookBody, WEBHOOK_SIGNATURE_HEADER, WEBHOOK_TIMESTAMP_HEADER } from './monitor/deliver';
export type { DeliveryReport, StoredDeliverySummary } from './monitor/deliver';
export { setAlertStatus } from './monitor/alerts-store';
export { alertForAdmin, alertFromRow, listAlerts, MAX_ALERTS_PAGE, monitorSummary } from './monitor/alerts-read';
export type { AlertStatusFilter, ListAlertsResult, MonitorSummary } from './monitor/alerts-read';
export { evaluateLanguageDrop, LANGUAGE_DROP_RULE_ID, languageQualityForAdmin, MAX_LANGUAGE_QUALITY_DAYS } from './monitor/language-drop';
export type { LanguageQualityReport } from './monitor/language-drop';
export {
  compareRolloutLanguages,
  listRollouts,
  promoteRollout,
  RolloutRefusedError,
  rolloutRpc,
  rolloutServiceDeps,
  rolloutsEnabled,
  RolloutUnavailableError,
} from './rollout/promote';
export type { ActiveRolloutListEntry, EndedRollout, RolloutLanguageRow, RolloutPromoteResult } from './rollout/promote';
export { drainRolloutRebuildSync } from './rollout/sync-pages';
export {
  addPilotUser,
  decodePilotCursor,
  listPilotUsers,
  maskEmail,
  pilotSamplingParams,
  PilotUsersError,
  removePilotUser,
  PILOT_PAGE_SIZE,
} from './monitor/pilot-users';
export type { AddPilotUserResult, PilotUserEntry, PilotUserPage, PilotSamplingParams } from './monitor/pilot-users';
export { loadMonitorAlertsConfig } from './monitor/alerts-config';
export { driftLimits, isoWeekMonday, latestDrift, storeDriftReport } from './monitor/drift-store';
export type { DriftView, StoreDriftReportResult } from './monitor/drift-store';
export { driftInputs, DRIFT_WINDOW_DAYS } from './monitor/drift-inputs';
export type { DriftInputs, DriftInputSlice, DriftInputCluster } from './monitor/drift-inputs';
export { assignTestItems, MAX_ASSIGN_ITEMS, MAX_ASSIGN_QUESTION_CHARS } from './monitor/clusters';
export type { AssignTestItemsResult, TestItemQuestion } from './monitor/clusters';
export { allocateStrata, drawWeeklySample, loadSampleConfig, missingSamplePrerequisites, planWeeklySample, sampleStatus, sampleTenants, sampleWindow } from './monitor/sample';
export type { DrawWeeklySampleResult, SamplePrerequisite, SampleStatus, WeeklySampleConfig } from './monitor/sample';
export {
  checkEvidence,
  clearEvidence,
  enqueueReReview,
  MAX_DOCUMENT_NAME_CHARS,
  MAX_EVIDENCE_SPANS,
  MAX_QUOTE_CHARS,
  MAX_RE_REVIEW_ITEMS,
  MAX_REGISTER_ROWS,
  normalizeQuote,
  pendingEvidence,
  quoteSha256,
  registerEvidence,
  weekStart,
} from './monitor/golden-evidence';
export type { EvidenceCheckResult, EvidenceRow, EvidenceSpanInput, EvidenceSpanResult, EvidenceStatus } from './monitor/golden-evidence';
export { IMPORT_LIMITS, importQuestions, parseQuestionFile, prepareQuestions, QuestionsImportError } from './monitor/questions-import';
export type { ImportCounts, PreparedQuestions, QuestionFileFormat } from './monitor/questions-import';
export { guardAppEnvWrite, RAG_GATE_INVALID_REASON_MESSAGE, RAG_GATE_REQUIRED_MESSAGE } from './config-gate/guard';
export type { AppGuardRoute, GuardAppEnvWriteInput, GuardAppEnvWriteResult } from './config-gate/guard';
export { DRAIN_DEFAULT_BUDGET_MS, drainSlice, drainUntilEmpty } from './sync/drain';
export { toStageRetrievalOverrides } from './v2/overrides';
export type { DrainSliceOptions, DrainUntilEmptyOptions } from './sync/drain';
export { RECONCILE_DEFAULT_BUDGET_MS, reconcileSlice } from './sync/reconcile';
export type { ReconcileSliceOptions, ReconcileSliceResult } from './sync/reconcile';
export { checkVectorSyncAccess } from './sync/auth';
export type { VectorSyncAccessResult } from './sync/auth';
export { runVectorSyncSlice } from './sync/slice';
export type { RunVectorSyncSliceOptions, VectorSyncMode } from './sync/slice';
export type { RpcClient } from './backend/supabase-rpc';
export {
  buildVectorSyncStores,
  defaultStoreFactories,
  isVectorSyncTarget,
  listVectorSyncTargets,
  readEnabledTargets,
  readVectorSyncStatus,
  setVectorSyncTarget,
  VECTOR_SYNC_TARGETS,
} from './sync/targets';
export type { SetVectorSyncTargetResult, VectorStoreFactories, VectorSyncTargetFlag, VectorSyncTargetStatus } from './sync/targets';
export { resolveVectorSyncAdminRpc } from './sync/admin-rpc';
export { computeIndexCompat, envLoadedAt, INDEX_COMPAT_STORE_TIMEOUT_MS, readIndexCompat } from './backend/index-compat';
export {
  isProviderId,
  PROVIDER_IDS,
  PROVIDER_PROBE_CODES,
  PROVIDER_PROBE_MESSAGES,
  PROVIDER_PROBE_TIMEOUT_MS,
  runProviderProbe,
} from './admin/provider-probes';
export type { ProviderId, ProviderProbeCode, ProviderProbeDeps, ProviderProbeResult, RunProviderProbeOptions } from './admin/provider-probes';
export type {
  IndexCompatBackend,
  IndexCompatCode,
  IndexCompatInput,
  IndexCompatReport,
  IndexCompatView,
  IndexCompatWarning,
  ProfileStateCounts,
} from './backend/index-compat';
export type { VectorStore, VectorSyncTarget } from './sync/stores/types';
// Phase 5.2.1 plan 21: the prompt budget on the chat route (its runtime exports are listed with plan 22's above)
export type { PromptBudgetTrace } from '@/lib/rag-eval/contracts.generated';
export { getCentroidSnapshot, invalidateCentroidCache, refreshCentroidSnapshot, SCOPE_CENTROID_CACHE_TTL_MS } from './scope/centroids';
export type { CentroidSnapshot, ScopeCentroid, ScopeGroupKind } from './scope/centroids';
export { rebuildScopeCentroids, ScopeRebuildError } from './scope/build';
export { scopeGateCalibrationView } from './scope/calibration';
export type { ScopeRebuildCounts, ScopeRebuildOptions, ScopeRebuildResult } from './scope/build';
export {
  addScopeExample,
  deleteScopeExample,
  listScopeExamples,
  scopeGateStatus,
  startScopeRebuild,
  SCOPE_EXAMPLE_LIMIT,
  SCOPE_EXAMPLE_MAX_CHARS,
} from './scope/admin';
export type {
  AddScopeExampleCode,
  AddScopeExampleResult,
  DeleteScopeExampleResult,
  ListScopeExamplesResult,
  ScopeExample,
  ScopeGateStatus,
  ScopeGateStatusResult,
  StartScopeRebuildResult,
} from './scope/admin';
export { captionLegacyImage } from './ingest/legacy-image-caption';
