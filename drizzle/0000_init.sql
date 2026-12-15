CREATE TABLE "boards" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" varchar NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "boards_project_id_unique" UNIQUE("project_id")
);
--> statement-breakpoint
CREATE TABLE "canvas_data" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" varchar NOT NULL,
	"elements" jsonb DEFAULT '[]'::jsonb,
	"app_state" jsonb DEFAULT '{}'::jsonb,
	"files" jsonb DEFAULT '{}'::jsonb,
	"thumbnail" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "canvas_data_project_id_unique" UNIQUE("project_id")
);
--> statement-breakpoint
CREATE TABLE "doc_data" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" varchar NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"content" jsonb,
	"has_content" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"saved_by" varchar,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "doc_data_project_id_unique" UNIQUE("project_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text,
	"email" text NOT NULL,
	"credits" integer DEFAULT 3,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "boards" ADD CONSTRAINT "boards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canvas_data" ADD CONSTRAINT "canvas_data_project_id_boards_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."boards"("project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_data" ADD CONSTRAINT "doc_data_project_id_boards_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."boards"("project_id") ON DELETE cascade ON UPDATE no action;