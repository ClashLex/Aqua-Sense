import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-10rem)] w-full flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <h1 className="font-mono text-4xl font-semibold text-[var(--fg)] mb-2">
          404
        </h1>
        <p className="text-sm text-[var(--fg-muted)] mb-6">
          The page you requested could not be found.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Back to Overview</Link>
        </Button>
      </div>
    </div>
  );
}
