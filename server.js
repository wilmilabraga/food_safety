require("dotenv").config();

const path = require("path");
const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("ERRO: define JWT_SECRET no ficheiro .env com pelo menos 32 caracteres.");
  process.exit(1);
}

if (isProduction) {
  app.set("trust proxy", 1);
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "food_safety",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: "utf8mb4"
});

app.use(helmet());
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Demasiadas tentativas. Tenta novamente mais tarde." }
});

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: "2h", issuer: "food-safety-experience" }
  );
}

function setAuthCookie(res, token) {
  res.cookie("auth_token", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    maxAge: 2 * 60 * 60 * 1000,
    path: "/"
  });
}

function clearAuthCookie(res) {
  res.clearCookie("auth_token", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/"
  });
}

async function requireAuth(req, res, next) {
  const token = req.cookies.auth_token;
  if (!token) {
    return res.status(401).json({ message: "Autenticação necessária." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET, {
      issuer: "food-safety-experience"
    });
    req.userId = Number(payload.sub);
    return next();
  } catch {
    clearAuthCookie(res);
    return res.status(401).json({ message: "Sessão inválida ou expirada." });
  }
}

app.get("/api/health", async (req, res, next) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/register", authLimiter, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ message: "O nome deve ter entre 2 e 80 caracteres." });
    }
    if (!validateEmail(email) || email.length > 190) {
      return res.status(400).json({ message: "Introduz um email válido." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ message: "A palavra-passe deve ter entre 8 e 72 caracteres." });
    }

    const [existing] = await pool.execute(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );
    if (existing.length) {
      return res.status(409).json({ message: "Já existe uma conta com este email." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [name, email, passwordHash]
    );

    const user = { id: result.insertId, name, email };
    setAuthCookie(res, createToken(user));
    return res.status(201).json({ user });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Já existe uma conta com este email." });
    }
    return next(error);
  }
});

app.post("/api/auth/login", authLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");

    if (!validateEmail(email) || !password) {
      return res.status(400).json({ message: "Email e palavra-passe são obrigatórios." });
    }

    const [rows] = await pool.execute(
      "SELECT id, name, email, password_hash FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ message: "Email ou palavra-passe incorretos." });
    }

    const userRecord = rows[0];
    const passwordMatches = await bcrypt.compare(password, userRecord.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Email ou palavra-passe incorretos." });
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email
    };

    setAuthCookie(res, createToken(user));
    return res.json({ user });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/me", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id, name, email, created_at FROM users WHERE id = ? LIMIT 1",
      [req.userId]
    );

    if (!rows.length) {
      clearAuthCookie(res);
      return res.status(401).json({ message: "Utilizador não encontrado." });
    }

    return res.json({ user: rows[0] });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/logout", (req, res) => {
  clearAuthCookie(res);
  res.json({ message: "Sessão terminada." });
});

app.get("/api/quiz/results", requireAuth, async (req, res, next) => {
  try {
    const [results] = await pool.execute(
      `SELECT id, score, total, created_at
       FROM quiz_results
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 20`,
      [req.userId]
    );
    res.json({ results });
  } catch (error) {
    next(error);
  }
});

// Serve 5 random quiz questions with their options
app.get("/api/quiz/questions", async (req, res, next) => {
  try {
    // pick 5 random question ids
    const [idRows] = await pool.query("SELECT id FROM quiz_questions ORDER BY RAND() LIMIT 5");
    const ids = idRows.map((r) => r.id);
    if (!ids.length) {
      return res.json({ questions: [] });
    }

    const [questionsRows] = await pool.query(
      "SELECT id, question_text, explanation FROM quiz_questions WHERE id IN (?)",
      [ids]
    );

    const [optionsRows] = await pool.query(
      "SELECT id, question_id, option_text, is_correct, position FROM quiz_options WHERE question_id IN (?) ORDER BY position ASC",
      [ids]
    );

    // group options by question id
    const optionsMap = {};
    for (const o of optionsRows) {
      if (!optionsMap[o.question_id]) optionsMap[o.question_id] = [];
      optionsMap[o.question_id].push({ id: o.id, text: o.option_text, is_correct: Number(o.is_correct), position: Number(o.position) });
    }

    // assemble questions in the same order as selected ids
    const questions = ids.map((qid) => {
      const q = questionsRows.find((r) => r.id === qid);
      const opts = (optionsMap[qid] || []).sort((a, b) => a.position - b.position);
      const answerIndex = opts.findIndex((o) => o.is_correct === 1);
      return {
        id: q.id,
        question_text: q.question_text,
        explanation: q.explanation,
        options: opts.map((o) => ({ id: o.id, text: o.text })),
        answer: answerIndex // include for client-side feedback
      };
    });

    return res.json({ questions });
  } catch (error) {
    next(error);
  }
});

app.post("/api/quiz/results", requireAuth, async (req, res, next) => {
  try {
    const score = Number(req.body.score);
    const total = Number(req.body.total);

    if (!Number.isInteger(score) || !Number.isInteger(total) || total < 1 || total > 100 || score < 0 || score > total) {
      return res.status(400).json({ message: "Resultado inválido." });
    }

    const [result] = await pool.execute(
      "INSERT INTO quiz_results (user_id, score, total) VALUES (?, ?, ?)",
      [req.userId, score, total]
    );

    res.status(201).json({
      result: {
        id: result.insertId,
        score,
        total
      }
    });
  } catch (error) {
    next(error);
  }
});

app.use(express.static(path.join(__dirname, "public")));

app.use("/api", (req, res) => {
  res.status(404).json({ message: "Endpoint não encontrado." });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: "Erro interno do servidor." });
});

async function start() {
  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    app.listen(PORT, () => {
      console.log(`Food Safety Experience disponível em http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Não foi possível ligar ao MySQL:", error && error.message ? error.message : error);
    process.exit(1);
  }
}

start();
