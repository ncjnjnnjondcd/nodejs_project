import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { TaskPriority, TaskStatus } from '@prisma/client';
import {
  TaskStorageNotFoundError,
  TaskStorageService,
  TaskStorageUnavailableError,
} from '../../libs/src';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;

  const mockTaskStorage = {
    create: jest.fn(),
    findAllPaginated: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const sampleTask = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    title: 'Перевіка unit тести',
    description: null,
    status: TaskStatus.TODO,
    priority: TaskPriority.MEDIUM,
    dueDate: null,
    createdAt: new Date('2026-11-24T00:00:00.000Z'),
    updatedAt: new Date('2026-11-24T00:00:00.000Z'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: TaskStorageService,
          useValue: mockTaskStorage,
        },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  it('створюється задача коли Id не передано', async () => {
    const dto = { title: 'Нова задача' };
    mockTaskStorage.create.mockResolvedValue(sampleTask);

    const result = await service.create(dto);

    expect(result).toEqual(sampleTask);
    expect(mockTaskStorage.create).toHaveBeenCalledWith({
      title: 'Нова задача',
      description: undefined,
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: null,
    });
  });

  it('помилка при неправилному Id', async () => {
    const dto = { title: 'Нова задача' };

    await expect(service.create(dto, 'not-a-uuid')).rejects.toThrow(BadRequestException);
    expect(mockTaskStorage.create).not.toHaveBeenCalled();
  });

  it('повернення задачі за id якщо вона знайдена', async () => {
    mockTaskStorage.findById.mockResolvedValue(sampleTask);

    const result = await service.findOne(sampleTask.id);

    expect(result).toEqual(sampleTask);
    expect(mockTaskStorage.findById).toHaveBeenCalledWith(sampleTask.id);
  });

  it('помилка при не незнайденому завданні', async () => {
    mockTaskStorage.findById.mockResolvedValue(null);

    await expect(service.findOne(sampleTask.id)).rejects.toThrow(NotFoundException);
  });

  it('повертає { success: true } після видалення задачі', async () => {
    mockTaskStorage.delete.mockResolvedValue(undefined);

    const result = await service.remove(sampleTask.id);

    expect(result).toEqual({ success: true });
    expect(mockTaskStorage.delete).toHaveBeenCalledWith(sampleTask.id);
  });

  it('передає фільтри status, priority, page, limit у TaskStorageService у findAll', async () => {
    const paginated = {
      items: [sampleTask],
      total: 1,
      page: 2,
      limit: 10,
      totalPages: 1,
    };
    mockTaskStorage.findAllPaginated.mockResolvedValue(paginated);

    const result = await service.findAll(TaskStatus.TODO, TaskPriority.HIGH, 2, 10);

    expect(result).toEqual(paginated);
    expect(mockTaskStorage.findAllPaginated).toHaveBeenCalledWith({
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      page: 2,
      limit: 10,
    });
  });

  it('має оновлювати задачу та повертати оновлений запис у update', async () => {
    const updateDto = { status: TaskStatus.DONE };
    const updatedTask = {
      ...sampleTask,
      status: TaskStatus.DONE,
    };
    mockTaskStorage.update.mockResolvedValue(updatedTask);

    const result = await service.update(sampleTask.id, updateDto);

    expect(result).toEqual(updatedTask);
    expect(mockTaskStorage.update).toHaveBeenCalledWith(sampleTask.id, {
      status: TaskStatus.DONE,
    });
  });

  it('мапить TaskStorageNotFoundError у NotFoundException', async () => {
    mockTaskStorage.update.mockRejectedValue(new TaskStorageNotFoundError(sampleTask.id));

    await expect(service.update(sampleTask.id, { status: TaskStatus.DONE })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('мапить TaskStorageUnavailableError у ServiceUnavailableException', async () => {
    mockTaskStorage.findAllPaginated.mockRejectedValue(new TaskStorageUnavailableError());

    await expect(service.findAll()).rejects.toThrow(ServiceUnavailableException);
  });
});
