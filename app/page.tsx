import Link from "next/link";
import { Pill } from "@/components/ui";

// Placeholder until the landing page in Milestone 6.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-4 text-center">
      <Pill tone="success" live>
        Live queue
      </Pill>
      <h1 className="font-heading text-4xl font-extrabold">Live Queue for Salons</h1>
      <p className="text-muted">Landing page coming in Milestone 6.</p>
      <Link href="/s/demo" className="btn btn-primary">
        Open the demo salon
      </Link>
    </main>
  );
}
