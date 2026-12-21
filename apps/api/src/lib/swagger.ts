import swaggerJsdoc from 'swagger-jsdoc';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Resolve paths relative to this file so they work regardless of where
// the process is started from (workspace root, apps/api, or inside Docker).
const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);            // …/apps/api/src/lib
const srcDir     = join(__dirname, '..');           // …/apps/api/src

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'DealDrop API',
      version: '1.0.0',
      description:
        'Flash-deal reservation platform. Deals go live at a scheduled time, customers reserve units, pay within a hold window, and the system guarantees no overselling under concurrent load.',
    },
    servers: [
      { url: 'http://localhost:3000', description: 'Local dev' },
    ],
    tags: [
      { name: 'Auth',         description: 'Register, login, logout, current user' },
      { name: 'Users',        description: 'Admin user management' },
      { name: 'Deals',        description: 'Deal CRUD and lifecycle' },
      { name: 'Reservations', description: 'Reserve, list, cancel' },
      { name: 'Payments',     description: 'Pay a held reservation' },
      { name: 'Events',       description: 'Server-Sent Events stream for real-time updates' },
      { name: 'Uploads',      description: 'Deal image uploads' },
      { name: 'Health',       description: 'Service health check' },
    ],

    // ── Reusable components ──────────────────────────────────────────────────
    components: {
      // Session cookie — set automatically by POST /auth/login
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'session',
          description:
            'HttpOnly session cookie set by POST /auth/login. ' +
            'Include credentials in every request (fetch: credentials: "include").',
        },
      },

      // ── Schemas ─────────────────────────────────────────────────────────
      schemas: {
        // ── Enums ──
        Role: {
          type: 'string',
          enum: ['ADMIN', 'DEAL_MANAGER', 'CUSTOMER'],
          example: 'CUSTOMER',
        },
        DealStatus: {
          type: 'string',
          enum: ['DRAFT', 'SCHEDULED', 'LIVE', 'SOLD_OUT', 'ENDED'],
          example: 'LIVE',
        },
        ReservationStatus: {
          type: 'string',
          enum: ['HELD', 'PAYMENT_PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED'],
          example: 'HELD',
        },

        // ── Core objects ──
        User: {
          type: 'object',
          properties: {
            id:        { type: 'string', format: 'uuid' },
            email:     { type: 'string', format: 'email', example: 'customer@dealdrop.com' },
            name:      { type: 'string', example: 'Customer User' },
            role:      { $ref: '#/components/schemas/Role' },
            isActive:  { type: 'boolean', example: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },

        DealOwner: {
          type: 'object',
          properties: {
            id:    { type: 'string', format: 'uuid' },
            name:  { type: 'string', example: 'Deal Manager' },
            email: { type: 'string', format: 'email', example: 'manager@dealdrop.com' },
          },
        },

        Deal: {
          type: 'object',
          properties: {
            id:               { type: 'string', format: 'uuid' },
            ownerId:          { type: 'string', format: 'uuid' },
            title:            { type: 'string', example: 'Sony WH-1000XM5 Headphones' },
            description:      { type: 'string', example: 'Industry-leading noise cancelling headphones.' },
            imageUrl:         { type: 'string', format: 'uri', example: 'https://example.com/sony.jpg' },
            originalPrice:    { type: 'integer', description: 'Price in smallest currency unit (cents)', example: 39900 },
            dealPrice:        { type: 'integer', description: 'Must be less than originalPrice', example: 24900 },
            initialStock:     { type: 'integer', example: 30 },
            availableStock:   { type: 'integer', example: 25 },
            perCustomerLimit: { type: 'integer', example: 1 },
            holdSeconds:      { type: 'integer', description: 'Seconds before a HELD reservation expires', example: 600 },
            goLiveAt:         { type: 'string', format: 'date-time', nullable: true, example: '2026-12-06T18:00:00.000Z' },
            endAt:            { type: 'string', format: 'date-time', nullable: true, example: '2026-12-06T22:00:00.000Z' },
            status:           { $ref: '#/components/schemas/DealStatus' },
            createdAt:        { type: 'string', format: 'date-time' },
            updatedAt:        { type: 'string', format: 'date-time' },
            owner:            { $ref: '#/components/schemas/DealOwner' },
          },
        },

        ReservationDeal: {
          type: 'object',
          description: 'Minimal deal info embedded in a reservation response',
          properties: {
            id:        { type: 'string', format: 'uuid' },
            title:     { type: 'string' },
            imageUrl:  { type: 'string', format: 'uri' },
            dealPrice: { type: 'integer' },
            status:    { $ref: '#/components/schemas/DealStatus' },
          },
        },

        ReservationUser: {
          type: 'object',
          description: 'Minimal user info embedded in a reservation response',
          properties: {
            id:    { type: 'string', format: 'uuid' },
            name:  { type: 'string' },
            email: { type: 'string', format: 'email' },
          },
        },

        Reservation: {
          type: 'object',
          properties: {
            id:        { type: 'string', format: 'uuid' },
            dealId:    { type: 'string', format: 'uuid' },
            userId:    { type: 'string', format: 'uuid' },
            quantity:  { type: 'integer', example: 1 },
            unitPrice: { type: 'integer', description: 'dealPrice locked at reservation time (cents)', example: 24900 },
            status:    { $ref: '#/components/schemas/ReservationStatus' },
            expiresAt: { type: 'string', format: 'date-time', description: 'Hold expiry time — meaningful only while status is HELD or PAYMENT_PENDING' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
            deal:      { $ref: '#/components/schemas/ReservationDeal' },
            user:      { $ref: '#/components/schemas/ReservationUser' },
          },
        },

        LedgerActor: {
          type: 'object',
          nullable: true,
          description: 'User who triggered this ledger entry. null for system/worker actions.',
          properties: {
            id:    { type: 'string', format: 'uuid' },
            name:  { type: 'string' },
            email: { type: 'string', format: 'email' },
          },
        },

        LedgerReservation: {
          type: 'object',
          nullable: true,
          description: 'Linked reservation. null for ADMIN_ADJUSTMENT entries.',
          properties: {
            id:     { type: 'string', format: 'uuid' },
            status: { $ref: '#/components/schemas/ReservationStatus' },
          },
        },

        LedgerEntry: {
          type: 'object',
          properties: {
            id:          { type: 'integer', example: 1 },
            type:        { type: 'string', enum: ['RESERVE', 'RELEASE', 'EXPIRE', 'CONFIRM', 'ADMIN_ADJUSTMENT'], example: 'RESERVE' },
            quantity:    { type: 'integer', description: 'Absolute units affected', example: 1 },
            delta:       { type: 'integer', description: 'Signed change to availableStock. Negative = reduction.', example: -1 },
            reason:      { type: 'string', example: 'Customer reserved units' },
            createdAt:   { type: 'string', format: 'date-time' },
            actor:       { $ref: '#/components/schemas/LedgerActor' },
            reservation: { $ref: '#/components/schemas/LedgerReservation' },
          },
        },

        ReconciliationBreakdown: {
          type: 'object',
          properties: {
            type:       { type: 'string', enum: ['RESERVE', 'RELEASE', 'EXPIRE', 'CONFIRM', 'ADMIN_ADJUSTMENT'] },
            count:      { type: 'integer' },
            totalDelta: { type: 'integer' },
          },
        },

        ReconciliationReport: {
          type: 'object',
          properties: {
            dealId:        { type: 'string', format: 'uuid' },
            title:         { type: 'string' },
            status:        { $ref: '#/components/schemas/DealStatus' },
            initialStock:  { type: 'integer' },
            availableStock:{ type: 'integer' },
            totalDelta:    { type: 'integer', description: 'SUM of all ledger delta values' },
            expectedStock: { type: 'integer', description: 'initialStock + totalDelta' },
            balanced:      { type: 'boolean', description: 'true when expectedStock === availableStock' },
            breakdown:     { type: 'array', items: { $ref: '#/components/schemas/ReconciliationBreakdown' } },
          },
        },

        // ── Error ──
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code:    { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Human-readable description' },
              },
              required: ['code', 'message'],
            },
          },
        },

        // ── Request bodies ──
        RegisterBody: {
          type: 'object',
          required: ['email', 'password', 'name'],
          properties: {
            email:    { type: 'string', format: 'email', example: 'user@example.com' },
            password: { type: 'string', minLength: 8, maxLength: 72, example: 'secret123' },
            name:     { type: 'string', minLength: 1, maxLength: 100, example: 'Jane Doe' },
          },
        },

        LoginBody: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email:    { type: 'string', format: 'email', example: 'admin@dealdrop.com' },
            password: { type: 'string', example: 'password123' },
          },
        },

        CreateUserBody: {
          type: 'object',
          required: ['email', 'password', 'name', 'role'],
          properties: {
            email:    { type: 'string', format: 'email', example: 'newstaff@dealdrop.com' },
            password: { type: 'string', minLength: 8, maxLength: 72, example: 'secret123' },
            name:     { type: 'string', minLength: 1, maxLength: 100, example: 'New Staff' },
            role:     { type: 'string', enum: ['ADMIN', 'DEAL_MANAGER'], example: 'DEAL_MANAGER', description: 'Cannot create CUSTOMER via this endpoint' },
          },
        },

        UpdateUserBody: {
          type: 'object',
          description: 'At least one field required',
          properties: {
            name:     { type: 'string', minLength: 1, maxLength: 100, example: 'Updated Name' },
            role:     { $ref: '#/components/schemas/Role' },
            isActive: { type: 'boolean', description: 'Setting false deletes all sessions immediately', example: false },
          },
        },

        CreateDealBody: {
          type: 'object',
          required: ['title', 'description', 'imageUrl', 'originalPrice', 'dealPrice', 'initialStock', 'perCustomerLimit', 'holdSeconds'],
          properties: {
            title:            { type: 'string', minLength: 1, maxLength: 200, example: 'iPhone 15 Pro Flash Sale' },
            description:      { type: 'string', minLength: 1, maxLength: 2000, example: 'Limited time offer.' },
            imageUrl:         { type: 'string', format: 'uri', example: 'https://example.com/img.jpg' },
            originalPrice:    { type: 'integer', minimum: 1, description: 'Cents', example: 199900 },
            dealPrice:        { type: 'integer', minimum: 1, description: 'Must be < originalPrice', example: 149900 },
            initialStock:     { type: 'integer', minimum: 1, example: 10 },
            perCustomerLimit: { type: 'integer', minimum: 1, example: 2 },
            holdSeconds:      { type: 'integer', minimum: 1, description: 'Seconds before hold expires', example: 900 },
          },
        },

        UpdateDealBody: {
          type: 'object',
          description: 'All fields optional; at least one required. Only allowed in DRAFT state.',
          properties: {
            title:            { type: 'string', minLength: 1, maxLength: 200 },
            description:      { type: 'string', minLength: 1, maxLength: 2000 },
            imageUrl:         { type: 'string', format: 'uri' },
            originalPrice:    { type: 'integer', minimum: 1 },
            dealPrice:        { type: 'integer', minimum: 1 },
            initialStock:     { type: 'integer', minimum: 1 },
            perCustomerLimit: { type: 'integer', minimum: 1 },
            holdSeconds:      { type: 'integer', minimum: 1 },
          },
        },

        ScheduleDealBody: {
          type: 'object',
          required: ['goLiveAt', 'endAt'],
          properties: {
            goLiveAt: { type: 'string', format: 'date-time', description: 'Must be in the future', example: '2027-01-01T18:00:00.000Z' },
            endAt:    { type: 'string', format: 'date-time', description: 'Must be after goLiveAt', example: '2027-01-01T22:00:00.000Z' },
          },
        },

        AdjustStockBody: {
          type: 'object',
          required: ['delta', 'reason'],
          properties: {
            delta:  { type: 'integer', description: 'Non-zero. Negative reduces stock, positive increases.', example: -5 },
            reason: { type: 'string', minLength: 1, maxLength: 500, example: 'Inventory correction — damaged items' },
          },
        },

        CreateReservationBody: {
          type: 'object',
          required: ['quantity'],
          properties: {
            quantity: { type: 'integer', minimum: 1, example: 1 },
          },
        },

        PayReservationBody: {
          type: 'object',
          properties: {
            cardNumber: {
              type: 'string',
              description: 'Test card number. Required in normal mode; omit when LOAD_TEST_MODE=true. Spaces are stripped. Only last 4 digits stored.',
              example: '4242 4242 4242 4242',
            },
          },
        },
      },

      // ── Reusable responses ──────────────────────────────────────────────
      responses: {
        Unauthorized: {
          description: 'No valid session cookie',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Error' },
              example: { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
            },
          },
        },
        Forbidden: {
          description: 'Insufficient role, wrong Origin header, or ownership check failed',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Error' },
              example: { error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } },
            },
          },
        },
        NotFound: {
          description: 'Resource not found',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Error' },
              example: { error: { code: 'NOT_FOUND', message: 'Resource not found' } },
            },
          },
        },
        ValidationError: {
          description: 'Request body or params failed Zod validation',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Error' },
              example: { error: { code: 'VALIDATION_ERROR', message: 'body.quantity: Expected number, received string' } },
            },
          },
        },
        InvalidState: {
          description: 'Operation not allowed in current state',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Error' },
              example: { error: { code: 'INVALID_STATE', message: 'Cannot edit deal after it has been scheduled' } },
            },
          },
        },
      },

      // ── Reusable parameters ─────────────────────────────────────────────
      parameters: {
        DealId: {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', format: 'uuid' },
          description: 'Deal UUID',
        },
        DealIdInDeals: {
          name: 'dealId',
          in: 'path',
          required: true,
          schema: { type: 'string', format: 'uuid' },
          description: 'Deal UUID',
        },
        ReservationId: {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', format: 'uuid' },
          description: 'Reservation UUID',
        },
        UserId: {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', format: 'uuid' },
          description: 'User UUID',
        },
        IdempotencyKey: {
          name: 'Idempotency-Key',
          in: 'header',
          required: true,
          schema: { type: 'string' },
          description: 'Client-generated unique key. Scoped per user + endpoint. Reusing the same key with the same body replays the original response. Reusing with a different body returns 422.',
          example: 'my-unique-key-001',
        },
        OriginHeader: {
          name: 'Origin',
          in: 'header',
          required: true,
          schema: { type: 'string', example: 'http://localhost:5173' },
          description: 'Must match APP_ORIGIN env var (default http://localhost:5173). Required on all state-changing requests (POST/PATCH/DELETE).',
        },
      },
    },

    // Global security: all endpoints require the session cookie unless overridden
    security: [{ cookieAuth: [] }],
  },

  // Scan all route files for @swagger JSDoc blocks.
  // Paths are absolute so they resolve correctly no matter where tsx is invoked.
  apis: [
    join(srcDir, 'modules/auth/auth.routes.ts'),
    join(srcDir, 'modules/users/users.routes.ts'),
    join(srcDir, 'modules/deals/deals.routes.ts'),
    join(srcDir, 'modules/reservations/reservations.routes.ts'),
    join(srcDir, 'modules/payments/payments.routes.ts'),
    join(srcDir, 'modules/events/events.routes.ts'),
    join(srcDir, 'modules/uploads/uploads.routes.ts'),
    join(srcDir, 'app.ts'),
  ],
};

export const swaggerSpec = swaggerJsdoc(options);
