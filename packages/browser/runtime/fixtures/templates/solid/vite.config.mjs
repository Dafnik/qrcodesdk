import solid from 'solid-vite-plugin';
import {defineConfig} from 'vite';

export default defineConfig({plugins: [solid({ssr: true})]});
