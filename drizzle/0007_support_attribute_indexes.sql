CREATE INDEX IF NOT EXISTS "logs_attributes_idx" ON "logs" USING gin ("attributes");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "logs_resource_attributes_idx" ON "logs" USING gin ("resource_attributes");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "spans_project_span_idx" ON "spans" USING btree ("project_id","span_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "spans_attributes_idx" ON "spans" USING gin ("attributes");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "spans_resource_attributes_idx" ON "spans" USING gin ("resource_attributes");