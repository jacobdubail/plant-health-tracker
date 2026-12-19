import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      {/* Clerk reads the URL on the client; Suspense lets the shell prerender. */}
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
