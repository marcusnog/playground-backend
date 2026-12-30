import { Router, Request } from 'express'
import { rateLimit, ipKeyGenerator } from 'express-rate-limit'
import { authController } from '../controllers/auth.controller'
import { authenticateToken } from '../middleware/auth'

export const authRoutes = Router()

const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MESSAGE = { error: 'Muitas tentativas de login. Tente novamente em 15 minutos.' }

const ipKey = (req: Request) => ipKeyGenerator(req.ip ?? 'unknown')

// Só tentativas com erro contam. O limite é por IP + usuário porque os operadores
// costumam compartilhar a mesma internet (mesmo IP).
const loginLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: LOGIN_MESSAGE,
  keyGenerator: (req) => `${ipKey(req)}|${String(req.body?.username ?? '').trim().toLowerCase()}`,
})

// Teto por IP para impedir testar senhas trocando de usuário.
const loginIpLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  max: 60,
  skipSuccessfulRequests: true,
  standardHeaders: false,
  legacyHeaders: false,
  message: LOGIN_MESSAGE,
  keyGenerator: ipKey,
})

const validarLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas tentativas de validação. Aguarde 5 minutos.' },
  keyGenerator: ipKey,
})

authRoutes.post('/login', loginIpLimiter, loginLimiter, authController.login)
authRoutes.get('/me', authenticateToken, authController.getMe)
authRoutes.post('/validar-desconto', validarLimiter, authenticateToken, authController.validarDesconto)
authRoutes.post('/validar-admin', validarLimiter, authenticateToken, authController.validarAdmin)
