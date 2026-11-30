/** Phase 5.5 source-link UI strings (open, download, the unavailable notice). Locales other than en, zh and it use en. */
export interface SourceLinkStrings {
  openFile: string;
  openAtPage: (page: number) => string;
  downloadFile: string;
  openFileLabel: (title: string) => string;
  openAtPageLabel: (title: string, page: number) => string;
  downloadFileLabel: (title: string) => string;
  unavailableTitle: string;
  unavailableBody: string;
  unavailableKept: string;
  unavailableClose: string;
  unavailableHome: string;
}

function withTitle(title: string, fallback: string, build: (title: string) => string): string {
  return typeof title === 'string' && title.trim().length > 0 ? build(title) : fallback;
}

const EN_OPEN_AT_PAGE = (page: number) => `Open at page ${page}`;
const ZH_OPEN_AT_PAGE = (page: number) => `打开第 ${page} 页`;
const IT_OPEN_AT_PAGE = (page: number) => `Apri a pagina ${page}`;

const STRINGS: Record<string, SourceLinkStrings> = {
  en: {
    openFile: 'Open file',
    openAtPage: EN_OPEN_AT_PAGE,
    downloadFile: 'Download file',
    openFileLabel: (title) => withTitle(title, 'Open file', (t) => `Open ${t} in a new tab`),
    openAtPageLabel: (title, page) => withTitle(title, EN_OPEN_AT_PAGE(page), (t) => `Open ${t} at page ${page} in a new tab`),
    downloadFileLabel: (title) => withTitle(title, 'Download file', (t) => `Download ${t}`),
    unavailableTitle: "This source can't be opened",
    unavailableBody: 'It may have been updated or removed, or you may no longer have access to it.',
    unavailableKept: 'The answer keeps the text it quoted.',
    unavailableClose: 'You can close this tab.',
    unavailableHome: 'Go to the chat',
  },
  zh: {
    openFile: '打开文件',
    openAtPage: ZH_OPEN_AT_PAGE,
    downloadFile: '下载文件',
    openFileLabel: (title) => withTitle(title, '打开文件', (t) => `在新标签页打开 ${t}`),
    openAtPageLabel: (title, page) => withTitle(title, ZH_OPEN_AT_PAGE(page), (t) => `在新标签页打开 ${t} 的第 ${page} 页`),
    downloadFileLabel: (title) => withTitle(title, '下载文件', (t) => `下载 ${t}`),
    unavailableTitle: '无法打开这个来源',
    unavailableBody: '它可能已被更新或删除，或者你已无权访问。',
    unavailableKept: '回答中引用的原文仍然保留。',
    unavailableClose: '你可以关闭此标签页。',
    unavailableHome: '前往聊天',
  },
  it: {
    openFile: 'Apri il file',
    openAtPage: IT_OPEN_AT_PAGE,
    downloadFile: 'Scarica il file',
    openFileLabel: (title) => withTitle(title, 'Apri il file', (t) => `Apri ${t} in una nuova scheda`),
    openAtPageLabel: (title, page) => withTitle(title, IT_OPEN_AT_PAGE(page), (t) => `Apri ${t} a pagina ${page} in una nuova scheda`),
    downloadFileLabel: (title) => withTitle(title, 'Scarica il file', (t) => `Scarica ${t}`),
    unavailableTitle: 'Impossibile aprire questa fonte',
    unavailableBody: 'Potrebbe essere stata aggiornata o rimossa, oppure non hai più accesso.',
    unavailableKept: 'La risposta conserva il testo citato.',
    unavailableClose: 'Puoi chiudere questa scheda.',
    unavailableHome: 'Vai alla chat',
  },
};

export function sourceLinkStrings(language: string): SourceLinkStrings {
  return Object.prototype.hasOwnProperty.call(STRINGS, language) ? STRINGS[language] : STRINGS.en;
}
