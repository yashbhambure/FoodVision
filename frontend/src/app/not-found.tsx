import Link from 'next/link';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="app-panel mx-auto max-w-2xl px-6 py-10 sm:p-12 text-center">
      <Compass aria-hidden="true" className="mx-auto mb-4 h-8 w-8 text-[var(--color-accent)]" />
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-[var(--color-text-2)]">The address may have changed. You can find all FoodVision tools from the overview.</p>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-[var(--color-on-accent)]">
        Back to overview
      </Link>
    </section>
  );
}
