import mongoose from 'mongoose';

let listenersRegistered = false;

mongoose.set('bufferCommands', false);

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    console.warn('[AI Studio] MONGO_URI not set — using in-memory fallback store');
    return null;
  }

  if (!listenersRegistered) {
    listenersRegistered = true;

    mongoose.connection.on('connected', () => {
      console.log(`MongoDB connected: ${mongoose.connection.host}`);
    });

    mongoose.connection.on('error', (err) => {
      console.error(`MongoDB runtime error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected');
    });

    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  }

  try {
    return await mongoose.connect(process.env.MONGO_URI);
  } catch (error) {
    console.warn(`[AI Studio] MongoDB not connected (${error.message}) — using in-memory fallback store`);
    return null;
  }
};

export default connectDB;
