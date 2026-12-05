import {QRCodePNG, type QRCodePNGImageOptions} from '@qrcodesdk/solid';

const options: QRCodePNGImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodePNGExample() {
  return <QRCodePNG payload="https://qrcodesdk.dev" options={options} />;
}
