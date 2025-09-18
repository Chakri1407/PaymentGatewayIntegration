// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.MONGODB_URI = 'mongodb://localhost:27017/payment_test';
process.env.RAZORPAY_KEY_ID = 'rzp_test_dummy_key';
process.env.RAZORPAY_KEY_SECRET = 'dummy_secret_key';
process.env.RAZORPAY_WEBHOOK_SECRET = 'dummy_webhook_secret';
process.env.LOG_LEVEL = 'error'; // Reduce log noise during tests

// Increase timeout for async operations
jest.setTimeout(30000);

// Mock Razorpay to avoid external API calls during tests
jest.mock('razorpay', () => {
  return jest.fn().mockImplementation(() => {
    return {
      orders: {
        create: jest.fn().mockResolvedValue({
          id: 'order_mock_12345',
          amount: 10000,
          currency: 'INR',
          receipt: 'receipt_test',
          status: 'created'
        })
      },
      payments: {
        fetch: jest.fn().mockResolvedValue({
          id: 'pay_mock_12345',
          order_id: 'order_mock_12345',
          status: 'captured',
          amount: 10000
        }),
        refund: jest.fn().mockResolvedValue({
          id: 'rfnd_mock_12345',
          payment_id: 'pay_mock_12345',
          amount: 10000,
          status: 'processed'
        })
      }
    };
  });
});

// Global test utilities
global.testUtils = {
  generateValidUser: () => ({
    name: 'Test User',
    email: `test${Date.now()}@example.com`,
    password: 'Password123'
  }),

  generateValidPayment: () => ({
    amount: 100,
    currency: 'INR',
    description: 'Test payment',
    metadata: {
      customerName: 'Test Customer'
    }
  })
}; 