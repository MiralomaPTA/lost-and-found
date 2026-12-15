import { beforeEach, describe, expect, it, vi } from "vitest";

/* Reading the list fresh after this phone changes it: POST /api/fresh, and pages on another server. */
const h = vi.hoisted(() => ({ jar: new Map<string, string>(), options: new Map<string, unknown>(), deps: { current: null as unknown } }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (h.jar.has(name) ? { name, value: h.jar.get(name)! } : undefined),
    has: (name: string) => h.jar.has(name),
    set: (name: string, value: string, options?: unknown) => {
      h.jar.set(name, value);
      h.options.set(name, options);
    },
    delete: (name: string) => void h.jar.delete(name),
  }),
  headers: async () => ({ get: () => "203.0.113.7" }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect to ${url}`);
  },
}));
vi.mock("next/cache", () => ({ refresh: () => {} }));
vi.mock("next/server", () => ({ after: (task: () => unknown) => void Promise.resolve().then(task) }));
vi.mock("@/server/deps", () => ({ getDeps: async () => h.deps.current }));

import { claimAction, unclaimAction } from "@/app/actions/claims";
import { POST } from "@/app/api/fresh/route";
import { CODE_COOKIE, FRESH_COOKIE, FRESH_SECONDS, PHONE_COOKIE } from "@/server/cookies";
import type { Deps } from "@/server/deps";
import { Docs } from "@/server/docs";
import { addItem, changeItems, loadItems } from "@/server/items";
import { schoolCodeProof, setDeviceName } from "@/server/phones";
import { getItemsFile } from "@/server/session";
import { changeSchoolCode, loadSettings } from "@/server/settings";
import { PHONE_A, PHONE_B, photoNames, testDeps } from "./helpers";

const SAME_SITE = { origin: "http://localhost:3000", "x-forwarded-host": "localhost:3000" };

function post(headers: Record<string, string> = SAME_SITE) {
  return POST(new Request("http://localhost:3000/api/fresh", { method: "POST", headers }) as never);
}

let t: ReturnType<typeof testDeps>;
/** A second server on the same bucket, with the few-second cache production has. */
let other: Deps;

beforeEach(async () => {
  t = testDeps();
  other = { ...t.deps, docs: new Docs(t.store, 3000, () => t.deps.now().getTime()) };
  h.deps.current = t.deps;
  h.jar.clear();
  h.options.clear();
  await changeSchoolCode(t.deps, "otters");
  await changeItems(t.deps, (file) => {
    addItem(file, { type: "Jacket", color: "Navy", has_name: false, ...photoNames(), phoneId: PHONE_A, name: "Volunteer" }, t.deps.now());
    return { value: file, result: null };
  });
  await setDeviceName(t.deps, PHONE_B, "Lee family, Rm 12");
  h.jar.set(PHONE_COOKIE, PHONE_B);
  h.jar.set(CODE_COOKIE, schoolCodeProof(PHONE_B, await loadSettings(t.deps)));
});

describe("POST /api/fresh", () => {
  it("has this phone's next pages read the list fresh for a minute", async () => {
    const response = await post();
    expect(response.status).toBe(200);
    expect(h.jar.get(FRESH_COOKIE)).toBe("1");
    expect(h.options.get(FRESH_COOKIE)).toMatchObject({ maxAge: FRESH_SECONDS, httpOnly: true });
  });

  it("refuses a post from another site", async () => {
    const response = await post({ origin: "https://elsewhere.example", "x-forwarded-host": "localhost:3000" });
    expect(response.status).toBe(403);
    expect(h.jar.has(FRESH_COOKIE)).toBe(false);
  });
});

describe("a reload right after a change", () => {
  it("shows the claim, even from a server that read the list just before it", async () => {
    await loadItems(other);
    expect(await claimAction("L-0001")).toMatchObject({ ok: true });
    h.deps.current = other;
    // That server still has the old copy for a few seconds...
    expect((await getItemsFile()).items[0].status).toBe("available");
    // ...until the page, told the claim went through, asks for fresh reads.
    await post();
    expect((await getItemsFile()).items[0].status).toBe("claimed");
  });

  it("shows an unclaim the same way", async () => {
    const claimed = await claimAction("L-0001");
    if (!claimed.ok) throw new Error("claim failed");
    await loadItems(other);
    expect(await unclaimAction("L-0001", claimed.claimId)).toMatchObject({ ok: true });
    h.deps.current = other;
    expect((await getItemsFile()).items[0].status).toBe("claimed");
    await post();
    expect((await getItemsFile()).items[0].status).toBe("available");
  });
});
