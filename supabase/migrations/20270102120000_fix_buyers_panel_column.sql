/*
# Perbaiki kolom panel + persetujuan buyer

Error "column panel does not exist" muncul jika fungsi admin_update_buyer_status
sudah versi panel, tetapi kolom buyers.panel belum ada di tabel buyers.

File ini aman dijalankan berulang kali:
1. Menambah kolom buyers.panel jika belum ada.
2. Memasang ulang constraint panel1/panel2.
3. Membuat ulang admin_list_buyers() dan admin_update_buyer_status() yang
   mengembalikan panel.
*/

ALTER TABLE buyers ADD COLUMN IF NOT EXISTS panel text NOT NULL DEFAULT 'panel1';

UPDATE buyers SET panel = 'panel1' WHERE panel IS NULL OR panel NOT IN ('panel1', 'panel2');

ALTER TABLE buyers DROP CONSTRAINT IF EXISTS buyers_panel_check;
ALTER TABLE buyers ADD CONSTRAINT buyers_panel_check CHECK (panel IN ('panel1', 'panel2'));

-- admin_list_buyers: drop semua versi lama dulu (termasuk versi tanpa panel)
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
    b.panel,
    (SELECT count(*) FROM bot_rooms r WHERE r.buyer_id = b.id)
  FROM buyers b
  ORDER BY b.created_at DESC;
END;
$$;

-- admin_update_buyer_status: hanya satu versi (4 parameter)
DROP FUNCTION IF EXISTS admin_update_buyer_status(uuid, text, text);
DROP FUNCTION IF EXISTS admin_update_buyer_status(uuid, text, text, text);

CREATE OR REPLACE FUNCTION admin_update_buyer_status(
  p_buyer_id uuid,
  p_status text,
  p_reason text DEFAULT NULL,
  p_panel text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_status text;
  v_old_panel text;
  v_panel_label text;
BEGIN
  PERFORM admin_check();
  IF p_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;
  IF p_panel IS NOT NULL AND p_panel NOT IN ('panel1', 'panel2') THEN
    RAISE EXCEPTION 'invalid panel';
  END IF;

  SELECT status, panel INTO v_old_status, v_old_panel
  FROM buyers WHERE id = p_buyer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'buyer not found';
  END IF;

  UPDATE buyers
  SET status = p_status,
      panel = coalesce(p_panel, panel),
      rejected_reason = CASE WHEN p_status = 'rejected' THEN coalesce(p_reason, '') ELSE NULL END,
      approved_at = CASE WHEN p_status = 'approved' THEN coalesce(approved_at, now()) ELSE approved_at END,
      updated_at = now()
  WHERE id = p_buyer_id;

  v_panel_label := CASE coalesce(p_panel, v_old_panel)
    WHEN 'panel2' THEN 'Panel 2 (lleaah.vellixao.my.id)'
    ELSE 'Panel 1 (stream.vellixao.my.id)'
  END;

  INSERT INTO activity_log (buyer_id, actor, message)
  VALUES (
    p_buyer_id,
    'admin',
    CASE
      WHEN p_status <> v_old_status AND p_status = 'approved' THEN
        'Buyer disetujui untuk ' || v_panel_label || '. Akses dashboard bot dibuka.'
      WHEN p_status <> v_old_status AND p_status = 'rejected' THEN
        'Buyer ditolak' || CASE WHEN coalesce(p_reason, '') <> '' THEN ': ' || p_reason ELSE '.' END
      WHEN p_status <> v_old_status THEN
        'Status buyer dikembalikan ke menunggu persetujuan.'
      WHEN p_panel IS NOT NULL AND p_panel <> v_old_panel THEN
        'Panel bot buyer diatur ke ' || v_panel_label || '.'
      ELSE
        'Data buyer diperbarui.'
    END
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_list_buyers() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION admin_update_buyer_status(uuid, text, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION admin_list_buyers() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_update_buyer_status(uuid, text, text, text) TO authenticated;
