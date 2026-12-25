ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_address_label text,
  ADD COLUMN IF NOT EXISTS delivery_address text;

COMMENT ON COLUMN public.orders.delivery_address_label IS
  'Label copied from the selected saved address when the order is created, so order history retains its original destination label.';
COMMENT ON COLUMN public.orders.delivery_address IS
  'Address text copied from the selected saved address when the order is created, so deleting or editing the saved address does not alter order history.';

UPDATE public.orders AS orders
SET
  delivery_address_label = addresses.label,
  delivery_address = addresses.address
FROM public.addresses AS addresses
WHERE orders.address_id = addresses.id
  AND (orders.delivery_address IS NULL OR orders.delivery_address_label IS NULL);

CREATE OR REPLACE FUNCTION public.snapshot_order_delivery_address()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.address_id IS NOT NULL THEN
    SELECT addresses.label, addresses.address
    INTO NEW.delivery_address_label, NEW.delivery_address
    FROM public.addresses AS addresses
    WHERE addresses.id = NEW.address_id
      AND addresses.user_id = NEW.user_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Address not found';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.snapshot_order_delivery_address() IS
  'Copies the authenticated user’s selected address onto each new order as an immutable delivery-address snapshot.';

CREATE TRIGGER snapshot_order_delivery_address_before_insert
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.snapshot_order_delivery_address();
