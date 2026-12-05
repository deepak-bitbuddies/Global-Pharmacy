-- Trigram support for the Purchase Sheet's "contains" item search (items_*_trgm_idx below).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE TABLE "indent_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"indent_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"qty" numeric(14, 2) NOT NULL,
	"stock_at_request" numeric(14, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "indents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"indent_no" serial NOT NULL,
	"branch_id" uuid NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ordered_at" timestamp with time zone,
	"ordered_by_user_id" uuid,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "indents_indent_no_unique" UNIQUE("indent_no")
);
--> statement-breakpoint
ALTER TABLE "indent_lines" ADD CONSTRAINT "indent_lines_indent_id_indents_id_fk" FOREIGN KEY ("indent_id") REFERENCES "public"."indents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "indent_lines" ADD CONSTRAINT "indent_lines_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "indents" ADD CONSTRAINT "indents_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "indents" ADD CONSTRAINT "indents_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "indents" ADD CONSTRAINT "indents_ordered_by_user_id_users_id_fk" FOREIGN KEY ("ordered_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "indent_lines_indent_item_unique" ON "indent_lines" USING btree ("indent_id","item_id");--> statement-breakpoint
CREATE INDEX "indents_branch_submitted_idx" ON "indents" USING btree ("branch_id","submitted_at");--> statement-breakpoint
CREATE INDEX "indents_status_submitted_idx" ON "indents" USING btree ("status","submitted_at");--> statement-breakpoint
CREATE INDEX "items_normalized_name_trgm_idx" ON "items" USING gin ("normalized_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "items_code_trgm_idx" ON "items" USING gin ("code" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "purchase_lines_item_idx" ON "purchase_lines" USING btree ("item_id");