import {Platform, type ViewProps} from 'react-native';

/**
 * Adds accessibility defaults to the View props of the wrapper: a named QR code is one labelled
 * image, and an unnamed one is hidden from screen readers.
 *
 * Merging the props is not enough. React Native lets `aria-*` props and `role` win over the older
 * `accessibility*` props, so a default must be left out when the user set its older equivalent.
 */
export function wrapperProps(ariaLabel: string | undefined, viewProps: ViewProps): ViewProps {
  const {
    accessibilityElementsHidden: elementsHidden,
    accessibilityLabel,
    accessibilityRole,
    accessible,
    'aria-hidden': ariaHidden,
    'aria-label': viewAriaLabel,
    importantForAccessibility: important,
    role,
  } = viewProps;
  // Blank names count as missing.
  const label = viewAriaLabel?.trim() || accessibilityLabel?.trim() || ariaLabel?.trim();

  if (label) {
    // On iOS, hiding a view hides only its descendants, so a hidden wrapper must not become an
    // accessibility element itself. Android ignores `accessibilityElementsHidden`.
    const hidden = ariaHidden ?? (Platform.OS === 'ios' && elementsHidden);
    return {
      ...viewProps,
      'aria-label': label,
      ...(accessible === undefined && !hidden && {accessible: true}),
      ...(role === undefined && accessibilityRole === undefined && {role: 'img'}),
    };
  }

  if (ariaHidden !== undefined) return viewProps;
  if (elementsHidden === undefined && important === undefined) {
    return {...viewProps, 'aria-hidden': true};
  }
  // `aria-hidden` would override both of these props, which hide the QR code on iOS and Android.
  return {
    ...viewProps,
    accessibilityElementsHidden: elementsHidden ?? true,
    importantForAccessibility: important ?? 'no-hide-descendants',
  };
}
