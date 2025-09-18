const express = require('express');
const router = express.Router();
const paymentService = require('../services/paymentService');
const logger = require('../config/logger');

// Test webhook endpoint for manual verification
router.post('/test-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const webhookSignature = req.headers['x-razorpay-signature'];
    const webhookBody = req.body.toString();

    logger.info('Webhook test received', {
      signature: webhookSignature ? 'Present' : 'Missing',
      bodyLength: webhookBody.length,
      headers: req.headers
    });

    // Log the raw webhook for debugging
    logger.info('Raw webhook body:', webhookBody);

    // Verify signature if present
    if (webhookSignature) {
      const isValidSignature = paymentService.verifyWebhookSignature(webhookBody, webhookSignature);
      logger.info('Signature verification result:', isValidSignature);
    }

    // Parse and log the webhook data
    try {
      const webhookData = JSON.parse(webhookBody);
      logger.info('Parsed webhook data:', webhookData);

      // Process the webhook
      const result = await paymentService.processWebhook(webhookData.event, webhookData.payload);
      logger.info('Webhook processing result:', result);

      res.json({
        success: true,
        message: 'Webhook test completed',
        signatureValid: webhookSignature ? paymentService.verifyWebhookSignature(webhookBody, webhookSignature) : null,
        processed: result.success
      });
    } catch (parseError) {
      logger.error('Webhook parsing error:', parseError);
      res.status(400).json({
        success: false,
        message: 'Invalid webhook JSON',
        error: parseError.message
      });
    }

  } catch (error) {
    logger.error('Webhook test error:', error);
    res.status(500).json({
      success: false,
      message: 'Webhook test failed',
      error: error.message
    });
  }
});

// Get webhook logs for debugging
router.get('/webhook-logs', async (req, res) => {
  try {
    const Payment = require('../models/Payment');
    
    // Get recent payments with webhook events
    const payments = await Payment.find({
      'webhookEvents.0': { $exists: true }
    })
    .sort({ updatedAt: -1 })
    .limit(10)
    .select('orderId status webhookEvents createdAt updatedAt');

    res.json({
      success: true,
      data: payments
    });
  } catch (error) {
    logger.error('Error fetching webhook logs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch webhook logs'
    });
  }
});

module.exports = router; 