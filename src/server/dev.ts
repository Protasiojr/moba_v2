// The Vite app owns the public development port; Socket.IO runs behind its proxy.
export {};
process.env.PORT ??= '3001';
process.env.NGROK_FORWARD_PORT ??= '7755';
await import('./index');
