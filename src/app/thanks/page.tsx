import Link from "next/link";
import { Suspense } from "react";

export default function ThanksPage({ searchParams }: PageProps<"/thanks">) {
  return (
    <div className="rounded-xl bg-white p-6 text-center shadow-sm">
      <h1 className="text-2xl font-bold">You&apos;re all set!</h1>
      <Suspense>
        <OrderDetails searchParams={searchParams} />
      </Suspense>
      <Link
        href="/"
        className="mt-6 inline-block rounded-lg bg-amber-500 px-5 py-3 font-bold text-white"
      >
        Back to the shop
      </Link>
    </div>
  );
}

async function OrderDetails({
  searchParams,
}: Pick<PageProps<"/thanks">, "searchParams">) {
  const { order, meet } = await searchParams;
  return (
    <>
      {order && (
        <p className="mt-4">
          Your order number is
          <span className="mt-1 block text-5xl font-bold text-amber-600">
            #{order}
          </span>
        </p>
      )}
      {meet && (
        <p className="mt-4 text-stone-600">
          We&apos;ll meet you: <strong>{meet}</strong>
        </p>
      )}
      <p className="mt-4 text-sm text-stone-500">
        Take a screenshot of this page so you remember your number.
      </p>
    </>
  );
}
