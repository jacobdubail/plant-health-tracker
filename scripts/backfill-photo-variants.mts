/**
 * One-off: writes the `large` and `thumb` copies for Check-ins uploaded before the device
 * made them, then records their format so views switch from the original.
 *   pnpm dlx tsx scripts/backfill-photo-variants.mts [--dry-run] [--env .env.local]
 * Needs DATABASE_URL and BLOB_READ_WRITE_TOKEN. Every environment shares one DB and Blob
 * store, so this backfills production too. Safe to re-run: it only picks Check-ins
 * without copies, and overwrites a half-written copy from an earlier run.
 */
import { get, put } from "@vercel/blob";
import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";
import { eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import sharp from "sharp";
import { PHOTO_VARIANT_CONTENT_TYPES, PHOTO_VARIANT_WIDTHS, variantPathname } from "../src/lib/photo-variants";
import { checkIns } from "../src/server/db/schema";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const envIndex = args.indexOf("--env");
config({ path: envIndex >= 0 ? args[envIndex + 1] : ".env.local" });

const FORMAT = "webp" as const;
const QUALITY = 80;
const CONCURRENCY = 4;

const db = drizzle({ client: neon(process.env.DATABASE_URL!) });
const pending = await db
  .select({ id: checkIns.id, pathname: checkIns.photoPathname })
  .from(checkIns)
  .where(isNull(checkIns.photoVariants));
console.log(`${pending.length} Check-in(s) without resized copies${dryRun ? " (dry run)" : ""}`);

let done = 0;
const failed: { id: string; pathname: string; error: string }[] = [];

async function backfill({ id, pathname }: (typeof pending)[number]) {
  const original = await get(pathname, { access: "private" });
  if (!original || original.statusCode !== 200) throw new Error("original not found");
  const bytes = Buffer.from(await new Response(original.stream).arrayBuffer());
  for (const width of Object.values(PHOTO_VARIANT_WIDTHS)) {
    const target = variantPathname(pathname, width, FORMAT);
    const copy = await sharp(bytes)
      .rotate()
      .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer();
    if (dryRun) {
      console.log(`  would write ${target} (${Math.round(copy.length / 1024)} KB)`);
      continue;
    }
    await put(target, copy, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: PHOTO_VARIANT_CONTENT_TYPES[FORMAT],
    });
  }
  // Only after every copy exists, so a view never links to a missing one.
  if (!dryRun) await db.update(checkIns).set({ photoVariants: FORMAT }).where(eq(checkIns.id, id));
}

const queue = [...pending];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      try {
        await backfill(next);
        done++;
      } catch (error) {
        failed.push({ ...next, error: (error as Error).message });
      }
    }
  }),
);

console.log(`${dryRun ? "Checked" : "Backfilled"} ${done}; failed ${failed.length}`);
for (const f of failed) console.log(`  ${f.id} ${f.pathname}: ${f.error}`);
if (failed.length > 0) process.exitCode = 1;
