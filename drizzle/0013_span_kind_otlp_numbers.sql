-- Until v1.3.1 the OTLP receiver read the span kind as if OTLP numbered it from 0 (INTERNAL), but OTLP numbers
-- it from 1 (0 is SPAN_KIND_UNSPECIFIED). Every stored kind is one step ahead of the real one: put each back.
-- A stored INTERNAL came from 0, from no kind at all or from CONSUMER (5, past the end of the old list); it cannot
-- be told apart, so it stays INTERNAL.
UPDATE "spans"
SET "kind" = CASE "kind"
  WHEN 'SERVER' THEN 'INTERNAL'
  WHEN 'CLIENT' THEN 'SERVER'
  WHEN 'PRODUCER' THEN 'CLIENT'
  WHEN 'CONSUMER' THEN 'PRODUCER'
END
WHERE "kind" IN ('SERVER', 'CLIENT', 'PRODUCER', 'CONSUMER');
