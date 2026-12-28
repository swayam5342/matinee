"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/client";

export function NewCollection() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await api("/collections", "POST", { name: new FormData(form).get("name") });
      form.reset();
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={create} className="mt-5 mb-8 max-w-md">
      <div className="flex gap-2">
        <input name="name" required maxLength={80} className="field" aria-label="Collection name" placeholder="Name a new collection" />
        <button className="button shrink-0" disabled={busy}>
          Create
        </button>
      </div>
      <p role="alert" className="mt-2 text-gold empty:hidden">
        {error}
      </p>
    </form>
  );
}
