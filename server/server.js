const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const GameLoop = require('./game/GameLoop');
const SocketHandlers = require('./network/SocketHandlers');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

io.on('connection', (socket) => {
  SocketHandlers.handleConnection(socket, io);
});

// Start the game loop at ~30 ticks per second
setInterval(() => {
  GameLoop.update(io);
}, 1000 / 30);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
