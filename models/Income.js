import mongoose from 'mongoose';

const incomeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Income title is required'],
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, 'Income amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    category: {
      type: String,
      required: [true, 'Income category is required'],
      enum: ['Salary', 'Freelance', 'Business', 'Investments', 'Other'],
    },
    date: {
      type: Date,
      required: [true, 'Income date is required'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

const Income = mongoose.model('Income', incomeSchema);

export default Income;
