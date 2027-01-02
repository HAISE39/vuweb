/*
# Album/playlist per room + alat admin

Perubahan:
1. Tabel `playlists` (album) per room. Satu room bisa punya banyak album.
2. `playlist_tracks.playlist_id` — lagu masuk ke album tertentu.
3. `bot_rooms.active_playlist_id` — album yang sedang diputar bot (!pl set).
4. Data lama: lagu yang belum punya album dipindah ke album "default" dan
   album itu dijadikan album aktif.
5. RLS: buyer mengelola album dan lagu room miliknya. Admin boleh melihat dan
   mengelola semua data buyer (untuk masuk ke panel buyer dan membantu).
6. Fungsi admin:
   - `admin_list_slots()` — daftar room/slot semua buyer untuk monitoring.
   - `admin_update_custom_link(buyer_id, name)` — admin mengganti nama link radio.
*/

-- 1. Tabel album
CREATE TABLE IF NOT EXISTS playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES bot_rooms(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT playlists_name_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 24)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_playlists_room_name
  ON playlists (room_id, lower(name));
CREATE INDEX IF NOT EXISTS idx_playlists_room ON playlists (room_id, created_at);

-- 2. Kolom penghubung
ALTER TABLE playlist_tracks ADD COLUMN IF NOT EXISTS playlist_id uuid REFERENCES playlists(id) ON DELETE CASCADE;
ALTER TABLE bot_rooms ADD COLUMN IF NOT EXISTS active_playlist_id uuid REFERENCES playlists(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_playlist_tracks_playlist ON playlist_tracks (playlist_id, position);

-- 3. Pindahkan lagu lama ke album "default"
DO $$
DECLARE
  room_rec record;
  pid uuid;
BEGIN
  FOR room_rec IN
    SELECT DISTINCT r.id
    FROM bot_rooms r
    JOIN playlist_tracks t ON t.room_id = r.id
    WHERE t.playlist_id IS NULL
  LOOP
    SELECT p.id INTO pid
    FROM playlists p
    WHERE p.room_id = room_rec.id AND lower(p.name) = 'default'
    LIMIT 1;

    IF pid IS NULL THEN
      INSERT INTO playlists (room_id, name) VALUES (room_rec.id, 'default') RETURNING id INTO pid;
    END IF;

    UPDATE playlist_tracks
    SET playlist_id = pid
    WHERE room_id = room_rec.id AND playlist_id IS NULL;

    UPDATE bot_rooms
    SET active_playlist_id = pid
    WHERE id = room_rec.id AND active_playlist_id IS NULL;
  END LOOP;
END $$;

-- 4. RLS
ALTER TABLE playlists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view room playlists" ON playlists;
CREATE POLICY "Owners can view room playlists"
ON playlists FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlists.room_id AND b.id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can insert room playlists" ON playlists;
CREATE POLICY "Owners can insert room playlists"
ON playlists FOR INSERT
TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = room_id AND b.id = auth.uid() AND b.status = 'approved'
));

DROP POLICY IF EXISTS "Owners can update room playlists" ON playlists;
CREATE POLICY "Owners can update room playlists"
ON playlists FOR UPDATE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlists.room_id AND b.id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlists.room_id AND b.id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can delete room playlists" ON playlists;
CREATE POLICY "Owners can delete room playlists"
ON playlists FOR DELETE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlists.room_id AND b.id = auth.uid()
));

-- Admin boleh mengelola semua album, lagu, room, link, dan log.
DROP POLICY IF EXISTS "Admin can manage all playlists" ON playlists;
CREATE POLICY "Admin can manage all playlists"
ON playlists FOR ALL
TO authenticated
USING (admin_is_admin())
WITH CHECK (admin_is_admin());

DROP POLICY IF EXISTS "Admin can manage all tracks" ON playlist_tracks;
CREATE POLICY "Admin can manage all tracks"
ON playlist_tracks FOR ALL
TO authenticated
USING (admin_is_admin())
WITH CHECK (admin_is_admin());

DROP POLICY IF EXISTS "Admin can manage all rooms" ON bot_rooms;
CREATE POLICY "Admin can manage all rooms"
ON bot_rooms FOR ALL
TO authenticated
USING (admin_is_admin())
WITH CHECK (admin_is_admin());

DROP POLICY IF EXISTS "Admin can manage all custom links" ON custom_links;
CREATE POLICY "Admin can manage all custom links"
ON custom_links FOR ALL
TO authenticated
USING (admin_is_admin())
WITH CHECK (admin_is_admin());

DROP POLICY IF EXISTS "Admin can insert activity" ON activity_log;
CREATE POLICY "Admin can insert activity"
ON activity_log FOR INSERT
TO authenticated
WITH CHECK (admin_is_admin());

-- 5. Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON playlists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON playlists TO service_role;

-- 6. Fungsi admin: monitoring slot/room semua buyer
DROP FUNCTION IF EXISTS admin_list_slots();

CREATE OR REPLACE FUNCTION admin_list_slots()
RETURNS TABLE (
  buyer_id uuid,
  room_id uuid,
  label text,
  imvu_room_id text,
  playlist_enabled boolean,
  active_playlist text,
  album_count bigint,
  track_count bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM admin_check();
  RETURN QUERY
  SELECT
    r.buyer_id,
    r.id,
    r.label,
    r.imvu_room_id,
    r.playlist_enabled,
    (SELECT p.name FROM playlists p WHERE p.id = r.active_playlist_id),
    (SELECT count(*) FROM playlists p WHERE p.room_id = r.id),
    (SELECT count(*) FROM playlist_tracks t WHERE t.room_id = r.id)
  FROM bot_rooms r
  ORDER BY r.created_at ASC;
END;
$$;

-- 7. Fungsi admin: ganti nama link radio buyer
CREATE OR REPLACE FUNCTION admin_update_custom_link(p_buyer_id uuid, p_name text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_old text;
BEGIN
  PERFORM admin_check();

  v_name := lower(btrim(coalesce(p_name, '')));
  IF v_name !~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$'
     OR v_name IN ('stream', 'www', 'web', 'api', 'admin', 'mail') THEN
    RAISE EXCEPTION 'invalid name';
  END IF;

  SELECT name INTO v_old FROM custom_links WHERE buyer_id = p_buyer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'custom link not found';
  END IF;

  BEGIN
    UPDATE custom_links SET name = v_name WHERE buyer_id = p_buyer_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'name taken';
  END;

  INSERT INTO activity_log (buyer_id, actor, message)
  VALUES (p_buyer_id, 'admin', 'Nama link radio diubah admin: ' || v_old || ' -> ' || v_name || '.');

  RETURN v_name;
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_list_slots() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION admin_update_custom_link(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_list_slots() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_update_custom_link(uuid, text) TO authenticated;
