ALTER TABLE "golf_rounds" ADD COLUMN "holes_played" integer;--> statement-breakpoint
ALTER TABLE "golf_rounds" ADD COLUMN "rating" text;--> statement-breakpoint
ALTER TABLE "golf_rounds" ADD CONSTRAINT "golf_rounds_holes_played" CHECK ("golf_rounds"."holes_played" between 1 and 35);--> statement-breakpoint
ALTER TABLE "golf_rounds" ADD CONSTRAINT "golf_rounds_rating" CHECK ("golf_rounds"."rating" in ('poor', 'fair', 'good', 'excellent'));--> statement-breakpoint
-- What a round was marked with changes, as its state does.
GRANT UPDATE ("holes_played", "rating") ON "golf_rounds" TO elise_app;
