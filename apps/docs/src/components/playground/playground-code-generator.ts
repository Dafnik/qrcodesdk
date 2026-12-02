import {resolvePlaygroundMatrix} from './playground-matrix.ts';
import {
  CENTER_IMAGE_DEFAULTS,
  DEFAULT_JPEG_QUALITY,
  type PlaygroundOptions,
  type PlaygroundOutput,
  type PlaygroundPackage,
  type PlaygroundPreparedImage,
  isPlaygroundImageOutput,
  playgroundUsesKanji,
} from './playground-options.ts';
import {formatPlaygroundStyle} from './playground-style.ts';

export type HighlighterLang = 'angular-ts' | 'svelte' | 'tsx' | 'vue' | 'sh';

export type CodePreview = {
  code: string;
  lang: HighlighterLang;
};

type ComponentMeta = {
  componentName: string;
  optionsType: string;
  selector: string;
  downloadLabel?: string;
};

const META_BY_OUTPUT: Record<PlaygroundOutput, ComponentMeta> = {
  svg: {
    componentName: 'QRCodeSVG',
    optionsType: 'QRCodeSVGOptions',
    selector: 'qrcode-svg',
    downloadLabel: 'Download SVG',
  },

  png: {
    componentName: 'QRCodePNG',
    optionsType: 'QRCodePNGImageOptions',
    selector: 'qrcode-png',
    downloadLabel: 'Download PNG',
  },

  webp: {
    componentName: 'QRCodeWebP',
    optionsType: 'QRCodeWebPImageOptions',
    selector: 'qrcode-webp',
    downloadLabel: 'Download WebP',
  },

  gif: {
    componentName: 'QRCodeGIF',
    optionsType: 'QRCodeGIFImageOptions',
    selector: 'qrcode-gif',
    downloadLabel: 'Download GIF',
  },

  jpeg: {
    componentName: 'QRCodeJPEG',
    optionsType: 'QRCodeJPEGImageOptions',
    selector: 'qrcode-jpeg',
    downloadLabel: 'Download JPEG',
  },

  canvas: {
    componentName: 'QRCodeCanvas',
    optionsType: 'QRCodeCanvasOptions',
    selector: 'qrcode-canvas',
  },
};

/** Center image factory per output. Every framework package exports both factories. */
const CENTER_IMAGE_FACTORIES: Record<PlaygroundOutput, string> = {
  svg: 'svgCenterImage',
  png: 'canvasCenterImage',
  webp: 'canvasCenterImage',
  gif: 'canvasCenterImage',
  jpeg: 'canvasCenterImage',
  canvas: 'canvasCenterImage',
};

/** Prettier `printWidth` used to wrap generated imports. */
const PRINT_WIDTH = 100;

/** Symbol factories of the Micro QR and rMQR symbols. */
const SYMBOL_FACTORIES = {micro: 'microQR', rmqr: 'rMQR'} as const;

type FrameworkPackage = Exclude<PlaygroundPackage, 'cli'>;

/** How each framework reads the selected file and stores the prepared image source. */
const IMAGE_PREPARATION: Record<
  FrameworkPackage,
  {signature: string; file: string; assign: (source: string) => string}
> = {
  react: {
    signature: 'async function selectImage(event: ChangeEvent<HTMLInputElement>)',
    file: 'event.target.files?.[0]',
    assign: (source) => `setImageSource(${source})`,
  },
  solid: {
    signature: 'async function selectImage(event: Event): Promise<void>',
    file: '(event.currentTarget as HTMLInputElement).files?.[0]',
    assign: (source) => `setImageSource(${source})`,
  },
  vue: {
    signature: 'async function selectImage(event: Event): Promise<void>',
    file: '(event.target as HTMLInputElement).files?.[0]',
    assign: (source) => `imageSource.value = ${source}`,
  },
  svelte: {
    signature: 'async function selectImage(event: Event): Promise<void>',
    file: '(event.target as HTMLInputElement).files?.[0]',
    assign: (source) => `imageSource = ${source}`,
  },
  angular: {
    signature: 'async selectImage(event: Event): Promise<void>',
    file: '(event.target as HTMLInputElement).files?.[0]',
    assign: (source) => `this.imageSource.set(${source})`,
  },
};

