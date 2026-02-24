import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const prisma = new PrismaClient();

async function main() {
  const platformAdminPhone = "+910000000001";

  const existing = await prisma.user.findUnique({ where: { phone: platformAdminPhone } });
  if (!existing) {
    await prisma.user.create({
      data: {
        name: "Platform Admin",
        phone: platformAdminPhone,
        role: "PLATFORM_ADMIN",
        passwordHash: await hashPassword("admin123"),
      },
    });
  }

  console.log("Seed complete. Default platform admin: +910000000001 / admin123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
