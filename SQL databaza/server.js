// Cvicenie 12: nacitanie premennych prostredia zo suboru .env hned na zaciatku
require("dotenv").config();

const express = require('express');
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
const app = express();
const cors = require("cors");

// Cvicenie 12: konfiguracia z premennych prostredia (process.env)
const PORT = Number(process.env.PORT) || 3000;
const NODE_ENV = process.env.NODE_ENV || "development";
const jeProdukcia = NODE_ENV === "production";
// Povolena adresa klienta bez koncovej lomky
const CORS_ORIGIN = (process.env.CORS_ORIGIN || "http://localhost:3000").replace(/\/+$/, "");

// CORS: povoleny povod z .env + credentials (kvoli HttpOnly cookie)
app.use(cors({
    origin: CORS_ORIGIN,
    credentials: true
}));

app.use(express.json());
const cookieParser = require("cookie-parser");
app.use(cookieParser());

// Súbory servera sa nesmú dať otvoriť v prehliadači (napr. /server.js s heslom k databáze).
const skryteSubory = ["/server.js", "/package.json", "/package-lock.json", "/.env", "/.env.example"];
app.use((req, res, next) => {
    if (skryteSubory.includes(req.path) || req.path.startsWith("/node_modules")) {
        return res.status(404).sendFile(__dirname + "/404.html");
    }
    next();
});

app.use(express.static(__dirname));

// Cvicenie 12: udaje pre pripojenie k MySQL z premennych prostredia
const db = mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "knihy",
    dateStrings: true
});
 db.connect((error) => {
    if (error) console.log("Chyba databazy:", jeProdukcia ? error.code : error);
    else console.log("Databaza pripojena");
 });

app.get("/api/knihy", (req, res) => {
    const hladat = (req.query.hladat || "").trim();
    const zoradit = req.query.zoradit || "id";
    const smer = req.query.smer === "DESC" ? "DESC" : "ASC";

    // Whitelist povolenych stlpcov pre ORDER BY (ochrana pred SQL Injection)
    const povoleneStlpce = ["id", "nazov", "autor", "rok", "cena"];
    const stlpec = povoleneStlpce.includes(zoradit) ? zoradit : "id";

    let sql = "SELECT * FROM knihy";
    const parametre = [];

    if (hladat !== "") {
        sql += " WHERE nazov LIKE ? OR autor LIKE ?";
        parametre.push(`%${hladat}%`, `%${hladat}%`);
    }

    sql += ` ORDER BY ${stlpec} ${smer}`;

    db.query(sql, parametre, (error, knihy) => {
        if (error) return res.status(500).send("Chyba SQL");
        res.json(knihy);
    });
});

app.post("/api/knihy", (req, res) => {
    const { nazov, autor, rok, cena } = req.body;
    const sql = "INSERT INTO knihy (nazov, autor, rok, cena) VALUES (?, ?, ?, ?)";
    const rokVydania = Number(rok);
    const cenaKnihy = Number(cena);

    if (typeof nazov !== "string" || !nazov.trim() ||
        typeof autor !== "string" || !autor.trim() ||
        !Number.isInteger(rokVydania) ||
        !Number.isFinite(cenaKnihy)) {
        return res.status(400).send("Vyplň názov, autora, platný rok vydania a cenu.");
    }

    db.query(
        sql,
        [nazov.trim(), autor.trim(), rokVydania, cenaKnihy],
        (error, result) => {
            if (error) {
                console.error("Chyba pri ukladaní knihy:", error);
                return res.status(500).send("Knihu sa nepodarilo uložiť do databázy.");
            }
            res.status(201).json({ id: result.insertId });
        }
    );
});

