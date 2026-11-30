import Link from "next/link";
import { Card } from "@/components/ui/Primitives";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-md">
        <Card title="Page Not Found (404)" subtitle="The requested QuantaChain route does not exist.">
          <Link
            href="/"
            className="inline-block rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            Return to Dashboard
          </Link>
        </Card>
      </div>
    </div>
  );
}
