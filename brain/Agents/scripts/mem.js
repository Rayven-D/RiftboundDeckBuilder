// Low-memory watch: free RAM every 15 s. Under 0.5 GB at once, or under 1 GB for 2 minutes.
const os = require('os');
let lowSince = 0, lastAlert = 0;
setInterval(() => {
  const free = os.freemem() / 2 ** 30, now = Date.now();
  lowSince = free < 1 ? lowSince || now : 0;
  const bad = free < 0.5 || (lowSince && now - lowSince >= 120000);
  if (bad && now - lastAlert > 180000) {
    lastAlert = now;
    console.log(`LOW MEMORY: ${free.toFixed(2)} GB RAM free`);
  }
}, 15000);
