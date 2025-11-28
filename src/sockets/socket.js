let onlineUser = [];
const initSocket = (io) => {
  io.on("connection", (socket) => {
    console.log("New connection:", socket.id);

    socket.on("addNewUser", (userId) => {
      console.log(`[server] addNewUser from socket ${socket.id}: userId=${userId}`);
      if (!onlineUser.some((u) => u.userId === userId)) {
        onlineUser.push({ userId, socketId: socket.id });
      } else {
        // update socketId if same user reconnects
        onlineUser = onlineUser.map(u => u.userId === userId ? { userId, socketId: socket.id } : u);
      }
      console.log('[server] onlineUser now:', onlineUser);
      io.emit("getOnlineUser", onlineUser);
    });

    socket.on("sendMessage", (message) => {
      console.log('[server] recv sendMessage:', message);

      // Tìm recipientId ở nhiều tên khác nhau, rồi convert thành string để so sánh an toàn
      const recipientIdRaw = message.recipientId ?? message.receiverId ?? message.receiver ?? message.recipient ?? null;
      if (!recipientIdRaw) {
        console.warn('[server] sendMessage missing recipientId:', message);
        return;
      }
      const recipientId = recipientIdRaw.toString();

      console.log('[server] recipientId=', recipientId);
      console.log('[server] current onlineUser list:', onlineUser);

      // So sánh bằng string để tránh mismatch kiểu dữ liệu (number vs string)
      const user = onlineUser.find((u) => u.userId.toString() === recipientId);
      if (user) {
        console.log('[server] Found recipient socketId=', user.socketId, '- emitting getMessage to recipient');
        io.to(user.socketId).emit("getMessage", message);

        console.log('[server] emitting getNotification to recipient');
        io.to(user.socketId).emit("getNotification", {
          senderId: message.senderId,
          isRead: false,
          date: new Date(),
        });
      } else {
        console.log('[server] Recipient not online or id mismatch:', recipientId);
      }

      // *** LOẠI BỎ echo trả lại cho sender để tránh duplicate trên client khi client dùng optimistic UI ***
      // Nếu bạn muốn gửi ack cho sender (không phải echo message), bạn có thể dùng socket.emit('sendAck', { status: 'ok', ... })
      // Ví dụ (commented): socket.emit('sendAck', { status: 'received', messageId: generatedId });

    });

    socket.on("disconnect", () => {
      console.log('[server] disconnect', socket.id);
      onlineUser = onlineUser.filter((u) => u.socketId !== socket.id);
      io.emit("getOnlineUser", onlineUser);
    });
  });
};

export default initSocket;
