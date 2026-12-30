CREATE TABLE "platform_sign_in_tries" (
	"email" text PRIMARY KEY NOT NULL,
	"tries" integer NOT NULL,
	"since" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "platform_sign_in_tries" OWNER TO elise_owner;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "platform_sign_in_tries" TO elise_auth;--> statement-breakpoint
-- What the reset-password command changes, and the columns that find those rows.
GRANT SELECT ("user_id", "provider_id"), UPDATE ("password", "updated_at") ON "platform_accounts" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("user_id"), DELETE ON "platform_sessions" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("email"), DELETE ON "platform_sign_in_tries" TO elise_platform;
