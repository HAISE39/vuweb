/*
# Fix infinite recursion on bot_rooms INSERT policy

Policy "Owners can insert own rooms" sebelumnya menjalankan:
  (SELECT count(*) FROM bot_rooms WHERE buyer_id = auth.uid())
di dalam policy bot_rooms itu sendiri. Supabase/Postgres menolak ini dengan
"infinite recursion detected in policy for relation bot_rooms".

Perbaikan:
- Fungsi buyer_can_add_room(p_buyer_id) SECURITY DEFINER untuk mengecek
  status approved + batas max_rooms tanpa memicu RLS bot_rooms lagi.
- Policy INSERT bot_rooms memakai fungsi itu.
*/

CREATE OR REPLACE FUNCTION buyer_can_add_room(p_buyer_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS (
      SELECT 1 FROM buyers b
      WHERE b.id = p_buyer_id AND b.id = auth.uid() AND b.status = 'approved'
    )
    AND (
      SELECT b.max_rooms FROM buyers b WHERE b.id = p_buyer_id
    ) > (
      SELECT count(*) FROM bot_rooms r WHERE r.buyer_id = p_buyer_id
    )
$$;

REVOKE EXECUTE ON FUNCTION buyer_can_add_room(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION buyer_can_add_room(uuid) TO authenticated;

DROP POLICY IF EXISTS "Owners can insert own rooms" ON bot_rooms;
CREATE POLICY "Owners can insert own rooms"
ON bot_rooms FOR INSERT
TO authenticated
WITH CHECK (buyer_can_add_room(buyer_id));
