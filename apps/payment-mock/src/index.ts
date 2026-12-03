import express from 'express';

const app = express();
app.use(express.json());
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.listen(Number(process.env.PAYMENT_MOCK_PORT ?? 4000), () => 
  console.log(`Payment mock on port ${process.env.PAYMENT_MOCK_PORT ?? 4000}`)
);
