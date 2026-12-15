import type { NextRequest } from "next/server";
import { answer, fromThisSite } from "@/server/http";
import { readYourWrites } from "@/server/session";

/**
 * POST /api/fresh: after this phone changes the list with a server action
 * (a claim, an unclaim, *Fix tags*), its next pages read items.json fresh for
 * a minute, as they do after an add. Without it, a reload in the next few
 * seconds can reach a server whose copy is from before the change, and a
 * claimed item shows as available again.
 *
 * A route rather than part of the action: a server action that sets a cookie
 * makes Next.js reload the page, and a card claimed on the grid would vanish,
 * Undo and all, instead of staying there dimmed until the grid next loads.
 *
 * It only sets that cookie, so it needs no school code: a phone could set the
 * cookie itself anyway.
 */
export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return answer(403, { ok: false });
  await readYourWrites();
  return answer(200, { ok: true });
}