/** Generate a framework component example; CLI commands use their separate generator. */
export function generatePlaygroundCode(
  playgroundOptionsValue: PlaygroundOptions,
  preparedImage?: PlaygroundPreparedImage,
): CodePreview {
  switch (playgroundOptionsValue.packageName) {
    case 'cli':
      throw new Error('CLI commands use the CLI command generator.');
    case 'react':
      return generateReactCode(playgroundOptionsValue, preparedImage);
    case 'vue':
      return generateVueCode(playgroundOptionsValue, preparedImage);
    case 'solid':
      return generateSolidCode(playgroundOptionsValue, preparedImage);
    case 'svelte':
      return generateSvelteCode(playgroundOptionsValue, preparedImage);
    case 'angular':
      return generateAngularCode(playgroundOptionsValue, preparedImage);
  }
}

function generateSvelteCode(
  playgroundOptionsValue: PlaygroundOptions,
  preparedImage?: PlaygroundPreparedImage,
): CodePreview {
  const meta = META_BY_OUTPUT[playgroundOptionsValue.output];
  const hasDownload = meta.downloadLabel !== undefined;
  const hasImage = preparedImage !== undefined;
  const imports = qrcodesdkImports('svelte', playgroundOptionsValue, {
    hasImage,
    types: [meta.optionsType, ...(hasDownload ? ['QRCodeDownloadHandle'] : [])],
    indentation: 1,
  });
  const qrcodeRef = hasDownload ? `let qrcode = $state<QRCodeDownloadHandle>();\n` : '';
  const optionsDeclaration = hasImage
    ? `let imageSource = $state<${imageSourceType(playgroundOptionsValue.output)}>();
const options: ${meta.optionsType} | undefined = $derived(
  imageSource ? ${formatOptions(playgroundOptionsValue, 1, {source: 'imageSource', preparedImage})} : undefined,
);

${imagePreparation('svelte', playgroundOptionsValue.output)}`
    : `const options: ${meta.optionsType} = ${formatOptions(playgroundOptionsValue, 1)};`;
  const downloadButton = hasDownload
    ? `  <button type="button" onclick={() => qrcode?.download('qrcodesdk')}>
    ${meta.downloadLabel}
  </button>
`
    : '';
  const imageInput = hasImage
    ? `<input type="file" accept="image/*" onchange={selectImage} />\n`
    : '';
  const bindProperty = hasDownload ? ' bind:this={qrcode}' : '';
  const component = `<${meta.componentName}${bindProperty} {payload} {options} />`;
  const body = hasImage
    ? `${imageInput}{#if options}
${downloadButton}  ${component}
{/if}`
    : `${downloadButton}${component}`;

  return {
    lang: 'svelte',
    code: `<script lang="ts">
${indent(imports, 1)}

  const payload = ${quote(playgroundOptionsValue.payload)};
${indent(qrcodeRef + optionsDeclaration, 1)}
${hasImage ? `\n${indent(fileReaderHelper(playgroundOptionsValue.output === 'svg'), 1)}` : ''}
</script>

${body}`,
  };
}

function generateReactCode(
  playgroundOptionsValue: PlaygroundOptions,
  preparedImage?: PlaygroundPreparedImage,
): CodePreview {
  const meta = META_BY_OUTPUT[playgroundOptionsValue.output];
  const hasDownload = meta.downloadLabel !== undefined;
  const hasImage = preparedImage !== undefined;

  const reactImports = [
    ...(hasImage ? ['type ChangeEvent', 'useState'] : []),
    ...(hasDownload ? ['useRef'] : []),
  ];
  const reactImport =
    reactImports.length > 0 ? `${formatImport(reactImports, 'react', 0)}\n\n` : '';

  const imports =
    reactImport +
    qrcodesdkImports('react', playgroundOptionsValue, {
      hasImage,
      types: [meta.optionsType, ...(hasDownload ? ['QRCodeDownloadHandle'] : [])],
    });

  const refDeclaration = hasDownload
    ? `  const qrcode = useRef<QRCodeDownloadHandle>(null);\n\n`
    : '';
  const imageDeclaration = hasImage
    ? `  const [imageSource, setImageSource] = useState<${imageSourceType(
        playgroundOptionsValue.output,
      )}>();\n\n${indent(imagePreparation('react', playgroundOptionsValue.output), 1)}

  if (!imageSource) {
    return <input type="file" accept="image/*" onChange={selectImage} />;
  }

`
    : '';

  const refProperty = hasDownload ? ' ref={qrcode}' : '';

  const children = [
    ...(hasImage ? ['<input type="file" accept="image/*" onChange={selectImage} />'] : []),
    ...(hasDownload
      ? [
          [
            `<button type="button" onClick={() => qrcode.current?.download('qrcodesdk')}>`,
            `  ${meta.downloadLabel}`,
            `</button>`,
          ].join('\n'),
        ]
      : []),
    `<${meta.componentName}${refProperty} payload={payload} options={options} />`,
  ];
  const body =
    children.length === 1
      ? indent(children[0]!, 2)
      : `    <>\n${indent(children.join('\n'), 3)}\n    </>`;

  return {
    lang: 'tsx',

    code: `${imports}

export function QRCodeExample() {
  const payload = ${quote(playgroundOptionsValue.payload)};

${refDeclaration}${imageDeclaration}  const options: ${meta.optionsType} = ${formatOptions(
      playgroundOptionsValue,
      2,
      preparedImage ? {source: 'imageSource', preparedImage} : undefined,
    )};

  return (
${body}
  );
}
${hasImage ? `\n${fileReaderHelper(playgroundOptionsValue.output === 'svg')}` : ''}`,
  };
}

