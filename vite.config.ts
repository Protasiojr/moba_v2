import { defineConfig } from 'vite';
export default defineConfig({build:{outDir:'dist/client'},server:{host:'0.0.0.0',port:7755,strictPort:true,allowedHosts:['.ngrok-free.app','.ngrok-free.dev','.ngrok.app','.ngrok.dev'],proxy:{'/api/online':{target:'http://localhost:3001'},'/socket.io':{target:'http://localhost:3001',ws:true}}}});