app.put("/api/knihy/:id", (req, res) => {
    const { nazov, autor, rok } = req.body;
    const rokVydania = Number(rok);

    if (typeof nazov !== "string" || !nazov.trim() ||
        typeof autor !== "string" || !autor.trim() ||
        !Number.isInteger(rokVydania)) {
        return res.status(400).send("Vyplň názov, autora a platný rok vydania.");
    }

    const sql = "UPDATE knihy SET nazov = ?, autor = ?, rok = ? WHERE id = ?";
    db.query(
        sql,
        [nazov.trim(), autor.trim(), rokVydania, req.params.id],
        (error, result) => {
            if (error) {
                console.error("Chyba pri úprave knihy:", error);
                return res.status(500).send("Knihu sa nepodarilo upraviť.");
            }
            if (result.affectedRows === 0) {
                return db.query(
                    "SELECT id FROM knihy WHERE id = ?",
                    [req.params.id],
                    (selectError, rows) => {
                        if (selectError) {
                            console.error("Chyba pri overovaní knihy:", selectError);
                            return res.status(500).send("Knihu sa nepodarilo upraviť.");
                        }
                        if (rows.length === 0) {
                            return res.status(404).send("Kniha sa nenašla.");
                        }
                        res.send("Kniha upravená.");
                    }
                );
            }
            res.send("Kniha upravená.");
        }
    );
});

app.delete("/api/knihy/:id", (req, res) => {
    db.query("DELETE FROM knihy WHERE id = ?", [req.params.id], (error, result) => {
        if (error) {
            console.error("Chyba pri mazaní knihy:", error);
            return res.status(500).send("Knihu sa nepodarilo vymazať.");
        }
        if (result.affectedRows === 0) {
            return res.status(404).send("Kniha sa nenašla.");
        }
        res.sendStatus(204);
    });
});

app.patch("/api/knihy/:id/cena", (req, res) => {
    const zmena = Number(req.body.zmena);
    if (!Number.isFinite(zmena)) {
        return res.status(400).send("Zmena musí byť číslo.");
    }

    const sql = "UPDATE knihy SET cena = cena + ? WHERE id = ?";
    db.query(sql, [zmena, req.params.id], (error, result) => {
        if (error) {
            return res.status(500).send("Nepodarilo sa aktualizovať cenu knihy.");
        }
        if (result.affectedRows === 0) {
            return res.status(404).send("Kniha sa nenašla.");
        }
        res.send("cena knihy bola aktualizovaná.");
    });
});

// ---------- Používatelia ----------

// 1. Ziskanie zoznamu pouzivatelov (bez stlpca heslo_hash!)
app.get("/api/pouzivatelia", (req, res) => {
    const sql = "SELECT id, meno, email FROM pouzivatelia ORDER BY id ASC";
    db.query(sql, (error, pouzivatelia) => {
        if (error) return res.status(500).send("Chyba SQL");
        res.json(pouzivatelia);
    });
});

// 2. Registracia noveho pouzivatela s hashovanim hesla
app.post("/api/pouzivatelia", async (req, res) => {
    const { meno, email, heslo } = req.body;

    if (!meno || !email || !heslo) {
        return res.status(400).send("Vyplnte meno, e-mail aj heslo");
    }
    if (heslo.length < 6) {
        return res.status(400).send("Heslo musi mat aspon 6 znakov");
    }

    try {
        const hesloHash = await bcrypt.hash(heslo, 10);
        const sql = "INSERT INTO pouzivatelia (meno, email, heslo_hash) VALUES (?, ?, ?)";
        db.query(sql, [meno.trim(), email.trim(), hesloHash], error => {
            if (error) {
                if (error.code === "ER_DUP_ENTRY") {
                    return res.status(409).send("Pouzivatel s tymto e-mailom uz existuje");
                }
                return res.status(500).send("Chyba SQL");
            }
            res.status(201).send("Pouzivatel bol uspesne zaregistrovany");
        });
    } catch (err) {
        res.status(500).send("Chyba pri spracovani hesla");
    }
});

// 3. Vymazanie pouzivatela podla ID
app.delete("/api/pouzivatelia/:id", (req, res) => {
    const sql = "DELETE FROM pouzivatelia WHERE id = ?";
    db.query(sql, [req.params.id], (error, vysledok) => {
        if (error) return res.status(500).send("Chyba SQL");
        if (!vysledok.affectedRows) return res.sendStatus(404);
        res.send("Pouzivatel vymazany");
    });
});

// ---------- Cvicenie 11: prihlasenie s HttpOnly cookie, vypozicky, vystupy ----------

