/**
 * The page loads the current chat from the server when `currentChatId` changes. A chat this page has just created from its own
 * message list must not be reloaded: the first save can land while the next turn is already in flight (Stop before the first
 * token, then a quick follow-up), and the server copy would replace the follow-up question and the in-flight answer.
 */
export function shouldLoadChatFromServer(chatId: string | null, createdHereChatId: string | null): boolean {
  if (!chatId) return false;
  if (chatId.startsWith('ghost-')) return false;
  return chatId !== createdHereChatId;
}
