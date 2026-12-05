import { redirect } from "next/navigation";
import { DEMO_SLUG } from "@/lib/demo";
import { startStaffSession } from "@/lib/server/session";
import { serviceClient } from "@/lib/supabase/server";

// Opens the demo salon's staff dashboard without the PIN (for the /demo
// pitch screen). Refused for any salon that isn't flagged is_demo.
export async function GET() {
  const { data: salon } = await serviceClient()
    .from("salons")
    .select("id, is_demo")
    .eq("slug", DEMO_SLUG)
    .maybeSingle();
  if (!salon?.is_demo) return new Response("Not a demo salon", { status: 404 });

  await startStaffSession(DEMO_SLUG, salon.id);
  redirect(`/s/${DEMO_SLUG}/admin`);
}
