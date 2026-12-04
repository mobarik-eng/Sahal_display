import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDatabase, isMongoConnected, SHOP_NAME } from './db.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import brandsRoutes from './routes/brands.js';
import categoriesRoutes from './routes/categories.js';
import productsRoutes from './routes/products.js';
import stockRoutes from './routes/stock.js';
import suppliersRoutes from './routes/suppliers.js';
import customersRoutes from './routes/customers.js';
import employeesRoutes from './routes/employees.js';
import debtsRoutes from './routes/debts.js';
import expensesRoutes from './routes/expenses.js';
import salesRoutes from './routes/sales.js';
import notificationsRoutes from './routes/notifications.js';
import settingsRoutes from './routes/settings.js';
import uploadRoutes, { serveUploadedImage } from './routes/upload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(express.json({ limit: '6mb' }));
app.use(cookieParser());

// Ensure MongoDB connection & initial seed before handling API requests (works on Vercel cold starts)
app.use('/api', async (req, res, next) => {
  try {
    await initDatabase();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    database: isMongoConnected() ? 'mongodb' : 'local',
    shop: SHOP_NAME,
  });
});

// Serve uploaded images stored in MongoDB
app.get('/api/uploads/:filename', serveUploadedImage);

// Legacy local uploads directory fallback
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (fs.existsSync(uploadsDir)) {
  app.use('/uploads', express.static(uploadsDir));
}

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/brands', brandsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/suppliers', suppliersRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/debts', debtsRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/upload', uploadRoutes);

// Serve built frontend in local production when dist/ exists (Vercel serves dist/ automatically)
if (!process.env.VERCEL) {
  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Khalad farsamo ayaa ka dhacay server-ka. Fadlan isku day mar kale.',
  });
});

export default app;
