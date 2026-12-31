/* Read the first part of Lichess's free puzzle database (CC0), one CSV line at a time.
   It's sorted by random id, so any part of it is a fair sample. */
import { zstdDecompressSync } from 'node:zlib';

const URL_ = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';

export async function eachRow(mb, row) {
  const res = await fetch(URL_, { headers: { Range: `bytes=0-${mb * 1024 * 1024}` } });
  if (!res.ok) throw new Error(`Lichess said ${res.status}`);
  const file = Buffer.from(await res.arrayBuffer());
  /* The file is many small zstd frames, each after a 12-byte marker that ends with the frame's size. */
  let rest = '';
  for (let at = 0; at + 12 < file.length;) {
    const size = file.readUInt32LE(at + 8);
    if (at + 12 + size > file.length) break; // the last frame is cut short
    const lines = (rest + zstdDecompressSync(file.subarray(at + 12, at + 12 + size)).toString('utf8')).split('\n');
    rest = lines.pop();
    lines.forEach(row);
    at += 12 + size;
  }
}
