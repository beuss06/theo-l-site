// create-child.mjs
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Paramètres pour Théo
const email = 'theo@theo-l.com';  // identifiant unique (pas besoin d’un vrai mail)
const name = 'Théo';
const password = 'theo-2017';     // mot de passe initial

async function main() {
  const hash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash: hash, role: 'CHILD' },
    create: { email, name, passwordHash: hash, role: 'CHILD' },
  });

  console.log(`✅ Compte créé/mis à jour : ${user.email} (${user.role})`);
  console.log(`ℹ️ Mot de passe = ${password}`);
}

main().finally(() => process.exit());
