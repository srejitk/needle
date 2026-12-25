/**
 * A small zip writer and reader for backups. Files are stored, not compressed: nearly all of a
 * backup is JPEG, which does not shrink. One file is in memory at a time, so a thread with years
 * of photos still fits on a small phone.
 */

export interface ByteSink {
  write: (bytes: Uint8Array) => Promise<void>;
}

export interface ByteSource {
  size: number;
  read: (offset: number, length: number) => Promise<Uint8Array>;
}

export interface ZipEntry {
  name: string;
  size: number;
  crc: number;
  /** Where the entry's local header starts. */
  offset: number;
}

const LOCAL_SIGNATURE = 0x04034b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const END_SIGNATURE = 0x06054b50;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
const MAX_COMMENT = 0xffff;
/** Zip without its 64-bit extension stops here. */
const MAX_BYTES = 0xffffffff;
const MAX_ENTRIES = 0xffff;
const UTF8_FLAG = 0x0800;
const VERSION = 20;
// 1 January 1980, the earliest date the format can hold. The dates that matter are in the data.
const DOS_DATE = 0x0021;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function record(size: number, name: Uint8Array, fill: (view: DataView) => void): Uint8Array {
  const bytes = new Uint8Array(size + name.length);
  fill(new DataView(bytes.buffer));
  bytes.set(name, size);
  return bytes;
}

export class ZipWriter {
  private offset = 0;
  private readonly entries: { name: Uint8Array; size: number; crc: number; offset: number }[] = [];

  constructor(private readonly sink: ByteSink) {}

  private async write(bytes: Uint8Array): Promise<void> {
    if (this.offset + bytes.length > MAX_BYTES) throw new Error('The backup is too large for one zip file');
    await this.sink.write(bytes);
    this.offset += bytes.length;
  }

  async add(fileName: string, data: Uint8Array): Promise<void> {
    if (this.entries.length >= MAX_ENTRIES) throw new Error('The backup has too many files for one zip file');
    const name = new TextEncoder().encode(fileName);
    const entry = { name, size: data.length, crc: crc32(data), offset: this.offset };
    await this.write(
      record(LOCAL_SIZE, name, v => {
        v.setUint32(0, LOCAL_SIGNATURE, true);
        v.setUint16(4, VERSION, true);
        v.setUint16(6, UTF8_FLAG, true);
        v.setUint16(12, DOS_DATE, true);
        v.setUint32(14, entry.crc, true);
        v.setUint32(18, entry.size, true);
        v.setUint32(22, entry.size, true);
        v.setUint16(26, name.length, true);
      }),
    );
    await this.write(data);
    this.entries.push(entry);
  }

  async finish(): Promise<void> {
    const start = this.offset;
    for (const entry of this.entries) {
      await this.write(
        record(CENTRAL_SIZE, entry.name, v => {
          v.setUint32(0, CENTRAL_SIGNATURE, true);
          v.setUint16(4, VERSION, true);
          v.setUint16(6, VERSION, true);
          v.setUint16(8, UTF8_FLAG, true);
          v.setUint16(14, DOS_DATE, true);
          v.setUint32(16, entry.crc, true);
          v.setUint32(20, entry.size, true);
          v.setUint32(24, entry.size, true);
          v.setUint16(28, entry.name.length, true);
          v.setUint32(42, entry.offset, true);
        }),
      );
    }
    const size = this.offset - start;
    await this.write(
      record(END_SIZE, new Uint8Array(0), v => {
        v.setUint32(0, END_SIGNATURE, true);
        v.setUint16(8, this.entries.length, true);
        v.setUint16(10, this.entries.length, true);
        v.setUint32(12, size, true);
        v.setUint32(16, start, true);
      }),
    );
  }
}

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Reads the list of files. Throws when `source` is not a zip, or holds compressed files. */
export async function readZipEntries(source: ByteSource): Promise<Map<string, ZipEntry>> {
  const tailSize = Math.min(source.size, END_SIZE + MAX_COMMENT);
  const tail = await source.read(source.size - tailSize, tailSize);
  const tailView = viewOf(tail);
  let end = tail.length - END_SIZE;
  while (end >= 0 && tailView.getUint32(end, true) !== END_SIGNATURE) end -= 1;
  if (end < 0) throw new Error('Not a zip file');

  const count = tailView.getUint16(end + 10, true);
  const directory = await source.read(tailView.getUint32(end + 16, true), tailView.getUint32(end + 12, true));
  const view = viewOf(directory);
  const entries = new Map<string, ZipEntry>();
  let at = 0;
  for (let i = 0; i < count; i += 1) {
    if (at + CENTRAL_SIZE > directory.length || view.getUint32(at, true) !== CENTRAL_SIGNATURE) {
      throw new Error('The zip file is damaged');
    }
    if (view.getUint16(at + 10, true) !== 0) throw new Error('The zip file was compressed again');
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(directory.subarray(at + CENTRAL_SIZE, at + CENTRAL_SIZE + nameLength));
    entries.set(name, {
      name,
      crc: view.getUint32(at + 16, true),
      size: view.getUint32(at + 24, true),
      offset: view.getUint32(at + 42, true),
    });
    at += CENTRAL_SIZE + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

/** Reads one file, checking it arrived whole. */
export async function readZipEntry(source: ByteSource, entry: ZipEntry): Promise<Uint8Array> {
  const header = await source.read(entry.offset, LOCAL_SIZE);
  if (header.length < LOCAL_SIZE || viewOf(header).getUint32(0, true) !== LOCAL_SIGNATURE) {
    throw new Error('The zip file is damaged');
  }
  const start = entry.offset + LOCAL_SIZE + viewOf(header).getUint16(26, true) + viewOf(header).getUint16(28, true);
  const data = await source.read(start, entry.size);
  if (data.length !== entry.size || crc32(data) !== entry.crc) throw new Error('The zip file is damaged');
  return data;
}
