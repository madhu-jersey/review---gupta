import { redirect } from "next/navigation";
import { BUSINESSES } from "@/config/businesses";
import { BRAND_NAME } from "@/lib/config";

export default function Home() {
  const firstActiveBusiness = BUSINESSES.find((business) => business.isActive);
  if (firstActiveBusiness) redirect(`/r/${firstActiveBusiness.slug}`);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">{BRAND_NAME}</h1>
      <p className="text-gray-600">AI Google Review Assistant for local businesses.</p>
    </main>
  );
}
