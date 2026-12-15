export class TaskStorageNotFoundError extends Error {
  constructor(id: string) {
    super(`Task with ID "${id}" not found`);
    this.name = 'TaskStorageNotFoundError';
  }
}

export class TaskStorageUnavailableError extends Error {
  constructor(message = 'Сховище тимчасово недоступне. Спробуйте пізніше') {
    super(message);
    this.name = 'TaskStorageUnavailableError';
  }
}
