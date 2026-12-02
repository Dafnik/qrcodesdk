import {QRCodePNG, type QRCodeDownloadHandle, type QRCodePNGImageOptions} from '@qrcodesdk/solid';

const options: QRCodePNGImageOptions = {
  accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
};

export default function QRCodeDownloadPNGExample() {
  let qrcode: QRCodeDownloadHandle | undefined;

  return (
    <>
      <QRCodePNG
        payload="https://qrcodesdk.dev"
        options={options}
        ref={(handle) => (qrcode = handle)}
      />
      <button onClick={() => qrcode?.download('qrcodesdk')} type="button">
        Download PNG
      </button>
    </>
  );
}
