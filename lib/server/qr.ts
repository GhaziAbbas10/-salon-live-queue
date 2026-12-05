import "server-only";
import QRCode from "qrcode";

/**
 * QR code as an inline SVG string whose colours come from the theme
 * (--c-qr-fg on --c-qr-bg), so it follows each salon's branding while
 * staying high-contrast enough to scan.
 */
export async function qrSvg(value: string): Promise<string> {
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#000000", light: "#ffffff" },
  });
  return svg
    .replace('fill="#ffffff"', 'style="fill:var(--c-qr-bg)"')
    .replace('stroke="#000000"', 'style="stroke:var(--c-qr-fg)"')
    .replace("<svg ", '<svg role="img" aria-label="QR code" width="100%" height="100%" ');
}
