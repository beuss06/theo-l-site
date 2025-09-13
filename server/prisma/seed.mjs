// prisma/seed.mjs
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SUPERADMIN_EMAIL || 'seb@example.com';
  const name  = process.env.SUPERADMIN_NAME  || 'Sebastien';
  const pass  = process.env.SUPERADMIN_PASSWORD || 'changeme';

  const hash = await bcrypt.hash(pass, 12);

  // Upsert du superadmin
  const user = await prisma.user.upsert({
    where:  { email },
    update: { name, role: 'SUPERADMIN', passwordHash: hash, status: 'ACTIVE' },
    create: { email, name, role: 'SUPERADMIN', passwordHash: hash, status: 'ACTIVE' }
  });

  // Crée les settings s'ils n'existent pas
  await prisma.setting.upsert({
    where: { userId: user.id },
    update: { }, // rien à mettre à jour ici
    create: { userId: user.id, difficulty: 20 }
  });

  console.log(`✅ Superadmin upsert : ${email}`);
}

main().then(()=>process.exit(0)).catch(e=>{ console.error(e); process.exit(1); });