function generateSolidCode(
  playgroundOptionsValue: PlaygroundOptions,
  preparedImage?: PlaygroundPreparedImage,
): CodePreview {
  const meta = META_BY_OUTPUT[playgroundOptionsValue.output];
  const hasDownload = meta.downloadLabel !== undefined;
  const imports = qrcodesdkImports('solid', playgroundOptionsValue, {
    hasImage: preparedImage !== undefined,
    types: [meta.optionsType, ...(hasDownload ? ['QRCodeDownloadHandle'] : [])],
  });
  const ref = hasDownload ? ' ref={(handle) => (qrcode = handle)}' : '';
  const component = (options: string) =>
    `<${meta.componentName}${ref} payload={payload} options={${options}} />`;
  const button = hasDownload
    ? `\n<button type="button" onClick={() => qrcode?.download('qrcodesdk')}>${meta.downloadLabel}</button>`
    : '';
  const refDeclaration = hasDownload ? '  let qrcode: QRCodeDownloadHandle | undefined;\n' : '';
  const declaration = preparedImage
    ? `  const [imageSource, setImageSource] = createSignal<${imageSourceType(playgroundOptionsValue.output)}>();
  const options = createMemo<${meta.optionsType} | undefined>(() => {
    const source = imageSource();
    if (!source) return;
    return ${formatOptions(playgroundOptionsValue, 3, {source: 'source', preparedImage})};
  });

${indent(imagePreparation('solid', playgroundOptionsValue.output), 1)}`
    : `  const options: ${meta.optionsType} = ${formatOptions(playgroundOptionsValue, 2)};`;
  const body = preparedImage
    ? `<>
  <input type="file" accept="image/*" onChange={selectImage} />
  <Show when={options()} keyed>
    {(resolvedOptions) => (
      <>
${indent(component('resolvedOptions') + button, 4)}
      </>
    )}
  </Show>
</>`
    : hasDownload
      ? `<>\n${indent(component('options') + button, 1)}\n</>`
      : component('options');

  return {
    lang: 'tsx',
    code: `${preparedImage ? "import {Show, createMemo, createSignal} from 'solid-js';\n\n" : ''}${imports}

export function QRCodeExample() {
  const payload = ${quote(playgroundOptionsValue.payload)};
${refDeclaration}${declaration}

  return (
${indent(body, 2)}
  );
}
${preparedImage ? `\n${fileReaderHelper(playgroundOptionsValue.output === 'svg')}` : ''}`,
  };
}

