import { createClient } from "@supabase/supabase-js";
import { devices, expect, test } from "@playwright/test";

// End-to-end: a customer joins the demo salon on a phone, staff log in with
// the PIN and mark chairs Done until that customer is called, and the
// customer's page shows "Your turn" without a reload.
//
// Uses the seeded demo salon (slug "demo", PIN 123456) and clears its
// tickets for today before and after.

const SLUG = "demo";
const PIN = "123456";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

async function demoSalonId(): Promise<string> {
  const { data, error } = await db.from("salons").select("id").eq("slug", SLUG).single();
  if (error) throw error;
  return data.id;
}

async function clearDemo(salonId: string) {
  await db.from("tickets").delete().eq("salon_id", salonId);
  await db.from("daily_counters").delete().eq("salon_id", salonId);
  await db.from("rate_limits").delete().or(`bucket.like.pin:${salonId}:%,bucket.like.join:${salonId}:%`);
  await db.from("salons").update({ is_queue_open: true }).eq("id", salonId);
}

let salonId: string;

test.beforeAll(async () => {
  salonId = await demoSalonId();
  await clearDemo(salonId);

  // Rush hour: every chair busy and two walk-ins waiting, so the customer
  // starts with people ahead of them.
  const { data: chairs } = await db.from("chairs").select("id").eq("salon_id", salonId).eq("is_active", true);
  const walkIn = (name: string) =>
    db.rpc("join_queue", {
      p_salon_id: salonId,
      p_name: name,
      p_phone: null,
      p_source: "walk_in",
      p_access_key_hash: "e2e",
      p_enforce_limits: false,
    });
  for (const chair of chairs ?? []) {
    await walkIn("E2E chair");
    await db.rpc("advance_chair", { p_chair_id: chair.id, p_expected_ticket_id: null });
  }
  await walkIn("E2E waiting 1");
  await walkIn("E2E waiting 2");
});

test.afterAll(async () => {
  await clearDemo(salonId);
});

test("customer joins, staff advance chairs, customer sees Your turn live", async ({ browser }) => {
  // --- Customer on a phone ---------------------------------------------------
  const phone = await browser.newContext({ ...devices["Pixel 7"] });
  const customer = await phone.newPage();
  await customer.goto(`/s/${SLUG}`);
  await customer.getByLabel("Your name").fill("E2E Customer");
  // A fresh number each run (one active ticket per phone per day).
  const number = `0300${String(Date.now()).slice(-7)}`;
  await customer.getByLabel("WhatsApp number").fill(number);
  await customer.getByRole("button", { name: "Join queue" }).click();

  await customer.waitForURL(new RegExp(`/s/${SLUG}/t/[0-9a-f-]{36}`));
  await expect(customer.getByText("Your token")).toBeVisible();
  const aheadChip = customer.locator(".card", { has: customer.getByText("Ahead of you", { exact: true }) });
  await expect(aheadChip).toContainText("2");

  // The public page must never show other customers' names.
  await expect(customer.getByText("E2E waiting 1")).toHaveCount(0);

  // --- Staff on a laptop -----------------------------------------------------
  const laptop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const staff = await laptop.newPage();
  await staff.goto(`/s/${SLUG}/admin`);
  await staff.getByLabel("Staff PIN").fill(PIN);
  await staff.getByRole("button", { name: "Open dashboard" }).click();
  await expect(staff.getByRole("heading", { name: /Waiting list/ })).toBeVisible();

  // Mark chairs Done (each call advances the queue) until the customer is called.
  const turn = customer.getByRole("alertdialog");
  for (let i = 0; i < 8 && !(await turn.isVisible()); i++) {
    const done = staff.getByRole("button", { name: "Done", exact: true }).first();
    await expect(done).toBeEnabled();
    await done.click();
    // Wait for the dashboard to finish this action before the next tap.
    await expect(staff.getByRole("button", { name: "Done", exact: true }).first()).toBeEnabled();
    await customer.waitForTimeout(1_500);
  }

  // The customer's page switched to "Your turn" by itself, with no reload.
  await expect(turn).toBeVisible();
  await expect(turn).toContainText("Your turn");
  await expect(turn).toContainText("Please come in.");

  await phone.close();
  await laptop.close();
});
