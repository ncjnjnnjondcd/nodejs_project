import { execSync } from 'child_process';
import { PrismaClient, TaskPriority, TaskStatus } from '@prisma/client';

process.env.DATABASE_URL = 'file:./bench.db';
execSync('npx prisma migrate deploy', { stdio: 'inherit' });

const prisma = new PrismaClient();

async function main() {
  const dbUrl = process.env.DATABASE_URL ?? '';
  if (!dbUrl.includes('bench.db')) {
    throw new Error(
      `Безпека: seed-bench.ts дозволено запускати лише з bench.db (поточний DATABASE_URL="${dbUrl}")`,
    );
  }

  const mode = process.argv[2] ?? 'full';

  await prisma.task.deleteMany();

  if (mode === 'empty') {
    console.log('[bench-seed] БД очищено. Кількість записів:', await prisma.task.count());
    return;
  }

  const TOTAL = 20000;
  const BATCH_SIZE = 1_000;
  const BASE_TIME = new Date('2026-01-01T00:00:00.000Z').getTime();
  const statuses = [TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.DONE];
  const priorities = [TaskPriority.LOW, TaskPriority.MEDIUM, TaskPriority.HIGH];

  console.log(`[bench-seed] Наповнення БД (${TOTAL} записів)...`);

  for (let b = 0; b < TOTAL / BATCH_SIZE; b++) {
    const data = Array.from({ length: BATCH_SIZE }, (_, i) => {
      const idx = b * BATCH_SIZE + i;
      return {
        title: `Benchmark Task #${idx + 1}`,
        description: `Детальний опис задачі #${idx + 1} для перевірки навантаження та рендерингу`,
        status: statuses[idx % statuses.length],
        priority: priorities[idx % priorities.length],
        createdAt: new Date(BASE_TIME - idx * 60_000),
      };
    });
    await prisma.task.createMany({ data });
  }

  console.log('[bench-seed] Готово. Кількість записів:', await prisma.task.count());
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
