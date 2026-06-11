import mongoose from 'mongoose';

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI );
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Database connection pending: ${error.message}. Please ensure MongoDB is running or configure a valid MONGO_URI in backend/.env`);
  }
};

export default connectDB;
