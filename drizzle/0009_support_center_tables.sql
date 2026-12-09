CREATE TABLE IF NOT EXISTS "session_recording_chunks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"session_id" varchar(128) NOT NULL,
	"sequence" integer NOT NULL,
	"object_key" text NOT NULL,
	"event_count" integer NOT NULL,
	"size_bytes" integer NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "source_maps" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"release" varchar(100) NOT NULL,
	"file_url" text NOT NULL,
	"object_key" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"uploaded_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "deployments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"service_name" varchar(255) NOT NULL,
	"version" varchar(100) NOT NULL,
	"commit_sha" varchar(40),
	"description" text,
	"environment" varchar(50),
	"source" varchar(20) NOT NULL,
	"deployed_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "helpdesk_integrations" (
	"project_id" uuid PRIMARY KEY NOT NULL,
	"webhook_url" text NOT NULL,
	"signing_secret" varchar(128) NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "helpdesk_tickets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"error_group_id" uuid NOT NULL,
	"ticket_url" text,
	"origin" varchar(20) NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "runbook_error_groups" (
	"runbook_id" uuid NOT NULL,
	"error_group_id" uuid NOT NULL,
	CONSTRAINT "runbook_error_groups_runbook_id_error_group_id_pk" PRIMARY KEY("runbook_id","error_group_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "runbooks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"title" varchar(200) NOT NULL,
	"body" text NOT NULL,
	"error_text_pattern" varchar(200),
	"service_name" varchar(255),
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "status_incident_updates" (
	"id" uuid PRIMARY KEY NOT NULL,
	"incident_id" uuid NOT NULL,
	"status" varchar(20) NOT NULL,
	"message" text NOT NULL,
	"posted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "status_incidents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"title" varchar(200) NOT NULL,
	"impact" varchar(20) NOT NULL,
	"status" varchar(20) NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "status_pages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"slug" varchar(60) NOT NULL,
	"title" varchar(120) NOT NULL,
	"description" text,
	"published" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "uptime_checks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"monitor_id" uuid NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"outcome" varchar(10) NOT NULL,
	"status_code" integer,
	"response_ms" integer,
	"failure_reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "uptime_monitors" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"url" text NOT NULL,
	"expected_status_min" integer NOT NULL,
	"expected_status_max" integer NOT NULL,
	"interval_seconds" integer NOT NULL,
	"timeout_ms" integer NOT NULL,
	"shown_on_status_page" boolean DEFAULT false NOT NULL,
	"notification_channel_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"state" varchar(20) NOT NULL,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"last_checked_at" timestamp with time zone,
	"next_check_at" timestamp with time zone NOT NULL,
	"state_changed_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "session_recording_chunks" ADD CONSTRAINT "session_recording_chunks_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "source_maps" ADD CONSTRAINT "source_maps_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "deployments" ADD CONSTRAINT "deployments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "helpdesk_integrations" ADD CONSTRAINT "helpdesk_integrations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "helpdesk_tickets" ADD CONSTRAINT "helpdesk_tickets_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "helpdesk_tickets" ADD CONSTRAINT "helpdesk_tickets_error_group_id_error_groups_id_fk" FOREIGN KEY ("error_group_id") REFERENCES "public"."error_groups"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "runbook_error_groups" ADD CONSTRAINT "runbook_error_groups_runbook_id_runbooks_id_fk" FOREIGN KEY ("runbook_id") REFERENCES "public"."runbooks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "runbook_error_groups" ADD CONSTRAINT "runbook_error_groups_error_group_id_error_groups_id_fk" FOREIGN KEY ("error_group_id") REFERENCES "public"."error_groups"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "runbooks" ADD CONSTRAINT "runbooks_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "status_incident_updates" ADD CONSTRAINT "status_incident_updates_incident_id_status_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."status_incidents"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "status_incidents" ADD CONSTRAINT "status_incidents_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "status_pages" ADD CONSTRAINT "status_pages_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "uptime_checks" ADD CONSTRAINT "uptime_checks_monitor_id_uptime_monitors_id_fk" FOREIGN KEY ("monitor_id") REFERENCES "public"."uptime_monitors"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "uptime_monitors" ADD CONSTRAINT "uptime_monitors_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "session_recording_chunks_session_sequence_idx" ON "session_recording_chunks" USING btree ("project_id","session_id","sequence");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_recording_chunks_project_time_idx" ON "session_recording_chunks" USING btree ("project_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "source_maps_project_release_file_idx" ON "source_maps" USING btree ("project_id","release","file_url");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "deployments_project_service_version_idx" ON "deployments" USING btree ("project_id","service_name","version");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "deployments_project_time_idx" ON "deployments" USING btree ("project_id","deployed_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "helpdesk_tickets_error_group_idx" ON "helpdesk_tickets" USING btree ("error_group_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "runbooks_project_idx" ON "runbooks" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "status_incident_updates_incident_idx" ON "status_incident_updates" USING btree ("incident_id","posted_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "status_incidents_project_time_idx" ON "status_incidents" USING btree ("project_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "status_pages_project_idx" ON "status_pages" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "status_pages_slug_idx" ON "status_pages" USING btree ("slug");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "uptime_checks_monitor_time_idx" ON "uptime_checks" USING btree ("monitor_id","checked_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "uptime_monitors_next_check_idx" ON "uptime_monitors" USING btree ("next_check_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "uptime_monitors_project_idx" ON "uptime_monitors" USING btree ("project_id");