/**
 * Runtime configuration, read once from environment variables.
 * See .env.example for the full list and README.md for how to fill it in.
 */

const env = process.env;

function required(name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

const isProduction = env.NODE_ENV === "production";

export type StorageKind = "local" | "r2";

const storage = storageKind();

/**
 * Only the two exact spellings are accepted. A typo must not quietly select
 * local storage, which on Vercel would write to the function's disk and lose
 * every change while looking like success.
 */
function storageKind(): StorageKind {
  const value = env.STORAGE ?? "local";
  if (value === "local" || value === "r2") return value;
  throw new Error(`STORAGE must be "local" or "r2", not "${value}"`);
}

export const config = {
  /** Public base URL, e.g. https://lost.example.org */
  appUrl: (env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** "local" writes to ./.data; "r2" uses the Cloudflare R2 bucket. */
  storage,
  /**
   * Shown to people who need a person: "Questions? Email …". The repo is
   * public, so the real address lives only in the host's settings: a
   * production build without it fails instead of showing a made-up address.
   */
  contactEmail: isProduction ? required("CONTACT_EMAIL") : env.CONTACT_EMAIL || "lostandfound@example.org",
  /** The PTA's own page, linked from the footer. Without it the footer names the PTA with no link. */
  ptaUrl: env.PTA_URL || null,
  localDataDir: env.LOCAL_DATA_DIR ?? ".data",
  /** How long a read of a JSON file is reused. This server's own writes refresh it at once. */
  docCacheMs: 3000,
  /**
   * The first admin code, copied to settings.json when it has none.
   * Development with local storage gets a default so the admin pages can be
   * tried without setup. Never with R2: the default is printed in the README,
   * and it must not end up as the real bucket's admin code.
   */
  initialAdminCode: env.INITIAL_ADMIN_CODE || (!isProduction && storage === "local" ? "local admin code" : null),
  timeZone: "America/Los_Angeles",
  isProduction,
};

/** R2 settings are only read when they're needed, so a local dev box needs none of them. */
export function r2Config() {
  const accountId = required("R2_ACCOUNT_ID");
  return {
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    accessKeyId: required("R2_ACCESS_KEY_ID"),
    secretAccessKey: required("R2_SECRET_ACCESS_KEY"),
    bucket: required("R2_BUCKET"),
  };
}

/**
 * The R2 settings are checked when a production server starts, and so during
 * the build too: a missing one fails the deploy, and the live site keeps the
 * last good one, instead of every request failing.
 */
if (isProduction && storage === "r2") r2Config();
