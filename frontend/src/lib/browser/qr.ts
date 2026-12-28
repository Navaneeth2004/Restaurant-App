import QRCode from 'qrcode';

/** Renders a QR code to a PNG data URL ENTIRELY in the browser. The text (a kiosk or pairing link) never leaves the device. */
export function qrDataUrl(text: string, size = 256): Promise<string> {
  return QRCode.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: 'M' });
}

/** A QR code as one SVG path (a 1 x 1 square per dark module), so it prints as crisp black squares at any size. */
export function qrPath(text: string): { size: number; d: string } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  let d = '';
  for (let y = 0; y < modules.size; y++) {
    let x = 0;
    while (x < modules.size) {
      if (!modules.get(y, x)) { x++; continue; }
      const start = x;
      while (x < modules.size && modules.get(y, x)) x++;
      d += `M${start} ${y}h${x - start}v1h-${x - start}z`;
    }
  }
  return { size: modules.size, d };
}