// Upraveny endpoint prihlasenia - nastavi HttpOnly cookie
app.post("/api/prihlasenie", (req, res) => {
  const { email, heslo } = req.body;
  if (!email || !heslo) {
    return res.status(400).json({ sprava: "Zadajte e-mail aj heslo" });
  }

  const sql = "SELECT * FROM pouzivatelia WHERE email = ?";
  db.query(sql, [email.trim()], async (error, vysledok) => {
    if (error) return res.status(500).json({ sprava: "Chyba SQL" });
    if (vysledok.length === 0) {
      return res.status(401).json({ sprava: "Nespravny e-mail alebo heslo" });
    }

    const pouzivatel = vysledok[0];
    const zhoda = await bcrypt.compare(heslo, pouzivatel.heslo_hash);
    if (!zhoda) {
      return res.status(401).json({ sprava: "Nespravny e-mail alebo heslo" });
    }

    // Nastavenie bezpecnej cookie (JS cez document.cookie ju neprecita)
    res.cookie("user_id", pouzivatel.id, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 3600000, // 1 hodina (v ms)
      path: "/"
    });

    res.json({
      sprava: "Prihlasenie uspesne",
      pouzivatel: { id: pouzivatel.id, meno: pouzivatel.meno, email: pouzivatel.email }
    });
  });
});


// Overenie aktualne prihlaseneho pouzivatela zo serverovej cookie
app.get("/api/me", (req, res) => {
  const userId = req.cookies.user_id;
  if (!userId) return res.status(401).json({ prihlaseny: false });

  const sql = "SELECT id, meno, email FROM pouzivatelia WHERE id = ?";
  db.query(sql, [userId], (error, vysledok) => {
    if (error || vysledok.length === 0) {
      return res.status(401).json({ prihlaseny: false });
    }
    res.json({ prihlaseny: true, pouzivatel: vysledok[0] });
  });
});

// Odhlasenie - vymazanie cookie
app.post("/api/odhlasenie", (req, res) => {
  res.clearCookie("user_id", { path: "/" });
  res.json({ sprava: "Odhlasenie uspesne" });
});


// Poziadanie o vypozicku knihy (INSERT + UPDATE poctu kusov)
app.post("/api/vypozicky", (req, res) => {
  const userId = req.cookies.user_id;
  if (!userId) return res.status(401).send("Pre vypozicku sa musite prihlasit");

  const knihaId = Number(req.body.kniha_id);
  if (!Number.isInteger(knihaId)) return res.status(400).send("Neplatne ID knihy");

  // Najprv znizime pocet kusov, ak je kniha na sklade
  const sqlUpdate = "UPDATE knihy SET pocet_kusov = pocet_kusov - 1 WHERE id = ? AND pocet_kusov > 0";
  db.query(sqlUpdate, [knihaId], (err, vysledok) => {
    if (err) return res.status(500).send("Chyba SQL");
    if (vysledok.affectedRows === 0) {
      return res.status(400).send("Kniha nie je na sklade");
    }

    const sqlInsert = "INSERT INTO vypozicky (pouzivatel_id, kniha_id, datum_vypozicky) VALUES (?, ?, CURDATE())";
    db.query(sqlInsert, [userId, knihaId], error => {
      if (error) return res.status(500).send("Chyba pri zapise vypozicky");
      res.status(201).send("Kniha bola uspesne pozicana");
    });
  });
});

// Vratenie knihy (UPDATE vypozicky + UPDATE knihy)
app.patch("/api/vypozicky/:id/vratit", (req, res) => {
  const userId = req.cookies.user_id;
  if (!userId) return res.status(401).send("Nie ste prihlaseny");

  const sqlSelect = "SELECT kniha_id FROM vypozicky WHERE id = ? AND pouzivatel_id = ? AND vratena = FALSE";
  db.query(sqlSelect, [req.params.id, userId], (err, riadky) => {
    if (err || riadky.length === 0) return res.status(404).send("Aktivna vypozicka neexistuje");

    const knihaId = riadky[0].kniha_id;
    db.query("UPDATE vypozicky SET vratena = TRUE WHERE id = ?", [req.params.id], error => {
      if (error) return res.status(500).send("Chyba SQL");
      db.query("UPDATE knihy SET pocet_kusov = pocet_kusov + 1 WHERE id = ?", [knihaId]);
      res.send("Kniha vratena");
    });
  });
});

