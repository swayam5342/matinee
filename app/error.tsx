"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="page flex min-h-[70dvh] flex-col items-start justify-center">
      <h1 className="text-4xl sm:text-5xl">This page did not load</h1>
      <p className="mt-3 mb-6 text-lg text-muted">The film database or our server may be down. Your saved library is not affected.</p>
      <button className="button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
