# *baseline*
# при наповненій базі 20к записів:
# *frontend:*
- Performance = 61
- LCP = 1с 
- TBT = 20,850 ms
- Minimize main-thread work =  30.2s, головний потік браузера заблокований рендерингом 20 000 елементив на сторінці
- Avoids enormous network payloads = приблизно 6.8 МБ                                                          
## Проблема:
- всі елементи на одній сторінці і при крудах або обновленні сторінки потрібно багато часу

# *backend:*
![](../standards/rep.png)

![](../standards/doctor.png)

- нагрузка процесора приблизно 400% 
- занятійсть оперативної памяті 400-600 МБ
- Event Loop Delay 1000–1600 ms
## Проблема: 
- завантаження сторінки з 20к елеметів створює тиск на процесор та збирач сміття блокуючи event loop приблизно на 1-1.6s і перевантажує головний потік браузера

# *DB*
- тестування в prisma/bench.db, кількість рядків 20к
- у prisma/schema.prisma визначено лише первинний ключ id (PRIMARY KEY), тому при запитах потрібен перебір всієї бази
- План запиту (`EXPLAIN QUERY PLAN SELECT * FROM Task WHERE status = 'TODO' ORDER BY createdAt DESC;`):
  ```text
  |--SCAN Task
  `--USE TEMP B-TREE FOR ORDER BY
  ```

# Рішення:
- зробити пагінацію на 20 елементів на сторінці та індексування БД (складений індекс `Task_status_createdAt_idx` по `status` і `createdAt`), щоб прибрати повне сканування таблиці та сортування у тимчасовому B-дереві (`USE TEMP B-TREE FOR ORDER BY`).

# *after*
# при наповненій базі 20к записів:
# *frontend:*
- Performance = 100
- LCP = 1с 
- TBT = 0 ms
- Minimize main-thread work =  0.5с
- Avoids enormous network payloads = приблизно 8 KiB

# *backend:*
![](../standards/withcommit.png)

![](../standards/ddd.png)

- нагрузка процесора приблизно 150% - 200%, іноді скакає до 400%
- занятійсть оперативної памяті 250-300 МБ
- Event Loop Delay приблизно 10 ms

# *DB* 
- зчитування за раз 20 рядків замість 20к
- План запиту (`EXPLAIN QUERY PLAN SELECT * FROM Task WHERE status = 'TODO' ORDER BY createdAt DESC LIMIT 20;`):
  ```text
  `--SEARCH Task USING INDEX Task_status_createdAt_idx (status=?)
  ```
- прямий індексний пошук за `Task_status_createdAt_idx` без перебору всієї таблиці та без `USE TEMP B-TREE FOR ORDER BY`
