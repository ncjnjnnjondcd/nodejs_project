import { Test, TestingModule } from '@nestjs/testing';
import { TaskStorageService } from '../../libs/src';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

describe('TasksController', () => {
  let controller: TasksController;

  const mockTaskStorage = {
    create: jest.fn(),
    findAllPaginated: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TasksController],
      providers: [
        TasksService,
        {
          provide: TaskStorageService,
          useValue: mockTaskStorage,
        },
      ],
    }).compile();

    controller = module.get<TasksController>(TasksController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes status, priority, page and limit to service.findAll', async () => {
    mockTaskStorage.findAllPaginated.mockResolvedValue({
      items: [],
      total: 0,
      page: 2,
      limit: 15,
      totalPages: 1,
    });

    await controller.findAll('TODO', 'HIGH', '2', '15');

    expect(mockTaskStorage.findAllPaginated).toHaveBeenCalledWith({
      status: 'TODO',
      priority: 'HIGH',
      page: 2,
      limit: 15,
    });
  });
});
