CREATE TABLE public.ai_pending_cart_changes (
  confirmation_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trace_id UUID NOT NULL,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  quoted_unit_price NUMERIC(10, 2) NOT NULL CHECK (quoted_unit_price >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.ai_pending_cart_changes IS
  'Short-lived, user-owned cart change previews awaiting explicit confirmation by confirmation_id.';
COMMENT ON COLUMN public.ai_pending_cart_changes.confirmation_id IS
  'Opaque identifier the user must return to confirm this exact pending cart change.';
COMMENT ON COLUMN public.ai_pending_cart_changes.user_id IS
  'Authenticated owner; backend confirmation lookups must match both this value and confirmation_id.';
COMMENT ON COLUMN public.ai_pending_cart_changes.trace_id IS
  'AI trace identifier associated with the request that prepared this cart change.';
COMMENT ON COLUMN public.ai_pending_cart_changes.variant_id IS
  'Catalog variant to add to the cart after the user confirms.';
COMMENT ON COLUMN public.ai_pending_cart_changes.product_id IS
  'Catalog product corresponding to the selected variant, retained for preview and audit context.';
COMMENT ON COLUMN public.ai_pending_cart_changes.product_name IS
  'Product name shown in the confirmation preview.';
COMMENT ON COLUMN public.ai_pending_cart_changes.unit IS
  'Variant unit shown in the confirmation preview.';
COMMENT ON COLUMN public.ai_pending_cart_changes.quantity IS
  'Positive quantity requested for the cart change.';
COMMENT ON COLUMN public.ai_pending_cart_changes.quoted_unit_price IS
  'Unit price shown at preview time; current price is revalidated at confirmation.';
COMMENT ON COLUMN public.ai_pending_cart_changes.expires_at IS
  'Time after which the confirmation is invalid and may be deleted.';
COMMENT ON COLUMN public.ai_pending_cart_changes.created_at IS
  'Time when the pending confirmation was created.';

ALTER TABLE public.ai_pending_cart_changes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_pending_cart_changes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_pending_cart_changes TO service_role;

CREATE INDEX ai_pending_cart_changes_user_expiry_idx
  ON public.ai_pending_cart_changes (user_id, expires_at);

CREATE INDEX ai_pending_cart_changes_expiry_idx
  ON public.ai_pending_cart_changes (expires_at);
