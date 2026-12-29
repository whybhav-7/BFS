import 'dotenv/config';
import { createBackendApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
const host = '0.0.0.0';

const app = createBackendApp();

app.listen(port, host, () => {
  console.log(`BFS 3D backend listening on http://${host}:${port}`);
});