// Vymazanie uz vratenych vypoziciek prihlaseneho pouzivatela (DELETE)
app.delete("/api/vypozicky/vratene", (req, res) => {
  const userId = req.cookies.user_id;
  if (!userId) return res.status(401).send("Nie ste prihlaseny");

  const sql = "DELETE FROM vypozicky WHERE pouzivatel_id = ? AND vratena = TRUE";
  db.query(sql, [userId], (error, vysledok) => {
    if (error) return res.status(500).send("Chyba SQL");
    res.send(`Pocet vymazanych zaznamov: ${vysledok.affectedRows}`);
  });
});


app.get("/api/vystupy/:typ", (req, res) => {
  const typ = req.params.typ;
  let sql = "";
  let parametre = [];

  switch (typ) {
    case "lacne-dostupne":
      sql = `SELECT id, nazov, autor, cena, pocet_kusov
             FROM knihy
             WHERE pocet_kusov > 0 AND cena <= 15.00
             ORDER BY cena ASC`;
      break;

    case "tolkien-herbert":
      // Zatvorky okolo OR su nutne, inak ma AND vyssiu prioritu!
      sql = `SELECT id, nazov, autor, rok, cena
             FROM knihy
             WHERE (autor LIKE '%Tolkien%' OR autor LIKE '%Herbert%') AND rok > 1950
             ORDER BY rok ASC`;
      break;

    case "scifi-fantasy-obdobie":
      sql = `SELECT nazov, autor, kategoria, rok, cena
             FROM knihy
             WHERE kategoria IN ('Sci-Fi', 'Fantasy') AND rok BETWEEN 1935 AND 1985
             ORDER BY kategoria ASC, cena DESC`;
      break;

    case "rizikove-vypozicky":
      sql = `SELECT id, pouzivatel_id, kniha_id, datum_vypozicky, poznamka
             FROM vypozicky
             WHERE vratena = FALSE AND (poznamka IS NOT NULL OR datum_vypozicky < '2026-11-20')
             ORDER BY datum_vypozicky ASC`;
      break;

    case "moje-vypozicky":
      if (!req.cookies.user_id) {
        return res.status(401).send("Pre zobrazenie vasich vypoziciek sa prihlaste");
      }
      sql = `SELECT v.id AS vypozicka_id, k.nazov, k.autor, v.datum_vypozicky, v.vratena
             FROM vypozicky v
             JOIN knihy k ON v.kniha_id = k.id
             WHERE v.pouzivatel_id = ?
             ORDER BY v.vratena ASC, v.datum_vypozicky DESC`;
      parametre = [req.cookies.user_id];
      break;

    default:
      return res.status(400).send("Neznamy typ vystupu");
  }

  db.query(sql, parametre, (error, riadky) => {
    if (error) {
      console.error("Chyba SQL vo vystupe:", error);
      // V produkcii neposielame klientovi surovu SQL chybu
      return res.status(500).send(jeProdukcia ? "Chyba SQL" : "Chyba SQL: " + error.message);
    }
    res.json(riadky);
  });
});

// ---------- Cvicenie 12: healthcheck endpoint ----------
app.get("/health", (req, res) => {
    db.query("SELECT 1", (error) => {
        if (error) {
            console.error("Healthcheck - databaza neodpoveda:", error);
            return res.status(503).json({
                status: "error",
                aplikacia: "ok",
                databaza: "nedostupna",
                prostredie: NODE_ENV,
                cas: new Date().toISOString()
            });
        }
        res.status(200).json({
            status: "ok",
            aplikacia: "ok",
            databaza: "ok",
            prostredie: NODE_ENV,
            cas: new Date().toISOString()
        });
    });
});

app.use((req, res) => {
    res.status(404).sendFile(__dirname + "/404.html");
});

// Cvicenie 12: centralne spracovanie chyb - v produkcii bez stack trace
app.use((err, req, res, next) => {
    console.error("Chyba servera:", err);
    if (jeProdukcia) {
        return res.status(500).json({ sprava: "Interna chyba servera" });
    }
    res.status(500).json({ sprava: err.message, stack: err.stack });
});

app.listen(PORT, () => {
    console.log(`http://localhost:${PORT} (NODE_ENV=${NODE_ENV})`);
});