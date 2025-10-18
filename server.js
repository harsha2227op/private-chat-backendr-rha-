const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Low } = require("lowdb");
const { JSONFile } = require("lowdb/node");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const db = new Low(new JSONFile("db.json"), { users: [], messages: [] });
const SECRET_KEY = "supersecretkey";

app.use(cors());
app.use(express.json());

// Wrap the top-level await in an async init() function
async function init() {
  await db.read();

  // Register
  app.post("/register", async (req, res) => {
    const { username, password } = req.body;
    if (db.data.users.find((u) => u.username === username))
      return res.status(400).json({ message: "User exists" });
    const hashed = await bcrypt.hash(password, 10);
    db.data.users.push({ username, password: hashed });
    await db.write();
    res.json({ message: "Registered!" });
  });

  // Login
  app.post("/login", async (req, res) => {
    const { username, password } = req.body;
    const user = db.data.users.find((u) => u.username === username);
    if (!user) return res.status(400).json({ message: "User not found" });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(400).json({ message: "Wrong password" });
    const token = jwt.sign({ username }, SECRET_KEY);
    res.json({ token });
  });

  // Messages
  app.get("/messages", (req, res) => res.json(db.data.messages));

  io.on("connection", (socket) => {
    socket.on("sendMessage", async (msg) => {
      db.data.messages.push(msg);
      await db.write();
      io.emit("message", msg);
    });
  });

  server.listen(3000, () =>
    console.log("✅ Server running on http://localhost:3000")
  );
}

init(); // call the async function
