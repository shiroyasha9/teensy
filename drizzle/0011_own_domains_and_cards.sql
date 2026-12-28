CREATE TABLE "Domain" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "Domain_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"ownerId" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"proof" text NOT NULL,
	"target" text NOT NULL,
	"connectedAt" timestamp with time zone,
	"verifiedAt" timestamp with time zone,
	"homeUrl" varchar(2000)
);
--> statement-breakpoint
CREATE TABLE "Picture" (
	"id" text PRIMARY KEY NOT NULL,
	"teensyId" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "Picture_teensyId_unique" UNIQUE("teensyId")
);
--> statement-breakpoint
DROP INDEX "Teensy_slug_live_key";--> statement-breakpoint
ALTER TABLE "Teensy" ADD COLUMN "fallbackUrl" varchar(2000);--> statement-breakpoint
ALTER TABLE "Teensy" ADD COLUMN "cardTitle" text;--> statement-breakpoint
ALTER TABLE "Teensy" ADD COLUMN "cardText" text;--> statement-breakpoint
ALTER TABLE "Teensy" ADD COLUMN "cardPicture" text;--> statement-breakpoint
ALTER TABLE "Teensy" ADD COLUMN "domainId" integer;--> statement-breakpoint
ALTER TABLE "Domain" ADD CONSTRAINT "Domain_ownerId_users_id_fk" FOREIGN KEY ("ownerId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Picture" ADD CONSTRAINT "Picture_teensyId_Teensy_id_fk" FOREIGN KEY ("teensyId") REFERENCES "public"."Teensy"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "Domain_name_verified_key" ON "Domain" USING btree ("name") WHERE "Domain"."verifiedAt" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "Domain_ownerId_name_key" ON "Domain" USING btree ("ownerId","name");--> statement-breakpoint
ALTER TABLE "Teensy" ADD CONSTRAINT "Teensy_domainId_Domain_id_fk" FOREIGN KEY ("domainId") REFERENCES "public"."Domain"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "Teensy_slug_home_key" ON "Teensy" USING btree ("slug") WHERE "Teensy"."deletedAt" is null and "Teensy"."domainId" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "Teensy_domainId_slug_key" ON "Teensy" USING btree ("domainId","slug") WHERE "Teensy"."deletedAt" is null and "Teensy"."domainId" is not null;