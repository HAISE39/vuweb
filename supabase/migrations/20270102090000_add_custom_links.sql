/*
# Nama link custom (!cl) dari website

Buyer bisa membuat nama link custom sekali dari dashboard:
- Link jadi: https://<nama>.vellixao.my.id/<imvu_room_id>.mp3
- /stream pada subdomain itu diarahkan ke room yang dipilih saat nama dibuat.
- Satu buyer hanya satu nama; nama unik untuk semua buyer.
- Sekali dibuat tidak bisa diubah atau dihapus sendiri (tidak ada policy UPDATE/DELETE).
- Bot membaca tabel ini (service_role) dan otomatis mendaftarkan subdomainnya.
- Hanya untuk buyer Panel 1 (panel 2 memakai CUSTOM_LINKS_ENABLED=0).

1. New Table
- `custom_links`: id, buyer_id (unique), room_id, name (unique), panel, created_at.

2. Security
- RLS aktif.
- Buyer: SELECT dan INSERT baris sendiri saja (buyer approved, panel1, room miliknya).
- Admin: boleh melihat semua.
- Tanpa policy UPDATE/DELETE untuk authenticated.
*/

CREATE TABLE IF NOT EXISTS custom_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL UNIQUE REFERENCES buyers(id) ON DELETE CASCADE,
  room_id uuid REFERENCES bot_rooms(id) ON DELETE SET NULL,
  name text NOT NULL UNIQUE,
  panel text NOT NULL DEFAULT 'panel1' CHECK (panel IN ('panel1', 'panel2')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT custom_links_name_check CHECK (
    name ~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$'
    AND name NOT IN ('stream', 'www', 'api', 'admin', 'mail')
  )
);

CREATE INDEX IF NOT EXISTS idx_custom_links_panel ON custom_links(panel);

ALTER TABLE custom_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Buyers can view own custom link" ON custom_links;
CREATE POLICY "Buyers can view own custom link"
ON custom_links FOR SELECT
TO authenticated
USING (buyer_id = auth.uid());

DROP POLICY IF EXISTS "Buyers can create own custom link once" ON custom_links;
CREATE POLICY "Buyers can create own custom link once"
ON custom_links FOR INSERT
TO authenticated
WITH CHECK (
  buyer_id = auth.uid()
  AND panel = 'panel1'
  AND EXISTS (
    SELECT 1 FROM buyers b
    WHERE b.id = auth.uid() AND b.status = 'approved' AND b.panel = 'panel1'
  )
  AND EXISTS (
    SELECT 1 FROM bot_rooms r
    WHERE r.id = room_id AND r.buyer_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Admin can view all custom links" ON custom_links;
CREATE POLICY "Admin can view all custom links"
ON custom_links FOR SELECT
TO authenticated
USING (admin_is_admin());

GRANT SELECT, INSERT ON custom_links TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON custom_links TO service_role;
