CREATE OR REPLACE FUNCTION public.wrc_month_goals_current()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  m date;
  current_m date := date_trunc('month', now() at time zone 'Europe/Berlin')::date;
  target_points integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('wrc-month-goals'));
  FOR m IN SELECT generate_series('2027-01-01'::date,current_m,interval '1 month')::date LOOP
    IF NOT EXISTS (SELECT 1 FROM public.wrc_month_goals g WHERE g.month=m) THEN
      SELECT coalesce((
        SELECT g.target FROM public.wrc_month_goals g
        WHERE g.month<m ORDER BY g.month DESC LIMIT 1
      ),1875) + 25 INTO target_points;
      INSERT INTO public.wrc_month_goals (month,target)
      VALUES (m,target_points) ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
  RETURN (SELECT jsonb_object_agg(to_char(g.month,'YYYY-MM'),g.target ORDER BY g.month)
          FROM public.wrc_month_goals g);
END
$function$;
COMMENT ON FUNCTION public.wrc_month_goals_current() IS 'WRC: ab Januar 2027 jedes neue Team-Monatsziel dauerhaft +25 Punkte gegenüber dem vorherigen gespeicherten Ziel. Bestehende Ziele bleiben unverändert. Keine leistungsabhängige Anpassung.';