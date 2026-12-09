CREATE TABLE IF NOT EXISTS "alert_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_id" uuid NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"triggered" boolean NOT NULL,
	"value" double precision,
	"groups" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alerts_extended" ADD COLUMN "window_minutes" integer DEFAULT 5 NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "alert_checks" ADD CONSTRAINT "alert_checks_alert_id_alerts_extended_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."alerts_extended"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "alert_checks_alert_checked_at_idx" ON "alert_checks" USING btree ("alert_id","checked_at");--> statement-breakpoint
-- The older alerting kept the window in threshold.duration ('30s', '5m', '1h', '1d'): carry it into window_minutes.
UPDATE "alerts_extended" SET "window_minutes" = LEAST(1440, GREATEST(1, CEIL(
  (substring("threshold"->>'duration' from '^([0-9]+)[smhd]$'))::numeric *
  CASE substring("threshold"->>'duration' from '^[0-9]+([smhd])$') WHEN 's' THEN 1.0 / 60 WHEN 'm' THEN 1 WHEN 'h' THEN 60 ELSE 1440 END
)))
WHERE "threshold"->>'duration' ~ '^[0-9]+[smhd]$';
