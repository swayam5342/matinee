"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/client";
import type { CollectionSummary, TitleSummary } from "@/lib/types";
import { Modal } from "./modal";

export function CollectionDialog({ title, onClose }: { title: TitleSummary; onClose: () => void }) {
  const [collections, setCollections] = useState<CollectionSummary[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    api<{ collections: CollectionSummary[] }>("/collections")
      .then((r) => setCollections(r.collections))
      .catch((e) => setError(messageOf(e)));
  }, []);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const setMember = (id: string, member: boolean) =>
    setCollections((all) =>
      all!.map((c) =>
        c.id !== id
          ? c
          : { ...c, titleIds: member ? [...c.titleIds, title.id] : c.titleIds.filter((t) => t !== title.id) },
      ),
    );

  const toggle = (c: CollectionSummary, member: boolean) =>
    run(async () => {
      if (member) await api(`/collections/${c.id}/titles`, "POST", { titleId: title.id });
      else await api(`/collections/${c.id}/titles?titleId=${title.id}`, "DELETE");
      setMember(c.id, member);
    });

  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    run(async () => {
      const { collection } = await api<{ collection: CollectionSummary }>("/collections", "POST", {
        name: new FormData(form).get("name"),
      });
      setCollections((all) => [collection, ...(all ?? [])]);
      form.reset();
      await api(`/collections/${collection.id}/titles`, "POST", { titleId: title.id });
      setMember(collection.id, true);
    });
  }

  return (
    <Modal title="Add to collection" onClose={onClose}>
      <p className="-mt-3 mb-4 text-muted">{title.title}</p>
      {!collections && !error && <p>Loading your collections</p>}
      {collections?.length === 0 && <p>You have no collections yet. Name your first one below.</p>}
      <ul className="max-h-60 overflow-y-auto">
        {collections?.map((c) => (
          <li key={c.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-ink"
                disabled={busy}
                checked={c.titleIds.includes(title.id)}
                onChange={(e) => toggle(c, e.target.checked)}
              />
              <span className="min-w-0 break-words">{c.name}</span>
            </label>
          </li>
        ))}
      </ul>
      <form onSubmit={create} className="mt-4 flex gap-2">
        <input name="name" required maxLength={80} className="field" aria-label="New collection name" placeholder="New collection" />
        <button className="button button-quiet shrink-0" disabled={busy}>
          Create
        </button>
      </form>
      <p role="alert" className="mt-3 text-gold empty:hidden">
        {error}
      </p>
      <button className="button mt-5 w-full" onClick={onClose}>
        Done
      </button>
    </Modal>
  );
}
