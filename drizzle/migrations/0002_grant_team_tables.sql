GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_messages, public.team_members, public.teams, public.team_invites TO authenticated;
GRANT ALL ON public.team_messages, public.team_members, public.teams, public.team_invites TO service_role;
ALTER TABLE public.team_messages REPLICA IDENTITY FULL;
DROP POLICY IF EXISTS team_files_delete ON storage.objects;
CREATE POLICY team_files_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'team-files' AND ((storage.foldername(name))[2] = auth.uid()::text OR public.is_team_admin(((storage.foldername(name))[1])::uuid, auth.uid())));