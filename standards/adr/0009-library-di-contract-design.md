# 0009. Проєктування DI-контракту бібліотеки `libs/task-storage` через порти та `forRootAsync`

* **Status:** accepted
* **Date:** 2026-12-14
* **Authors:** martyniuk

## Context and Problem Statement
Після виділення логіки сховища в окрему бібліотеку виникла потреба передавати в неї інфраструктурні залежності основного застосунку 

## Decision Drivers
* Дотримання принципу інверсії залежностей: бібліотека визначає інтерфейси, а застосунок надає їх реалізацію
* Підтримка асинхронної конфігурації та впровадження існуючих провайдерів NestJS (`PrismaModule`, `LoggerModule`)
* Приховування внутрішньої реалізації за libs/src/index.ts`

## Considered Options
* **Option 1:** Прямий імпорт `PrismaService` та `AppLogger` усередині `TaskStorageService`
* **Option 2:** Синхронний метод `TaskStorageModule.forRoot(options)` із передачею готових інстансів поза контейнером DI
* **Option 3:** Динамічний модуль `TaskStorageModule.forRootAsync(...)` зі строгими інтерфейсами портів (`ITaskStorageAdapter`, `ITaskLogger`, `TaskRetryOptions`)

### Option 1: Прямий імпорт із `src/`
* Good, because мінімальний обсяг шаблонного коду
* Bad, because бібліотека перестає бути незалежною, з'являється жорстка зв'язаність із `PrismaClient` і порушується архітектурна межа

### Option 2: Синхронний `forRoot(...)`
* Good, because простий API реєстрації
* Bad, because не дозволяє інєктувати провайдери (`PrismaService`, `AppLogger`) через фабрику `useFactory`

### Option 3: `TaskStorageModule.forRootAsync(...)` + типізовані порти та токени
* Good, because `TaskStorageService` отримує залежності через `@Inject(TASK_STORAGE_ADAPTER)`, `@Inject(TASK_LOGGER)` та `@Inject(TASK_RETRY_OPTIONS)` без знання про конкретну СУБД
* Good, because під час тестування можна легко підставити заглушку адаптера або тестовий `PrismaModule` через `imports` та `inject`
* Bad, because потребує оголошення токенів та реалізації адаптера PrismaTaskStorageAdapter на стороні застосунку

## Decision Outcome
Chosen option: **Option 3 (`TaskStorageModule.forRootAsync(...)` із портами та токенами інєкції)**.
Публічний контракт бібліотеки в `libs/src/index.ts` експортує тільки `TaskStorageModule`, `TaskStorageService`, токени інєкції без деталей внутрішньої реалізації

## Consequences
* Good: Бібліотека повністю незалежна від Prisma, SQLite та HTTP; залежності керуються виключно через IoC-контейнер NestJS
* Bad: Кожен модуль-споживач повинен передавати `imports: [PrismaModule]` у `forRootAsync`, щоб фабрика мала доступ до провайдерів БД