### DEFENSE Завдання 4: Автоматизація CI/CD, захист гілки та деплой на стейджинг

 Налаштувано конвеєр безперервної інтеграції (CI) із блокуванням невалідних PR та перевіркою формату комітів (Conventional Commits), а також автоматичне розгортання на публічний сервер Render після мерджу в main зі стартовими міграціями БД і контролем версії через `/version`

2. **Топ-3 розбіжності / зрізані кути (проти spec):**
   * У `.github/workflows/ci.yml` перед запуском тестів не створювалася і не мігрувалася тестова БД, через що інтеграційні тести падали, додано `npx prisma generate` 24e65f1735d4287552a50d3d1c651b4ebdb59488


   * У `deploy-staging` фіксованої паузи sleep 60 не вистачало для збірки та старту контейнера на Render, через що curl отримував старий SHA від попереднього інстансу, замінено на опитування `GET /version` до збігу SHA із `github.sha` b9af002f3ff84b455b9513b2af52279aaac7eece


   * Команда старту прод сервера не була зафіксована як код, а стратегія міграцій без простою була відсутня, зроблено `"start:prod": "npx prisma migrate deploy && node dist/main"` у `package.json` і `render.yaml`
   https://github.com/ncjnjnnjondcd/nodejs_project/commit/c0455a8c8c691eb750c14aa044dcbb42177afcba#diff-7ae45ad102eab3b6d7e7896acd08c427a9b25b346470d7bc6507b6481575d519

   * Мерж блокується для мене при помилці ![](standards/test1.png)
посилання на прогін https://github.com/ncjnjnnjondcd/nodejs_project/actions/runs/48979684920
коміт тесту: 0586073302a1574b9a72a2088084ff97cfdb2ece