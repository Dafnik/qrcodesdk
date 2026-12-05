import {hydrate} from '#renderer';

import {SmokeConsumer} from './smoke-consumer';

hydrate(() => <SmokeConsumer />, document.getElementById('root')!);
