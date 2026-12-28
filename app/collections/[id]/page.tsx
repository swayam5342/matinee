import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollectionView } from "@/components/collection-view";
import { getCollection } from "@/lib/collections";

export const metadata: Metadata = { title: "Collection" };

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const collection = (await getCollection(id)) ?? notFound();
  return (
    <CollectionView
      key={`${collection.name}|${collection.items.map((i) => i.id + i.status).join()}`}
      id={collection.id}
      name={collection.name}
      initial={collection.items}
    />
  );
}
