const mongoose = require("mongoose");
const dns = require("dns");

let mongoAvailable = false;

async function connectMongo() {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/crowdfaq";
  try {
    try {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    } catch {
      // Ignore dns setServers errors if environment restricts it
    }

    await mongoose.connect(uri);

    mongoAvailable = true;
    console.log("MongoDB connected");
    console.log("Database name:", mongoose.connection.name);

    mongoose.connection.on("disconnected", () => {
      mongoAvailable = false;
      console.warn("MongoDB disconnected.");
    });

    mongoose.connection.on("reconnected", () => {
      mongoAvailable = true;
      console.log("MongoDB reconnected");
    });

    mongoose.connection.on("error", (error) => {
      mongoAvailable = false;
      console.error("MongoDB runtime error:", error.message);
    });
  } catch (error) {
    mongoAvailable = false;
    console.error("MongoDB connection failed:", error.message);
  }
}

function isMongoAvailable() {
  return mongoAvailable && mongoose.connection.readyState === 1;
}

module.exports = {
  connectMongo,
  isMongoAvailable
};
