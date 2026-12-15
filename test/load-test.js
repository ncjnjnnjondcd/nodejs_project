const autocannon = require('autocannon');

const URL = process.env.TARGET_URL || 'http://localhost:3000/api/tasks?status=TODO';
const RUNS = 3;

function percentile(sortedArr, p) {
  if (sortedArr.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sortedArr.length) - 1;
  return Number(sortedArr[Math.max(0, idx)].toFixed(2));
}

async function runSingle(index) {
  const latencies = [];

  const result = await autocannon({
    url: URL,
    connections: 30,
    duration: 30,
    setupClient: (client) => {
      client.on('response', (_statusCode, _resBytes, responseTime) => {
        latencies.push(responseTime);
      });
    },
  });

  latencies.sort((a, b) => a - b);

  return {
    run: `#${index + 1}`,
    rps: result.requests.average,
    p50_ms: percentile(latencies, 50),
    p95_ms: percentile(latencies, 95),
    p99_ms: percentile(latencies, 99),
    errors: result.errors + result.non2xx,
  };
}

async function main() {
  const verRes = await fetch('http://localhost:3000/version');
  console.log('Version:', await verRes.json());

  const results = [];
  for (let i = 0; i < RUNS; i++) {
    console.log(`Запуск прогону ${i + 1}/${RUNS}...`);
    results.push(await runSingle(i));
  }

  console.table(results);
}

main().catch(console.error);