import { ZipWriter, crc32, readZipEntries, readZipEntry, type ByteSource } from '../zip';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

async function zipOf(files: Record<string, Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const zip = new ZipWriter({ write: async part => void parts.push(part) });
  for (const [name, data] of Object.entries(files)) await zip.add(name, data);
  await zip.finish();
  return Uint8Array.from(parts.flatMap(p => [...p]));
}

function sourceOf(data: Uint8Array): ByteSource {
  return { size: data.length, read: async (offset, length) => data.slice(offset, offset + length) };
}

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(bytes('123456789'))).toBe(0xcbf43926);
  });

  it('reads back what it wrote, whatever the bytes and names', async () => {
    const photo = Uint8Array.from({ length: 5000 }, (_, i) => (i * 31) % 256);
    const source = sourceOf(await zipOf({ 'needle.json': bytes('{"note":"चाय ☕"}'), 'photos/a.jpg': photo, empty: new Uint8Array(0) }));
    const entries = await readZipEntries(source);
    expect([...entries.keys()]).toEqual(['needle.json', 'photos/a.jpg', 'empty']);
    expect(await readZipEntry(source, entries.get('photos/a.jpg')!)).toEqual(photo);
    expect(new TextDecoder().decode(await readZipEntry(source, entries.get('needle.json')!))).toBe('{"note":"चाय ☕"}');
  });

  it('refuses a file that is not a zip, or was cut short', async () => {
    await expect(readZipEntries(sourceOf(bytes('hello')))).rejects.toThrow('Not a zip file');
    const whole = await zipOf({ a: bytes('hello') });
    await expect(readZipEntries(sourceOf(whole.slice(0, -10)))).rejects.toThrow('Not a zip file');
  });

  it('notices a changed byte', async () => {
    const data = await zipOf({ a: bytes('hello') });
    data[32] ^= 1;
    const source = sourceOf(data);
    const entries = await readZipEntries(source);
    await expect(readZipEntry(source, entries.get('a')!)).rejects.toThrow('damaged');
  });
});
