/*
# Paket buyer (Basic / Pro) + masa aktif (expired)

Perubahan:
1. Kolom `buyers.plan` — jenis paket yang diatur admin: basic / pro.
2. Kolom `buyers.expired_at` — tanggal bot berhenti aktif (kosong = tanpa batas).
3. `admin_list_buyers()` mengembalikan plan dan expired_at.
4. Fungsi `admin_update_buyer_plan(buyer_id, plan, expired_at)` — admin mengatur
   paket dan tanggal expired per buyer.

Aman dijalankan berulang kali.
*/

ALTER TABLE buyers ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'basic';
ALTER TABLE buyers ADD COLUMN IF NOT EXISTS expired_at timestamptz;

UPDATE buyers SET plan = 'basic' WHERE plan IS NULL OR plan NOT IN ('basic', 'pro');

ALTER TABLE buyers DROP CONSTRAINT IF EXISTS buyers_plan_check;
ALTER TABLE buyers ADD CONSTRAINT buyers_plan_check CHECK (plan IN ('basic', 'pro'));

-- admin_list_buyers: tambah plan + expired_at
DROP FUNCTION IF EXISTS admin_list_buyers();

CREATE OR REPLACE FUNCTION admin_list_buyers()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  imvu_id text,
  status text,
  plan_label text,
  max_rooms integer,
  rejected_reason text,
  approved_at timestamptz,
  created_at timestamptz,
  panel text,
  room_count bigint,
  plan text,
  expired_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM admin_check();
  RETURN QUERY
  SELECT
    b.id, b.email, b.display_name, b.imvu_id, b.status, b.plan_label,
    b.max_rooms, b.rejected_reason, b.approved_at, b.created_at,
    b.panel,
    (SELECT count(*) FROM bot_rooms r WHERE r.buyer_id = b.id),
    b.plan, b.expired_at
  FROM buyers b
  ORDER BY b.created_at DESC;
END;
$$;

-- admin_update_buyer_plan: admin atur paket + tanggal expired buyer
DROP FUNCTION IF EXISTS admin_update_buyer_plan(uuid, text, timestamptz);

CREATE OR REPLACE FUNCTION admin_update_buyer_plan(
  p_buyer_id uuid,
  p_plan text,
  p_expired_at timestamptz DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_old_plan text;
  v_old_expired timestamptz;
  v_plan_label text;
BEGIN
  PERFORM admin_check();

  v_plan := lower(btrim(coalesce(p_plan, '')));
  IF v_plan NOT IN ('basic', 'pro') THEN
    RAISE EXCEPTION 'invalid plan';
  END IF;

  SELECT plan, expired_at INTO v_old_plan, v_old_expired
  FROM buyers WHERE id = p_buyer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'buyer not found';
  END IF;

  UPDATE buyers
  SET plan = v_plan,
      expired_at = p_expired_at,
      updated_at = now()
  WHERE id = p_buyer_id;

  v_plan_label := CASE v_plan WHEN 'pro' THEN 'Pro' ELSE 'Basic' END;

  INSERT INTO activity_log (buyer_id, actor, message)
  VALUES (
    p_buyer_id,
    'admin',
    'Paket buyer diatur admin ke ' || v_plan_label ||
    CASE
      WHEN p_expired_at IS NULL THEN '. Masa aktif tanpa batas.'
      ELSE '. Masa aktif sampai ' || to_char(p_expired_at AT TIME ZONE 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB.'
    END
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_list_buyers() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION admin_update_buyer_plan(uuid, text, timestamptz) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION admin_list_buyers() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_update_buyer_plan(uuid, text, timestamptz) TO authenticated;
