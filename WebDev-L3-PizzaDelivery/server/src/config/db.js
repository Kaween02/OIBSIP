import mongoose from "mongoose";

/**
 * Connect to MongoDB using MONGO_URI.
 * Fails fast with a clear message when MONGO_URI is missing.
 */
export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri || !uri.trim()) {
    throw new Error(
      "MONGO_URI is missing. Copy server/.env.example to server/.env and set MONGO_URI."
    );
  }

  await mongoose.connect(uri);

  const { name, host, port } = mongoose.connection;
  const safeHost = port ? `${host}:${port}` : host;
  console.log(`MongoDB connected: db=${name} host=${safeHost}`);

  return mongoose.connection;
}

/**
 * Close the MongoDB connection (for clean CLI exits).
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}
