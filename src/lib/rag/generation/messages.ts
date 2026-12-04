import { previousTurnLanguage, resolveAnswerLanguage, type TurnMessage } from '../lang/answer-language';
import { detectLanguageWithConfidence } from '../lang/detect';
import { getLanguagePack } from '../lang/registry';
import { getLanguageSettings, languageVariablesUnset } from '../lang/settings';
import { fixedText } from '../lang/texts';
import type { TextsSource } from './answer-turn';

const UNAVAILABLE_MESSAGES: Record<string, string> = {
  en: 'The knowledge base is temporarily unavailable. Please try again in a moment.',
  zh: '知识库暂时无法访问，请稍后再试。',
  it: 'La base di conoscenza non è al momento disponibile. Riprova tra poco.',
  es: 'La base de conocimiento no está disponible temporalmente. Inténtalo de nuevo en un momento.',
};

/** The language code knowledgeBaseUnavailableMessage renders for a requested language; never the requested string itself. */
export function knowledgeBaseUnavailableLanguage(language: string): string {
  return Object.prototype.hasOwnProperty.call(UNAVAILABLE_MESSAGES, language) ? language : 'en';
}

export function knowledgeBaseUnavailableMessage(language: string): string {
  return UNAVAILABLE_MESSAGES[knowledgeBaseUnavailableLanguage(language)];
}

const LEGACY_BASE_LANGUAGE = 'en';
const SPANISH = 'es';
const SPANISH_MARKS = /[¿¡]/;
const SPANISH_WORDS = /\b(qué|como|cómo|cuándo|dónde|por qué|porque|quién|cuál|cuánto|para qué|el|la|los|las|un|una|es|son|está|están|puede|puedo|hacer|tiene|tengo|hay|sobre|con|sin|desde|hasta|después|antes|mientras|aunque|entonces|también|además|ahora|hoy|ayer|mañana|aquí|allí|muy|más|menos|todo|nada|algo|alguien|nadie)\b/g;

/** A registry language detected by its stopwords (Latin-script packs), other than the legacy base language. */
function stopwordRegistryLanguage(code: string | null): code is string {
  if (!code || code === LEGACY_BASE_LANGUAGE) return false;
  return (getLanguagePack(code)?.stopwords.detection.length ?? 0) > 0;
}

/** Detection-stopword hits of one registry language in a text (the words detect.ts counts). */
function stopwordHits(text: string, code: string): number {
  const stopwords = new Set(getLanguagePack(code)?.stopwords.detection ?? []);
  if (stopwords.size === 0) return 0;
  let hits = 0;
  for (const match of text.toLowerCase().matchAll(/\p{L}+/gu)) {
    if (stopwords.has(match[0])) hits += 1;
  }
  return hits;
}

/**
 * The legacy text-source language of a strict refusal and the unavailable message (languages unset or RAG_REGISTRY_TEXTS off).
 * A non-English UI language is kept. On an English UI a question whose registry detection-stopword language (other than English)
 * has more hits than the Spanish word list answers in that language; otherwise today's Spanish heuristic decides.
 */
export function legacyRefusalLanguage(question: string, uiLanguage: string): string {
  if (uiLanguage !== LEGACY_BASE_LANGUAGE) return uiLanguage;
  if (!question) return LEGACY_BASE_LANGUAGE;
  if (SPANISH_MARKS.test(question)) return SPANISH;
  const spanishHits = question.toLowerCase().match(SPANISH_WORDS)?.length ?? 0;
  const detected = detectLanguageWithConfidence(question);
  if (detected.confident && stopwordRegistryLanguage(detected.language) && stopwordHits(question, detected.language) > spanishHits) {
    return detected.language;
  }
  return spanishHits > 0 ? SPANISH : LEGACY_BASE_LANGUAGE;
}

/** The language code noKnowledgeBaseResponse renders for a requested language; never the requested string itself. */
export function noKnowledgeBaseResponseLanguage(language: string): string {
  if (language === SPANISH) return SPANISH;
  return stopwordRegistryLanguage(language) ? language : LEGACY_BASE_LANGUAGE;
}

/** Today's English strict refusal (moved verbatim from the chat route); registry `notices.no_information` (en) equals it (D-10). */
export const LEGACY_NO_INFORMATION_EN = `# Information Not Available

## Knowledge Base Status
- I couldn’t find this information in your knowledge base.
- Web search is turned off, so I can’t look it up online.

Would you like me to turn on web search and check? Do you want to upload a document that contains this information? Is there a specific detail you want me to focus on?`;

/** Today's Spanish strict refusal; the registry has no Spanish pack, so it serves only the legacy text source (D-10). */
export const LEGACY_NO_INFORMATION_ES = `# Información no disponible

## Estado de la base de conocimiento
- No encontré esta información en tu base de conocimiento.
- La búsqueda web está desactivada, así que no puedo consultarla en línea.

¿Quieres que active la búsqueda web para verificarlo? ¿Prefieres subir un documento con esa información? ¿Hay algún detalle específico que deba buscar?`;

/** The strict-mode "information not available" answer (knowledge base empty for the query, web search off). */
export function noKnowledgeBaseResponse(language: string): string {
  const rendered = noKnowledgeBaseResponseLanguage(language);
  if (rendered === SPANISH) return LEGACY_NO_INFORMATION_ES;
  // A Latin-script registry language other than English reads its registry text (the legacy tables have none)
  return rendered === LEGACY_BASE_LANGUAGE ? LEGACY_NO_INFORMATION_EN : fixedText('notices.no_information', rendered);
}

