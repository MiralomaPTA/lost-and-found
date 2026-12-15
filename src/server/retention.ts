import { pacificDate } from "@/lib/dates";
import type { Deps } from "@/server/deps";
import type { ItemsFile } from "@/server/items";
import { forEachLimited } from "@/server/pool";

/*
 * What a clear-out forgets (spec: *Retention*). Of the list before it, only
 * the counts are kept, in items.json. Everything else that named a family or
 * said who had what goes once the list has been reset:
 * - the daily backups of items.json from up to the day it ran;
 * - the clear-out archives older versions wrote, with every item and name;
 * - activity entries about items, claims or a phone's name from before it.
 *   Entries about codes, settings, dates and totals stay.
 *
 * The clear-out runs it right after the reset, and the *Clear out* tab runs
 * it again each time it opens, so a run that stopped partway is finished.
 * Phones not seen in a year are a separate sweep (phones.ts).
 */

const BACKUP_KEY = /^backups\/items-(\d{4}-\d{2}-\d{2})\.json$/;

/**
 * An activity entry is saved just after the change it records, so one about
 * the old list can land a moment after the reset. Entries this close after
 * it go too.
 */
const LATE_ENTRY_MS = 60 * 1000;

const decoder = new TextDecoder();

/** An entry that says which phone did what to an item or claim, or what a phone named itself. */
function aboutFamilies(entry: unknown): boolean {
  if (typeof entry !== "object" || entry === null) return false;
  const { item_id, claim_id, action } = entry as Record<string, unknown>;
  return typeof item_id === "string" || typeof claim_id === "string" || action === "name_changed";
}

/** Says how many files it couldn't delete; they're tried again the next time it runs. */
export async function forgetBeforeClearOut(deps: Deps, file: ItemsFile): Promise<number> {
  const last = file.last_clear_out;
  if (!last) return 0;
  const lastDay = pacificDate(last.done_at);
  const doomed = [
    // A backup dated the clear-out's day may hold the list from that morning.
    ...(await deps.store.list("backups/")).filter((key) => {
      const day = BACKUP_KEY.exec(key)?.[1];
      return day !== undefined && day <= lastDay;
    }),
    ...(await deps.store.list("archive/")),
  ];
  const cutoff = Date.parse(last.done_at) + LATE_ENTRY_MS;
  const entries = (await deps.store.listObjects("activity/")).filter((object) => object.modified.getTime() < cutoff);
  let failed = 0;
  await forEachLimited(entries, 16, async ({ key }) => {
    try {
      const stored = await deps.store.get(key);
      if (stored && aboutFamilies(JSON.parse(decoder.decode(stored.body)))) doomed.push(key);
    } catch {
      // Unreadable now: it's checked again next time.
      failed++;
    }
  });
  await forEachLimited(doomed, 16, async (key) => {
    await deps.store.delete(key).catch(() => {
      failed++;
    });
  });
  if (failed > 0) console.error(`Couldn't forget ${failed} files from before the last clear-out; they're tried again when the Clear out tab opens`);
  return failed;
}
