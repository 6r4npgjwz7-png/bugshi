CREATE TABLE public.payment_links (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, customer_id text NOT NULL, token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.payment_links TO authenticated; GRANT ALL ON public.payment_links TO service_role;
ALTER TABLE public.payment_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_read ON public.payment_links FOR SELECT TO authenticated USING (owner_id=(select auth.uid()));
CREATE POLICY owner_insert ON public.payment_links FOR INSERT TO authenticated WITH CHECK (owner_id=(select auth.uid()));
CREATE INDEX payment_links_owner ON public.payment_links(owner_id,created_at DESC);
CREATE TABLE public.payment_submissions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), link_id uuid NOT NULL REFERENCES public.payment_links(id), owner_id uuid NOT NULL, customer_id text NOT NULL, image_path text NOT NULL, image_hash text NOT NULL, amount numeric NOT NULL CHECK(amount>0), status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), provider text, reference text, approved_amount numeric, created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, UNIQUE(owner_id,image_hash));
GRANT SELECT ON public.payment_submissions TO authenticated; GRANT ALL ON public.payment_submissions TO service_role;
ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_read ON public.payment_submissions FOR SELECT TO authenticated USING(owner_id=(select auth.uid()));
CREATE INDEX payment_submissions_owner ON public.payment_submissions(owner_id,created_at DESC);
CREATE INDEX payment_submissions_link ON public.payment_submissions(link_id);
CREATE UNIQUE INDEX payment_reference_once ON public.payment_submissions(owner_id,provider,reference) WHERE status='approved';
CREATE POLICY receipt_owner_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='payment-receipts' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE FUNCTION public.review_payment_submission(p_id uuid,p_approve boolean,p_amount numeric,p_provider text,p_reference text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.payment_submissions; st jsonb; cs jsonb; c jsonb; balance numeric; receipt jsonb; entry jsonb; stamp text; matched boolean:=false;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'يلزم الدخول'; END IF;
 SELECT * INTO r FROM public.payment_submissions WHERE id=p_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'السند غير موجود أو تمت مراجعته'; END IF;
 SELECT data INTO st FROM public.shops WHERE user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'البقالة غير موجودة'; END IF;
 IF NOT p_approve THEN UPDATE public.payment_submissions SET status='rejected',reviewed_at=now() WHERE id=p_id; RETURN st; END IF;
 IF p_amount IS NULL OR p_amount<=0 OR p_amount>1000000000 OR length(trim(p_provider))=0 OR length(trim(p_reference))=0 THEN RAISE EXCEPTION 'راجع المبلغ والشبكة ورقم العملية'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(st->'log','[]')) e WHERE e->>'kind'='payment' AND e->'receipt'->>'reference'=trim(p_reference) AND e->'receipt'->>'provider'=trim(p_provider)) THEN RAISE EXCEPTION 'السند مسجل سابقاً'; END IF;
 stamp:=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 receipt:=jsonb_build_object('reference',trim(p_reference),'provider',trim(p_provider),'currency','YER','date',stamp,'sender','','recipient','');
 cs:='[]'::jsonb;
 FOR c IN SELECT value FROM jsonb_array_elements(COALESCE(st->'customers','[]')) LOOP
 IF c->>'id'=r.customer_id THEN
 matched:=true; balance:=(c->>'balance')::numeric;
 IF p_amount>balance THEN RAISE EXCEPTION 'مبلغ السداد أكبر من الدين'; END IF;
 entry:=jsonb_build_object('id',r.id::text,'date',stamp,'kind','payment','customer',c->>'name','items','[]'::jsonb,'total',0,'paid',p_amount,'debt',-p_amount,'receipt',receipt);
 c:=jsonb_set(c,'{balance}',to_jsonb(balance-p_amount)); c:=jsonb_set(c,'{txns}',jsonb_build_array(entry)||COALESCE(c->'txns','[]'));
 END IF;
 cs:=cs||jsonb_build_array(c);
 END LOOP;
 IF NOT matched THEN RAISE EXCEPTION 'الزبون غير موجود'; END IF;
 st:=jsonb_set(st,'{customers}',cs); st:=jsonb_set(st,'{log}',jsonb_build_array(entry)||COALESCE(st->'log','[]'));
 UPDATE public.payment_submissions SET status='approved',approved_amount=p_amount,provider=trim(p_provider),reference=trim(p_reference),reviewed_at=now() WHERE id=p_id;
 UPDATE public.shops SET data=st,updated_at=clock_timestamp() WHERE user_id=auth.uid();
 RETURN st;
END; $$;
REVOKE ALL ON FUNCTION public.review_payment_submission(uuid,boolean,numeric,text,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.review_payment_submission(uuid,boolean,numeric,text,text) TO authenticated;
