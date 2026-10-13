import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="mx-auto max-w-sm rounded-xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold">Admin login</h1>
      <Suspense>
        <NotAdminNotice searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </div>
  );
}

async function NotAdminNotice({
  searchParams,
}: Pick<PageProps<"/admin/login">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "not-admin") return null;
  return (
    <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
      That account isn&apos;t on the admin list.
    </p>
  );
}
