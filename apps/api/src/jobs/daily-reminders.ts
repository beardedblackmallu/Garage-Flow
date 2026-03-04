import { prisma } from "../lib/prisma";

async function runDailyReminderJob() {
  const garages = await prisma.garage.findMany({
    select: { id: true },
  });

  let createdCount = 0;
  const now = new Date();

  for (const garage of garages) {
    const [rules, vehicles] = await Promise.all([
      prisma.maintenanceRule.findMany({ where: { garageId: garage.id, isActive: true } }),
      prisma.vehicle.findMany({
        where: { jobCards: { some: { garageId: garage.id } } },
        include: {
          jobCards: {
            where: { garageId: garage.id, status: "DELIVERED" },
            orderBy: { deliveryTime: "desc" },
            take: 1,
            select: { deliveryTime: true },
          },
        },
      }),
    ]);

    for (const rule of rules) {
      for (const vehicle of vehicles) {
        const existing = await prisma.reminder.findFirst({
          where: {
            garageId: garage.id,
            vehicleId: vehicle.id,
            ruleId: rule.id,
            status: { in: ["UPCOMING", "OVERDUE", "SENT"] },
          },
        });

        if (existing) continue;

        const baseDate = vehicle.jobCards[0]?.deliveryTime ?? vehicle.createdAt;
        const dueDate = new Date(baseDate);
        dueDate.setDate(dueDate.getDate() + (rule.timeIntervalDays ?? 180));

        await prisma.reminder.create({
          data: {
            garageId: garage.id,
            vehicleId: vehicle.id,
            ruleId: rule.id,
            dueDate,
            status: dueDate <= now ? "OVERDUE" : "UPCOMING",
            channel: "PUSH",
          },
        });

        createdCount += 1;
      }
    }
  }

  return { garageCount: garages.length, createdCount };
}

async function main() {
  const result = await runDailyReminderJob();
  // Keep output machine-readable for cron logs.
  console.log(JSON.stringify({ ok: true, ...result }));
}

main()
  .catch((error) => {
    console.error(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }));
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
