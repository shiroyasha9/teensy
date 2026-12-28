CREATE TABLE "RateLimit" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"resetAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
DROP INDEX "Teensy_slug_key";--> statement-breakpoint
ALTER TABLE "Teensy" ADD COLUMN "passwordHash" text;--> statement-breakpoint
ALTER TABLE "Teensy" ADD COLUMN "deletedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "Visit" ADD COLUMN "bot" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "Teensy_slug_live_key" ON "Teensy" USING btree ("slug") WHERE "Teensy"."deletedAt" is null;--> statement-breakpoint
CREATE INDEX "Teensy_ownerId_idx" ON "Teensy" USING btree ("ownerId");--> statement-breakpoint
CREATE INDEX "Visit_teensyId_createdAt_idx" ON "Visit" USING btree ("teensyId","createdAt");