import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";
import { dayLabel } from "@/lib/dates";
import { config } from "@/server/config";
import { getDeps } from "@/server/deps";
import { getItemsFile, getVisitor } from "@/server/session";
import { nextClearOutFor, openClaimCount } from "@/server/views";

export const metadata: Metadata = { title: "How it works · Lost & Found" };

const SECTIONS = [
  { id: "find", label: "Finding" },
  { id: "add", label: "Adding" },
  { id: "clear-outs", label: "Clear-outs" },
  { id: "phone", label: "School code" },
  { id: "privacy", label: "Privacy" },
];
const ADMIN_SECTION = { id: "admins", label: "For admins" };

/**
 * The help page (spec, *Screens*): how it works, and the address for
 * questions. It needs no school code, so a phone on the code screen can
 * follow the footer's link here. Where the bin is and the next clear-out date
 * show only on phones that are in. The part for admins shows only on admin
 * phones: the app never mentions admins to families.
 */
export default async function HelpPage() {
  const visitor = await getVisitor();
  const sections = visitor.isAdmin ? [...SECTIONS, ADMIN_SECTION] : SECTIONS;
  const file = visitor.canBrowse ? await getItemsFile() : null;
  const clearOut = file ? nextClearOutFor(visitor.settings, file, (await getDeps()).now()) : null;
  const bin = visitor.canBrowse ? `the Lost & Found bin ${visitor.settings.bin_description}` : "the Lost & Found bin";
  const email = <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3">
      <div className="-mx-4 -mt-6 flex flex-col gap-3 border-b border-line bg-white px-4 pt-5 pb-4 sm:mx-0 sm:mt-0 sm:rounded-2xl sm:border">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[26px] leading-tight font-extrabold">How it works</h1>
          <p className="text-[15px] leading-relaxed text-muted">
            Lost something at school? Look here first. Everything in the bin gets a photo. See something of yours? Claim it, then grab it from the bin.
          </p>
        </div>
        <nav aria-label="On this page">
          <ul className="flex flex-wrap gap-1.5">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-flex h-10 items-center rounded-full border border-field bg-white px-3 text-sm font-bold text-ink no-underline hover:bg-page hover:text-ink"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {!visitor.canBrowse &&
        (visitor.isOpen ? (
          <p className="notice bg-brand-soft text-brand-dark">
            {/* One span: a notice lays out its children side by side. */}
            <span>
              You&apos;ll find the school code in the Dragon Digest and on the sign at the bin. <Link href="/">Enter it here</Link>.
            </span>
          </p>
        ) : (
          <p className="notice bg-warn-soft text-warn">The Lost & Found isn&apos;t open yet. Watch the Dragon Digest to hear when it is.</p>
        ))}

      <Section id="find" title="Find what's yours">
        <Bullets>
          <li>
            Scroll through the photos. The newest are at the top. You can filter by type or color. <strong>Has a name</strong> shows things with a name written on them, and{" "}
            <strong>New this week</strong> shows what just came in.
          </li>
          <li>
            Spot something of yours? Tap <strong>This is mine</strong>. It moves to <strong>My items</strong>, and nobody else can claim it. Tapped the wrong one? Tap{" "}
            <strong>Undo</strong>.
          </li>
          <li>Then pick it up from {bin}. Nobody checks, so please take only what&apos;s yours.</li>
          <li>
            See something that belongs to a friend? Open it and tap <strong>Send to a friend</strong>. They&apos;ll get the photo and a link.
          </li>
          <li>
            Went to the bin and it wasn&apos;t there? Tap <strong>It wasn&apos;t there</strong> in My items. We&apos;ll take it off the list. If it turns up, we&apos;ll put it
            back.
          </li>
          <li>
            Changed your mind? Tap <strong>Unclaim</strong> in My items. It goes back on the grid.
          </li>
          <li>
            The first time you claim or add something, we&apos;ll ask for a name. &ldquo;Lee family, Rm 12&rdquo; is a good example. Only the PTA sees it. You can change
            it in My items.
          </li>
        </Bullets>
      </Section>

      <Section id="add" title="Add something from the bin">
        <Bullets>
          <li>
            Anyone can add something from the bin. Tap <strong>Add</strong> at the bottom. It shows up on the grid right away.
          </li>
          <li>
            <strong>Bulk add</strong> is for a big pile. Snap a photo, then tap the type and the color. Tapping the color saves it. The type stays picked for the next one. On
            the plain backdrop at the photo spot, photos crop themselves.
          </li>
          <li>
            <strong>Add one from a photo</strong> is for a picture you already took. Pick the photo and crop it. Tap a type and a color. Then tap{" "}
            <strong>Add to the grid</strong>.
          </li>
          <li>
            Please keep name labels out of the photo. Turn them away from the camera, or crop them out. Everyone with the school code can see the photos. Turn on{" "}
            <strong>Has a name</strong> instead.
          </li>
          <li>Phones, keys, wallets, glasses and medicine go to the office, not here.</li>
          <li>
            Made a mistake? In bulk add, tap the item in the strip at the top, then tap <strong>Undo</strong>. That works until you leave bulk add. After adding one from a
            photo, <strong>Undo</strong> works until you pick another photo or leave. After that, email {email} and we&apos;ll take it down.
          </li>
          <li>
            Wrong type or color? Open the item and tap <strong>Fix tags</strong>. Anyone can do it, and the change shows right away.
          </li>
        </Bullets>
      </Section>

      <Section id="clear-outs" title="Clear-outs">
        <Bullets>
          <li>
            On the second Friday of each month, volunteers donate what&apos;s left in the bin.
            {clearOut && (clearOut.overdue ? ` The ${dayLabel(clearOut.date)} one is running late. It could happen any day now.` : ` The next one is ${dayLabel(clearOut.date)}.`)}
          </li>
          <li>The grid gives you a heads-up the week before. Pick up your claimed things by then. Everything in the bin goes, even claimed things.</li>
          <li>After a clear-out, the list starts fresh. So does My items.</li>
        </Bullets>
      </Section>

      <Section id="phone" title="The school code and this phone">
        <Bullets>
          <li>You&apos;ll find the school code in the Dragon Digest and on the sign at the bin. Enter it once, and this phone remembers it. You don&apos;t need an account.</li>
          <li>
            <strong>My items</strong> lives on this phone. On another phone or browser, it starts out empty. Clearing this browser&apos;s data empties it too. Your claims
            still count, though.
          </li>
          <li>If the PTA changes the code, this phone will ask for the new one. Your My items stays put.</li>
        </Bullets>
      </Section>

      <Section id="privacy" title="Privacy: what we keep">
        <Bullets>
          <li>
            We keep the name you give us and a random ID for this phone. The ID lives in a cookie. We also keep the photos, when this phone last used the app, and who
            added, claimed or fixed the tags on each item.
          </li>
          <li>We never ask for your email, and the app never sends any.</li>
          <li>
            Anyone with the school code can see the photos and their tags. That includes any name you can read in a photo. Only the PTA sees the names you give us.
          </li>
          <li>
            Each clear-out deletes the old list. That means its photos, the names on it, and who added or claimed what. All we keep is the counts, like how many things
            were donated.
          </li>
          <li>If a phone hasn&apos;t opened the app in a year, the next clear-out forgets it, name and all.</li>
        </Bullets>
      </Section>

      <section aria-labelledby="h-questions" className="card flex flex-col gap-1.5 p-4">
        <h2 id="h-questions" className="text-[17px] font-extrabold">
          Questions or concerns?
        </h2>
        <p className="text-[15px] leading-relaxed text-body">Email {email}.</p>
      </section>

      {/* Only on admin phones: families never see admins mentioned. */}
      {visitor.isAdmin && <AdminHelp />}

      {file && <BottomNav openClaims={openClaimCount(file, visitor.phoneId)} />}
    </div>
  );
}
/** The part for admins, shown only on admin phones. */
function AdminHelp() {
  return (
    <section id="admins" aria-labelledby="h-admins" className="card flex scroll-mt-4 flex-col gap-4 p-4">
      <div className="flex flex-col gap-1.5">
        <span className="role-badge self-start">PTA admins</span>
        <h2 id="h-admins" className="text-[22px] leading-tight font-extrabold">
          For admins
        </h2>
      </div>

      <Part title="Admin phones">
        <p>
          This phone is an admin. Want to add another admin? Give them the admin code from Settings. They tap <Link href="/code">Enter a new code</Link> at the bottom of
          any page, then type it in the code box. The box takes either code. Families never see admins mentioned, and the box doesn&apos;t say it takes a second code.
        </p>
        <p>
          A phone stays an admin until the admin code changes. To step down, tap <strong>Leave admin</strong> on Settings.
        </p>
      </Part>

      <Part title="Items" href="/admin/items">
        <p>
          Everything since the last clear-out, sorted by status. Each item shows its number and who added it. Tap one to fix its tags, <strong>Replace photo</strong> or{" "}
          <strong>Remove</strong> it. Removing asks for a reason. You can restore a removed item until the next clear-out.
        </p>
      </Part>

      <Part title="Claims" href="/admin/claims">
        <p>
          <strong>Reported missing</strong> sits at the top. It lists what families marked It wasn&apos;t there. If one turns up in the bin, tap <strong>Restore</strong>.
        </p>
        <p>
          Below that are recent claims. Each shows the family&apos;s name and a phone code. The code tells apart two phones with the same name.{" "}
          <strong>Undo claim</strong> puts an item back on the grid. You can add a note for the family.
        </p>
        <p>
          Removing an item, replacing a photo or undoing a claim? You get a few seconds to tap <strong>Undo</strong>.
        </p>
      </Part>

      <Part title="Clear out" href="/admin/clear-out">
        <p>
          On the second Friday, volunteers bag up the whole bin and donate it. Then an admin taps <strong>Clear out</strong>. Items still on the list count as donated. Open
          claims count as picked up. A new list starts.
        </p>
        <p>
          The app keeps only the counts. The photos, the names and the old list are all deleted. There&apos;s no undo, so wait until the bin is empty.
        </p>
        <p>
          Nothing happens on its own. Until someone taps it, families see &ldquo;Any day now&rdquo; and admins see a warning. School closed that Friday?{" "}
          <strong>Move</strong> or <strong>Skip</strong> the date. <strong>Put back</strong> undoes either one.
        </p>
      </Part>

      <Part title="Settings" href="/admin/settings">
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong>School code.</strong> Change it at the start of each school year, or sooner if it gets out beyond the school. Then update the sign at the bin. Every family
            phone will ask for the new one.
          </li>
          <li>
            <strong>Admin code.</strong> It&apos;s shown so you can pass it on. To take away someone&apos;s access, change it. Then give the new code to the admins who should
            keep it. Every other admin phone goes back to normal within seconds.
          </li>
          <li>
            <strong>Types and colors.</strong> Rename one, and the items change with it. Hide one, and it stops showing up as a choice. Items that already have it keep it.
          </li>
          <li>
            <strong>Current list (CSV)</strong> opens in a spreadsheet. It shows who added and claimed each item.
          </li>
        </ul>
      </Part>

      <p className="text-sm leading-relaxed text-muted">Every change is logged with the phone that made it.</p>
    </section>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className="card flex scroll-mt-4 flex-col gap-2 p-4">
      <h2 id={`h-${id}`} className="text-[17px] font-extrabold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Bullets({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed text-body">{children}</ul>;
}

/** One admin tab: its name, linked to the tab, and what it's for. */
function Part({ title, href, children }: { title: string; href?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 text-[15px] leading-relaxed text-body">
      <h3 className="text-base font-extrabold text-ink">{href ? <Link href={href}>{title}</Link> : title}</h3>
      {children}
    </div>
  );
}
