-- Legacy constraints from before the Drizzle migrations: they also block deleting a project with telemetry.
ALTER TABLE "logs" DROP CONSTRAINT IF EXISTS "logs_project_id_fkey";
--> statement-breakpoint
ALTER TABLE "metrics" DROP CONSTRAINT IF EXISTS "metrics_project_id_fkey";
--> statement-breakpoint
ALTER TABLE "spans" DROP CONSTRAINT IF EXISTS "spans_project_id_fkey";
--> statement-breakpoint
ALTER TABLE "logs" DROP CONSTRAINT "logs_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "metrics" DROP CONSTRAINT "metrics_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "spans" DROP CONSTRAINT "spans_project_id_projects_id_fk";
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "logs" ADD CONSTRAINT "logs_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "metrics" ADD CONSTRAINT "metrics_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "spans" ADD CONSTRAINT "spans_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
