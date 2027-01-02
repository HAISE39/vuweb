/*
# Cadangan subdomain "web"

Website kontrol sekarang memakai https://web.vellixao.my.id.
Subdomain "web" tidak boleh dipakai sebagai nama link custom (!cl).
Migrasi ini hanya mengganti aturan nama di tabel custom_links.
*/

ALTER TABLE custom_links DROP CONSTRAINT IF EXISTS custom_links_name_check;

ALTER TABLE custom_links ADD CONSTRAINT custom_links_name_check CHECK (
  name ~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$'
  AND name NOT IN ('stream', 'www', 'web', 'api', 'admin', 'mail')
);
