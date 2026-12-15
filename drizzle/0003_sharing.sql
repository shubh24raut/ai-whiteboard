CREATE TABLE "board_members" (
	"project_id" varchar NOT NULL,
	"email" text NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "board_members_project_id_email_pk" PRIMARY KEY("project_id","email")
);
--> statement-breakpoint
ALTER TABLE "boards" ADD COLUMN "share_token" text;--> statement-breakpoint
ALTER TABLE "canvas_data" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "canvas_data" ADD COLUMN "saved_by" varchar;--> statement-breakpoint
ALTER TABLE "board_members" ADD CONSTRAINT "board_members_project_id_boards_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."boards"("project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "board_members_email_idx" ON "board_members" USING btree ("email");--> statement-breakpoint
ALTER TABLE "boards" ADD CONSTRAINT "boards_share_token_unique" UNIQUE("share_token");