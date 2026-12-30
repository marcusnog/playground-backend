import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { AppError } from './errorHandler'
import { prisma } from '../lib/prisma'
import { toUsuarioSessao, UsuarioSessao } from '../lib/usuarioSessao'

export interface AuthRequest extends Request {
  user?: UsuarioSessao
}

function verificarToken(token: string, jwtSecret: string): string {
  let decoded: string | jwt.JwtPayload
  try {
    decoded = jwt.verify(token, jwtSecret)
  } catch (error: unknown) {
    const isExpired = error instanceof jwt.TokenExpiredError
    throw new AppError(401, isExpired ? 'Token expirado. Faça login novamente.' : 'Token inválido.')
  }
  if (typeof decoded === 'string' || typeof decoded.id !== 'string') {
    throw new AppError(401, 'Token inválido.')
  }
  return decoded.id
}

/**
 * O token só identifica o usuário: permissões, bloqueio e exclusão são lidos do
 * banco a cada requisição para valerem imediatamente.
 */
export async function authenticateToken(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) {
  const authHeader = req.headers['authorization']
  const token = authHeader && authHeader.split(' ')[1] // Bearer TOKEN

  if (!token) {
    throw new AppError(401, 'Token de autenticação não fornecido')
  }

  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    throw new AppError(500, 'JWT_SECRET não configurado')
  }

  const id = verificarToken(token, jwtSecret)
  const usuario = await prisma.usuario.findUnique({ where: { id } })

  if (!usuario) {
    throw new AppError(401, 'Usuário não encontrado. Faça login novamente.')
  }
  if (usuario.bloqueado) {
    throw new AppError(401, 'Usuário bloqueado. Contate o administrador.')
  }

  req.user = toUsuarioSessao(usuario)
  next()
}
