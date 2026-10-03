ALTER TABLE public.explorations ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.explorations(id) ON DELETE SET NULL;

CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'exploration',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.team_members (
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, user_id)
);
CREATE TABLE public.team_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  email text,
  role text NOT NULL DEFAULT 'member',
  created_by uuid NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
  used_by uuid,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.team_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  body text NOT NULL DEFAULT '',
  attachment_path text,
  attachment_name text,
  attachment_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX team_messages_team_idx ON public.team_messages(team_id, created_at);
CREATE TABLE public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  action text NOT NULL,
  entity text,
  entity_id uuid,
  latitude double precision,
  longitude double precision,
  site text,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_log_created_idx ON public.activity_log(created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams, public.team_members, public.team_invites, public.team_messages TO authenticated;
GRANT SELECT, INSERT ON public.activity_log TO authenticated;
GRANT ALL ON public.teams, public.team_members, public.team_invites, public.team_messages, public.activity_log TO service_role;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_team_member(_team uuid, _user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.team_members WHERE team_id = _team AND user_id = _user)
$$;
CREATE OR REPLACE FUNCTION public.is_team_admin(_team uuid, _user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.team_members WHERE team_id = _team AND user_id = _user AND role IN ('owner','admin'))
    OR public.has_role(_user, 'admin')
$$;

CREATE POLICY teams_select ON public.teams FOR SELECT TO authenticated
  USING (public.is_team_member(id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY teams_insert ON public.teams FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));
CREATE POLICY teams_update ON public.teams FOR UPDATE TO authenticated
  USING (public.is_team_admin(id, auth.uid())) WITH CHECK (public.is_team_admin(id, auth.uid()));
CREATE POLICY teams_delete ON public.teams FOR DELETE TO authenticated
  USING (public.is_team_admin(id, auth.uid()));

CREATE POLICY tm_select ON public.team_members FOR SELECT TO authenticated
  USING (public.is_team_member(team_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY tm_insert ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (public.is_team_admin(team_id, auth.uid()));
CREATE POLICY tm_update ON public.team_members FOR UPDATE TO authenticated
  USING (public.is_team_admin(team_id, auth.uid())) WITH CHECK (public.is_team_admin(team_id, auth.uid()));
CREATE POLICY tm_delete ON public.team_members FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_team_admin(team_id, auth.uid()));

CREATE POLICY ti_all ON public.team_invites FOR ALL TO authenticated
  USING (public.is_team_admin(team_id, auth.uid())) WITH CHECK (public.is_team_admin(team_id, auth.uid()) AND created_by = auth.uid());

CREATE POLICY msg_select ON public.team_messages FOR SELECT TO authenticated
  USING (public.is_team_member(team_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY msg_insert ON public.team_messages FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_team_member(team_id, auth.uid()));
CREATE POLICY msg_delete ON public.team_messages FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_team_admin(team_id, auth.uid()));

CREATE POLICY log_admin_select ON public.activity_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY log_insert_own ON public.activity_log FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE TRIGGER trg_teams_updated BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.team_after_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.team_members (team_id, user_id, role) VALUES (NEW.id, NEW.created_by, 'owner') ON CONFLICT DO NOTHING;
  INSERT INTO public.activity_log (user_id, action, entity, entity_id, site, details)
  VALUES (NEW.created_by, 'team_created', 'team', NEW.id, NEW.name, NEW.description);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_team_after_insert AFTER INSERT ON public.teams FOR EACH ROW EXECUTE FUNCTION public.team_after_insert();

CREATE OR REPLACE FUNCTION public.accept_team_invite(_token text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.team_invites%ROWTYPE; uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  SELECT * INTO inv FROM public.team_invites WHERE token = _token;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid invite'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'invite expired'; END IF;
  IF inv.email IS NOT NULL AND inv.used_by IS NOT NULL AND inv.used_by <> uid THEN RAISE EXCEPTION 'invite already used'; END IF;
  INSERT INTO public.team_members (team_id, user_id, role) VALUES (inv.team_id, uid, CASE WHEN inv.role IN ('admin','member') THEN inv.role ELSE 'member' END)
    ON CONFLICT (team_id, user_id) DO NOTHING;
  UPDATE public.team_invites SET used_by = uid, used_at = now() WHERE id = inv.id AND used_by IS NULL;
  INSERT INTO public.activity_log (user_id, action, entity, entity_id) VALUES (uid, 'team_joined', 'team', inv.team_id);
  RETURN inv.team_id;
END $$;
GRANT EXECUTE ON FUNCTION public.accept_team_invite(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.log_exploration() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.explorations%ROWTYPE; act text;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; act := 'exploration_deleted';
  ELSIF TG_OP = 'INSERT' THEN r := NEW; act := CASE WHEN NEW.parent_id IS NULL THEN 'exploration_created' ELSE 'linked_survey_created' END;
  ELSE r := NEW; act := CASE WHEN NEW.notes IS DISTINCT FROM OLD.notes THEN 'notes_updated' ELSE 'exploration_updated' END;
  END IF;
  INSERT INTO public.activity_log (user_id, action, entity, entity_id, latitude, longitude, site, details)
  VALUES (COALESCE(auth.uid(), r.user_id), act, r.tool::text, r.id, r.latitude, r.longitude,
          concat_ws(' / ', NULLIF(r.title,''), NULLIF(r.site,''), NULLIF(r.region,''), NULLIF(r.country,'')),
          concat_ws(' — ', r.code, r.notes));
  RETURN NULL;
END $$;
CREATE TRIGGER trg_log_exploration AFTER INSERT OR UPDATE OR DELETE ON public.explorations FOR EACH ROW EXECUTE FUNCTION public.log_exploration();

CREATE OR REPLACE FUNCTION public.log_result() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e public.explorations%ROWTYPE;
BEGIN
  IF NEW.kind = 'layers' THEN RETURN NULL; END IF;
  SELECT * INTO e FROM public.explorations WHERE id = NEW.exploration_id;
  INSERT INTO public.activity_log (user_id, action, entity, entity_id, latitude, longitude, site, details)
  VALUES (NEW.user_id, CASE WHEN NEW.kind = 'ai_summary' THEN 'ai_summary' ELSE 'analysis_run' END, NEW.kind, NEW.exploration_id,
          e.latitude, e.longitude, e.title, left(NEW.summary, 500));
  RETURN NULL;
END $$;
CREATE TRIGGER trg_log_result AFTER INSERT ON public.exploration_results FOR EACH ROW EXECUTE FUNCTION public.log_result();

ALTER PUBLICATION supabase_realtime ADD TABLE public.team_messages;

CREATE POLICY team_files_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'team-files' AND public.is_team_member(((storage.foldername(name))[1])::uuid, auth.uid()));
CREATE POLICY team_files_write ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'team-files' AND public.is_team_member(((storage.foldername(name))[1])::uuid, auth.uid()));