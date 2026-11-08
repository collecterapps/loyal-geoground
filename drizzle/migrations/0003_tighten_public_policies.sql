DROP POLICY IF EXISTS seo_public_read ON public.seo_settings;
CREATE POLICY seo_public_read ON public.seo_settings FOR SELECT TO anon, authenticated USING (id = true);
DROP POLICY IF EXISTS contact_messages_insert_anyone ON public.contact_messages;
CREATE POLICY contact_messages_insert_anyone ON public.contact_messages FOR INSERT TO anon, authenticated
WITH CHECK (
  status = 'new'
  AND char_length(trim(name)) BETWEEN 1 AND 120
  AND char_length(email) BETWEEN 5 AND 255 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND (subject IS NULL OR char_length(subject) <= 200)
  AND char_length(trim(message)) BETWEEN 1 AND 5000
);