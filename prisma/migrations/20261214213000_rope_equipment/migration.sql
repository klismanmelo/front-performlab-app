-- Equipamentos novos: corda (pular corda) e cordas navais (battle ropes).
-- Também liga os dois exercícios oficiais que usam esses equipamentos.
INSERT INTO "equipment" ("id", "slug", "name", "nameEn") VALUES
  ('eq_corda', 'corda', 'Corda', 'jump rope'),
  ('eq_cordas_navais', 'cordas-navais', 'Cordas navais', 'battle ropes')
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "exercise_equipment" ("exerciseId", "equipmentId", "required")
SELECT e."id", q."id", true
FROM "exercises" e
JOIN "equipment" q ON q."slug" = CASE e."externalId"
  WHEN 'Rope_Jumping' THEN 'corda'
  WHEN 'Battling_Ropes' THEN 'cordas-navais'
END
WHERE e."userId" IS NULL AND e."externalId" IN ('Rope_Jumping', 'Battling_Ropes')
ON CONFLICT DO NOTHING;
