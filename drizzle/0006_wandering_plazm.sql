CREATE TABLE "reminder_dispatches" (
	"owner_id" text NOT NULL,
	"local_date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reminder_dispatches_owner_id_local_date_pk" PRIMARY KEY("owner_id","local_date")
);
