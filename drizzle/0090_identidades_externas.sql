CREATE TABLE "usuarios_identidades_externas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"provedor" varchar(32) NOT NULL,
	"emissor" varchar(255) NOT NULL,
	"sub" varchar(255) NOT NULL,
	"email_provedor" varchar(255),
	"email_verificado" boolean DEFAULT false NOT NULL,
	"vinculado_em" timestamp DEFAULT now() NOT NULL,
	"ultimo_acesso_em" timestamp,
	"revogado_em" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"usuario_ativo_id" uuid GENERATED ALWAYS AS (case when revogado_em is null then usuario_id end) STORED,
	CONSTRAINT "identidade_usuario_ativo_unique" UNIQUE("usuario_ativo_id"),
	CONSTRAINT "identidade_google_valida" CHECK ("usuarios_identidades_externas"."provedor" = 'google' and "usuarios_identidades_externas"."emissor" = 'https://accounts.google.com' and "usuarios_identidades_externas"."sub" ~ '^[!-~]+$'),
	CONSTRAINT "identidade_email_coerente" CHECK (not "usuarios_identidades_externas"."email_verificado" or "usuarios_identidades_externas"."email_provedor" is not null)
);
--> statement-breakpoint
CREATE TABLE "transacoes_oauth" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"finalidade" varchar(16) NOT NULL,
	"usuario_id" uuid,
	"estado_hash" varchar(64) NOT NULL,
	"navegador_hash" varchar(64) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expira_em" timestamp NOT NULL,
	"consumida_em" timestamp,
	"cancelada_em" timestamp,
	CONSTRAINT "transacoes_oauth_estado_hash_unique" UNIQUE("estado_hash"),
	CONSTRAINT "oauth_finalidade_valida" CHECK (("transacoes_oauth"."finalidade" in ('login','cadastro') and "transacoes_oauth"."usuario_id" is null) or ("transacoes_oauth"."finalidade" = 'vinculacao' and "transacoes_oauth"."usuario_id" is not null)),
	CONSTRAINT "oauth_estado_valido" CHECK ("transacoes_oauth"."expira_em" > "transacoes_oauth"."created_at" and "transacoes_oauth"."expira_em" <= "transacoes_oauth"."created_at" + interval '10 minutes' and ("transacoes_oauth"."consumida_em" is null or "transacoes_oauth"."cancelada_em" is null)),
	CONSTRAINT "oauth_hashes_validos" CHECK ("transacoes_oauth"."estado_hash" ~ '^[0-9a-f]{64}$' and "transacoes_oauth"."navegador_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "usuarios" ALTER COLUMN "senha_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "exige_identidade_id" uuid GENERATED ALWAYS AS (case when senha_hash is null then id end) STORED;--> statement-breakpoint
ALTER TABLE "usuarios_identidades_externas" ADD CONSTRAINT "usuarios_identidades_externas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transacoes_oauth" ADD CONSTRAINT "transacoes_oauth_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "identidade_externa_ativa_unique" ON "usuarios_identidades_externas" USING btree ("provedor","emissor","sub") WHERE "usuarios_identidades_externas"."revogado_em" is null;--> statement-breakpoint
CREATE INDEX "transacoes_oauth_expiracao_idx" ON "transacoes_oauth" USING btree ("expira_em");--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_acesso_externo_obrigatorio_fk" FOREIGN KEY ("exige_identidade_id") REFERENCES "public"."usuarios_identidades_externas"("usuario_ativo_id") ON DELETE no action ON UPDATE no action;