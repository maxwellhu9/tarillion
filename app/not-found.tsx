import Link from "next/link";
import Header from "@/components/header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/** Unmatched routes and `notFound()` land here, outside the (site) layout. */
export default function NotFound() {
  return (
    <div className="flex h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <Card>
          <CardContent className="space-y-3 pt-6">
            <h1 className="font-display text-2xl font-bold">
              This page doesn&apos;t exist.
            </h1>
            <Button asChild size="lg">
              <Link href="/">Go home</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
