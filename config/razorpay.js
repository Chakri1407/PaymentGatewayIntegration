const Razorpay = require('razorpay');
const logger = require('./logger');

// Validate required environment variables
if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
  logger.warn('Razorpay credentials are missing in environment variables');
  logger.warn('Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your .env file');
  
  // In production, this should be fatal
  if (process.env.NODE_ENV === 'production') {
    logger.error('Razorpay credentials are required in production mode');
    process.exit(1);
  }
}

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'dummy_key',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummy_secret',
});

// Test the connection
const testRazorpayConnection = async () => {
  try {
    // Try to fetch payment methods to test the connection
    await razorpayInstance.payments.fetch('dummy_payment_id');
  } catch (error) {
    // This will throw an error for dummy payment ID, but it confirms the connection works
    if (error.statusCode === 400 || error.statusCode === 404) {
      logger.info('Razorpay connection established successfully');
    } else {
      logger.error('Razorpay connection failed:', error);
      // Don't exit in development, just log the error
      if (process.env.NODE_ENV === 'production') {
        logger.error('Exiting due to Razorpay connection failure in production');
        process.exit(1);
      } else {
        logger.warn('Continuing in development mode despite Razorpay connection issue');
        logger.warn('Please check your RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env file');
      }
    }
  }
};

// Test connection on startup only if credentials are provided
if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  testRazorpayConnection();
} else {
  logger.warn('Razorpay credentials not found. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your .env file');
}

module.exports = razorpayInstance; 