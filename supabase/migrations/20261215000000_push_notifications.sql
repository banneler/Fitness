BEGIN;

-- Web push for BA Fitness. New tables only. Do not apply this from the app.
-- Run it once in the Supabase SQL editor. Then set the sender secret (same
-- value as the Vercel CRON_SECRET) from that editor:
--   update public.push_runtime
--   set sender_secret = '<CRON_SECRET>'
--   where id = 1;
--
-- There is no friends table. "Friends" are the other people on the Arena:
-- profiles that are not hidden. Hidden profiles neither send nor receive
-- the friend alerts.
--
-- Senders use the anon key plus the signed-in user, or the anon key plus
-- the sender secret for cron. They never use the service-role key.
-- Cron RPCs check the secret inside the function. Personal-record and
-- friend-workout RPCs require auth.uid().
--
-- Nudge and Wrapped rules match js/push-alerts.mjs:
--   usual gap = median of gaps between training days, else 3
--   nudge only when days since the last session is greater than that gap,
--   the local hour is 9 through 19, and the last nudge was at least 7 days ago
--   Wrapped push only on 2026-12-31 at or after 10:00 America/Chicago
--   one friend-workout push per recipient per actor per local day
--
-- ROLLBACK:
--   DROP FUNCTION IF EXISTS public.mark_push_failed(text, text);
--   DROP FUNCTION IF EXISTS public.prune_push_subscription(text, text);
--   DROP FUNCTION IF EXISTS public.push_wrapped_targets(text);
--   DROP FUNCTION IF EXISTS public.push_nudge_targets(text);
--   DROP FUNCTION IF EXISTS public.push_friend_workout_targets();
--   DROP FUNCTION IF EXISTS public.push_pr_targets();
--   DROP FUNCTION IF EXISTS public.push_friend_ids(uuid);
--   DROP FUNCTION IF EXISTS public.push_zone(text);
--   DROP FUNCTION IF EXISTS public.push_secret_ok(text);
--   DROP TABLE IF EXISTS public.push_log;
--   DROP TABLE IF EXISTS public.push_prefs;
--   DROP TABLE IF EXISTS public.push_subscriptions;
--   DROP TABLE IF EXISTS public.push_runtime;

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    endpoint text NOT NULL CHECK (char_length(endpoint) BETWEEN 12 AND 2000),
    keys jsonb NOT NULL CHECK (jsonb_typeof(keys) = 'object'),
    failed_count integer NOT NULL DEFAULT 0,
    last_failed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint)
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx
    ON public.push_subscriptions (user_id);

COMMENT ON TABLE public.push_subscriptions IS
    'Browser push subscriptions. keys holds the PushSubscription keys object.';

CREATE TABLE IF NOT EXISTS public.push_prefs (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    pr_self boolean NOT NULL DEFAULT true,
    pr_friends boolean NOT NULL DEFAULT false,
    nudge boolean NOT NULL DEFAULT true,
    friend_workout boolean NOT NULL DEFAULT true,
    wrapped boolean NOT NULL DEFAULT true,
    timezone text NOT NULL DEFAULT 'America/Chicago',
    updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.push_prefs IS
    'Per-user alert toggles. pr_friends defaults off. timezone defaults to America/Chicago.';

CREATE TABLE IF NOT EXISTS public.push_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('pr_self', 'pr_friend', 'nudge', 'friend_workout', 'wrapped')),
    actor_id uuid,
    actor_key uuid GENERATED ALWAYS AS (
        coalesce(actor_id, '00000000-0000-0000-0000-000000000000'::uuid)
    ) STORED,
    sent_on date NOT NULL,
    sent_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT push_log_throttle UNIQUE (user_id, kind, actor_key, sent_on)
);

CREATE INDEX IF NOT EXISTS push_log_user_kind_sent_idx
    ON public.push_log (user_id, kind, sent_at DESC);

COMMENT ON TABLE public.push_log IS
    'Throttle ledger. One friend-workout row per recipient, actor, and local day. One nudge row per user per local day, also gated to 7 days by sent_at.';

CREATE TABLE IF NOT EXISTS public.push_runtime (
    id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    sender_secret text NOT NULL DEFAULT ''
);

