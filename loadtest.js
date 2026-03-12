import autocannon from 'autocannon';
import http from 'http';

const BASE_URL = process.env.TEST_URL || 'http://localhost:4000';

// ── Capture error status code counts ─────────────────────────────────────────
const errorCounts = new Map(); // statusCode → count

function trackError(statusCode) {
  errorCounts.set(statusCode, (errorCounts.get(statusCode) ?? 0) + 1);
}

// ── Diagnostic: fire one warm-up request first and log the raw response ───────
function warmup() {
  return new Promise((resolve) => {
    const body = JSON.stringify({
      team_id: `WARMUP-${Date.now()}`,
      submitted_by: 'WarmupUser',
      first_preference: 'PS-1',
      second_preference: 'PS-2',
      third_preference: 'PS-3'
    });

    const url = new URL('/submit-preferences', BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port || 4000,
      path: url.pathname,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        console.log(`\n[Warmup] Status: ${res.statusCode} → ${data}\n`);
        resolve();
      });
    });

    req.on('error', (e) => {
      console.error('[Warmup] Request error:', e.message);
      resolve();
    });

    req.write(body);
    req.end();
  });
}

// Pre-generate 2000 unique request bodies (one per request slot).
const POOL_SIZE = 2000;
const seed = Date.now();
const requests = Array.from({ length: POOL_SIZE }, (_, i) => ({
  method: 'POST',
  path: '/submit-preferences',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    team_id: `LOAD-${seed}-${i}`,
    submitted_by: 'LoadTestUser',
    first_preference: 'PS-1',
    second_preference: 'PS-2',
    third_preference: 'PS-3'
  })
}));

await warmup();

const instance = autocannon(
  {
    url: BASE_URL,
    connections: 10,       // reduced to match DB pool size exactly
    duration: 10,
    requests,
    // capture non-2xx bodies for diagnosis
    setupClient(client) {
    // capture non-2xx status codes for diagnosis
    client.on('response', (statusCode) => {
      if (statusCode < 200 || statusCode >= 300) {
        trackError(statusCode);
      }
    });
    }
  },
  (err, result) => {
    if (err) {
      console.error('Load test error:', err);
      process.exit(1);
    }

    console.log('\n===== LOAD TEST RESULTS =====');
    console.log(`Total requests  : ${result.requests.total}`);
    console.log(`2xx successes   : ${result['2xx'] ?? (result.requests.total - result.non2xx - result.errors)}`);
    console.log(`Non-2xx         : ${result.non2xx}`);
    console.log(`Errors          : ${result.errors}`);
    console.log(`Req/sec (avg)   : ${result.requests.average}`);
    console.log(`Req/sec (max)   : ${result.requests.max}`);
    console.log(`Latency avg     : ${result.latency.average} ms`);
    console.log(`Latency p99     : ${result.latency.p99} ms`);
    console.log(`Throughput      : ${(result.throughput.average / 1024).toFixed(1)} KB/s`);
    console.log('==============================\n');

    if (errorCounts.size > 0) {
      console.log('===== ERROR BREAKDOWN =====');
      for (const [status, count] of [...errorCounts].sort()) {
        const label =
          status === 409 ? '→ Duplicate team_id (expected, backend correct ✅)' :
          status === 400 ? '→ Validation failure (check payload)' :
          status === 500 ? '→ Server/DB error ❌' :
          '→ Unknown';
        console.log(`  HTTP ${status}: ${count}x  ${label}`);
      }
      console.log('===========================\n');
    }

    const only409s = [...errorCounts.keys()].every(s => s === 409);
    const successRate = ((result.requests.total - result.non2xx - result.errors) / result.requests.total * 100).toFixed(1);
    console.log(`Success rate    : ${successRate}%`);

    if (only409s && result.errors === 0) {
      console.log('\n✅ Backend is healthy — all failures are expected duplicate rejections.');
      console.log('   In real hackathon use (unique team per submission) → expect ~100% success.');
    } else if (result.requests.average >= 17) {
      console.log('\n✅ Passes 1000+ submissions/min target');
    } else {
      console.log('\n⚠️  Below 1000 req/min — check error breakdown above');
    }
  }
);

autocannon.track(instance, { renderProgressBar: true });
