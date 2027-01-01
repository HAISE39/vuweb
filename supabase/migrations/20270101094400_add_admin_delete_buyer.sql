/*
# Admin delete buyer

Menghapus permanen satu buyer (mis. karena salah daftar / typo ID IMVU atau email).
- Hanya admin (aurcusojapan@gmail.com) yang boleh menjalankan.
- Room, playlist, perintah, dan riwayat buyer ikut terhapus (ON DELETE CASCADE).
- Akun login Google (auth.users) juga dihapus bila memungkinkan, supaya orang itu
  bisa login ulang dan mendaftar dari awal.
- Catatan penghapusan tetap disimpan di activity_log (tanpa terikat buyer).
*/

CREATE OR REPLACE FUNCTION admin_delete_buyer(p_buyer_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
BEGIN
  PERFORM admin_check();

  SELECT email INTO v_email FROM buyers WHERE id = p_buyer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'buyer not found';
  END IF;

  INSERT INTO activity_log (buyer_id, actor, message)
  VALUES (NULL, 'admin', 'Buyer ' || coalesce(v_email, '(tanpa email)') || ' dihapus permanen oleh admin.');

  DELETE FROM buyers WHERE id = p_buyer_id;

  BEGIN
    DELETE FROM auth.users WHERE id = p_buyer_id;
  EXCEPTION WHEN OTHERS THEN
    -- Akun login boleh tetap ada; buyer sudah terhapus dan bisa daftar ulang.
    NULL;
  END;
END;
$$;

REVOKE EXECUTE ON FUNCTION admin_delete_buyer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION admin_delete_buyer(uuid) TO authenticated;
