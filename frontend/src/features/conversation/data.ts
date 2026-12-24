import { ApiError } from '../../lib/data/client';
import { abortSseLive, loadSessionMessages, startTaskLive } from '../../lib/data/domains/chat';
import type { ChatMessage } from '../../lib/data/types';
import { capMessages, nextId, useStore } from '../../lib/store/store';
import { initialHistory } from './store';

// Errors that mean the gateway refused the rewind and left the conversation as it was.
const REFUSED = new Set(['turn_not_found', 'memory_busy', 'daily_cap_reached']);
const SESSION_ENDED_MESSAGE =
  "This conversation's session has ended, so Hachi didn't change the message.";

/** Keep the read-only transcript out of the live stream, even if the request finishes late. */
export function openPastConversation(sessionId: string, onUnavailable: () => void): () => void {
  const { hydrate, showToast } = useStore.getState();
  let closed = false;

  void loadSessionMessages(sessionId).then(
    (messages) => {
      if (closed) return;
      if (messages === null) {
        showToast('Session not found. Showing the current conversation', 'info');
        onUnavailable();
        return;
      }
      hydrate({ pastConversation: { sessionId, messages: capMessages(messages) } });
    },
    () => {
      if (closed) return;
      showToast('Could not load session history', 'blocked');
      onUnavailable();
    },
  );

  return () => {
    closed = true;
    hydrate(initialHistory);
  };
}

/**
 * Replace one of your messages, and everything after it, with an edited version.
 *
 * The gateway rewinds the conversation to just before the message's turn, then runs
 * the edit as a new turn. If it refuses, the conversation is put back as it was.
 * Resolves once the send and any handling of its failure are done.
 */
export function editMessage(messageId: number, text: string): Promise<void> {
  const { messages, streaming, hydrate } = useStore.getState();
  const index = messages.findIndex((m) => m.id === messageId);
  const turn = index >= 0 ? messages[index].turn : undefined;
  const edited = text.trim();
  if (!turn || streaming || !edited) return Promise.resolve();

  const youId = nextId();
  const hachiId = nextId();
  hydrate({
    streaming: true,
    inContext: null,
    messages: [
      ...messages.slice(0, index),
      { id: youId, role: 'you', text: edited, cards: [], ts: Date.now(), rewindTo: turn.turnId },
      { id: hachiId, role: 'hachi', text: '', cards: [], ts: Date.now() },
    ],
  });
  return startTaskLive(edited, hachiId, [], {
    rewindTo: turn.turnId,
    onFailure: (err, sessionEnded) => restoreUnchanged(err, sessionEnded, hachiId, messages, index),
  });
}

/**
 * Put the conversation back when the gateway didn't change it: it refused the rewind,
 * or the send found the edit's session ended, which the chat loader decides.
 *
 * A turn the gateway no longer knows can't be rewound to, and neither can older ones,
 * since it forgets the oldest first, so those messages lose Edit.
 * Returns whether this handled the failure; other failures keep the usual error and Retry.
 */
function restoreUnchanged(
  err: unknown,
  sessionEnded: boolean,
  hachiId: number,
  before: ChatMessage[],
  editedIndex: number,
): boolean {
  const refusal = err instanceof ApiError && err.code && REFUSED.has(err.code) ? err : null;
  if (!sessionEnded && !refusal) return false;
  const { messages, hydrate, showToast } = useStore.getState();
  // After a switch to another conversation, leave that one alone.
  if (!messages.some((m) => m.id === hachiId)) return true;
  const restored =
    refusal?.code === 'turn_not_found'
      ? before.map((m, i) => (i <= editedIndex && m.turn ? { ...m, turn: undefined } : m))
      : before;
  abortSseLive();
  hydrate({ messages: restored, streaming: false });
  showToast(refusal ? refusal.message : SESSION_ENDED_MESSAGE, 'blocked');
  return true;
}
