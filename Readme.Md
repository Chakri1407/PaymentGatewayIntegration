# Payment Gateway Integration with Razorpay

A comprehensive, production-ready payment processing system built with Node.js, Express, and MongoDB, featuring secure Razorpay integration, real-time webhook processing, and robust authentication mechanisms.

## Overview

This project implements a complete payment gateway solution that handles the entire payment lifecycle from order creation to refund processing. It provides secure APIs for payment initiation, status tracking, webhook handling, and comprehensive transaction management with real-time updates.

## Features

### Core Payment Processing
- **Payment Order Creation**: Generate secure payment orders via Razorpay API
- **Payment Verification**: Cryptographic signature validation for payment security
- **Real-time Status Tracking**: Live payment status updates and monitoring
- **Refund Management**: Full and partial refund processing with automated status updates

### Security & Authentication
- **JWT Authentication**: Secure user authentication with token-based authorization
- **Webhook Signature Validation**: Cryptographic verification of Razorpay webhooks
- **Rate Limiting**: API endpoint protection against abuse and DDoS attacks
- **Input Validation**: Comprehensive request validation and sanitization

### Data Management
- **MongoDB Integration**: Optimized database schema with proper indexing
- **Transaction History**: Complete audit trail of all payment transactions
- **Analytics Dashboard**: Payment statistics and reporting capabilities
- **Idempotent Operations**: Duplicate request handling for reliability

### Developer Experience
- **Comprehensive API Documentation**: Well-documented REST endpoints
- **Test Suite**: Complete unit and integration testing with Jest
- **Structured Logging**: Winston-based logging with multiple levels
- **Error Handling**: Robust error handling and meaningful error messages

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│    Frontend     │    │    Backend      │    │    Database     │
│   (React/JS)    │◄──►│   (Node.js)     │◄──►│   (MongoDB)     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │    Razorpay     │
                       │   Payment API   │
                       └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │    Webhooks     │
                       │  (Real-time)    │
                       └─────────────────┘
```

## Technology Stack

### Backend Technologies
- **Node.js** - Runtime environment
- **Express.js** - Web application framework
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB object modeling

### Payment Processing
- **Razorpay** - Payment gateway integration
- **Crypto** - Cryptographic signature verification
- **JWT** - JSON Web Token authentication

### Development & Testing
- **Jest** - Testing framework
- **Supertest** - HTTP assertion library
- **Winston** - Logging library
- **Nodemon** - Development server

### Security & Validation
- **Helmet** - Security headers
- **Express-validator** - Input validation
- **Express-rate-limit** - Rate limiting
- **bcryptjs** - Password hashing

## Screenshots

### Database Collections
**MongoDB Users Collection**
![MongoDB Users](ss/Mongo-users.png)

**MongoDB Payments Collection**
![MongoDB Payments](ss/Mongo-payment.png)

### API Testing
**User Registration API**
![Postman Registration](ss/Postman-Register.png)

**User Login API**
![Postman Login](ss/Postman-Login.png)

### Payment Gateway Dashboard
**Razorpay Transaction Dashboard**
![Razorpay Transactions](ss/RazorPay-Txs.png)

## Installation

### Prerequisites
- Node.js (v14.x or higher)
- MongoDB (v4.4 or higher)
- Razorpay account for API credentials

### Setup Instructions

1. **Clone the Repository**
   ```bash
   git clone <repository-url>
   cd IntegratedPaymentGateway
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Environment Configuration**
   Create a `.env` file in the project root:
   ```env
   # Database Configuration
   MONGODB_URI=mongodb://localhost:27017/payment_app
   
   # Server Configuration
   PORT=3000
   NODE_ENV=development
   
   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-at-least-32-characters-long
   
   # Razorpay Configuration
   RAZORPAY_KEY_ID=your_razorpay_key_id
   RAZORPAY_KEY_SECRET=your_razorpay_secret_key
   RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
   
   # Logging
   LOG_LEVEL=info
   ```

4. **Start the Development Server**
   ```bash
   npm run dev
   ```

5. **Access the Application**
   - API Base URL: `http://localhost:3000`
   - Frontend Interface: `http://localhost:3000/payment.html`
   - Health Check: `http://localhost:3000/health`

## Configuration

