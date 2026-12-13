export const PRACTICE_COMPLETED_EVENT = "confia:practice-completed";

export function announcePracticeCompleted(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(PRACTICE_COMPLETED_EVENT));
}

export function onPracticeCompleted(handler: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  window.addEventListener(PRACTICE_COMPLETED_EVENT, handler);
  return () => window.removeEventListener(PRACTICE_COMPLETED_EVENT, handler);
}
