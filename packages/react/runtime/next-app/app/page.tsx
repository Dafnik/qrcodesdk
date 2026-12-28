import {QRCodeSVG} from '@qrcodesdk/react';
import {wifiPayload} from '@qrcodesdk/react/payload';
import {rounded} from '@qrcodesdk/react/style';

import {QRCodeConsumer} from './qrcode-consumer';

export default function Page() {
  return (
    <>
      <QRCodeConsumer />
      <section data-testid="qrcode-server-svg">
        <QRCodeSVG
          payload={wifiPayload({ssid: 'Office', password: 'secret'})}
          options={{style: {moduleSize: 2, quietZone: 1, modules: rounded()}}}
        />
      </section>
    </>
  );
}
