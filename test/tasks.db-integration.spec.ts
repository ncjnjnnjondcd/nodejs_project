import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TaskPriority, TaskStatus } from '@prisma/client';
import { TaskStorageModule } from '../libs/src';
import { TasksService } from '../src/tasks/tasks.service';
import { PrismaTaskStorageAdapter } from '../src/tasks/prisma-task-storage.adapter';
import { PrismaService } from '../src/prisma.service';
import { PrismaModule } from '../src/prisma.module';

describe('TasksService (Integration with SQLite)', () => {
  let service: TasksService;
  let prisma: PrismaService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        PrismaModule,
        TaskStorageModule.forRootAsync({
          inject: [PrismaService],
          useFactory: (prismaService: PrismaService) => ({
            adapter: new PrismaTaskStorageAdapter(prismaService),
          }),
        }),
      ],
      providers: [TasksService],
    }).compile();

    service = module.get<TasksService>(TasksService);
    prisma = module.get<PrismaService>(PrismaService);

    await prisma.$connect();
  });

  beforeEach(async () => {
    // очищення таблиці перед тестом
    await prisma.task.deleteMany();
  });

  afterAll(async () => {
    await prisma.task.deleteMany();
    await prisma.$disconnect();
  });

  it('створення задачі в БД, знайти її за id, оновити статус і видалити', async () => {
    const created = await service.create({
      title: 'Інтеграційний тест з БД',
      priority: TaskPriority.HIGH,
    });

    expect(created.id).toBeDefined();
    expect(created.title).toBe('Інтеграційний тест з БД');
    expect(created.status).toBe(TaskStatus.TODO);
    expect(created.priority).toBe(TaskPriority.HIGH);

    const found = await service.findOne(created.id);
    expect(found.id).toBe(created.id);

    const updated = await service.update(created.id, {
      status: TaskStatus.DONE,
    });
    expect(updated.status).toBe(TaskStatus.DONE);

    const removed = await service.remove(created.id);
    expect(removed).toEqual({ success: true });

    await expect(service.findOne(created.id)).rejects.toThrow(NotFoundException);
  });

  it('перевірка на правильність ключа', async () => {
    await expect(service.create({ title: 'Невалідний ключ' }, 'not-a-uuid')).rejects.toThrow(
      BadRequestException,
    );

    const result = await service.findAll();
    expect(result.items).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('має повертати ту саму задачу при повторному create з однаковим Id', async () => {
    const fixedUuid = '550e8400-e29b-41d4-a716-446655440099';

    const first = await service.create({ title: 'Ідемпотентна задача' }, fixedUuid);
    const second = await service.create({ title: 'Ідемпотентна задача' }, fixedUuid);

    expect(second.id).toBe(first.id);
    expect(await prisma.task.count({ where: { id: fixedUuid } })).toBe(1);
  });

  it('має бути NotFoundException при спробі оновити неіснуючу задачу', async () => {
    const nonExistentId = '550e8400-e29b-41d4-a716-446655440999';

    await expect(service.update(nonExistentId, { status: TaskStatus.DONE })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('має бути NotFoundException при спробі видалити неіснуючу задачу', async () => {
    const nonExistentId = '550e8400-e29b-41d4-a716-446655440999';

    await expect(service.remove(nonExistentId)).rejects.toThrow(NotFoundException);
  });
});