function generateVueCode(
  playgroundOptionsValue: PlaygroundOptions,
  preparedImage?: PlaygroundPreparedImage,
): CodePreview {
  const meta = META_BY_OUTPUT[playgroundOptionsValue.output];
  const hasDownload = meta.downloadLabel !== undefined;
  const hasImage = preparedImage !== undefined;
  const vueImports = [
    ...(hasImage ? ['computed', 'shallowRef'] : []),
    ...(hasDownload ? ['ref'] : []),
  ];
  const vueImport = vueImports.length > 0 ? `${formatImport(vueImports, 'vue', 0)}\n\n` : '';
  const imports =
    vueImport +
    qrcodesdkImports('vue', playgroundOptionsValue, {
      hasImage,
      types: [meta.optionsType, ...(hasDownload ? ['QRCodeDownloadHandle'] : [])],
    });
  const qrcodeRef = hasDownload ? `const qrcode = ref<QRCodeDownloadHandle | null>(null);\n` : '';
  const optionsDeclaration = hasImage
    ? `const imageSource = shallowRef<${imageSourceType(playgroundOptionsValue.output)}>();
const options = computed<${meta.optionsType} | undefined>(() => {
  const source = imageSource.value;
  if (!source) return undefined;

  return ${formatOptions(playgroundOptionsValue, 1, {source: 'source', preparedImage})};
});

${imagePreparation('vue', playgroundOptionsValue.output)}`
    : `const options: ${meta.optionsType} = ${formatOptions(playgroundOptionsValue, 1)};`;
  const downloadButton = hasDownload
    ? `  <button type="button" @click="qrcode?.download('qrcodesdk')">
    ${meta.downloadLabel}
  </button>
`
    : '';
  const imageInput = hasImage
    ? `  <input type="file" accept="image/*" @change="selectImage" />\n`
    : '';
  const conditional = hasImage ? ' v-if="options"' : '';
  const refProperty = hasDownload ? ' ref="qrcode"' : '';

  return {
    lang: 'vue',
    code: `<script setup lang="ts">
${imports}

const payload = ${quote(playgroundOptionsValue.payload)};
${qrcodeRef}${optionsDeclaration}
${hasImage ? `\n${fileReaderHelper(playgroundOptionsValue.output === 'svg')}` : ''}
</script>

<template>
${imageInput}${downloadButton}  <${meta.componentName}${conditional}${refProperty} :payload="payload" :options="options" />
</template>`,
  };
}

function generateAngularCode(
  playgroundOptionsValue: PlaygroundOptions,
  preparedImage?: PlaygroundPreparedImage,
): CodePreview {
  const meta = META_BY_OUTPUT[playgroundOptionsValue.output];
  const hasDownload = meta.downloadLabel !== undefined;
  const hasImage = preparedImage !== undefined;

  const downloadButton = hasDownload
    ? `    <button type="button" (click)="qrcode.download('qrcodesdk')">
      ${meta.downloadLabel}
    </button>
`
    : '';

  const qrcodeTemplate = hasDownload
    ? `${downloadButton}    <${meta.selector}
      #qrcode
      [payload]="payload"
      [options]="options"
    />`
    : `    <${meta.selector}
      [payload]="payload"
      [options]="options"
    />`;
  const template = hasImage
    ? `    <input type="file" accept="image/*" (change)="selectImage($event)" />
    @if (options(); as options) {
${indent(qrcodeTemplate, 1)}
    }`
    : qrcodeTemplate;
  const angularImports = hasImage ? 'Component, computed, signal' : 'Component';
  const imageMembers = hasImage
    ? `
  readonly imageSource = signal<${imageSourceType(playgroundOptionsValue.output)} | undefined>(undefined);
  readonly options = computed<${meta.optionsType} | undefined>(() => {
    const source = this.imageSource();
    if (!source) return undefined;

    return ${formatOptions(playgroundOptionsValue, 2, {source: 'source', preparedImage})};
  });

${indent(imagePreparation('angular', playgroundOptionsValue.output), 1)}
`
    : `
  readonly options: ${meta.optionsType} = ${formatOptions(playgroundOptionsValue, 2)};
`;

  return {
    lang: 'angular-ts',

    code: `import {${angularImports}} from '@angular/core';

${qrcodesdkImports('angular', playgroundOptionsValue, {hasImage, types: [meta.optionsType]})}

@Component({
  selector: 'qrcode-app-example',
  imports: [${meta.componentName}],
  template: \`
${template}
  \`,
})
export class QRCodeExample {
  readonly payload = ${quote(playgroundOptionsValue.payload)};
${imageMembers}
}
${hasImage ? `\n${fileReaderHelper(playgroundOptionsValue.output === 'svg')}` : ''}`,
  };
}

