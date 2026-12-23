const express = require('express');
const app = express();
const http = require('http').createServer(app);
const { Server } = require('socket.io');
const io = new Server(http);
const path = require('path');

app.use(express.static(path.join(__dirname)));

const userRooms = {};

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('joinRoom', (room) => {
    socket.join(room);
    userRooms[socket.id] = room;
    const roomMembers = Array.from(io.sockets.adapter.rooms.get(room) || [])
      .map(id => ({
        id,
        username: socket.data.username || 'Guest'
      }));
    socket.emit('userList', roomMembers);
    socket.to(room).emit('userJoined', {
      id: socket.id,
      username: socket.data.username || 'Guest',
      room
    });
  });

  socket.on('leaveRoom', (room) => {
    socket.leave(room);
    const username = socket.data.username || 'Guest';
    io.to(room).emit('userLeft', { id: socket.id, username });
    delete userRooms[socket.id];
  });

  socket.on('offer', (data) => {
    socket.to(data.targetId).emit('offer', {
      offer: data.offer,
      senderId: socket.id,
      senderName: socket.data.username || 'Guest'
    });
  });

  socket.on('answer', (data) => {
    socket.to(data.targetId).emit('answer', {
      targetId: data.senderId,
      answer: data.answer
    });
  });

  socket.on('iceCandidate', (data) => {
    socket.to(data.targetId).emit('iceCandidate', {
      targetId: data.senderId,
      candidate: data.candidate
    });
  });

  socket.on('sendMessage', (data) => {
    socket.to(data.room).emit('chatMessage', {
      sender: data.sender,
      text: data.text
    });
  });

  socket.on('setUsername', (username) => {
    socket.data.username = username;
  });

  socket.on('disconnect', () => {
    const room = userRooms[socket.id];
    if (room) {
      const username = socket.data.username || 'Guest';
      io.to(room).emit('userLeft', { id: socket.id, username });
      delete userRooms[socket.id];
    }
  });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
  console.log('Server running on port ' + PORT);
});
