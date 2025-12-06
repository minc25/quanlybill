
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = 'admin';
  const adminPassword = 'Hung@2409';
  
  // Hash password trước khi lưu
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(adminPassword, salt);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      fullName: 'Administrator',
      passwordHash: passwordHash,
      role: 'ADMIN',
      isApproved: true, // Admin mặc định được duyệt
      avatarUrl: 'https://ui-avatars.com/api/?name=Admin&background=random',
    },
  });

  console.log(`Admin created: ${admin.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    (process as any).exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
