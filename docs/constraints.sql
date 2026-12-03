ALTER TABLE deals
  ADD CONSTRAINT deals_stock_chk CHECK (available_stock >= 0 AND initial_stock > 0),
  ADD CONSTRAINT deals_price_chk CHECK (deal_price > 0 AND deal_price < original_price),
  ADD CONSTRAINT deals_time_chk  CHECK (end_at > go_live_at),
  ADD CONSTRAINT deals_rules_chk CHECK (per_customer_limit > 0 AND hold_seconds > 0);

ALTER TABLE reservations
  ADD CONSTRAINT reservations_qty_chk CHECK (quantity > 0);

CREATE UNIQUE INDEX payments_one_pending_idx
  ON payments (reservation_id) WHERE status = 'PENDING';

CREATE FUNCTION block_ledger_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'stock_ledger is append-only';
END;
$$;

CREATE TRIGGER stock_ledger_append_only
  BEFORE UPDATE OR DELETE ON stock_ledger
  FOR EACH ROW EXECUTE FUNCTION block_ledger_change();
