"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { inputClass, primaryButtonClass } from "@/components/styles";
import type { Item } from "@/lib/types";
import { saveItem, type ItemFormState } from "../actions";

// Next.js keeps recent pages alive; start with a fresh form on every visit
// (Back still restores what was typed).
export function ItemForm(props: Parameters<typeof ItemFormFields>[0]) {
  const { bfcacheId } = useRouter();
  return <ItemFormFields key={bfcacheId} {...props} />;
}

function ItemFormFields({ item }: { item?: Item }) {
  const [state, formAction, pending] = useActionState<ItemFormState, FormData>(
    saveItem,
    {},
  );
  const [preview, setPreview] = useState(item?.photo_url ?? null);
  const [shrinking, setShrinking] = useState(false);

  // Phone photos are huge. Shrink them before uploading so it's fast on
  // school Wi-Fi and stays under the upload limit.
  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setShrinking(true);
    try {
      const small = await shrinkImage(file, 1200);
      const files = new DataTransfer();
      files.items.add(small);
      input.files = files.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      // If shrinking fails, upload the original.
      setPreview(URL.createObjectURL(file));
    } finally {
      setShrinking(false);
    }
  }

  return (
    <form action={formAction} className="mt-4 space-y-4">
      {item && <input type="hidden" name="id" value={item.id} />}

      <label className="block">
        <span className="font-medium">Name</span>
        <input
          name="name"
          required
          maxLength={80}
          defaultValue={state.values?.name ?? item?.name}
          placeholder="Chocolate chip cookie"
          className={inputClass}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="font-medium">Price ($)</span>
          <input
            name="price"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            required
            defaultValue={
              state.values?.price ??
              (item ? (item.price_cents / 100).toFixed(2) : undefined)
            }
            placeholder="1.50"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="font-medium">In stock</span>
          <input
            name="stock"
            type="number"
            inputMode="numeric"
            step="1"
            min="0"
            required
            defaultValue={state.values?.stock ?? item?.stock}
            placeholder="20"
            className={inputClass}
          />
        </label>
      </div>

      <div>
        <span className="font-medium">Photo</span>
        <div className="mt-1 flex items-center gap-3">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt=""
              className="aspect-square w-20 rounded-lg object-cover"
            />
          )}
          <label className="flex-1 cursor-pointer rounded-lg border-2 border-dashed border-stone-300 px-3 py-4 text-center text-sm font-medium text-stone-600 active:bg-stone-50">
            {shrinking ? "Preparing photo…" : preview ? "Change photo" : "Choose photo"}
            <input
              name="photo"
              type="file"
              accept="image/*"
              onChange={handlePhoto}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || shrinking}
        className={primaryButtonClass}
      >
        {pending ? "Saving…" : item ? "Save changes" : "Add item"}
      </button>
      <Link
        href="/admin/items"
        className="block text-center text-sm font-medium text-stone-500"
      >
        Cancel
      </Link>
    </form>
  );
}

async function shrinkImage(file: File, maxSize: number): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      "image/jpeg",
      0.82,
    ),
  );
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
