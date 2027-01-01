/*
# Admin helpers for the hidden /adm panel (fixed)

1. New Functions (SECURITY DEFINER, gated on the single admin email)
- `admin_is_admin()` — true only for the authenticated admin email.
- `admin_list_buyers()` — all buyers + live room count.
- `admin_update_buyer_status(p_buyer_id, p_status, p_reason)` — approve/reject + activity entry.
- `admin_all_activity(p_limit)` — recent activity across all buyers.

2. Security
- REVOKE EXECUTE from PUBLIC/anon; GRANT to authenticated only. Each function re-checks the email internally.
- buyers.id defaults to auth.uid().
- Admin-wide SELECT policies on buyers, bot_rooms, bot_commands, activity_log.

3. Notes
- Admin email exists only inside these functions, never in the client bundle.
*/

CREATE OR REPLACE FUNCTION admin_is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'aurcusojapan@gmail.com'
$$;

CREATE OR REPLACE FUNCTION admin_check()
RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT admin_is_admin() THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;
END;
$$;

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
  room_count bigint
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
    (SELECT count(*) FROM bot_rooms r WHERE r.buyer_id = b.id)
  FROM buyers b
  ORDER BY b.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION admin_update_buyer_status(
  p_buyer_id uuid,
  p_status text,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM admin_check();
  IF p_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;

  UPDATE buyers
  SET status = p_status,
      rejected_reason = CASE WHEN p_status = 'rejected' THEN coalesce(p_reason, '') ELSE NULL END,
      approved_at = CASE WHEN p_status = 'approved' THEN now() ELSE approved_at END,
      updated_at = now()
  WHERE id = p_buyer_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'buyer not found';
  END IF;

  INSERT INTO activity_log (buyer_id, actor, message)
  VALUES (
    p_buyer_id,
    'admin',
    CASE
      WHEN p_status = 'approved' THEN 'Buyer disetujui. Akses dashboard bot dibuka.'
      WHEN p_status = 'rejected' THEN 'Buyer ditolak' ||
        CASE WHEN coalesce(p_reason, '') <> '' THEN ': ' || p_reason ELSE '.' END
      ELSE 'Status buyer dikembalikan ke menunggu persetujuan.'
    END
  );
END;
$$;

CREATE OR REPLACE FUNCTION admin_all_activity(p_limit integer DEFAULT 100)
RETURNS TABLE (
  id uuid,
  buyer_email text,
  actor text,
  message text,
  created_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM admin_check();
  RETURN QUERY
  SELECT
    a.id,
    b.email,
    a.actor,
    a.message,
    a.created_at
  FROM activity_log a
  LEFT JOIN buyers b ON b.id = a.buyer_id
  ORDER BY a.created_at DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 500);
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION admin_check() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION admin_list_buyers() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION admin_update_buyer_status(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION admin_all_activity(integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION admin_is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_update_buyer_status(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION admin_list_buyers() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_all_activity(integer) TO authenticated;

ALTER TABLE buyers ALTER COLUMN id SET DEFAULT auth.uid();

DROP POLICY IF EXISTS "Admin can view all buyers" ON buyers;
CREATE POLICY "Admin can view all buyers"
ON buyers FOR SELECT
TO authenticated
USING (admin_is_admin());

DROP POLICY IF EXISTS "Admin can view all rooms" ON bot_rooms;
CREATE POLICY "Admin can view all rooms"
ON bot_rooms FOR SELECT
TO authenticated
USING (admin_is_admin());

DROP POLICY IF EXISTS "Admin can view all activity" ON activity_log;
CREATE POLICY "Admin can view all activity"
ON activity_log FOR SELECT
TO authenticated
USING (admin_is_admin());

DROP POLICY IF EXISTS "Admin can view all commands" ON bot_commands;
CREATE POLICY "Admin can view all commands"
ON bot_commands FOR SELECT
TO authenticated
USING (admin_is_admin());