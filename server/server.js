// ============================================================================
// Serveur Express — Auth + Réglages + Scores + Users/Leaderboard (v0.7 étape 2)
// ============================================================================
//
// BUT :
// - Offrir des endpoints REST pour : login/logout, settings, scores, leaderboard,
//   et (nouveau) gestion des utilisateurs par le SUPERADMIN.
// - Rester simple et clair pour évoluer ensuite vers 3 interfaces dédiées :
//   superadmin, parent (admin), enfant.
//
// NOTE :
// On part ici sur des sessions (cookie signé) pour l’auth. C’est simple et safe.
// Plus tard, si tu veux du JWT, on pourra le brancher en parallèle.
//
// Sécurité globale : helmet (en-têtes), rate-limit (frein), bcrypt (hash mdp),
// validation (zod), et jamais de secrets en dur (dotenv/.env).
// ============================================================================

import express from 'express';
import session from 'express-session';
import dotenv from 'dotenv';          // charge .env
import helmet from 'helmet';          // en-têtes de sécurité
import morgan from 'morgan';          // logs HTTP (dev)
import rateLimit from 'express-rate-limit'; // anti bruteforce/spam
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';          // hash de mot de passe
import { PrismaClient } from '@prisma/client'; // ORM
import { z } from 'zod';              // validation de payload

// ---------------------- Chargement de la config .env ------------------------
dotenv.config();

// ------------------------- Initialisation Prisma ---------------------------
// Prisma instancie un "client" JS qui sait parler à SQLite (via DATABASE_URL)
const prisma = new PrismaClient();

// ---------------------------- utilitaires path -----------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// -------------------------- Boot de l'appli HTTP ---------------------------
const app  = express();
const PORT = process.env.PORT || 5173;

// ====================== Middlewares "globaux" Express =======================

// 1) Ajoute des en-têtes de sécurité (CSP, nosniff...). Très recommandé en prod.
//    (si tu sers du inline-style/script dans le front, adapte la CSP)
app.use(helmet());

// 2) Logger les requêtes (méthode, URL, temps, code HTTP) → débug confortable
app.use(morgan('dev'));

// 3) Parsers de payloads : JSON + x-www-form-urlencoded (formulaires)
app.use(express.json());
app.use(express.urlencoded({ extended:true }));

// 4) Sessions (cookie signé). Le navigateur garde un cookie "theo.sid" signé
//    avec SESSION_SECRET. Le serveur retrouve la session => req.session
//    ⚠️ en prod, mets "cookie.secure: true" si ton site est en HTTPS
app.use(session({
  name: 'theo.sid',
  secret: process.env.SESSION_SECRET || 'dev_secret_change_me', // ⚠️ remplace en prod
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,   // non lisible par JS côté client
    sameSite: 'lax',  // limite CSRF basique
    // secure: true,  // dé-commente en prod HTTPS uniquement
    maxAge: 1000 * 60 * 60 * 12 // 12h
  }
}));

// =================== Middlewares "maison" (auth & rôles) ===================

// requireAuth : refuse l'accès si pas de session
function requireAuth(req, res, next){
  if (req.session?.user) return next();
  return res.status(401).json({ ok:false, error:"Non authentifié" });
}

// requireRole('ADMIN'), requireRole('SUPERADMIN', 'ADMIN'), etc.
// Idée : on check d'abord qu'il y a un utilisateur, puis on vérifie son rôle.
function requireRole(...roles){
  return (req, res, next) => {
    const u = req.session?.user;
    if (!u) return res.status(401).json({ ok:false, error:"Non authentifié" });
    if (!roles.includes(u.role)) {
      return res.status(403).json({ ok:false, error:"Accès refusé (rôle insuffisant)" });
    }
    next();
  };
}

// ========================== Anti-spam/bruteforce ===========================

// Sur /api/login on bride à 30 tentatives par 15 minutes depuis une même IP
const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 30 });

// Globalement on limite aussi un peu les appels API (ex: 120/min)
const apiLimiter  = rateLimit({ windowMs: 60*1000, max: 120 });

// ============================ Validation (zod) =============================

// On valide l'email et un mot de passe raisonnable (6 mini). Évite les crashs,
// nettoie l'entrée, et c'est plus simple à maintenir que de parse "à la main".
const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

// ================================ AUTH =====================================

// POST /api/login : vérifie email+mdp, crée la session, renvoie user+settings
app.post('/api/login', authLimiter, async (req, res) => {
  try {
    // 1) Validation du payload. Si invalide => throw catched plus bas
    const { email, password } = LoginSchema.parse(req.body);

    // 2) Récupérer l'utilisateur par email
    const user = await prisma.user.findUnique({
      where: { email },
      include: { settings: true } // utile pour charger des prefs en même temps
    });
    if (!user) return res.status(401).json({ ok:false, error:'bad' });

    // 3) Comparer le mdp fourni avec le hash en base
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ ok:false, error:'bad' });

    // 4) Hydrater la session avec un "profil minimal" non sensible
    req.session.user = { id:user.id, email:user.email, name:user.name, role:user.role };

    // 5) Répondre au front
    res.json({ ok:true, user:req.session.user, settings:user.settings });
  } catch {
    // En cas d'entrée invalide (zod) ou autre → 400
    res.status(400).json({ ok:false });
  }
});

// POST /api/logout : détruit la session
app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok:true }));
});

