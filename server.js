import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const distDir = path.join(__dirname, 'dist');
const indexHtml = path.join(distDir, 'index.html');

app.disable('x-powered-by');

app.use(express.static(distDir));

app.get('*', (_req, res) => {
  if (!fs.existsSync(indexHtml)) {
    return res
      .status(503)
      .type('text/plain')
      .send('Build belum tersedia. Jalankan "npm run build" terlebih dahulu.');
  }
  return res.sendFile(indexHtml);
});

app.listen(PORT, () => {
  console.log(`E-PTSP MAN 2 Kota Makassar berjalan di port ${PORT}`);
});