### Razorpay Setup
1. Create a Razorpay account at [dashboard.razorpay.com](https://dashboard.razorpay.com/)
2. Navigate to Settings → API Keys
3. Generate test/live API keys
4. Configure webhook endpoints for real-time updates

### Database Setup
1. Install and start MongoDB locally
2. The application will automatically create required collections
3. Database indexes are created automatically for optimal performance

## API Documentation

### Authentication Endpoints

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

#### Login User
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

#### Get User Profile
```http
GET /api/auth/profile
Authorization: Bearer <jwt_token>
```

### Payment Endpoints

#### Create Payment Order
```http
POST /api/payments/create-order
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "amount": 100.00,
  "currency": "INR",
  "description": "Product Purchase",
  "metadata": {
    "customerName": "John Doe",
    "customerEmail": "john@example.com"
  }
}
```

#### Verify Payment
```http
POST /api/payments/verify
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "razorpay_order_id": "order_xxx",
  "razorpay_payment_id": "pay_xxx",
  "razorpay_signature": "signature_xxx"
}
```

#### Get Payment Status
```http
GET /api/payments/status/{orderId}
Authorization: Bearer <jwt_token>
```

#### Process Refund
```http
POST /api/payments/refund
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "orderId": "ORDER_xxx",
  "amount": 50.00,
  "reason": "Customer request"
}
```

#### Payment History
```http
GET /api/payments/history?page=1&limit=10&status=success
Authorization: Bearer <jwt_token>
```

#### Payment Statistics
```http
GET /api/payments/stats
Authorization: Bearer <jwt_token>
```

### Webhook Endpoint
```http
POST /api/payments/webhook
Content-Type: application/json
x-razorpay-signature: <webhook_signature>

{
  "event": "payment.captured",
  "payload": {
    "entity": {
      "id": "pay_xxx",
      "order_id": "order_xxx",
      "status": "captured"
    }
  }
}
```

## Database Schema

### User Collection
```javascript
{
  _id: ObjectId,
  name: String,
  email: String (unique, indexed),
  password: String (hashed),
  isActive: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### Payment Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId (indexed, ref: User),
  orderId: String (unique, indexed),
  razorpayOrderId: String (indexed),
  razorpayPaymentId: String,
  razorpaySignature: String,
  amount: Number,
  currency: String,
  status: String (pending, success, failed, refunded),
  description: String,
  gatewayResponse: Object,
  webhookEvents: Array,
  refundDetails: Object,
  metadata: Object,
  createdAt: Date,
  updatedAt: Date
}
```

### Database Indexes
- `users.email`: Unique index for fast user lookup
- `payments.userId`: Index for user-specific queries
- `payments.orderId`: Unique index for order lookup
- `payments.razorpayOrderId`: Index for Razorpay integration
- `payments.status`: Index for status-based filtering
- Compound indexes for optimized queries

## Webhook Integration

### Webhook Security
- Cryptographic signature verification using HMAC-SHA256
- Request body validation and parsing
- Idempotent processing to prevent duplicate handling

### Supported Events
- `payment.authorized` - Payment authorized by bank
- `payment.captured` - Payment successfully captured
- `payment.failed` - Payment failed or declined
- `order.paid` - Order marked as paid
- `refund.processed` - Refund processed successfully

### Webhook Processing Flow
1. Receive webhook from Razorpay
2. Validate webhook signature
3. Parse and validate payload
4. Check for duplicate processing
5. Update payment status in database
6. Log event for audit trail
7. Send acknowledgment response

## Security Features

### Authentication & Authorization
- JWT-based stateless authentication
- Secure password hashing with bcrypt
- Role-based access control
- Session management and token expiration

### API Security
- Rate limiting to prevent abuse
- Input validation and sanitization
- SQL injection prevention
- XSS protection headers
- CORS configuration

### Payment Security
- Cryptographic signature verification
- Secure API key management
- PCI DSS compliance considerations
- Webhook signature validation
- Idempotent transaction processing


## Deployment

### Production Considerations
1. **Environment Variables**: Use production-grade secrets management
2. **Database**: Configure MongoDB replica sets for high availability
3. **Security**: Enable HTTPS and proper firewall configuration
4. **Monitoring**: Implement application performance monitoring
5. **Logging**: Configure centralized logging aggregation
6. **Scaling**: Consider load balancing for high-traffic scenarios

## Performance Optimization

### Database Optimization
- Strategic indexing for frequent queries
- Connection pooling for efficient resource usage
- Query optimization and aggregation pipelines
- Data archival strategies for large datasets

### Application Performance
- Asynchronous processing for non-blocking operations
- Caching strategies for frequently accessed data
- Request/response compression
- Memory leak prevention and monitoring

## Error Handling & Logging

### Error Management
- Centralized error handling middleware
- Standardized error response format
- Proper HTTP status codes
- User-friendly error messages


## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
