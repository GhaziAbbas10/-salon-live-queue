export type Language = "en" | "ur";

export type TicketStatus =
  | "waiting"
  | "called"
  | "in_service"
  | "done"
  | "no_show"
  | "cancelled";

export type TicketSource = "online" | "walk_in";

/** Row of `salons` (public). */
export type Salon = {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  timezone: string;
  token_prefix: string;
  avg_service_minutes: number;
  notify_when_ahead: number;
  no_show_grace_minutes: number;
  is_queue_open: boolean;
  max_queue: number | null;
  default_language: Language;
  theme: unknown;
  logo_url: string | null;
  wa_template_soon: string | null;
  wa_template_turn: string | null;
  is_demo: boolean;
  created_at: string;
};

/** Row of `chairs` (public). */
export type Chair = {
  id: string;
  salon_id: string;
  label: string;
  sort_order: number;
  is_active: boolean;
};

/** Row of `tickets` (public, no personal data). */
export type Ticket = {
  id: string;
  salon_id: string;
  service_date: string;
  token_number: number;
  token_label: string;
  status: TicketStatus;
  chair_id: string | null;
  source: TicketSource;
  joined_at: string;
  called_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  soon_alert_at: string | null;
  turn_alert_at: string | null;
};
