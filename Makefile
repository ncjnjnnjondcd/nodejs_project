.PHONY: bench-empty bench-full load profile

# 1. Підготовка порожньої БД
bench-empty:
	npm run db:bench:empty

# 2. Підготовка повної БД 20 000 записів
bench-full:
	npm run db:bench:full

# 3. Відтворюваний навантажувальний прогін
load:
	npm run build
	node test/load-test.js

# 4. Профілювання CPU / I/O / RAM
profile:
	npm run build
	npx clinic doctor -- node dist/src/main.js