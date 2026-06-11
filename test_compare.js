const http = require('http');

const body = JSON.stringify({
  points: [
    { x: 1, y: 2.1 },
    { x: 2, y: 3.8 },
    { x: 3, y: 6.2 },
    { x: 4, y: 7.9 },
    { x: 5, y: 10.3 },
    { x: 6, y: 11.8 },
    { x: 7, y: 14.5 },
    { x: 8, y: 25.0 },
    { x: 9, y: 18.2 },
    { x: 10, y: 20.1 }
  ],
  weights: { rSquared: 30, rmse: 25, outlierCount: 20, paramReasonability: 25 }
});

const req = http.request({
  hostname: 'localhost',
  port: 5413,
  path: '/api/compare',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body)
  }
}, res => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    const r = JSON.parse(data);
    console.log('=== Model Comparison Results ===');
    r.rankings.forEach(m => {
      console.log(`${m.modelType}: Score=${m.scoring.compositeScore} Rank=${m.rank} R2=${m.metrics.rSquared.toFixed(4)}`);
    });
    console.log('Best Model:', r.bestModel);
    console.log('Recommendation:', r.recommendation.join('; '));
  });
});

req.on('error', e => console.error('Error:', e.message));
req.write(body);
req.end();
