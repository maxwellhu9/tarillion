import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SignInPrompt({ message }: { message: string }) {
  return (
    <div className="space-y-3">
      <p>{message}</p>
      <Button asChild>
        <Link href="/login">Sign in</Link>
      </Button>
    </div>
  );
}
