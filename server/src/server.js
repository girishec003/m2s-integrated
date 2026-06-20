import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/env.js';

import payoutRoutes from './routes/payoutRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import collectionRoutes from './routes/collectionRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();

app.use(helmet());
app.use(morgan('dev'));
app.use(cors({ origin: config.corsOrigin }));

// Webhook route needs the raw body for HMAC verification, so it must be
// mounted BEFORE the global express.json() middleware, with its own
// raw-body parser scoped to just this path.
app.use('/api/paywize', express.raw({ type: 'application/json' }), webhookRoutes);

// All other routes use normal JSON parsing.
app.use(express.json());

app.use('/api/payout', payoutRoutes);
app.use('/api/collection', collectionRoutes);
app.use('/api', adminRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error('[unhandled error]', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`m2s-furniture backend listening on http://localhost:${config.port}`);
});
