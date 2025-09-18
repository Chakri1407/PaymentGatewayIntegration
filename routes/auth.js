const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { auth } = require('../middleware/auth');
const {
  validateUserRegistration,
  validateUserLogin
} = require('../middleware/validation');
const rateLimit = require('express-rate-limit');

// Rate limiting for auth operations
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 auth requests per windowMs
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Public routes
router.post('/register', 
  authRateLimit,
  validateUserRegistration,
  authController.register
);

router.post('/login',
  authRateLimit,
  validateUserLogin,
  authController.login
);

// Protected routes
router.get('/profile',
  auth,
  authController.getProfile
);

router.put('/profile',
  auth,
  authController.updateProfile
);

module.exports = router; 