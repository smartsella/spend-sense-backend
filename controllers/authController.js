import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Income from '../models/Income.js';
import Expense from '../models/Expense.js';
import { uploadImageToPermanentStorage } from '../config/cloudinary.js';

// Helper to generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'spendsense_secret_key', {
    expiresIn: '30d',
  });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const { fullName, email, password, confirmPassword } = req.body;

    if (!fullName || !email || !password || !confirmPassword) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanFullName = fullName.trim();

    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Profile image upload
    let profileImage = '';
    if (req.file) {
      profileImage = await uploadImageToPermanentStorage(req.file.path);
    }

    const user = await User.create({
      fullName: cleanFullName,
      email: cleanEmail,
      password: hashedPassword,
      profileImage,
      themePreference: 'dark',
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        profileImage: user.profileImage,
        themePreference: user.themePreference,
        phoneNumber: user.phoneNumber,
        country: user.country,
        state: user.state,
        city: user.city,
        occupation: user.occupation,
        monthlyIncome: user.monthlyIncome,
        financialGoalText: user.financialGoalText,
        aboutMe: user.aboutMe,
        createdAt: user.createdAt,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (user && (await bcrypt.compare(password, user.password))) {
      res.json({
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        profileImage: user.profileImage,
        themePreference: user.themePreference,
        phoneNumber: user.phoneNumber,
        country: user.country,
        state: user.state,
        city: user.city,
        occupation: user.occupation,
        monthlyIncome: user.monthlyIncome,
        financialGoalText: user.financialGoalText,
        aboutMe: user.aboutMe,
        createdAt: user.createdAt,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Get user profile
// @route   GET /api/auth/profile
// @access  Private
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      res.json({
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        profileImage: user.profileImage,
        themePreference: user.themePreference,
        phoneNumber: user.phoneNumber,
        country: user.country,
        state: user.state,
        city: user.city,
        occupation: user.occupation,
        monthlyIncome: user.monthlyIncome,
        financialGoalText: user.financialGoalText,
        aboutMe: user.aboutMe,
        createdAt: user.createdAt,
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.fullName = req.body.fullName || user.fullName;
      
      if (req.body.email && req.body.email.toLowerCase() !== user.email.toLowerCase()) {
        const emailExists = await User.findOne({ email: req.body.email });
        if (emailExists) {
          return res.status(400).json({ message: 'Email already in use' });
        }
        user.email = req.body.email.toLowerCase();
      }

      if (req.body.themePreference) {
        user.themePreference = req.body.themePreference;
      }

      // Update new fields
      if (req.body.phoneNumber !== undefined) {
        const phone = req.body.phoneNumber.trim();
        if (phone !== '') {
          const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
          const isPhoneValid = /^\+?[0-9]{10,15}$/.test(cleanPhone);
          if (!isPhoneValid) {
            return res.status(400).json({ message: 'Invalid mobile number format' });
          }
        }
        user.phoneNumber = phone;
      }
      if (req.body.country !== undefined) user.country = req.body.country;
      if (req.body.state !== undefined) user.state = req.body.state;
      if (req.body.city !== undefined) user.city = req.body.city;
      if (req.body.occupation !== undefined) user.occupation = req.body.occupation;
      if (req.body.monthlyIncome !== undefined) user.monthlyIncome = Number(req.body.monthlyIncome);
      if (req.body.financialGoalText !== undefined) user.financialGoalText = req.body.financialGoalText;
      if (req.body.aboutMe !== undefined) user.aboutMe = req.body.aboutMe;

      // Profile image upload
      if (req.file) {
        user.profileImage = await uploadImageToPermanentStorage(req.file.path);
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        profileImage: updatedUser.profileImage,
        themePreference: updatedUser.themePreference,
        phoneNumber: updatedUser.phoneNumber,
        country: updatedUser.country,
        state: updatedUser.state,
        city: updatedUser.city,
        occupation: updatedUser.occupation,
        monthlyIncome: updatedUser.monthlyIncome,
        financialGoalText: updatedUser.financialGoalText,
        aboutMe: updatedUser.aboutMe,
        createdAt: updatedUser.createdAt,
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update user password
// @route   PUT /api/auth/profile/password
// @access  Private
export const updateUserPassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ message: 'Please provide old and new passwords' });
    }

    const user = await User.findById(req.user._id);

    if (user) {
      const isMatch = await bcrypt.compare(oldPassword, user.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Incorrect old password' });
      }

      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
      await user.save();

      res.json({ message: 'Password updated successfully' });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Get stats for profile
// @route   GET /api/auth/profile/stats
// @access  Private
export const getUserStats = async (req, res) => {
  try {
    const userId = req.user._id;
    const totalIncomeResult = await Income.aggregate([
      { $match: { userId } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const totalExpenseResult = await Expense.aggregate([
      { $match: { userId } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);

    const totalIncome = totalIncomeResult.length > 0 ? totalIncomeResult[0].total : 0;
    const totalExpense = totalExpenseResult.length > 0 ? totalExpenseResult[0].total : 0;
    const currentBalance = totalIncome - totalExpense;

    const transactionCount = await Promise.all([
      Income.countDocuments({ userId }),
      Expense.countDocuments({ userId }),
    ]).then(([inc, exp]) => inc + exp);

    res.json({
      totalIncome,
      totalExpense,
      currentBalance,
      transactionCount,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};
