import { SignOutButton } from "@clerk/nextjs";
import { Suspense } from "react";

export default function NotAuthorizedPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">This app is private</h1>
      <p className="text-muted">Your account isn&apos;t allowed to use it.</p>
      <Suspense>
        <SignOutButton>
          <button className="rounded-full bg-foreground px-4 py-2 text-background">Sign out</button>
        </SignOutButton>
      </Suspense>
    </main>
  );
}
