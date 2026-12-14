-- Clima do treino (Open-Meteo): o clima fica guardado na sessão e o atleta
-- tem um local padrão para os jogos. Só colunas opcionais novas.
ALTER TABLE "training_sessions" ADD COLUMN     "weather" JSONB;

ALTER TABLE "users" ADD COLUMN     "weatherLat" DOUBLE PRECISION,
ADD COLUMN     "weatherLon" DOUBLE PRECISION,
ADD COLUMN     "weatherPlace" TEXT;
