import {makeChangelogsSidebarLinks} from 'starlight-changelogs';

import {DOCUMENTATION_SIDEBAR} from './documentation-sidebar.mjs';

export const STARLIGHT_SIDEBAR = [
  ...DOCUMENTATION_SIDEBAR,
  {
    label: 'Changelogs',
    collapsed: true,
    items: [
      {
        label: '@qrcodesdk/core',
        collapsed: true,
        items: getPackageChangelogsSidebarLinks('core'),
      },
      {
        label: 'Platforms',
        items: [
          {
            label: '@qrcodesdk/browser',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('browser'),
          },
          {
            label: '@qrcodesdk/node',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('node'),
          },
        ],
      },
      {
        label: 'Frameworks',
        items: [
          {
            label: '@qrcodesdk/angular',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('angular'),
          },
          {
            label: '@qrcodesdk/react',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('react'),
          },
          {
            label: '@qrcodesdk/react-native',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('react-native'),
          },
          {
            label: '@qrcodesdk/solid',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('solid'),
          },
          {
            label: '@qrcodesdk/svelte',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('svelte'),
          },
          {
            label: '@qrcodesdk/vue',
            collapsed: true,
            items: getPackageChangelogsSidebarLinks('vue'),
          },
        ],
      },
      {
        label: '@qrcodesdk/cli',
        collapsed: true,
        items: getPackageChangelogsSidebarLinks('cli'),
      },
    ],
  },
];

/**
 *
 * @param {string} packageName
 */
function getPackageChangelogsSidebarLinks(packageName) {
  return makeChangelogsSidebarLinks([
    {
      type: 'all',
      base: `changelog/${packageName}`,
      label: 'All versions',
    },
    {
      type: 'recent',
      base: `changelog/${packageName}`,
      count: 10,
    },
  ]);
}
