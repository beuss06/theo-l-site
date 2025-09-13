// Serveur Express — Auth + Réglages + Scores (v0.6)
import express from 'express';
import session from 'express-session';
import dotenv from 'dotenv';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

dotenv.config();
const prisma = new PrismaClient();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app  = express();
const PORT = process.env.PORT || 5173;

app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended:true }));

app.use(session({
  name: 'theo.sid',
  secret: process.env.SESSION_SECRET || 'dev_secret_change_me',
  resave: false, saveUninitialized: false,
  cookie: { httpOnly:true, sameSite:'lax', maxAge: 1000*60*60*12 }
}));

function requireAuth(req,res,next){ if(req.session?.user) return next(); return res.redirect('/'); }
function requireRole(...roles){ return (req,res,next)=>{ const u=req.session?.user; if(!u) return res.status(401).json({ok:false}); if(!roles.includes(u.role)) return res.status(403).json({ok:false}); next(); }; }

const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 30 });
const apiLimiter  = rateLimit({ windowMs: 60*1000, max: 120 });

const LoginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });

app.post('/api/login', authLimiter, async (req,res)=>{
  try{
    const { email, password } = LoginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where:{ email }, include:{ settings:true } });
    if(!user) return res.status(401).json({ ok:false, error:'bad' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if(!ok) return res.status(401).json({ ok:false, error:'bad' });
    req.session.user = { id:user.id, email:user.email, name:user.name, role:user.role };
    res.json({ ok:true, user:req.session.user, settings:user.settings });
  }catch{ res.status(400).json({ ok:false }); }
});

app.post('/api/logout', (req,res)=>{ req.session.destroy(()=>res.json({ok:true})); });
app.get('/api/me', (req,res)=>{ if(req.session?.user) return res.json({ ok:true, user:req.session.user }); res.status(401).json({ ok:false }); });

app.get('/api/settings', apiLimiter, requireAuth, async (req,res)=>{
  const s = await prisma.setting.findUnique({ where:{ userId:req.session.user.id } });
  res.json({ ok:true, settings:s });
});

app.patch('/api/settings', apiLimiter, requireRole('SUPERADMIN','ADMIN'), async (req,res)=>{
  try{
    const userId = req.body.userId || req.session.user.id;
    const difficulty = Number(req.body.difficulty);
    if(!Number.isInteger(difficulty) || difficulty<10 || difficulty>200) throw new Error();
    const s = await prisma.setting.upsert({ where:{ userId }, update:{ difficulty }, create:{ userId, difficulty } });
    res.json({ ok:true, settings:s });
  }catch{ res.status(400).json({ ok:false }); }
});

app.post('/api/scores', apiLimiter, requireAuth, async (req,res)=>{
  try{
    const { game, payload } = req.body || {};
    if(typeof game!=='string' || game.length<2) throw new Error();
    const sc = await prisma.score.create({ data:{ userId:req.session.user.id, game, payload: typeof payload==='string'?payload:JSON.stringify(payload) } });
    res.json({ ok:true, score:sc });
  }catch{ res.status(400).json({ ok:false }); }
});

app.get('/api/scores', apiLimiter, requireRole('SUPERADMIN','ADMIN'), async (req,res)=>{
  const list = await prisma.score.findMany({ where:{}, orderBy:{ createdAt:'desc' }, take:200 });
  res.json({ ok:true, scores:list });
});

app.get('/app.html', requireAuth, (req,res)=>{ res.sendFile(path.join(__dirname,'..','public','app.html')); });
app.use(express.static(path.join(__dirname,'..','public')));
app.use((req,res)=>res.redirect('/'));
app.listen(PORT, ()=> console.log(`✅ Serveur lancé sur http://localhost:${PORT}`));
