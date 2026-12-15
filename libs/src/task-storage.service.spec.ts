import { TaskStorageNotFoundError, TaskStorageUnavailableError } from './task-storage.errors';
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
    isTransientError: jest.fn().mockReturnValue(false),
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

  it('retries on transient adapter error and throws TaskStorageUnavailableError after max attempts', async () => {
    const adapter = createMockAdapter();
    adapter.isTransientError.mockReturnValue(true);
    adapter.findUnique.mockRejectedValue(new Error('SQLITE_BUSY: database is locked'));

    const service = new TaskStorageService(adapter, undefined, { attempts: 2, delayMs: 1 });

    await expect(service.findById('test-id')).rejects.toThrow(TaskStorageUnavailableError);
    expect(adapter.isTransientError).toHaveBeenCalledTimes(2);
    expect(adapter.findUnique).toHaveBeenCalledTimes(2);
  });

  it('passes TaskStorageNotFoundError factory to updateAtomically', async () => {
    const adapter = createMockAdapter();
    adapter.updateAtomically.mockImplementation(async (_id, _data, onNotFound) => {
      throw onNotFound();
    });

    const service = new TaskStorageService(adapter);

    await expect(service.update('missing-id', { status: 'DONE' })).rejects.toThrow(
      TaskStorageNotFoundError,
    );
  });
});