// GET /api/me : pratique pour le front (savoir si on est connecté)
app.get('/api/me', (req, res) => {
  if (req.session?.user) return res.json({ ok:true, user:req.session.user });
  res.status(401).json({ ok:false });
});

// ============================== SETTINGS ===================================

// GET /api/settings : lit les préférences de l'utilisateur connecté
app.get('/api/settings', apiLimiter, requireAuth, async (req, res) => {
  const s = await prisma.setting.findUnique({ where: { userId: req.session.user.id } });
  res.json({ ok:true, settings:s });
});

// PATCH /api/settings : met à jour les prefs (admin peut agir pour un enfant)
app.patch('/api/settings', apiLimiter, requireRole('SUPERADMIN','ADMIN'), async (req, res) => {
  try {
    const userId = req.body.userId || req.session.user.id;
    const difficulty = Number(req.body.difficulty);
    if (!Number.isInteger(difficulty) || difficulty < 10 || difficulty > 200) throw new Error();

    const s = await prisma.setting.upsert({
      where: { userId },
      update: { difficulty },
      create: { userId, difficulty }
    });
    res.json({ ok:true, settings:s });
  } catch {
    res.status(400).json({ ok:false });
  }
});

// ================================ SCORES ===================================

// POST /api/scores : un utilisateur connecté enregistre un score pour lui-même
app.post('/api/scores', apiLimiter, requireAuth, async (req, res) => {
  try {
    const { game, value, payload } = req.body || {};
    // On impose un "game" non vide et une "value" numérique
    if (typeof game!=='string' || game.length<2) throw new Error();
    if (typeof value!=='number') throw new Error();

    const sc = await prisma.score.create({
      data: {
        userId: req.session.user.id,                           // score pour l'utilisateur connecté
        game,
        value,
        payload: typeof payload === 'string' ? payload : JSON.stringify(payload || null)
      }
    });
    res.json({ ok:true, score: sc });
  } catch {
    res.status(400).json({ ok:false });
  }
});

// GET /api/scores : réservé aux admins → liste les derniers scores
app.get('/api/scores', apiLimiter, requireRole('SUPERADMIN','ADMIN'), async (req, res) => {
  const list = await prisma.score.findMany({
    orderBy: { createdAt: 'desc' },
    take: 200
  });
  res.json({ ok:true, scores: list });
});

// GET /api/leaderboard/:game : top des scores d'un jeu (10 meilleurs)
app.get('/api/leaderboard/:game', apiLimiter, async (req, res) => {
  const { game } = req.params;
  const scores = await prisma.score.findMany({
    where: { game },
    orderBy: { value: 'desc' }, // meilleurs d'abord
    take: 10,
    include: { user: { select: { name: true, email: true } } } // utile à l'affichage
  });
  res.json({ ok:true, leaderboard: scores });
});

// =========================== UTILISATEURS (ADMIN) ==========================
//
// NOTE : ici, on a choisi :
// - lecture/création réservées au SUPERADMIN (c’est un choix conservateur)
// - tu pourras élargir à ADMIN si tu veux (ex: gestion de ses enfants uniquement)

app.get('/api/users', requireRole('SUPERADMIN'), async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id:true, email:true, name:true, role:true, status:true, createdAt:true }
  });
  res.json({ ok:true, users });
});

app.post('/api/users', requireRole('SUPERADMIN'), async (req, res) => {
  const { email, name, role } = req.body;
  if (!email || !role) return res.status(400).json({ ok:false, error:"Email et rôle requis" });

  try {
    const newUser = await prisma.user.create({
      data: {
        email,
        name,
        role, // "SUPERADMIN" | "ADMIN" | "CHILD" → validé côté interface
        // on met un mot de passe temporaire "changeme" (haché)
        // tu pourras forcer un changement au 1er login côté UI
        passwordHash: await bcrypt.hash("changeme", 10)
      }
    });
    res.json({ ok:true, user: newUser });
  } catch (e) {
    res.status(400).json({ ok:false, error:"Erreur création utilisateur", details: e.message });
  }
});

// ========================== STATIC & ROUTES PAGES ==========================

// Exemple : page "app" accessible uniquement si login (sinon 401)
app.get('/app.html', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'app.html'));
});

// Pages protégées par rôle
app.get('/superadmin.html', requireRole('SUPERADMIN'), (req,res)=>{
  res.sendFile(path.join(__dirname,'..','public','superadmin.html'));
});
app.get('/parent.html', requireRole('SUPERADMIN','ADMIN'), (req,res)=>{
  res.sendFile(path.join(__dirname,'..','public','parent.html'));
});
app.get('/child.html', requireRole('SUPERADMIN','ADMIN','CHILD'), (req,res)=>{
  res.sendFile(path.join(__dirname,'..','public','child.html'));
});
app.get('/settings.html', requireAuth, (req,res)=>{
  res.sendFile(path.join(__dirname,'..','public','settings.html'));
});

// static + fallback (garde ce que tu avais)
app.use(express.static(path.join(__dirname,'..','public')));
app.use((req,res)=>res.redirect('/'));


// Sert tous les fichiers statiques du dossier public (HTML/CSS/JS/images)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Fallback : toute route inconnue redirige vers la page d'accueil/login
app.use((req, res) => res.redirect('/'));

// ================================ LANCEMENT ================================

app.listen(PORT, () => {
  console.log(`✅ Serveur lancé sur http://localhost:${PORT}`);
});
