import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  const PORT = Number(process.env.PORT) || 3000;

  // Simple state management for rooms
  // rooms[roomID] = { players: { [socketID]: { id, x, y, angle, name, color } } }
  const rooms: Record<string, { players: Record<string, any>, settings: { speedMultiplier: number, boostPower: number, gravity: number } }> = {};
  
  // Lobby presence: lobbyUsers[socket.id] = { name, color, networkId, socket }
  const lobbyUsers: Record<string, { id: string; name: string; color: string; avatar: string | null; networkId: string }> = {};

  io.on("connection", (socket) => {
    let currentRoom: string | null = null;
    
    // Get IP for network discovery (behind proxy)
    const rawIp = socket.handshake.headers['x-forwarded-for'] || socket.handshake.address;
    const networkId = Array.isArray(rawIp) ? rawIp[0] : (typeof rawIp === 'string' ? rawIp.split(',')[0] : 'local');

    socket.on("enter-lobby", ({ name, color, avatar }) => {
      socket.join(`network:${networkId}`);
      lobbyUsers[socket.id] = { 
        id: socket.id, 
        name: name || "Anonymous", 
        color: color || "#ffffff", 
        avatar: avatar || null,
        networkId 
      };
      
      // Update the new player with existing others on the SAME network
      const sameNetworkPlayers = Object.values(lobbyUsers).filter(
        u => u.networkId === networkId && u.id !== socket.id
      );
      socket.emit("nearby-players", sameNetworkPlayers);
      
      // Notify the neighbors on the same network
      socket.to(`network:${networkId}`).emit("player-entered-lobby", lobbyUsers[socket.id]);
    });

    socket.on("send-invite", ({ to, roomId }) => {
      io.to(to).emit("invite-received", { 
        from: lobbyUsers[socket.id]?.name || "Someone", 
        fromId: socket.id,
        roomId 
      });
    });

    socket.on("join-room", ({ roomId, name, color, avatar }) => {
      // Remove from lobby tracking when in a room
      const user = lobbyUsers[socket.id];
      if (user) {
        socket.to(`network:${user.networkId}`).emit("player-left-lobby", socket.id);
        delete lobbyUsers[socket.id];
        socket.leave(`network:${user.networkId}`);
      }
      
      if (!rooms[roomId]) {
        rooms[roomId] = { 
          players: {}, 
          settings: { speedMultiplier: 1, boostPower: 1, gravity: 1 } 
        };
      }

      if (Object.keys(rooms[roomId].players).length >= 4) {
        socket.emit("room-error", "Room is full (Max 4 players)");
        return;
      }

      socket.join(roomId);
      currentRoom = roomId;

      rooms[roomId].players[socket.id] = {
        id: socket.id,
        name: name || "Anonymous",
        color: color || "#ff0000",
        avatar: avatar || null,
        x: 100 + Math.random() * 100,
        y: 100 + Math.random() * 100,
        angle: 0,
      };

      // Notify everyone in the room about the new player and current settings
      io.to(roomId).emit("room-players", rooms[roomId].players);
      socket.emit("settings-updated", rooms[roomId].settings);
    });

    socket.on("update-settings", (settings) => {
      if (currentRoom && rooms[currentRoom]) {
        rooms[currentRoom].settings = { ...rooms[currentRoom].settings, ...settings };
        io.to(currentRoom).emit("settings-updated", rooms[currentRoom].settings);
      }
    });

    socket.on("update-state", (data) => {
      if (currentRoom && rooms[currentRoom] && rooms[currentRoom].players[socket.id]) {
        // We only take position/angle from client
        const player = rooms[currentRoom].players[socket.id];
        player.x = data.x;
        player.y = data.y;
        player.angle = data.angle;
        player.isBoosting = data.isBoosting;
        
        // Broadcast to others in the room
        socket.to(currentRoom).emit("player-updated", player);
      }
    });

    socket.on("missile-fired", (missileData) => {
      if (currentRoom) {
        socket.to(currentRoom).emit("missile-fired", missileData);
      }
    });

    socket.on("player-hit", ({ targetId, hitterId, byMissile }) => {
      if (currentRoom) {
        io.to(currentRoom).emit("player-hit", { targetId, hitterId, byMissile });
      }
    });

    socket.on("missile-hit", ({ targetId }) => {
      if (currentRoom) {
        io.to(currentRoom).emit("missile-impact", targetId);
      }
    });

    socket.on("disconnect", () => {
      // Cleanup lobby presence
      const user = lobbyUsers[socket.id];
      if (user) {
        socket.to(`network:${user.networkId}`).emit("player-left-lobby", socket.id);
        delete lobbyUsers[socket.id];
      }

      if (currentRoom && rooms[currentRoom]) {
        delete rooms[currentRoom].players[socket.id];
        io.to(currentRoom).emit("player-left", socket.id);
        
        if (Object.keys(rooms[currentRoom].players).length === 0) {
          delete rooms[currentRoom];
        }
      }
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer();
