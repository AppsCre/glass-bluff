import { defineConfig } from 'vite'
export default defineConfig({assetsInclude:["**/*.glb"],root:'apps/client',base:'./',server:{fs:{allow:['../..',process.cwd()]},proxy:{'/manor':{target:'ws://127.0.0.1:8787',ws:true,changeOrigin:false},'/rooms':{target:'ws://127.0.0.1:8787',ws:true,changeOrigin:false}}},build:{outDir:'../../dist/client',emptyOutDir:true,chunkSizeWarningLimit:800}})
