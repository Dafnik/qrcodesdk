# Publish ESM only

Library packages ship native ES modules and no CommonJS build. CommonJS is outdated, and shipping both
formats can load two copies of the SDK, which breaks values that are recognized by identity, such as
center images. CommonJS applications can use a dynamic import or a bundler.
