import fs from 'fs';
import { localPath, useBlob } from '../../../lib/store';

/* Local development only: serves files saved under .data/files (on Vercel, files live in Vercel Blob). */
export default function handler(req, res) {
  if (useBlob) return res.status(404).end();
  try {
    const key = [].concat(req.query.key).join('/'); const p = localPath(key);
    res.setHeader('Content-Type', p.endsWith('.png') ? 'image/png' : p.endsWith('.jpg') ? 'image/jpeg' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    res.send(fs.readFileSync(p));
  } catch (e) { res.status(404).end(); }
}
