// Crée le premier compte SUPERADMIN depuis le .env
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
const prisma = new PrismaClient();

async function main(){
  const email = process.env.SUPERADMIN_EMAIL;
  const name  = process.env.SUPERADMIN_NAME || 'Super Admin';
  const pass  = process.env.SUPERADMIN_PASSWORD;
  if (!email || !pass){
    console.error('❌ SUPERADMIN_EMAIL et SUPERADMIN_PASSWORD requis dans .env');
    process.exit(1);
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing){
    console.log('ℹ️ Superadmin déjà présent :', existing.email);
    return;
  }
  const passwordHash = await bcrypt.hash(pass, 12);
  const user = await prisma.user.create({
    data: { email, name, role:'SUPERADMIN', passwordHash, settings: { create: { difficulty: 20 } } }
  });
  console.log('✅ Superadmin créé :', user.email);
}

main().catch(e=>{ console.error(e); process.exit(1); })
       .finally(async ()=>{ await prisma.$disconnect(); });
