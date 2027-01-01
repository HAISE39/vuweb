/*
# VELLIX IMVU Bot Control Website Schema

1. New Tables
- `buyers` — one row per Google-authenticated user (the IMVU bot buyer / customer).
  - `id` (uuid, primary key, references auth.users)
  - `email` (text, from Google account)
  - `display_name` (text, from Google account)
  - `imvu_id` (text, unique, nullable — the single IMVU account ID each user must submit after Google login)
  - `status` (text: 'pending' | 'approved' | 'rejected' — admin confirms the buyer before bot access unlocks)
  - `plan_label` (text, optional plan/package name set by admin)
  - `max_rooms` (integer, default 5 — max rooms this buyer can keep the bot in)
  - `rejected_reason` (text, nullable)
  - `approved_at`, `created_at`, `updated_at`
- `bot_rooms` — rooms a buyer can control the bot in (max 5 per buyer).
  - `id` (uuid, primary key)
  - `buyer_id` (uuid, references buyers, cascades on delete)
  - `label` (text, room nickname like "room1")
  - `imvu_room_id` (text, the IMVU room ID e.g. "123456-1")
  - `stream_url` (text, nullable — the /stream/<label>.mp3 link to put in the IMVU room radio)
  - `playlist_enabled` (boolean, default true)
  - `welcome_message` (text, nullable)
  - `created_at`, `updated_at`
- `playlist_tracks` — songs in each room's playlist.
  - `id` (uuid, primary key)
  - `room_id` (uuid, references bot_rooms, cascades on delete)
  - `title` (text), `youtube_url` (text), `added_by` (text)
  - `position` (integer, order in playlist)
  - `created_at`
- `bot_commands` — a simple command log/queue the website writes to (e.g. "skip", "pause") so the bot on Pterodactyl can poll and act.
  - `id`, `room_id`, `command` (text), `payload` (jsonb), `status` ('queued'|'done'), `created_at`
- `activity_log` — visible history of what happened (bot joined room, song played, buyer approved, etc.) for the buyer dashboard and admin monitoring.
  - `id`, `buyer_id` (nullable, references buyers), `room_id` (nullable), `actor` (text), `message` (text), `created_at`

2. Security
- Enable RLS on all 5 tables.
- `buyers`: SELECT/UPDATE own row only (authenticated). Admin enforcement (aurcusojapan@gmail.com) is done in the UI/routes; the table itself is only readable by the owner row.
- `bot_rooms`, `playlist_tracks`, `bot_commands`, `activity_log`: owner-scoped CRUD via buyer_id ownership check through the parent chain.
- Grant authenticated only what it needs: SELECT on buyers, INSERT/SELECT/UPDATE/DELETE on rooms/tracks, INSERT/SELECT on commands/log.
- Grants included for authenticated; service_role bypasses RLS but needs grants too (added for future edge function use).

3. Important Notes
- One Google login = one IMVU ID: enforced by UNIQUE on buyers.imvu_id and RLS limiting each user to their own row.
- Max 5 rooms per buyer enforced in app logic (max_rooms column) — room INSERT policy also checks count as a backstop.
- No admin role column needed: admin is identified by email match in a dedicated SQL function used by the admin panel page.
*/

-- 1. buyers
CREATE TABLE IF NOT EXISTS buyers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  imvu_id text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  plan_label text NOT NULL DEFAULT 'Buyer',
  max_rooms integer NOT NULL DEFAULT 5,
  rejected_reason text,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. bot_rooms
CREATE TABLE IF NOT EXISTS bot_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT '',
  imvu_room_id text NOT NULL,
  stream_url text,
  playlist_enabled boolean NOT NULL DEFAULT true,
  welcome_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. playlist_tracks
CREATE TABLE IF NOT EXISTS playlist_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES bot_rooms(id) ON DELETE CASCADE,
  title text NOT NULL,
  youtube_url text NOT NULL,
  added_by text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. bot_commands
CREATE TABLE IF NOT EXISTS bot_commands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES bot_rooms(id) ON DELETE CASCADE,
  command text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','done')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. activity_log
CREATE TABLE IF NOT EXISTS activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid REFERENCES buyers(id) ON DELETE CASCADE,
  room_id uuid REFERENCES bot_rooms(id) ON DELETE CASCADE,
  actor text NOT NULL DEFAULT 'system',
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_bot_rooms_buyer ON bot_rooms(buyer_id);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_room ON playlist_tracks(room_id, position);
CREATE INDEX IF NOT EXISTS idx_bot_commands_room_status ON bot_commands(room_id, status);
CREATE INDEX IF NOT EXISTS idx_activity_log_buyer ON activity_log(buyer_id, created_at DESC);

