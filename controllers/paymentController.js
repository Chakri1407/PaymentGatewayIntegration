const paymentService = require('../services/paymentService');
const logger = require('../config/logger');

class PaymentController {
  /**
   * Create a new payment order
   * POST /api/payments/create-order
   */
  async createOrder(req, res) {
    try {
      const { amount, currency, description, metadata } = req.body;
      const userId = req.userId;

      const result = await paymentService.createOrder({
        userId,
        amount,
        currency,
        description,
        metadata
      });

      res.status(201).json({
        success: true,
        message: 'Payment order created successfully',
        data: result.data
      });
    } catch (error) {
      logger.error('Create order error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to create payment order'
      });
    }
  }

  /**
   * Verify payment after successful payment from frontend
   * POST /api/payments/verify
   */
  async verifyPayment(req, res) {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({
          success: false,
          message: 'Missing required payment verification parameters'
        });
      }

      const result = await paymentService.updatePaymentSuccess({
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature
      });

      res.json({
        success: true,
        message: 'Payment verified successfully',
        data: {
          orderId: result.data.orderId,
          status: result.data.status,
          amount: result.data.amount,
          currency: result.data.currency
        }
      });
    } catch (error) {
      logger.error('Payment verification error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Payment verification failed'
      });
    }
  }

  /**
   * Get payment status by order ID
   * GET /api/payments/status/:orderId
   */
  async getPaymentStatus(req, res) {
    try {
      const { orderId } = req.params;
      const userId = req.userId;

      const payment = await paymentService.getPaymentStatus(orderId);

      // Ensure user can only access their own payments
      if (payment.userId.toString() !== userId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      res.json({
        success: true,
        data: {
          orderId: payment.orderId,
          razorpayOrderId: payment.razorpayOrderId,
          amount: payment.amount,
          currency: payment.currency,
          status: payment.status,
          description: payment.description,
          createdAt: payment.createdAt,
          updatedAt: payment.updatedAt,
          refundDetails: payment.refundDetails
        }
      });
    } catch (error) {
      logger.error('Get payment status error:', error);
      
      if (error.message === 'Payment not found') {
        return res.status(404).json({
          success: false,
          message: 'Payment not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to get payment status'
      });
    }
  }

  /**
   * Process refund
   * POST /api/payments/refund
   */
  async processRefund(req, res) {
    try {
      const { orderId, amount, reason } = req.body;
      const userId = req.userId;

      // First check if payment belongs to user
      const payment = await paymentService.getPaymentStatus(orderId);
      
      if (payment.userId.toString() !== userId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      const result = await paymentService.processRefund(orderId, amount, reason);

      res.json({
        success: true,
        message: 'Refund processed successfully',
        data: result.data
      });
    } catch (error) {
      logger.error('Process refund error:', error);
      
      if (error.message === 'Payment not found') {
        return res.status(404).json({
          success: false,
          message: 'Payment not found'
        });
      }

      if (error.message.includes('refunded') || error.message.includes('successful')) {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to process refund'
      });
    }
  }

  /**
   * Handle Razorpay webhooks
   * POST /api/payments/webhook
   */
  async handleWebhook(req, res) {
    try {
      const webhookSignature = req.headers['x-razorpay-signature'];
      const webhookBody = JSON.stringify(req.body);

      // Verify webhook signature
      const isValidSignature = paymentService.verifyWebhookSignature(webhookBody, webhookSignature);
      
      if (!isValidSignature) {
        logger.warn('Invalid webhook signature received');
        return res.status(400).json({
          success: false,
          message: 'Invalid webhook signature'
        });
      }

      const { event, payload } = req.body;

      // Process the webhook event
      const result = await paymentService.processWebhook(event, payload);

      // Log the webhook for debugging
      logger.info('Webhook processed', {
        event,
        entityId: payload.entity?.id,
        success: result.success
      });

      res.json({
        success: true,
        message: 'Webhook processed successfully'
      });
    } catch (error) {
      logger.error('Webhook processing error:', error);
      res.status(500).json({
        success: false,
        message: 'Webhook processing failed'
      });
    }
  }

  /**
   * Get user payment history
   * GET /api/payments/history
   */
  async getPaymentHistory(req, res) {
    try {
      const userId = req.userId;
      const {
        page = 1,
        limit = 10,
        status,
        startDate,
        endDate
      } = req.query;

      const options = {
        page: parseInt(page),
        limit: Math.min(parseInt(limit), 50), // Max 50 records per page
        status,
        startDate,
        endDate
      };

      const result = await paymentService.getUserPayments(userId, options);

      res.json({
        success: true,
        message: 'Payment history retrieved successfully',
        data: result.data
      });
    } catch (error) {
      logger.error('Get payment history error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get payment history'
      });
    }
  }

  /**
   * Get payment statistics for user
   * GET /api/payments/stats
   */
  async getPaymentStats(req, res) {
    try {
      const userId = req.userId;
      const Payment = require('../models/Payment');

      const stats = await Payment.aggregate([
        { $match: { userId: userId } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);

      const totalPayments = await Payment.countDocuments({ userId });
      const totalAmount = await Payment.aggregate([
        { $match: { userId, status: 'success' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);

      res.json({
        success: true,
        data: {
          totalPayments,
          totalSuccessfulAmount: totalAmount[0]?.total || 0,
          statusBreakdown: stats
        }
      });
    } catch (error) {
      logger.error('Get payment stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get payment statistics'
      });
    }
  }
}

module.exports = new PaymentController(); 