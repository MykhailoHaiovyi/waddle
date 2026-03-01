import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Hero } from "@/components/landing/hero";
import { FeatureList } from "@/components/landing/feature-list";
import { LoginButton } from "@/components/landing/login-button";

export default async function LandingPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-8 pb-12 text-center">
      <Hero />
      <FeatureList />
      <LoginButton />
      <p className="mt-4 text-[0.6875rem] text-text-muted">
        Free to start · No credit card required
      </p>
    </main>
  );
}
