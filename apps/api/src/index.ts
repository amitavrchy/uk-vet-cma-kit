import { config } from './lib/config';
import { createApp } from './app';

createApp().listen(config.port, () => {
  console.log(`CMA Kit API listening on http://localhost:${config.port}`);
});
