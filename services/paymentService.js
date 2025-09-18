const razorpay = require('../config/razorpay');
const Payment = require('../models/Payment');
const logger = require('../config/logger');
const crypto = require('crypto');

class PaymentService {
  /**
   * Create a new payment order
   */
  async createOrder({ userId, amount, currency = 'INR', description, metadata = {} }) {
    try {
      // Convert amount to paise (Razorpay expects amount in smallest currency unit)
      const amountInPaise = Math.round(amount * 100);

      // Create order with Razorpay
      const razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency,
        receipt: `receipt_${Date.now()}`,
        notes: {
          userId: userId.toString(),
          description,
          ...metadata
        }
      });

      // Save payment record in database
      const payment = new Payment({
        userId,
        orderId: `ORDER_${Date.now()}_${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
        razorpayOrderId: razorpayOrder.id,
        amount,
        currency,
        status: 'pending',
        description,
        gatewayResponse: razorpayOrder,
        metadata
      });

      await payment.save();

      logger.info('Payment order created', {
        orderId: payment.orderId,
        razorpayOrderId: razorpayOrder.id,
        userId,
        amount
      });

      return {
        success: true,
        data: {
          orderId: payment.orderId,
          razorpayOrderId: razorpayOrder.id,
          amount,
          currency,
          description,
          key: process.env.RAZORPAY_KEY_ID, // Frontend needs this
          name: "Your App Name", // Company name
          description,
          prefill: {
            name: metadata.customerName || "",
            email: metadata.customerEmail || "",
            contact: metadata.customerPhone || ""
          }
        }
      };
    } catch (error) {
      logger.error('Error creating payment order:', error);
      throw new Error(`Failed to create payment order: ${error.message}`);
    }
  }

  /**
   * Verify payment signature from frontend
   */
  verifyPaymentSignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
    try {
      const sign = razorpay_order_id + "|" + razorpay_payment_id;
      const expectedSign = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(sign.toString())
        .digest("hex");

      return expectedSign === razorpay_signature;
    } catch (error) {
      logger.error('Error verifying payment signature:', error);
      return false;
    }
  }

  /**
   * Update payment status after successful payment
   */
  async updatePaymentSuccess({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
    try {
      const payment = await Payment.findOne({ razorpayOrderId });
      
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status === 'success') {
        return { success: true, message: 'Payment already processed', data: payment };
      }

      // Verify signature
      const isValidSignature = this.verifyPaymentSignature({
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature
      });

      if (!isValidSignature) {
        await this.updatePaymentStatus(payment.orderId, 'failed', {
          error: 'Invalid payment signature'
        });
        throw new Error('Invalid payment signature');
      }

      // Fetch payment details from Razorpay
      const razorpayPayment = await razorpay.payments.fetch(razorpayPaymentId);

      // Update payment record
      payment.status = 'success';
      payment.razorpayPaymentId = razorpayPaymentId;
      payment.razorpaySignature = razorpaySignature;
      payment.gatewayResponse = { ...payment.gatewayResponse, payment: razorpayPayment };

      await payment.save();

      logger.info('Payment marked as successful', {
        orderId: payment.orderId,
        razorpayPaymentId
      });

      return { success: true, data: payment };
    } catch (error) {
      logger.error('Error updating payment success:', error);
      throw error;
    }
  }

  /**
   * Update payment status
   */
  async updatePaymentStatus(orderId, status, additionalData = {}) {
    try {
      const payment = await Payment.findOne({ orderId });
      
      if (!payment) {
        throw new Error('Payment not found');
      }

      payment.status = status;
      payment.gatewayResponse = { ...payment.gatewayResponse, ...additionalData };

      await payment.save();

      logger.info('Payment status updated', { orderId, status });
      return payment;
    } catch (error) {
      logger.error('Error updating payment status:', error);
      throw error;
    }
  }

  /**
   * Get payment status
   */
  async getPaymentStatus(orderId) {
    try {
      const payment = await Payment.findOne({ orderId });
      
      if (!payment) {
        throw new Error('Payment not found');
      }

      // If payment has Razorpay payment ID, fetch latest status from Razorpay
      if (payment.razorpayPaymentId) {
        try {
          const razorpayPayment = await razorpay.payments.fetch(payment.razorpayPaymentId);
          
          // Update status if different
          if (razorpayPayment.status !== payment.status) {
            payment.status = razorpayPayment.status;
            payment.gatewayResponse = { ...payment.gatewayResponse, payment: razorpayPayment };
            await payment.save();
          }
        } catch (razorpayError) {
          logger.warn('Could not fetch payment from Razorpay:', razorpayError.message);
        }
      }

      return payment;
    } catch (error) {
      logger.error('Error getting payment status:', error);
      throw error;
    }
  }

  /**
   * Process refund
   */
  async processRefund(orderId, refundAmount, reason = '') {
    try {
      const payment = await Payment.findOne({ orderId });
      
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status !== 'success') {
        throw new Error('Only successful payments can be refunded');
      }

      if (payment.refundDetails?.refundId) {
        throw new Error('Payment has already been refunded');
      }

      if (!payment.razorpayPaymentId) {
        throw new Error('Payment ID not found');
      }

      // If no refund amount specified, refund full amount
      const amountToRefund = refundAmount || payment.amount;
      const amountInPaise = Math.round(amountToRefund * 100);

      // Create refund with Razorpay
      const razorpayRefund = await razorpay.payments.refund(payment.razorpayPaymentId, {
        amount: amountInPaise,
        notes: {
          reason: reason || 'Requested by customer',
          orderId
        }
      });

      // Update payment record
      const isFullRefund = amountToRefund >= payment.amount;
      payment.status = isFullRefund ? 'refunded' : 'partial_refund';
      payment.refundDetails = {
        refundId: razorpayRefund.id,
        refundAmount: amountToRefund,
        refundedAt: new Date(),
        reason
      };
      payment.gatewayResponse = { ...payment.gatewayResponse, refund: razorpayRefund };

      await payment.save();

      logger.info('Refund processed successfully', {
        orderId,
        refundId: razorpayRefund.id,
        amount: amountToRefund
      });

      return {
        success: true,
        data: {
          refundId: razorpayRefund.id,
          refundAmount: amountToRefund,
          status: payment.status,
          refundDetails: payment.refundDetails
        }
      };
    } catch (error) {
      logger.error('Error processing refund:', error);
      throw error;
    }
  }

  /**
   * Process webhook events
   */
  async processWebhook(event, payload) {
    try {
      const { entity } = payload;
      
      // Handle payment events
      if (event.startsWith('payment.')) {
        return await this.handlePaymentWebhook(event, entity);
      }
      
      // Handle order events
      if (event.startsWith('order.')) {
        return await this.handleOrderWebhook(event, entity);
      }
      
      // Handle refund events
      if (event.startsWith('refund.')) {
        return await this.handleRefundWebhook(event, entity);
      }

      logger.info('Unhandled webhook event:', event);
      return { success: true, message: 'Event acknowledged but not processed' };
    } catch (error) {
      logger.error('Error processing webhook:', error);
      throw error;
    }
  }

  /**
   * Handle payment webhook events
   */
  async handlePaymentWebhook(event, paymentEntity) {
    try {
      const payment = await Payment.findOne({ 
        razorpayOrderId: paymentEntity.order_id 
      });

      if (!payment) {
        logger.warn('Payment not found for webhook:', paymentEntity.order_id);
        return { success: false, message: 'Payment not found' };
      }

      // Check if this event was already processed
      const existingEvent = payment.webhookEvents.find(
        e => e.eventId === paymentEntity.id && e.eventType === event
      );

      if (existingEvent) {
        logger.info('Webhook event already processed:', { eventId: paymentEntity.id, event });
        return { success: true, message: 'Event already processed' };
      }

      // Add webhook event to payment record
      payment.webhookEvents.push({
        eventId: paymentEntity.id,
        eventType: event,
        payload: paymentEntity
      });

      // Update payment based on event type
      switch (event) {
        case 'payment.authorized':
        case 'payment.captured':
          payment.status = 'success';
          payment.razorpayPaymentId = paymentEntity.id;
          break;
        case 'payment.failed':
          payment.status = 'failed';
          break;
      }

      payment.gatewayResponse = { ...payment.gatewayResponse, payment: paymentEntity };
      await payment.save();

      logger.info('Payment webhook processed', {
        orderId: payment.orderId,
        event,
        paymentId: paymentEntity.id
      });

      return { success: true, data: payment };
    } catch (error) {
      logger.error('Error handling payment webhook:', error);
      throw error;
    }
  }

  /**
   * Handle order webhook events
   */
  async handleOrderWebhook(event, orderEntity) {
    try {
      const payment = await Payment.findOne({ 
        razorpayOrderId: orderEntity.id 
      });

      if (!payment) {
        logger.warn('Payment not found for order webhook:', orderEntity.id);
        return { success: false, message: 'Payment not found' };
      }

      // Add webhook event to payment record
      payment.webhookEvents.push({
        eventId: orderEntity.id,
        eventType: event,
        payload: orderEntity
      });

      payment.gatewayResponse = { ...payment.gatewayResponse, order: orderEntity };
      await payment.save();

      logger.info('Order webhook processed', {
        orderId: payment.orderId,
        event,
        razorpayOrderId: orderEntity.id
      });

      return { success: true, data: payment };
    } catch (error) {
      logger.error('Error handling order webhook:', error);
      throw error;
    }
  }

  /**
   * Handle refund webhook events
   */
  async handleRefundWebhook(event, refundEntity) {
    try {
      const payment = await Payment.findOne({ 
        razorpayPaymentId: refundEntity.payment_id 
      });

      if (!payment) {
        logger.warn('Payment not found for refund webhook:', refundEntity.payment_id);
        return { success: false, message: 'Payment not found' };
      }

      // Add webhook event to payment record
      payment.webhookEvents.push({
        eventId: refundEntity.id,
        eventType: event,
        payload: refundEntity
      });

      // Update refund status based on event
      if (event === 'refund.processed') {
        const refundAmount = refundEntity.amount / 100; // Convert from paise
        const isFullRefund = refundAmount >= payment.amount;
        
        payment.status = isFullRefund ? 'refunded' : 'partial_refund';
        payment.refundDetails = {
          ...payment.refundDetails,
          refundId: refundEntity.id,
          refundAmount: refundAmount,
          refundedAt: new Date(refundEntity.created_at * 1000)
        };
      }

      payment.gatewayResponse = { ...payment.gatewayResponse, refund: refundEntity };
      await payment.save();

      logger.info('Refund webhook processed', {
        orderId: payment.orderId,
        event,
        refundId: refundEntity.id
      });

      return { success: true, data: payment };
    } catch (error) {
      logger.error('Error handling refund webhook:', error);
      throw error;
    }
  }

  /**
   * Get user payment history
   */
  async getUserPayments(userId, options = {}) {
    try {
      const {
        page = 1,
        limit = 10,
        status,
        startDate,
        endDate
      } = options;

      const query = { userId };

      if (status) {
        query.status = status;
      }

      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      const skip = (page - 1) * limit;

      const [payments, total] = await Promise.all([
        Payment.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Payment.countDocuments(query)
      ]);

      return {
        success: true,
        data: {
          payments,
          pagination: {
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            totalRecords: total,
            hasNext: page < Math.ceil(total / limit),
            hasPrev: page > 1
          }
        }
      };
    } catch (error) {
      logger.error('Error getting user payments:', error);
      throw error;
    }
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(webhookBody, signature) {
    try {
      const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(webhookBody)
        .digest('hex');

      return expectedSignature === signature;
    } catch (error) {
      logger.error('Error verifying webhook signature:', error);
      return false;
    }
  }
}

module.exports = new PaymentService(); 