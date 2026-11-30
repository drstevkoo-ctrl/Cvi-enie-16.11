-- Cvicenie 11, cast 2.1 - spustit v phpMyAdmin: databaza knihy -> zalozka SQL
USE knihy;

-- 1. CREATE: Vytvorenie tabulky vypoziciek
CREATE TABLE vypozicky (
id INT AUTO_INCREMENT PRIMARY KEY,
pouzivatel_id INT NOT NULL,
kniha_id INT NOT NULL,
datum_vypozicky DATE NOT NULL,
vratena BOOLEAN NOT NULL DEFAULT FALSE
);

-- 2. ALTER: Rozsirenie tabulky knihy o pocet kusov na sklade a kategoriu
ALTER TABLE knihy
ADD COLUMN pocet_kusov INT NOT NULL DEFAULT 3,
ADD COLUMN kategoria VARCHAR(50) NOT NULL DEFAULT 'Beletria';

-- 3. ALTER: Doplnenie stlpca poznamka do tabulky vypozicky
ALTER TABLE vypozicky
ADD COLUMN poznamka VARCHAR(200);

-- 4. UPDATE: Nastavenie kategorii existujucim kniham (upravte podla vasich dat)
-- (u nas sa kniha vola 'Hobbit' s dvoma b, preto '%Hobbit%')
UPDATE knihy SET kategoria = 'Fantasy', pocet_kusov = 4 WHERE nazov LIKE '%Hobbit%';
UPDATE knihy SET kategoria = 'Sci-Fi', pocet_kusov = 2 WHERE nazov LIKE '%1984%' OR nazov LIKE '%Duna%';

-- 5. INSERT: Vlozenie testovacich vypoziciek pre pouzivatela s id = 1
INSERT INTO vypozicky (pouzivatel_id, kniha_id, datum_vypozicky, vratena, poznamka) VALUES
(1, 1, '2026-11-10', FALSE, 'Predlzena vypozicka'),
(1, 2, '2026-11-15', TRUE, NULL),
(1, 3, '2026-11-22', FALSE, 'Poskodeny obal');
