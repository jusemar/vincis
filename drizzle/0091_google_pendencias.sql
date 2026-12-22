CREATE TABLE "google_pendencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prova_hash" varchar(64) NOT NULL,
	"sub" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"email_verificado" boolean NOT NULL,
	"email_autoritativo" boolean NOT NULL,
	"nome" varchar(255),
	"usuario_id" uuid,
	"codigo_hash" varchar(64),
	"codigo_enviado_em" timestamp,
	"codigo_expira_em" timestamp,
	"tentativas" integer DEFAULT 0 NOT NULL,
	"envios" integer DEFAULT 0 NOT NULL,
	"expira_em" timestamp NOT NULL,
	"concluida_em" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "google_pendencias_prova_hash_unique" UNIQUE("prova_hash"),
	CONSTRAINT "google_pendencias_limites_validos" CHECK ("google_pendencias"."tentativas" between 0 and 5 and "google_pendencias"."envios" between 0 and 5),
	CONSTRAINT "google_pendencias_email_coerente" CHECK (not "google_pendencias"."email_autoritativo" or "google_pendencias"."email_verificado"),
	CONSTRAINT "google_pendencias_codigo_coerente" CHECK ("google_pendencias"."codigo_hash" is null or ("google_pendencias"."usuario_id" is not null and "google_pendencias"."codigo_expira_em" is not null))
);
--> statement-breakpoint
ALTER TABLE "google_pendencias" ADD CONSTRAINT "google_pendencias_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "google_pendencias_expiracao_idx" ON "google_pendencias" USING btree ("expira_em");--> statement-breakpoint
CREATE INDEX "google_pendencias_usuario_idx" ON "google_pendencias" USING btree ("usuario_id");