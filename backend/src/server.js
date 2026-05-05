import http from 'http';
import { Server } from 'socket.io';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: env.clientOrigin, credentials: true }
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.emit('connected', { message: 'The lodge ledger is awake.' });
});

await connectDb();
server.listen(env.port, () => {
  console.log(`Black Briar API listening on http://localhost:${env.port}`);
});
