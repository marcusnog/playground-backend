import { Router } from 'express'
import { caixasController } from '../controllers/caixas.controller'
import { authenticateToken } from '../middleware/auth'
import { requirePermission } from '../middleware/permissions'

export const caixasRoutes = Router()

// Mesmo critério do menu "Cadastro de Caixas" no frontend
const requireCadastroCaixas = requirePermission(
  'parametrosEmpresa',
  'parametrosFormasPagamento',
  'parametrosBrinquedos'
)

caixasRoutes.get('/', authenticateToken, caixasController.list)
caixasRoutes.get('/aberto', authenticateToken, caixasController.getAberto)
caixasRoutes.get('/:id', authenticateToken, caixasController.getById)
caixasRoutes.post('/', authenticateToken, requireCadastroCaixas, caixasController.create)
caixasRoutes.put('/:id', authenticateToken, requireCadastroCaixas, caixasController.update)
caixasRoutes.delete('/:id', authenticateToken, requireCadastroCaixas, caixasController.delete)
caixasRoutes.post(
  '/abertura',
  authenticateToken,
  requirePermission('caixaAbertura'),
  caixasController.abrir
)
caixasRoutes.post(
  '/:id/abertura/split',
  authenticateToken,
  requirePermission('caixaFechamento'),
  caixasController.split
)
caixasRoutes.post(
  '/fechamento',
  authenticateToken,
  requirePermission('caixaFechamento'),
  caixasController.fechar
)
caixasRoutes.post(
  '/:id/sangria',
  authenticateToken,
  requirePermission('caixaSangria'),
  caixasController.sangria
)
caixasRoutes.post(
  '/:id/suprimento',
  authenticateToken,
  requirePermission('caixaSuprimento'),
  caixasController.suprimento
)
caixasRoutes.get('/:id/movimentos', authenticateToken, caixasController.getMovimentos)

