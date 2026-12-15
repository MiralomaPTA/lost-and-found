/**
 * Call after this phone changes the list through a server action. The server
 * then has the phone's next pages read items.json fresh for a minute, so a
 * reload right away shows the change (see /api/fresh).
 *
 * It doesn't wait. If it fails, the worst case is a reload in the next few
 * seconds showing the list from just before the change.
 */
export function readFreshAfterChange(): void {
  void fetch("/api/fresh", { method: "POST", keepalive: true }).catch(() => {});
}
