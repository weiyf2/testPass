export class StreamManager {
  private readonly streams = new Map<string, AbortController>();

  create(messageId: string): AbortController {
    const existing = this.streams.get(messageId);
    if (existing) existing.abort();
    const controller = new AbortController();
    this.streams.set(messageId, controller);
    return controller;
  }

  abort(messageId: string): boolean {
    const controller = this.streams.get(messageId);
    if (!controller) return false;
    controller.abort();
    return true;
  }

  delete(messageId: string): void {
    this.streams.delete(messageId);
  }

  has(messageId: string): boolean {
    return this.streams.has(messageId);
  }
}
