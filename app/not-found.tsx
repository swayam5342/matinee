import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="page flex min-h-[70dvh] flex-col items-start justify-center">
      <h1 className="text-4xl sm:text-5xl">Page not found</h1>
      <p className="mt-3 mb-6 text-lg text-muted">The address may be wrong, or the page was deleted.</p>
      <Link href="/" className="button">
        Go to the home page
      </Link>
    </div>
  );
}
