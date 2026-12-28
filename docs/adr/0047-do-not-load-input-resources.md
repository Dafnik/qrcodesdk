# Do not load input resources

The SDK never fetches a URL, reads a file, or waits for an image to load. The application prepares
center images first. This keeps rendering synchronous and predictable, and leaves caching,
permissions, and network errors to the application.

In React Native, `svgCenterImage()` accepts an image URI, but react-native-svg loads it, not the SDK.