function formatOptions(
  playgroundOptionsValue: PlaygroundOptions,
  depth: number,
  image?: {source: string; preparedImage: PlaygroundPreparedImage},
): string {
  const entries: string[] = [];
  const styleEntries: string[] = [];

  if (playgroundOptionsValue.moduleSize !== undefined) {
    styleEntries.push(`moduleSize: ${playgroundOptionsValue.moduleSize}`);
  }

  if (playgroundOptionsValue.quietZone !== undefined) {
    styleEntries.push(`quietZone: ${playgroundOptionsValue.quietZone}`);
  }

  if (playgroundOptionsValue.foreground !== undefined) {
    styleEntries.push(`foreground: ${quote(playgroundOptionsValue.foreground)}`);
  }
  if (playgroundOptionsValue.background !== undefined) {
    styleEntries.push(`background: ${quote(playgroundOptionsValue.background)}`);
  }
  styleEntries.push(
    ...formatPlaygroundStyle(playgroundOptionsValue, (entries) => formatObject(entries, depth + 2))
      .entries,
  );
  if (styleEntries.length > 0) {
    entries.push(`style: ${formatObject(styleEntries, depth + 1)}`);
  }

  const matrixEntries = formatMatrixEntries(playgroundOptionsValue, depth + 2);
  if (matrixEntries.length > 0) entries.push(`matrix: ${formatObject(matrixEntries, depth + 1)}`);

  if (
    playgroundOptionsValue.output === 'jpeg' &&
    playgroundOptionsValue.quality !== undefined &&
    playgroundOptionsValue.quality !== DEFAULT_JPEG_QUALITY
  ) {
    entries.push(`quality: ${playgroundOptionsValue.quality}`);
  }

  const accessibilityEntries: string[] = [];
  if (isPlaygroundImageOutput(playgroundOptionsValue.output)) {
    if (playgroundOptionsValue.alt) {
      accessibilityEntries.push(`alt: ${quote(playgroundOptionsValue.alt)}`);
    }
  }

  if (playgroundOptionsValue.ariaLabel) {
    accessibilityEntries.push(`ariaLabel: ${quote(playgroundOptionsValue.ariaLabel)}`);
  }

  if (playgroundOptionsValue.title) {
    accessibilityEntries.push(`title: ${quote(playgroundOptionsValue.title)}`);
  }
  if (accessibilityEntries.length > 0) {
    entries.push(`accessibility: ${formatObject(accessibilityEntries, depth + 1)}`);
  }

  if (image) {
    entries.push(`centerImage: ${formatCenterImage(playgroundOptionsValue.output, image, depth)}`);
  }

  return formatObject(entries, depth);
}

/**
 * Micro QR and rMQR codes own their version and mask in their symbol factory call, support Kanji
 * mode, and support neither a segmenter nor ECI.
 */
function formatMatrixEntries(playgroundOptionsValue: PlaygroundOptions, depth: number): string[] {
  const matrix = resolvePlaygroundMatrix(playgroundOptionsValue);
  const shared = [
    ...(matrix.mode === undefined ? [] : [`mode: ${quote(matrix.mode)}`]),
    ...(matrix.errorCorrectionLevel === undefined
      ? []
      : [`errorCorrectionLevel: ${quote(matrix.errorCorrectionLevel)}`]),
  ];
  const kanji = playgroundUsesKanji(playgroundOptionsValue) ? ['kanji'] : [];
  if (matrix.symbol === 'standard') {
    return [
      ...(matrix.version === undefined ? [] : [`version: ${matrix.version}`]),
      ...shared,
      ...(matrix.mask === undefined ? [] : [`mask: ${matrix.mask}`]),
      ...(matrix.optimizeSegments ? ['segmenter: automaticSegmenter'] : []),
      ...kanji,
      ...(matrix.eci ? ['eci: true'] : []),
    ];
  }

  const symbolEntries = [
    ...(matrix.version === undefined ? [] : [`version: ${quote(matrix.version)}`]),
    ...(matrix.symbol === 'micro' && matrix.mask !== undefined ? [`mask: ${matrix.mask}`] : []),
    ...(matrix.symbol === 'micro' && matrix.fallback ? ['fallback: true'] : []),
  ];
  const symbolOptions = symbolEntries.length > 0 ? formatObject(symbolEntries, depth) : '';
  return [`symbol: ${SYMBOL_FACTORIES[matrix.symbol]}(${symbolOptions})`, ...shared, ...kanji];
}

