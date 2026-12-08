BEGIN;
CREATE TABLE IF NOT EXISTS catalog_private.checkout_offer_settings (
  id text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  discount_enabled boolean NOT NULL DEFAULT false,
  discount_cents integer NOT NULL DEFAULT 12500 CHECK (discount_cents BETWEEN 1 AND 999999),
  gift_enabled boolean NOT NULL DEFAULT false,
  gift text CHECK (gift IN ('ids_coat', 'ids_merch_pack')),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 40),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (NOT gift_enabled OR gift IS NOT NULL)
);
ALTER TABLE catalog_private.checkout_offer_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE catalog_private.checkout_offer_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON TABLE catalog_private.checkout_offer_settings TO service_role;
INSERT INTO catalog_private.checkout_offer_settings(id) VALUES ('default') ON CONFLICT (id) DO NOTHING;
COMMIT;
