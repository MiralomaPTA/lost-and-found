import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 py-8 text-center">
      <h1 className="text-[26px] leading-tight font-extrabold">We can&apos;t find that page</h1>
      <p className="text-base text-muted">Nothing lives at this address. Check the link, or head back to the bin.</p>
      <p>
        <Link href="/" className="btn-primary">
          See everything in the bin
        </Link>
      </p>
    </div>
  );
}