/** Format the center image factory call, passing only the layout values that differ from the defaults. */
function formatCenterImage(
  output: PlaygroundOutput,
  {source, preparedImage}: {source: string; preparedImage: PlaygroundPreparedImage},
  depth: number,
): string {
  const layoutEntries: string[] = [];
  if (preparedImage.size !== CENTER_IMAGE_DEFAULTS.size) {
    layoutEntries.push(`size: ${preparedImage.size}`);
  }
  if (preparedImage.padding !== CENTER_IMAGE_DEFAULTS.padding) {
    layoutEntries.push(`padding: ${preparedImage.padding}`);
  }
  if (preparedImage.clearBackground !== CENTER_IMAGE_DEFAULTS.clearBackground) {
    layoutEntries.push(`clearBackground: ${preparedImage.clearBackground}`);
  }
  const layout = layoutEntries.length > 0 ? `, ${formatObject(layoutEntries, depth + 1)}` : '';

  return `${CENTER_IMAGE_FACTORIES[output]}(${source}${layout})`;
}

function imageSourceType(output: PlaygroundOutput): string {
  return output === 'svg' ? 'QRCodeDataImageURL' : 'HTMLImageElement';
}

/** The file input handler. SVG center images take the data URL, others the decoded image. */
function imagePreparation(packageName: FrameworkPackage, output: PlaygroundOutput): string {
  const {signature, file, assign} = IMAGE_PREPARATION[packageName];
  return `${signature} {
  const file = ${file};
  if (!file) return;

  const dataUrl = await readFileAsDataURL(file);
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  ${assign(output === 'svg' ? 'dataUrl' : 'image')};
}`;
}

function fileReaderHelper(typedDataUrl: boolean): string {
  const returnType = typedDataUrl ? 'QRCodeDataImageURL' : 'string';
  const result = typedDataUrl ? 'reader.result as QRCodeDataImageURL' : 'reader.result';

  return `function readFileAsDataURL(file: File): Promise<${returnType}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') resolve(${result});
      else reject(new Error('Image preparation failed'));
    });
    reader.addEventListener('error', () => reject(new Error('Image preparation failed')));
    reader.readAsDataURL(file);
  });
}`;
}

function indent(value: string, depth: number): string {
  const indentation = '  '.repeat(depth);
  return value
    .split('\n')
    .map((line) => (line ? `${indentation}${line}` : line))
    .join('\n');
}

function qrcodesdkImports(
  packageName: FrameworkPackage,
  playgroundOptionsValue: PlaygroundOptions,
  {hasImage, types, indentation = 0}: {hasImage: boolean; types: string[]; indentation?: number},
): string {
  const {output} = playgroundOptionsValue;
  const matrix = resolvePlaygroundMatrix(playgroundOptionsValue);
  const {factories} = formatPlaygroundStyle(playgroundOptionsValue, () => '');
  const specifiers = [
    META_BY_OUTPUT[output].componentName,
    ...types.map((type) => `type ${type}`),
    ...(hasImage ? [CENTER_IMAGE_FACTORIES[output]] : []),
    ...(hasImage && output === 'svg' ? ['type QRCodeDataImageURL'] : []),
    ...factories,
    ...(matrix.symbol === 'standard'
      ? matrix.optimizeSegments
        ? ['automaticSegmenter']
        : []
      : [SYMBOL_FACTORIES[matrix.symbol]]),
    ...(playgroundUsesKanji(playgroundOptionsValue) ? ['kanji'] : []),
  ];
  return formatImport(specifiers, `@qrcodesdk/${packageName}`, indentation);
}

function formatImport(specifiers: string[], moduleName: string, indentation: number): string {
  const sorted = [...specifiers].sort((a, b) =>
    compare(a.replace(/^type /, ''), b.replace(/^type /, '')),
  );
  const singleLine = `import {${sorted.join(', ')}} from '${moduleName}';`;
  if (indentation * 2 + singleLine.length <= PRINT_WIDTH) return singleLine;

  return `import {
${sorted.map((specifier) => `  ${specifier},`).join('\n')}
} from '${moduleName}';`;
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function formatObject(entries: string[], depth: number): string {
  if (entries.length === 0) {
    return '{}';
  }

  const indentation = '  '.repeat(depth);
  const closingIndentation = '  '.repeat(Math.max(0, depth - 1));

  return `{
${entries.map((entry) => `${indentation}${entry},`).join('\n')}
${closingIndentation}}`;
}

/**
 * Quotes a value as a single-quoted string literal. `</script` is escaped so payloads cannot end
 * the `<script>` block of generated Svelte and Vue components.
 */
export function quote(value: string): string {
  const escaped = JSON.stringify(value)
    .slice(1, -1)
    .replaceAll('\\"', '"')
    .replaceAll("'", "\\'")
    .replace(/<\/(script)/giu, '<\\/$1');
  return `'${escaped}'`;
}
