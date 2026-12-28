import {dynamic} from '@solidjs/web';
import {type ReadableAtom} from 'nanostores';
import {Match, Switch, createMemo, createSignal, onSettled} from 'solid-js';

import {
  QRCodeCanvas,
  type QRCodeDownloadHandle,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
} from '@qrcodesdk/solid';

import {playgroundOptions, playgroundPreparedImage} from '../playground/playground-options.ts';
import {
  createPlaygroundCanvasOptions,
  createPlaygroundImageOptions,
  createPlaygroundSVGOptions,
} from '../playground/playground-renderer-options.ts';
import {hasQRCodeError} from '../playground/qrcode-error-checker.ts';

const IMAGE_COMPONENTS = {
  png: {component: QRCodePNG, label: 'Download PNG'},
  webp: {component: QRCodeWebP, label: 'Download WebP'},
  gif: {component: QRCodeGIF, label: 'Download GIF'},
  jpeg: {component: QRCodeJPEG, label: 'Download JPEG'},
};

function useStore<T>(store: ReadableAtom<T>) {
  const [value, setValue] = createSignal(store.get());
  onSettled(() => store.subscribe((next) => setValue(() => next)));
  return value;
}

export default function QRCodeSolidPlaygroundPreview() {
  const options = useStore(playgroundOptions);
  const preparedImage = useStore(playgroundPreparedImage);
  const error = createMemo(() => hasQRCodeError(options(), preparedImage()));
  const svgOptions = createMemo(() => createPlaygroundSVGOptions(options(), preparedImage()));
  const imageOptions = createMemo(() => createPlaygroundImageOptions(options(), preparedImage()));
  const canvasOptions = createMemo(() => createPlaygroundCanvasOptions(options(), preparedImage()));
  const output = createMemo(() => options().output);
  const image = createMemo(() => {
    const current = output();
    return current === 'svg' || current === 'canvas' ? undefined : IMAGE_COMPONENTS[current];
  });
  const ImageComponent = dynamic(() => image()?.component);
  let svg: QRCodeDownloadHandle | undefined;
  let raster: QRCodeDownloadHandle | undefined;

  return (
    <div class="flex flex-col items-center justify-center gap-4">
      <Switch>
        <Match when={error()}>
          <div
            role="alert"
            class="group/alert text-destructive bg-card *:data-[slot=alert-description]:text-destructive/90 relative grid w-full max-w-md gap-0.5 rounded-lg border px-2.5 py-2 text-start text-sm has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pe-18">
            <h4 class="[&_a]:hover:text-foreground font-medium [&_a]:underline [&_a]:underline-offset-3">
              QR code generation failed
            </h4>
            <p class="text-destructive/90 [&_a]:hover:text-foreground text-sm text-balance md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4">
              {String(error())}
            </p>
          </div>
        </Match>
        <Match when={output() === 'svg'}>
          <QRCodeSVG
            payload={options().payload}
            options={svgOptions()}
            ref={(handle) => (svg = handle)}
          />
          <DownloadButton label="Download SVG" onClick={() => svg?.download('qrcodesdk')} />
        </Match>
        <Match when={image()}>
          <ImageComponent
            payload={options().payload}
            options={imageOptions()}
            ref={(handle) => (raster = handle)}
          />
          <DownloadButton label={image()?.label} onClick={() => raster?.download('qrcodesdk')} />
        </Match>
        <Match when={output() === 'canvas'}>
          <QRCodeCanvas payload={options().payload} options={canvasOptions()} />
        </Match>
      </Switch>
    </div>
  );
}

function DownloadButton(props: {label?: string; onClick(): void}) {
  return (
    <button class="btn-primary large min-w-64" type="button" onClick={props.onClick}>
      {props.label}
    </button>
  );
}
