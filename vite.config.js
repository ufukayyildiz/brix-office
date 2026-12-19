import { defineConfig } from 'vite';
export default defineConfig({base:'./',build:{target:'safari16',chunkSizeWarningLimit:3400},server:{host:'127.0.0.1',port:1421,strictPort:true}});
