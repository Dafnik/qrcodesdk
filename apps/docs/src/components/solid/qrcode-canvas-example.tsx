import {QRCodeCanvas, type QRCodeCanvasOptions} from '@qrcodesdk/solid';

const options: QRCodeCanvasOptions = {
  style: {
    moduleSize: 8,
    quietZone: 4,
    foreground: '#111827',
    background: '#ffffff',
  },
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};

export default function QRCodeCanvasExample() {
  return <QRCodeCanvas payload="https://qrcodesdk.dev" options={options} />;
}
