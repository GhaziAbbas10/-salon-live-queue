import { loadAdminSnapshot, requireStaff } from "@/lib/server/staff";

// Staff dashboard data (includes names and phones), re-fetched on realtime events.
export async function GET(_req: Request, ctx: RouteContext<"/s/[slug]/admin/snapshot">) {
  const { slug } = await ctx.params;
  const salon = await requireStaff(slug);
  if (!salon) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await loadAdminSnapshot(salon.id), {
    headers: { "Cache-Control": "no-store, private" },
  });
}
