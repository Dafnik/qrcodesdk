import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/solid';

const options: QRCodeSVGOptions = {
  accessibility: {
    title: 'QR code for qrcodesdk.dev',
    ariaLabel: 'Scan to open qrcodesdk.dev',
  },
};

export default function QRCodeSVGExample() {
  return <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />;
}
