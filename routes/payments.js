const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { auth } = require('../middleware/auth');
const {
  validatePaymentCreation,
  validatePaymentStatus,
  validateRefund
} = require('../middleware/validation');
const rateLimit = require('express-rate-limit');

// Rate limiting for payment operations
const paymentRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // Limit each IP to 20 payment requests per windowMs
  message: {
    success: false,
    message: 'Too many payment requests, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const webhookRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // Allow more webhook requests
  message: {
    success: false,
    message: 'Webhook rate limit exceeded'
  }
});

// Public webhook endpoint (no auth required)
router.post('/webhook', 
  webhookRateLimit,
  express.raw({ type: 'application/json' }), // Need raw body for signature verification
  paymentController.handleWebhook
);

// All other routes require authentication
router.use(auth);
router.use(paymentRateLimit);

// Create payment order
router.post('/create-order', 
  validatePaymentCreation,
  paymentController.createOrder
);

// Verify payment after successful payment
router.post('/verify',
  paymentController.verifyPayment
);

// Get payment status by order ID
router.get('/status/:orderId',
  validatePaymentStatus,
  paymentController.getPaymentStatus
);

// Process refund
router.post('/refund',
  validateRefund,
  paymentController.processRefund
);

// Get user payment history
router.get('/history',
  paymentController.getPaymentHistory
);

// Get payment statistics
router.get('/stats',
  paymentController.getPaymentStats
);

module.exports = router; 