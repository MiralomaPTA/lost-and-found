import { pacificDate } from "@/lib/dates";
import type { Deps } from "@/server/deps";
import { changeItems, type ClearOutSummary, type ItemsFile } from "@/server/items";
import { forgetOldPhones } from "@/server/phones";
import { forEachLimited } from "@/server/pool";

/*
 * What a clear-out forgets (spec: *Retention*). Of the list before it, only
 * the counts are kept, in items.json. Everything else that named a family or
 * said who had what goes once the list has been reset:
 * - the daily backups of items.json from before it;
 * - the clear-out archives older versions wrote, with every item and name;
 * - activity entries about items, claims or a phone's name from before it.
 *   Entries about codes, settings, dates and totals stay.
 * It also forgets phones not used in a year (phones.ts).
 *
 * The clear-out runs it right after the reset, and admin pages run it again
 * (see tidyBucket) until a run at least SETTLE_MS after the clear-out has
 * nothing left to fail. That run records the clear-out in
 * `forgotten_through`, and from then on there's nothing to do until the next
 * one. So a run that stopped partway is finished, and so is a backup or log
 * entry about the old list that was saved a moment after the reset.
 */

const BACKUP_KEY = /^backups\/items-(\d{4}-\d{2}-\d{2})\.json$/;
const ACTIVITY_KEY = /^activity\/(\d{4}-\d{2}-\d{2})\//;

/**
 * A log entry or the day's first backup is saved just after the write it
 * goes with, so one about the old list can land a moment after the reset.
 * Ones this close after it go too. (A backup of the new list saved this soon
 * goes with them, and that server makes no other backup that day.)
 */
const LATE_MS = 60 * 1000;

/** How long after a clear-out its old list counts as forgotten for good, once a run finds nothing left. */
export const SETTLE_MS = 10 * 60 * 1000;

const decoder = new TextDecoder();

/** What a past clear-out's summary keeps: no names, whatever an older version wrote. */
export function countsOnly(summary: ClearOutSummary): ClearOutSummary {
  const kept: Record<string, unknown> = { ...summary, done_by_name: "" };
  delete kept.run;
  return kept as ClearOutSummary;
}

/** An entry that says which phone did what to an item or claim, or what a phone named itself. */
function aboutFamilies(entry: unknown): boolean {
  if (typeof entry !== "object" || entry === null) return false;
  const { item_id, claim_id, action } = entry as Record<string, unknown>;
  return typeof item_id === "string" || typeof claim_id === "string" || action === "name_changed";
}

/** Deletes `keys`, a few at a time. Says how many couldn't be deleted. */
async function deleteAll(deps: Deps, keys: readonly string[]): Promise<number> {
  let failed = 0;
  await forEachLimited(keys, 16, async (key) => {
    await deps.store.delete(key).catch(() => {
      failed++;
    });
  });
  return failed;
}

/** Backups of the list from before the clear-out, and archives older versions wrote. */
async function forgetCopies(deps: Deps, doneAt: string): Promise<number> {
  const day = pacificDate(doneAt);
  const cutoff = Date.parse(doneAt) + LATE_MS;
  const backups = (await deps.store.listObjects("backups/"))
    .filter(({ key, modified }) => {
      const dated = BACKUP_KEY.exec(key)?.[1];
      // That day's backup may be the old list from that morning, or the new one from later on.
      return dated !== undefined && (dated < day || (dated === day && modified.getTime() < cutoff));
    })
    .map(({ key }) => key);
  return deleteAll(deps, [...backups, ...(await deps.store.list("archive/"))]);
}

/**
 * Log entries about families from before the clear-out. Ones from before the
 * day of the last clear-out already forgotten (`since`) were dealt with then,
 * so the entries that stay aren't read again and again.
 */
async function forgetActivity(deps: Deps, doneAt: string, since: string | undefined): Promise<number> {
  const cutoff = Date.parse(doneAt) + LATE_MS;
  const fromDay = since ? pacificDate(since) : null;
  const entries = (await deps.store.listObjects("activity/")).filter(({ key, modified }) => {
    if (modified.getTime() >= cutoff) return false;
    const day = ACTIVITY_KEY.exec(key)?.[1];
    return !fromDay || !day || day >= fromDay;
  });
  let failed = 0;
  await forEachLimited(entries, 16, async ({ key }) => {
    try {
      const stored = await deps.store.get(key);
      if (stored && aboutFamilies(JSON.parse(decoder.decode(stored.body)))) await deps.store.delete(key);
    } catch {
      // Unreadable or undeletable now: it's tried again next time.
      failed++;
    }
  });
  return failed;
}

/**
 * Forgets what's left of the list before the last clear-out, unless that's
 * done already. Each step goes ahead even if another fails. Says how many
 * things it couldn't do; they're tried again the next time it runs.
 */
export async function forgetBeforeClearOut(deps: Deps, file: ItemsFile): Promise<number> {
  const last = file.last_clear_out;
  if (!last || file.forgotten_through === last.done_at) return 0;
  let failed = 0;
  const step = async (what: string, run: () => Promise<unknown>) => {
    try {
      const left = await run();
      if (typeof left === "number") failed += left;
    } catch (error) {
      console.error(`Couldn't forget ${what}`, error);
      failed++;
    }
  };
  await step("old backups", () => forgetCopies(deps, last.done_at));
  await step("old phones", async () => void (await forgetOldPhones(deps)));
  await step("old activity", () => forgetActivity(deps, last.done_at, file.forgotten_through));
  if (failed > 0) {
    console.error(`Couldn't forget ${failed} things from before the last clear-out; they're tried again after admin pages open`);
  } else if (deps.now().getTime() >= Date.parse(last.done_at) + SETTLE_MS) {
    await step("that it's done", () =>
      changeItems(deps, (current) => {
        if (current.last_clear_out?.done_at !== last.done_at || current.forgotten_through === last.done_at) return { result: undefined };
        current.forgotten_through = last.done_at;
        // Summaries from before counts-only still name their admin.
        current.clear_outs = current.clear_outs?.map(countsOnly);
        return { value: current, result: undefined };
      }),
    );
  }
  return failed;
}
