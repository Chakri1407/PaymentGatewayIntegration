const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true // Index for faster lookups
  },
  orderId: {
    type: String,
    required: true,
    unique: true,
    index: true // Index for faster lookups
  },
  razorpayOrderId: {
    type: String,
    required: true
  },
  razorpayPaymentId: {
    type: String,
    default: null
  },
  razorpaySignature: {
    type: String,
    default: null
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    required: true,
    default: 'INR',
    enum: ['INR', 'USD', 'EUR', 'GBP'] // Add more currencies as needed
  },
  status: {
    type: String,
    required: true,
    enum: ['pending', 'success', 'failed', 'refunded', 'partial_refund'],
    default: 'pending'
  },
  description: {
    type: String,
    required: true
  },
  gatewayResponse: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  webhookEvents: [{
    eventId: String,
    eventType: String,
    processedAt: { type: Date, default: Date.now },
    payload: mongoose.Schema.Types.Mixed
  }],
  refundDetails: {
    refundId: String,
    refundAmount: Number,
    refundedAt: Date,
    reason: String
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true // Automatically adds createdAt and updatedAt
});

// Compound indexes for efficient queries
paymentSchema.index({ userId: 1, status: 1 });
paymentSchema.index({ orderId: 1, status: 1 });
paymentSchema.index({ razorpayOrderId: 1 });
paymentSchema.index({ razorpayPaymentId: 1 });
paymentSchema.index({ createdAt: -1 }); // For sorting by date

// Pre-save middleware to generate orderId if not provided
paymentSchema.pre('save', function(next) {
  if (!this.orderId) {
    this.orderId = `ORDER_${Date.now()}_${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  }
  next();
});

// Instance method to check if payment is successful
paymentSchema.methods.isSuccessful = function() {
  return this.status === 'success';
};

// Instance method to check if payment can be refunded
paymentSchema.methods.canRefund = function() {
  return this.status === 'success' && !this.refundDetails.refundId;
};

// Static method to find payments by user
paymentSchema.statics.findByUser = function(userId, options = {}) {
  const query = this.find({ userId });
  
  if (options.status) {
    query.where('status', options.status);
  }
  
  if (options.limit) {
    query.limit(options.limit);
  }
  
  return query.sort({ createdAt: -1 });
};

module.exports = mongoose.model('Payment', paymentSchema); 