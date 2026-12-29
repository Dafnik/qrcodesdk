export const DOCUMENTATION_SIDEBAR = [
  {
    label: 'Start here',
    items: [
      {label: 'Introduction', slug: ''},
      {label: 'Choose your setup', slug: 'getting-started/choose-your-setup'},
      {label: 'Playground', slug: 'playground'},
    ],
  },
  {
    label: 'Guides',
    collapsed: true,
    items: [
      {label: 'Customize appearance', slug: 'guides/customize'},
      {label: 'Add a center image', slug: 'guides/center-images'},
      {label: 'Generate Micro QR codes', slug: 'guides/micro-qr-codes'},
      {label: 'Generate rMQR codes', slug: 'guides/rmqr-codes'},
      {label: 'Split a payload across codes', slug: 'guides/structured-append'},
      {label: 'Render QR codes in the browser', slug: 'guides/browser-usage'},
      {label: 'Download or save', slug: 'guides/download-or-save'},
      {label: 'Serve a QR code', slug: 'guides/server-output'},
      {label: 'Troubleshooting', slug: 'guides/troubleshooting'},
    ],
  },
  {
    label: 'Packages',
    items: [
      {label: 'Core', slug: 'packages/core'},
      {
        label: 'Platforms',
        items: [
          {label: 'Browser', slug: 'packages/browser'},
          {label: 'Node.js', slug: 'packages/node'},
        ],
      },
      {
        label: 'Frameworks',
        items: [
          {label: 'Angular', slug: 'packages/angular'},
          {label: 'React & Next.js', slug: 'packages/react'},
          {label: 'React Native', slug: 'packages/react-native'},
          {label: 'Solid', slug: 'packages/solid'},
          {label: 'Svelte', slug: 'packages/svelte'},
          {label: 'Vue', slug: 'packages/vue'},
        ],
      },
      {label: 'CLI', slug: 'packages/cli'},
    ],
  },
  {
    label: 'API and output reference',
    items: [
      {label: 'Builder and matrix', slug: 'reference/builder'},
      {label: 'Payload helpers', slug: 'reference/payloads'},
      {
        label: 'Renderer outputs',
        collapsed: true,
        items: [
          {label: 'Renderers overview', slug: 'reference/renderers'},
          {label: 'SVG string', slug: 'reference/renderers/svg'},
          {label: 'Terminal text', slug: 'reference/renderers/text'},
          {label: 'Canvas element', slug: 'reference/renderers/canvas'},
          {label: 'Image elements', slug: 'reference/renderers/image'},
          {label: 'Browser downloads', slug: 'reference/renderers/browser-downloads'},
          {label: 'PNG Buffer', slug: 'reference/renderers/png'},
          {label: 'WebP Buffer', slug: 'reference/renderers/webp'},
          {label: 'GIF Buffer', slug: 'reference/renderers/gif'},
          {label: 'JPEG Buffer', slug: 'reference/renderers/jpeg'},
        ],
      },
      {label: 'Custom renderers', slug: 'reference/custom-renderers'},
      {label: 'Errors', slug: 'reference/errors'},
    ],
  },
  {
    label: 'Learn and project',
    collapsed: true,
    items: [
      {label: 'How QR codes work', slug: 'learn/how-qr-codes-work'},
      {label: 'Version and output policy', slug: 'project/release-policy'},
      {label: 'Compare with other libraries', slug: 'learn/comparison'},
      {label: 'Credits', slug: 'project/credits'},
    ],
  },
];
