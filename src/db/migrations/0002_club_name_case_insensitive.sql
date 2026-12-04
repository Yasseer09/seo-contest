ALTER TABLE "clubs" DROP CONSTRAINT "clubs_name_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "clubs_name_lower_unique" ON "clubs" USING btree (lower("name"));