import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type Svg from 'react-native-svg';

const DRAW_TIMEOUT_MS = 10_000;

/** Draws an Svg as a PNG at the given size, as base64. */
function drawPng(svg: Svg, size: { width: number; height: number }): Promise<string> {
  return new Promise((resolve, reject) => {
    // The drawing reports success only, so a silent failure must not leave them waiting.
    const timer = setTimeout(() => reject(new Error('The picture was not drawn')), DRAW_TIMEOUT_MS);
    svg.toDataURL(base64 => {
      clearTimeout(timer);
      if (base64) resolve(base64);
      else reject(new Error('The picture came out empty'));
    }, size);
  });
}

/** Turns an Svg on screen into a PNG and hands it to the share sheet. */
export async function sharePicture(svg: Svg, name: string, size: { width: number; height: number }): Promise<void> {
  const base64 = await drawPng(svg, size);
  const file = new File(Paths.cache, `${name}.png`);
  await file.write(base64, { encoding: 'base64' });
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Share your year' });
}