INSERT INTO public.push_runtime (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

COMMENT ON TABLE public.push_runtime IS
    'Single row. sender_secret must match Vercel CRON_SECRET. No API policy, so the Data API cannot read it.';

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_runtime ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS push_subscriptions_select ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_insert ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_update ON public.push_subscriptions;
DROP POLICY IF EXISTS push_subscriptions_delete ON public.push_subscriptions;
CREATE POLICY push_subscriptions_select ON public.push_subscriptions
    FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY push_subscriptions_insert ON public.push_subscriptions
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY push_subscriptions_update ON public.push_subscriptions
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY push_subscriptions_delete ON public.push_subscriptions
    FOR DELETE TO authenticated
    USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS push_prefs_select ON public.push_prefs;
DROP POLICY IF EXISTS push_prefs_insert ON public.push_prefs;
DROP POLICY IF EXISTS push_prefs_update ON public.push_prefs;
DROP POLICY IF EXISTS push_prefs_delete ON public.push_prefs;
CREATE POLICY push_prefs_select ON public.push_prefs
    FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY push_prefs_insert ON public.push_prefs
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY push_prefs_update ON public.push_prefs
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY push_prefs_delete ON public.push_prefs
    FOR DELETE TO authenticated
    USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS push_log_select ON public.push_log;
DROP POLICY IF EXISTS push_log_insert ON public.push_log;
DROP POLICY IF EXISTS push_log_update ON public.push_log;
DROP POLICY IF EXISTS push_log_delete ON public.push_log;
CREATE POLICY push_log_select ON public.push_log
    FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY push_log_insert ON public.push_log
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY push_log_update ON public.push_log
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY push_log_delete ON public.push_log
    FOR DELETE TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- push_runtime has RLS and no policies. anon and authenticated see zero rows.

REVOKE ALL ON TABLE public.push_subscriptions FROM PUBLIC;
REVOKE ALL ON TABLE public.push_prefs FROM PUBLIC;
REVOKE ALL ON TABLE public.push_log FROM PUBLIC;
REVOKE ALL ON TABLE public.push_runtime FROM PUBLIC;

GRANT SELECT ON TABLE public.push_subscriptions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_subscriptions TO authenticated, service_role;
GRANT SELECT ON TABLE public.push_prefs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_prefs TO authenticated, service_role;
GRANT SELECT ON TABLE public.push_log TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_log TO authenticated, service_role;
GRANT SELECT ON TABLE public.push_runtime TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_runtime TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.push_zone(p_tz text)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    candidate text := coalesce(nullif(btrim(p_tz), ''), 'America/Chicago');
BEGIN
    IF candidate !~ '^[A-Za-z0-9_+/-]{1,64}$' THEN
        RETURN 'America/Chicago';
    END IF;
    PERFORM now() AT TIME ZONE candidate;
    RETURN candidate;
EXCEPTION
    WHEN invalid_parameter_value THEN
        RETURN 'America/Chicago';
END;
$$;

CREATE OR REPLACE FUNCTION public.push_secret_ok(p_secret text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT p_secret IS NOT NULL
        AND char_length(p_secret) >= 16
        AND p_secret = (SELECT sender_secret FROM public.push_runtime WHERE id = 1);
$$;

-- Arena roster, not a friend graph. Hidden profiles are left out on both sides.
CREATE OR REPLACE FUNCTION public.push_friend_ids(p_actor uuid)
RETURNS TABLE (id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT p.id
    FROM public.profiles p
    WHERE p_actor IS NOT NULL
      AND p.id <> p_actor
      AND coalesce(p.is_hidden, false) = false
      AND EXISTS (
          SELECT 1
          FROM public.profiles actor
          WHERE actor.id = p_actor
            AND coalesce(actor.is_hidden, false) = false
      );
$$;

CREATE OR REPLACE FUNCTION public.push_pr_targets()
RETURNS TABLE (endpoint text, keys jsonb, user_id uuid)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
BEGIN
    IF (SELECT auth.uid()) IS NULL THEN
        RAISE EXCEPTION 'Login required' USING ERRCODE = '42501';
    END IF;

    IF coalesce((SELECT pr_self FROM public.push_prefs WHERE push_prefs.user_id = (SELECT auth.uid())), true) THEN
        RETURN QUERY
        SELECT s.endpoint, s.keys, s.user_id
        FROM public.push_subscriptions s
        WHERE s.user_id = (SELECT auth.uid());
    END IF;

    IF coalesce((SELECT pr_friends FROM public.push_prefs WHERE push_prefs.user_id = (SELECT auth.uid())), false) THEN
        RETURN QUERY
        SELECT s.endpoint, s.keys, s.user_id
        FROM public.push_subscriptions s
        WHERE s.user_id IN (
            SELECT f.id FROM public.push_friend_ids((SELECT auth.uid())) AS f
        );
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.push_friend_workout_targets()
RETURNS TABLE (endpoint text, keys jsonb, user_id uuid, actor_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
    who text;
BEGIN
    IF (SELECT auth.uid()) IS NULL THEN
        RAISE EXCEPTION 'Login required' USING ERRCODE = '42501';
    END IF;

    SELECT coalesce(nullif(split_part(btrim(full_name), ' ', 1), ''), 'Friend')
    INTO who
    FROM public.profiles
    WHERE id = (SELECT auth.uid());
    who := coalesce(who, 'Friend');

    RETURN QUERY
    WITH targets AS (
        SELECT
            s.user_id,
            s.endpoint,
            s.keys,
            public.push_zone(coalesce(p.timezone, 'America/Chicago')) AS tz
        FROM public.push_subscriptions s
        JOIN public.push_friend_ids((SELECT auth.uid())) f ON f.id = s.user_id
        LEFT JOIN public.push_prefs p ON p.user_id = s.user_id
        WHERE coalesce(p.friend_workout, true)
    ),
    claimed AS (
        INSERT INTO public.push_log (user_id, kind, actor_id, sent_on)
        SELECT
            t.user_id,
            'friend_workout',
            (SELECT auth.uid()),
            (now() AT TIME ZONE t.tz)::date
        FROM targets t
        ON CONFLICT ON CONSTRAINT push_log_throttle DO NOTHING
        RETURNING push_log.user_id
    )
    SELECT t.endpoint, t.keys, t.user_id, who
    FROM targets t
    JOIN claimed c ON c.user_id = t.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.push_nudge_targets(p_secret text)
RETURNS TABLE (endpoint text, keys jsonb, user_id uuid, title text, body text, url text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
BEGIN
    IF NOT public.push_secret_ok(p_secret) THEN
        RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    WITH roster AS (
        SELECT DISTINCT s.user_id
        FROM public.push_subscriptions s
        LEFT JOIN public.push_prefs p ON p.user_id = s.user_id
        WHERE coalesce(p.nudge, true)
    ),
    zoned AS (
        SELECT
            r.user_id,
            public.push_zone(coalesce(p.timezone, 'America/Chicago')) AS tz
        FROM roster r
        LEFT JOIN public.push_prefs p ON p.user_id = r.user_id
    ),
    in_window AS (
        SELECT
            z.user_id,
            z.tz,
            now() AT TIME ZONE z.tz AS local_now
        FROM zoned z
        WHERE extract(hour FROM now() AT TIME ZONE z.tz)::int BETWEEN 9 AND 19
          AND NOT EXISTS (
              SELECT 1
              FROM public.push_log l
              WHERE l.user_id = z.user_id
                AND l.kind = 'nudge'
                AND l.sent_at > now() - interval '7 days'
          )
    ),
    training AS (
        SELECT DISTINCT
            w.user_id,
            (wl.created_at AT TIME ZONE w.tz)::date AS trained_on
        FROM in_window w
        JOIN public.workout_logs wl ON wl.user_id = w.user_id
        WHERE coalesce(wl.is_recovery, false) = false
    ),
    gaps AS (
        SELECT
            t.user_id,
            t.trained_on - lag(t.trained_on) OVER (PARTITION BY t.user_id ORDER BY t.trained_on) AS gap
        FROM training t
    ),
    gap_stats AS (
        SELECT
            g.user_id,
            count(*) AS gap_count,
            percentile_cont(0.5) WITHIN GROUP (ORDER BY g.gap) AS median_gap
        FROM gaps g
        WHERE g.gap > 0
        GROUP BY g.user_id
    ),
    last_day AS (
        SELECT user_id, max(trained_on) AS last_on
        FROM training
        GROUP BY user_id
    ),
    due AS (
        SELECT
            w.user_id,
            w.tz,
            w.local_now::date AS sent_on
        FROM in_window w
        JOIN last_day l ON l.user_id = w.user_id
        LEFT JOIN gap_stats g ON g.user_id = w.user_id
        WHERE (w.local_now::date - l.last_on) > CASE
            WHEN coalesce(g.gap_count, 0) < 2 THEN 3
            ELSE greatest(1, round(g.median_gap::numeric))::int
        END
    ),
    claimed AS (
        INSERT INTO public.push_log (user_id, kind, actor_id, sent_on)
        SELECT d.user_id, 'nudge', NULL, d.sent_on
        FROM due d
        ON CONFLICT ON CONSTRAINT push_log_throttle DO NOTHING
        RETURNING push_log.user_id
    )
    SELECT
        s.endpoint,
        s.keys,
        s.user_id,
        'BA Fitness'::text,
        'It''s been a few days. Come back when you are ready.'::text,
        '/gym.html'::text
    FROM claimed c
    JOIN public.push_subscriptions s ON s.user_id = c.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.push_wrapped_targets(p_secret text)
RETURNS TABLE (endpoint text, keys jsonb, user_id uuid, title text, body text, url text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
    local_now timestamp;
BEGIN
    IF NOT public.push_secret_ok(p_secret) THEN
        RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
    END IF;

    local_now := now() AT TIME ZONE 'America/Chicago';
    IF local_now < timestamp '2026-12-31 10:00:00'
       OR local_now >= timestamp '2027-01-01 00:00:00' THEN
        RETURN;
    END IF;

    RETURN QUERY
    WITH due AS (
        SELECT DISTINCT s.user_id
        FROM public.push_subscriptions s
        LEFT JOIN public.push_prefs p ON p.user_id = s.user_id
        WHERE coalesce(p.wrapped, true)
    ),
    claimed AS (
        INSERT INTO public.push_log (user_id, kind, actor_id, sent_on)
        SELECT d.user_id, 'wrapped', NULL, DATE '2026-12-31'
        FROM due d
        ON CONFLICT ON CONSTRAINT push_log_throttle DO NOTHING
        RETURNING push_log.user_id
    )
    SELECT
        s.endpoint,
        s.keys,
        s.user_id,
        'BA Fitness'::text,
        'Your 2026 Gym Wrapped is ready'::text,
        '/today.html'::text
    FROM claimed c
    JOIN public.push_subscriptions s ON s.user_id = c.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.prune_push_subscription(p_secret text, p_endpoint text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF p_endpoint IS NULL OR p_endpoint = '' THEN
        RETURN;
    END IF;
    IF NOT public.push_secret_ok(p_secret) AND (SELECT auth.uid()) IS NULL THEN
        RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
    END IF;
    DELETE FROM public.push_subscriptions
    WHERE endpoint = p_endpoint
      AND (
          public.push_secret_ok(p_secret)
          OR user_id = (SELECT auth.uid())
      );
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_push_failed(p_secret text, p_endpoint text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF p_endpoint IS NULL OR p_endpoint = '' THEN
        RETURN;
    END IF;
    IF NOT public.push_secret_ok(p_secret) AND (SELECT auth.uid()) IS NULL THEN
        RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
    END IF;

    UPDATE public.push_subscriptions
    SET failed_count = CASE
            WHEN last_failed_at IS NULL OR last_failed_at < now() - interval '7 days' THEN 1
            ELSE failed_count + 1
        END,
        last_failed_at = now()
    WHERE endpoint = p_endpoint
      AND (
          public.push_secret_ok(p_secret)
          OR user_id = (SELECT auth.uid())
      );

    DELETE FROM public.push_subscriptions
    WHERE endpoint = p_endpoint
      AND failed_count >= 2
      AND last_failed_at > now() - interval '7 days'
      AND (
          public.push_secret_ok(p_secret)
          OR user_id = (SELECT auth.uid())
      );
END;
$$;

REVOKE ALL ON FUNCTION public.push_zone(text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.push_secret_ok(text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.push_friend_ids(uuid) FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.push_pr_targets() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.push_friend_workout_targets() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.push_nudge_targets(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.push_wrapped_targets(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prune_push_subscription(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_push_failed(text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.push_pr_targets() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.push_friend_workout_targets() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.push_nudge_targets(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.push_wrapped_targets(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.prune_push_subscription(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_push_failed(text, text) TO anon, authenticated, service_role;

COMMIT;