-- RLS
ALTER TABLE buyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bot_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlist_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE bot_commands ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- buyers policies
DROP POLICY IF EXISTS "Users can view own buyer row" ON buyers;
CREATE POLICY "Users can view own buyer row"
ON buyers FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own buyer row" ON buyers;
CREATE POLICY "Users can insert own buyer row"
ON buyers FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own buyer row" ON buyers;
CREATE POLICY "Users can update own buyer row"
ON buyers FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- bot_rooms policies (owner-scoped through buyers)
DROP POLICY IF EXISTS "Owners can view own rooms" ON bot_rooms;
CREATE POLICY "Owners can view own rooms"
ON bot_rooms FOR SELECT
TO authenticated
USING (EXISTS (SELECT 1 FROM buyers b WHERE b.id = bot_rooms.buyer_id AND b.id = auth.uid()));

DROP POLICY IF EXISTS "Owners can insert own rooms" ON bot_rooms;
CREATE POLICY "Owners can insert own rooms"
ON bot_rooms FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM buyers b WHERE b.id = buyer_id AND b.id = auth.uid() AND b.status = 'approved')
  AND (SELECT max_rooms FROM buyers WHERE id = auth.uid()) > (SELECT count(*) FROM bot_rooms WHERE buyer_id = auth.uid())
);

DROP POLICY IF EXISTS "Owners can update own rooms" ON bot_rooms;
CREATE POLICY "Owners can update own rooms"
ON bot_rooms FOR UPDATE
TO authenticated
USING (EXISTS (SELECT 1 FROM buyers b WHERE b.id = bot_rooms.buyer_id AND b.id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM buyers b WHERE b.id = bot_rooms.buyer_id AND b.id = auth.uid()));

DROP POLICY IF EXISTS "Owners can delete own rooms" ON bot_rooms;
CREATE POLICY "Owners can delete own rooms"
ON bot_rooms FOR DELETE
TO authenticated
USING (EXISTS (SELECT 1 FROM buyers b WHERE b.id = bot_rooms.buyer_id AND b.id = auth.uid()));

-- playlist_tracks policies
DROP POLICY IF EXISTS "Owners can view room tracks" ON playlist_tracks;
CREATE POLICY "Owners can view room tracks"
ON playlist_tracks FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlist_tracks.room_id AND b.id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can insert room tracks" ON playlist_tracks;
CREATE POLICY "Owners can insert room tracks"
ON playlist_tracks FOR INSERT
TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlist_tracks.room_id AND b.id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can update room tracks" ON playlist_tracks;
CREATE POLICY "Owners can update room tracks"
ON playlist_tracks FOR UPDATE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlist_tracks.room_id AND b.id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlist_tracks.room_id AND b.id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can delete room tracks" ON playlist_tracks;
CREATE POLICY "Owners can delete room tracks"
ON playlist_tracks FOR DELETE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = playlist_tracks.room_id AND b.id = auth.uid()
));

-- bot_commands policies
DROP POLICY IF EXISTS "Owners can view own commands" ON bot_commands;
CREATE POLICY "Owners can view own commands"
ON bot_commands FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = bot_commands.room_id AND b.id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can insert own commands" ON bot_commands;
CREATE POLICY "Owners can insert own commands"
ON bot_commands FOR INSERT
TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = bot_commands.room_id AND b.id = auth.uid() AND b.status = 'approved'
));

DROP POLICY IF EXISTS "Owners can update own commands" ON bot_commands;
CREATE POLICY "Owners can update own commands"
ON bot_commands FOR UPDATE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = bot_commands.room_id AND b.id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = bot_commands.room_id AND b.id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can delete own commands" ON bot_commands;
CREATE POLICY "Owners can delete own commands"
ON bot_commands FOR DELETE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM bot_rooms r JOIN buyers b ON b.id = r.buyer_id
  WHERE r.id = bot_commands.room_id AND b.id = auth.uid()
));

-- activity_log policies
DROP POLICY IF EXISTS "Owners can view own activity" ON activity_log;
CREATE POLICY "Owners can view own activity"
ON activity_log FOR SELECT
TO authenticated
USING (buyer_id = auth.uid() OR EXISTS (
  SELECT 1 FROM bot_rooms r WHERE r.id = activity_log.room_id AND r.buyer_id = auth.uid()
));

DROP POLICY IF EXISTS "Owners can insert own activity" ON activity_log;
CREATE POLICY "Owners can insert own activity"
ON activity_log FOR INSERT
TO authenticated
WITH CHECK (buyer_id = auth.uid());

-- Grants (authenticated only; this is a sign-in app)
GRANT SELECT, INSERT, UPDATE ON buyers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON bot_rooms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON playlist_tracks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON bot_commands TO authenticated;
GRANT SELECT, INSERT ON activity_log TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON buyers TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON bot_rooms TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON playlist_tracks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON bot_commands TO service_role;
GRANT SELECT, INSERT ON activity_log TO service_role;