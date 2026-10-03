CREATE OR REPLACE FUNCTION public.team_member_profiles(_team uuid)
RETURNS TABLE (user_id uuid, role text, full_name text, email text, avatar_url text, joined_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.user_id, m.role, p.full_name, p.email, p.avatar_url, m.joined_at
  FROM public.team_members m LEFT JOIN public.profiles p ON p.id = m.user_id
  WHERE m.team_id = _team
    AND (public.is_team_member(_team, auth.uid()) OR public.has_role(auth.uid(), 'admin'))
  ORDER BY m.joined_at
$$;
GRANT EXECUTE ON FUNCTION public.team_member_profiles(uuid) TO authenticated;