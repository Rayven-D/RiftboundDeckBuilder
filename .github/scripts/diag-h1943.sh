# Adds log lines only to the ci copy's test (no assertion, step or app code changes).
f=e2e/home-real-cards-h2000.e2e.ts
node - "$f" <<'JS'
const fs=require('fs'),f=process.argv[2];let s=fs.readFileSync(f,'utf8').replace(/\r/g,'');
const swap=(a,b)=>{if(!s.includes(a))throw new Error('not found: '+a);s=s.replace(a,()=>b)};
swap("  const step = page.viewportSize()!.height;\n","  const step = page.viewportSize()!.height;\n  console.log('DIAG height read', height);\n");
swap("      if (pictures) await expect.poll(","      console.log('DIAG', width, pictures, 'height after scroll', await page.evaluate(() => document.documentElement.scrollHeight), 'placeholders', (await places(page)).placeholders);\n      if (pictures) await expect.poll(");
fs.writeFileSync(f,s);
JS
