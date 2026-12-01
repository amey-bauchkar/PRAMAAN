-- Fix 1: Include Supabase's `extensions` schema in create_pass_request search_path so gen_random_bytes(18) works cleanly.
CREATE OR REPLACE FUNCTION create_pass_request(p_audience TEXT) RETURNS TABLE (nonce VARCHAR, audience VARCHAR, created_at TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, extensions AS $$
DECLARE v_nonce VARCHAR := encode(gen_random_bytes(18), 'hex');
BEGIN
  IF p_audience IS NULL OR length(p_audience) < 3 OR length(p_audience) > 120 THEN
    RAISE EXCEPTION 'Invalid verifier name.';
  END IF;
  DELETE FROM public.pass_requests r WHERE r.created_at < now() - interval '1 day';
  INSERT INTO public.pass_requests (nonce, audience) VALUES (v_nonce, p_audience);
  RETURN QUERY SELECT r.nonce, r.audience, r.created_at FROM public.pass_requests r WHERE r.nonce = v_nonce;
END;
$$;

-- Fix 2: Include offer_accepted placements (and accepted offer CTCs) in university_college_outcomes(), consistent with TPO cohort & accreditation.
CREATE OR REPLACE FUNCTION university_college_outcomes()
RETURNS TABLE (college_id UUID, college_name VARCHAR, tier VARCHAR, students INT, placed INT, median_ctc_inr NUMERIC,
               verified_skills INT, students_with_verified_skill INT)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF current_app_user_role_exact() <> 'university_admin' THEN
    RAISE EXCEPTION 'FORBIDDEN: university roll-up is limited to university administrators.';
  END IF;
  RETURN QUERY
  SELECT o.id, o.name::varchar, o.tier::varchar,
         (SELECT count(*)::int FROM public.students s WHERE s.org_id = o.id),
         (
           SELECT count(DISTINCT pid)::int FROM (
             SELECT so.student_id AS pid FROM public.student_outcomes so JOIN public.students s ON s.id = so.student_id WHERE s.org_id = o.id AND so.outcome_type = 'placed'
             UNION
             SELECT a.student_id AS pid FROM public.applications a JOIN public.students s ON s.id = a.student_id WHERE s.org_id = o.id AND a.stage = 'offer_accepted'
           ) placed_ids
         ),
         (
           SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY ctc)::numeric FROM (
             SELECT max(raw_ctc) AS ctc FROM (
               SELECT so.student_id, so.ctc_inr::numeric AS raw_ctc FROM public.student_outcomes so JOIN public.students s ON s.id = so.student_id WHERE s.org_id = o.id AND so.outcome_type = 'placed' AND so.ctc_inr IS NOT NULL
               UNION ALL
               SELECT a.student_id, f.ctc_inr::numeric AS raw_ctc FROM public.offers f JOIN public.applications a ON a.id = f.application_id JOIN public.students s ON s.id = a.student_id WHERE s.org_id = o.id AND f.status = 'accepted' AND f.ctc_inr IS NOT NULL
             ) c GROUP BY student_id
           ) per_student
         ),
         (SELECT count(*)::int FROM public.student_skills ss JOIN public.students s ON s.id = ss.student_id WHERE s.org_id = o.id AND ss.state = 'verified'),
         (SELECT count(DISTINCT ss.student_id)::int FROM public.student_skills ss JOIN public.students s ON s.id = ss.student_id WHERE s.org_id = o.id AND ss.state = 'verified')
    FROM public.organizations o
   WHERE o.parent_id = current_app_org_id() AND o.kind = 'college'
   ORDER BY o.name;
END;
$$;

REVOKE ALL ON FUNCTION create_pass_request(TEXT), university_college_outcomes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_pass_request(TEXT), university_college_outcomes() TO app_api;
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION create_pass_request(TEXT), university_college_outcomes() FROM %I', r);
    END IF;
  END LOOP;
END $$;
