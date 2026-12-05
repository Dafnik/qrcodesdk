import {QRCodeWebP, type QRCodeWebPImageOptions} from '@qrcodesdk/solid';

const options: QRCodeWebPImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodeWebPExample() {
  return <QRCodeWebP payload="https://qrcodesdk.dev" options={options} />;
}
