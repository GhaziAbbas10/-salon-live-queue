// Explicit public column lists, so a query can never pick up a column by accident.

export const SALON_COLUMNS =
  "id, slug, name, address, timezone, token_prefix, avg_service_minutes, notify_when_ahead, no_show_grace_minutes, is_queue_open, max_queue, default_language, theme, logo_url, wa_template_soon, wa_template_turn, is_demo, created_at";

export const CHAIR_COLUMNS = "id, salon_id, label, sort_order, is_active";

export const TICKET_COLUMNS =
  "id, salon_id, service_date, token_number, token_label, status, chair_id, source, joined_at, called_at, started_at, finished_at, soon_alert_at, turn_alert_at";
