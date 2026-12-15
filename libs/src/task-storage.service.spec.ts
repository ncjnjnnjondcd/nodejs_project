import { ServiceUnavailableException } from '@nestjs/common';
import { TaskStorageService } from './task-storage.service';
import type { ITaskStorageAdapter } from './task-storage.interfaces';

describe('TaskStorageService (DI library)', () => {
  const createMockAdapter = (): jest.Mocked<ITaskStorageAdapter> => ({
    create: jest.fn(),
    findUnique: jest.fn(),
    findManyPaginated: jest.fn(),
    updateAtomically: jest.fn(),
    deleteAtomically: jest.fn(),
    isUniqueConstraintError: jest.fn().mockReturnValue(false),
  });

  it('calculates pagination metadata correctly', async () => {
    const adapter = createMockAdapter();
    adapter.findManyPaginated.mockResolvedValue({ items: [], total: 45 });

    const service = new TaskStorageService(adapter);
    const result = await service.findAllPaginated({ page: 2, limit: 20 });

    expect(adapter.findManyPaginated).toHaveBeenCalledWith({
      status: undefined,
      priority: undefined,
      skip: 20,
      take: 20,
    });
    expect(result).toEqual({
      items: [],
      total: 45,
      page: 2,
      limit: 20,
      totalPages: 3,
    });
  });

  it('retries on SQLITE_BUSY and throws ServiceUnavailableException after max attempts', async () => {
    const adapter = createMockAdapter();
    adapter.findUnique.mockRejectedValue(new Error('SQLITE_BUSY: database is locked'));

    const service = new TaskStorageService(adapter, undefined, { attempts: 2, delayMs: 1 });

    await expect(service.findById('test-id')).rejects.toThrow(ServiceUnavailableException);
    expect(adapter.findUnique).toHaveBeenCalledTimes(2);
  });
});
