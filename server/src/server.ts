import { createApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig();
const port = Number(process.env.PORT || 8080);
const { server, needsSetup } = createApp(config);

server.listen(port, '0.0.0.0', () => {
  console.log(`Family Vault server listening on port ${port}`);
  if (needsSetup()) console.log(`\n  First-time setup code: ${config.setupToken}\n  Enter it in the app to create the admin account.\n`);
});

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
