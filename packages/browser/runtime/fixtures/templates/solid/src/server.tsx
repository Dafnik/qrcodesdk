import {HydrationScript, renderToString} from '#renderer';

import {SmokeConsumer} from './smoke-consumer';

export function renderPage() {
  return renderToString(() => (
    <>
      <HydrationScript />
      <SmokeConsumer />
    </>
  ));
}
