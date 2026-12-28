import {hydrate, render} from '#renderer';

import {InvalidQRCode, SmokeConsumer} from './smoke-consumer';

hydrate(() => <SmokeConsumer />, document.getElementById('root')!);
render(() => <InvalidQRCode />, document.body.appendChild(document.createElement('div')));
