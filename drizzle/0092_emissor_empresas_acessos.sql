CREATE TABLE "emissor_acessos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"papel" varchar(20) NOT NULL,
	"extras" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" varchar(20) DEFAULT 'pendente' NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"expira_em" timestamp,
	"valido_ate" timestamp,
	"concedido_por_id" uuid NOT NULL,
	"respondido_em" timestamp,
	"revogado_em" timestamp,
	"revogado_por_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "emissor_acessos_papel_valido" CHECK ("emissor_acessos"."papel" in ('proprietario', 'administrador', 'contador', 'emissor', 'consulta')),
	CONSTRAINT "emissor_acessos_status_valido" CHECK ("emissor_acessos"."status" in ('pendente', 'ativo', 'recusado', 'revogado'))
);
--> statement-breakpoint
CREATE TABLE "emissor_empresas" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"cnpj" varchar(14),
	"situacao" varchar(20) DEFAULT 'pendente' NOT NULL,
	"comprovada_em" timestamp,
	"comprovada_por_id" uuid,
	"criada_por_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "emissor_empresas_situacao_valida" CHECK ("emissor_empresas"."situacao" in ('pendente', 'comprovada')),
	CONSTRAINT "emissor_empresas_cnpj_valido" CHECK ("emissor_empresas"."cnpj" is null or "emissor_empresas"."cnpj" ~ '^[0-9A-Z]{12}[0-9]{2}$'),
	CONSTRAINT "emissor_empresas_comprovacao_completa" CHECK ("emissor_empresas"."situacao" <> 'comprovada' or ("emissor_empresas"."cnpj" is not null and "emissor_empresas"."comprovada_em" is not null))
);
--> statement-breakpoint
CREATE TABLE "emissor_marcas" (
	"empresa_id" uuid NOT NULL,
	"ambiente" varchar(10) NOT NULL,
	"serie" integer NOT NULL,
	"ultimo" bigint NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "emissor_marcas_empresa_id_ambiente_serie_pk" PRIMARY KEY("empresa_id","ambiente","serie"),
	CONSTRAINT "emissor_marcas_ambiente_valido" CHECK ("emissor_marcas"."ambiente" in ('restrita', 'producao'))
);
--> statement-breakpoint
ALTER TABLE "emissor_acessos" ADD CONSTRAINT "emissor_acessos_empresa_id_emissor_empresas_empresa_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."emissor_empresas"("empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emissor_acessos" ADD CONSTRAINT "emissor_acessos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emissor_acessos" ADD CONSTRAINT "emissor_acessos_concedido_por_id_usuarios_id_fk" FOREIGN KEY ("concedido_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emissor_acessos" ADD CONSTRAINT "emissor_acessos_revogado_por_id_usuarios_id_fk" FOREIGN KEY ("revogado_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emissor_empresas" ADD CONSTRAINT "emissor_empresas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emissor_empresas" ADD CONSTRAINT "emissor_empresas_comprovada_por_id_usuarios_id_fk" FOREIGN KEY ("comprovada_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emissor_empresas" ADD CONSTRAINT "emissor_empresas_criada_por_id_usuarios_id_fk" FOREIGN KEY ("criada_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emissor_marcas" ADD CONSTRAINT "emissor_marcas_empresa_id_emissor_empresas_empresa_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."emissor_empresas"("empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "emissor_acessos_vivo_unique" ON "emissor_acessos" USING btree ("empresa_id","usuario_id") WHERE "emissor_acessos"."status" in ('pendente', 'ativo');--> statement-breakpoint
CREATE INDEX "emissor_acessos_usuario_status_idx" ON "emissor_acessos" USING btree ("usuario_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "emissor_empresas_cnpj_comprovado_unique" ON "emissor_empresas" USING btree ("cnpj") WHERE "emissor_empresas"."situacao" = 'comprovada';--> statement-breakpoint
CREATE INDEX "emissor_empresas_criada_por_idx" ON "emissor_empresas" USING btree ("criada_por_id");