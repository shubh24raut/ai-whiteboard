CREATE TABLE "board_checkpoints" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" varchar NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"day" date,
	"created_by" integer,
	"elements" jsonb,
	"app_state" jsonb,
	"files" jsonb,
	"thumbnail" text,
	"doc_title" text,
	"doc_content" jsonb,
	"doc_has_content" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "board_checkpoints_one_per_day" UNIQUE("project_id","day")
);
--> statement-breakpoint
ALTER TABLE "board_checkpoints" ADD CONSTRAINT "board_checkpoints_project_id_boards_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."boards"("project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_checkpoints" ADD CONSTRAINT "board_checkpoints_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;