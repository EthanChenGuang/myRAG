-- rag_finetune_export_vectors (0653) was declared STABLE, so PostgREST ran it in a read-only transaction, where the consent check it
-- performs (rag_finetune_consent_for_export, 0651, which locks the consent rows FOR SHARE so a revocation waits for an in-flight export)
-- fails with 25006. Marking it VOLATILE makes PostgREST use a read-write transaction. ALTER changes the volatility only: the body,
-- signature, SECURITY DEFINER, empty search_path and service_role-only grants of 0653 stay as they are. Idempotent. Re-running 0653
-- or a setup file (both fold 0653) resets the function to STABLE; re-run this file after it. Not folded into the setup files.

BEGIN;

DO $do$
BEGIN
  IF to_regprocedure('public.rag_finetune_export_vectors(text, text, text, uuid, integer)') IS NOT NULL THEN
    ALTER FUNCTION public.rag_finetune_export_vectors(text, text, text, uuid, integer) VOLATILE;
  END IF;
END;
$do$;

NOTIFY pgrst, 'reload schema';

COMMIT;