/** The part of an AnswerTurn the fixed texts read; `answerLanguage` is set whenever `textsSource` is `registry`. */
export interface FixedTextTurn {
  readonly textsSource: TextsSource;
  readonly answerLanguage: string | null;
}

function registryLanguage(turn: FixedTextTurn | null | undefined): string | null {
  return turn?.textsSource === 'registry' && turn.answerLanguage ? turn.answerLanguage : null;
}

export interface RefusalLanguageInput {
  question: string;
  /** The request's messages, the current question last. */
  history: readonly TurnMessage[];
  uiLanguage: string | null | undefined;
}

/**
 * The text turn of a strict refusal or the unavailable message. A turn already on registry texts is kept. Otherwise, while the
 * languages are configured, the refusal speaks the question's language among the enabled ones, by the D-09 chain (previous turn, UI
 * language, primary), with registry texts. With the languages unset (D-02) the turn is returned unchanged and no detector runs.
 */
export function refusalTextTurn(turn: FixedTextTurn, input: RefusalLanguageInput): FixedTextTurn {
  if (registryLanguage(turn) || languageVariablesUnset()) return turn;
  const settings = getLanguageSettings();
  if (!settings.configured || !settings.primary) return turn;
  const enabled = settings.languages;
  const resolved = resolveAnswerLanguage({
    question: input.question,
    previousTurnLanguage: previousTurnLanguage(input.history, enabled),
    uiLanguage: input.uiLanguage,
    enabled,
    primary: settings.primary,
  });
  return { textsSource: 'registry', answerLanguage: resolved.language };
}

/** D-10: the strict refusal; legacy source keeps today's UI-language and Spanish-heuristic choice, registry reads the answer language. */
export function noInformationText(turn: FixedTextTurn | null | undefined, legacyLanguage: string): string {
  const language = registryLanguage(turn);
  return language ? fixedText('notices.no_information', language) : noKnowledgeBaseResponse(legacyLanguage);
}

/** The language code noInformationText renders. */
export function noInformationLanguage(turn: FixedTextTurn | null | undefined, legacyLanguage: string): string {
  return registryLanguage(turn) ?? noKnowledgeBaseResponseLanguage(legacyLanguage);
}

/** D-10: the knowledge-base-unavailable message, by the same rule as noInformationText. */
export function kbUnavailableText(turn: FixedTextTurn | null | undefined, legacyLanguage: string): string {
  const language = registryLanguage(turn);
  return language ? fixedText('notices.kb_unavailable', language) : knowledgeBaseUnavailableMessage(legacyLanguage);
}

/** The language code kbUnavailableText renders. */
export function kbUnavailableLanguage(turn: FixedTextTurn | null | undefined, legacyLanguage: string): string {
  return registryLanguage(turn) ?? knowledgeBaseUnavailableLanguage(legacyLanguage);
}

const EMPTY_REPLY_MESSAGES: Record<string, string> = {
  en: 'I could not produce an answer this time. Please try again or rephrase your question.',
  zh: '这次未能生成回答，请重试或换个问法。',
  it: 'Questa volta non sono riuscito a generare una risposta. Riprova o riformula la domanda.',
  es: 'Esta vez no pude generar una respuesta. Inténtalo de nuevo o reformula la pregunta.',
};

/** The notice streamed as an error part when the model finished without any text or tool call. */
export function emptyReplyText(turn: FixedTextTurn | null | undefined, legacyLanguage: string): string {
  const language = registryLanguage(turn) ?? legacyLanguage;
  return EMPTY_REPLY_MESSAGES[Object.prototype.hasOwnProperty.call(EMPTY_REPLY_MESSAGES, language) ? language : 'en'];
}

const IDENTIFIER_SUGGESTION_MESSAGES: Record<string, (list: string) => string> = {
  en: (list) => `No passage names the identifier you asked about. Closest existing identifiers: ${list}.`,
  zh: (list) => `没有找到提到您所问标识符的内容。最接近的现有标识符：${list}。`,
  it: (list) => `Nessun passaggio cita l'identificativo richiesto. Identificativi esistenti più vicini: ${list}.`,
};

const SUGGESTION_UNSAFE = /[\p{Cc}\p{Cf}<>`]/gu;

/**
 * D-31: the localized sentence that names up to three existing identifiers of the caller's tenant (zh, en, it; other languages en).
 * Suggestions are rendered as plain text without markup or control characters; no suggestion gives an empty string.
 */
export function identifierSuggestionMessage(language: string | null | undefined, suggestions: readonly string[] | undefined): string {
  const list = (suggestions ?? [])
    .map((value) => value.replace(SUGGESTION_UNSAFE, '').trim())
    .filter((value) => value.length > 0)
    .slice(0, 3);
  if (list.length === 0) return '';
  const key = language && Object.prototype.hasOwnProperty.call(IDENTIFIER_SUGGESTION_MESSAGES, language) ? language : 'en';
  return IDENTIFIER_SUGGESTION_MESSAGES[key]!(list.join(key === 'zh' ? '、' : ', '));
}
