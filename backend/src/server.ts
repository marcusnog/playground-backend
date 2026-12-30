import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import 'express-async-errors'
import dotenv from 'dotenv'
import { authRoutes } from './routes/auth.routes'
import { formasPagamentoRoutes } from './routes/formasPagamento.routes'
import { brinquedosRoutes } from './routes/brinquedos.routes'
import { parametrosRoutes } from './routes/parametros.routes'
import { caixasRoutes } from './routes/caixas.routes'
import { clientesRoutes } from './routes/clientes.routes'
import { usuariosRoutes } from './routes/usuarios.routes'
import { lancamentosRoutes } from './routes/lancamentos.routes'
import { estacionamentosRoutes } from './routes/estacionamentos.routes'
import { cortesiasRoutes } from './routes/cortesias.routes'
import { aiRoutes } from './routes/ai.routes'
import { authenticateToken } from './middleware/auth'
import { errorHandler } from './middleware/errorHandler'
import { logger } from './lib/logger'
import { validateEnv } from './lib/env'
import { prisma } from './lib/prisma'

// Load environment variables
dotenv.config()

// Validate required environment variables
validateEnv()

const app = express()
const PORT = Number(process.env.PORT) || 3001
const NODE_ENV = process.env.NODE_ENV || 'development'

// Trust proxy (important for production behind reverse proxy)
app.set('trust proxy', 1)

// Security headers
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
    },
  },
}))

// CORS configuration
// Tolera espaços e barra final em cada origem (o navegador envia a origem sem barra)
const corsOrigins = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const corsOptions: cors.CorsOptions = {
  origin: corsOrigins.length > 0
    ? corsOrigins
    : NODE_ENV === 'production'
    ? false // Reject all in production if not configured
    : true, // Allow all in development
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}

app.use(cors(corsOptions))

// Body parser
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Request logging middleware
app.use((req: express.Request, _res: express.Response, next: express.NextFunction) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  })
  next()
})

// Health check endpoint
app.get('/health', (_req: express.Request, res: express.Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  })
})

// API Routes
app.use('/api/auth', authRoutes)
app.use('/api/formas-pagamento', formasPagamentoRoutes)
app.use('/api/brinquedos', brinquedosRoutes)
app.use('/api/parametros', parametrosRoutes)
app.use('/api/caixas', caixasRoutes)
app.use('/api/clientes', clientesRoutes)
app.use('/api/usuarios', usuariosRoutes)
app.use('/api/lancamentos', lancamentosRoutes)
app.use('/api/estacionamentos', estacionamentosRoutes)
app.use('/api/cortesias', cortesiasRoutes)
app.use('/api/ai', authenticateToken, aiRoutes)

// 404 handler
app.use((req: express.Request, res: express.Response) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.path,
  })
})

// Error handler (must be last)
app.use(errorHandler)

// Start server
const server = app.listen(PORT, () => {
  logger.info(`🚀 Server running on port ${PORT}`, {
    environment: NODE_ENV,
    port: PORT,
  })
})

// Graceful shutdown
let isShuttingDown = false

const gracefulShutdown = async (signal: string) => {
  if (isShuttingDown) {
    return
  }
  
  isShuttingDown = true
  logger.info(`${signal} received, shutting down gracefully`)
  
  // Stop accepting new connections
  server.close(() => {
    logger.info('HTTP server closed')
    
    // Close Prisma connection
    prisma.$disconnect()
      .then(() => {
        logger.info('Database connection closed')
        process.exit(0)
      })
      .catch((err: unknown) => {
        logger.error('Error closing database connection', err)
        process.exit(1)
      })
  })

  // Force shutdown after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout')
    process.exit(1)
  }, 10000)
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught exception', error)
  gracefulShutdown('uncaughtException')
})

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  logger.error('Unhandled rejection', { reason, promise })
  gracefulShutdown('unhandledRejection')
})

