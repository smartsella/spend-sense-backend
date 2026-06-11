import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      required: [true, 'Budget category is required'],
      enum: [
        'All',
        'Food',
        'Travel',
        'Shopping',
        'Education',
        'Medical',
        'Entertainment',
        'Bills',
        'Rent',
        'Other',
      ],
    },
    limit: {
      type: Number,
      required: [true, 'Budget limit is required'],
      min: [0, 'Limit cannot be negative'],
    },
    month: {
      type: String,
      required: [true, 'Budget month is required (YYYY-MM)'],
      validate: {
        validator: (v) => /^\d{4}-\d{2}$/.test(v),
        message: (props) => `${props.value} is not a valid month format! Use YYYY-MM.`,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Ensure a user can only have one budget per category per month
budgetSchema.index({ userId: 1, category: 1, month: 1 }, { unique: true });

const Budget = mongoose.model('Budget', budgetSchema);

export default Budget;
