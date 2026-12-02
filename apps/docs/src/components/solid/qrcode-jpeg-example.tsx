import {QRCodeJPEG, type QRCodeJPEGImageOptions} from '@qrcodesdk/solid';

const options: QRCodeJPEGImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  quality: 90,
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodeJPEGExample() {
  return <QRCodeJPEG payload="https://qrcodesdk.dev" options={options} />;
}
