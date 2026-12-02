import {QRCodeGIF, type QRCodeGIFImageOptions} from '@qrcodesdk/solid';

const options: QRCodeGIFImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodeGIFExample() {
  return <QRCodeGIF payload="https://qrcodesdk.dev" options={options} />;
}
