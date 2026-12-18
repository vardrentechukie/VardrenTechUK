/**
 * Plain-text working data the browser keeps on this device: the unsent incident draft and chat drafts.
 * It is removed on an explicit sign-out so it is not left readable on a shared or lost device. Queued writes that have not
 * reached the server (the encrypted outbox in offline-outbox.ts, and the chat send queue in chat/use-chat.ts) are never discarded here,
 * because that would silently lose records. Moving the chat queue into the encrypted outbox is recorded as outstanding work.
 */
export const plainLocalDataPrefixes = ["vardren.incident-draft", "vardren.chat.draft."] as const;

export function clearPlainLocalData(storage: Pick<Storage, "length" | "key" | "removeItem"> | undefined = typeof window === "undefined" ? undefined : window.localStorage) {
  if (!storage) return;
  const doomed: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && plainLocalDataPrefixes.some((prefix) => key.startsWith(prefix))) doomed.push(key);
  }
  for (const key of doomed) storage.removeItem(key);
}
