

// Met à jour (ou crée) le superadmin avec les valeurs du .env
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SUPERADMIN_EMAIL;
  const name  = process.env.SUPERADMIN_NAME || 'Admin';
  const pass  = process.env.SUPERADMIN_PASSWORD;

  if (!email || !pass) {
    console.error('❌ SUPERADMIN_EMAIL et SUPERADMIN_PASSWORD doivent être définis dans .env');
    process.exit(1);
  }

  const hash = await bcrypt.hash(pass, 10);

  await prisma.user.upsert({
    where:  { email },
    update: { name, passwordHash: hash, role: 'ADMIN' },
    create: { email, name, passwordHash: hash, role: 'ADMIN' },
  });

  console.log(`✅ Superadmin mis à jour/créé pour ${email}`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });

