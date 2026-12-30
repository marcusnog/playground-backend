import { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { AppError } from '../middleware/errorHandler'
import { AuthRequest } from '../middleware/auth'
import { emitirAutorizacao } from '../lib/autorizacaoSupervisor'
import { autenticarCredenciais } from '../lib/credenciais'
import { toUsuarioSessao, UsuarioSessao } from '../lib/usuarioSessao'

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username é obrigatório').max(100),
  password: z.string().min(1, 'Senha é obrigatória').max(200),
})

const validarSchema = z.object({
  apelido: z.string().trim().min(1, 'Apelido é obrigatório').max(100),
  password: z.string().min(1, 'Senha é obrigatória').max(200),
})

const validarDescontoSchema = validarSchema.extend({
  autorizar: z
    .discriminatedUnion('acao', [
      z.object({ acao: z.literal('cancelar'), lancamentoIds: z.array(z.string().uuid()).min(1).max(200) }),
      z.object({
        acao: z.literal('desconto'),
        lancamentoIds: z.array(z.string().uuid()).length(1),
        valorMinimo: z.number().min(0),
      }),
    ])
    .optional(),
})

function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues.map((i) => i.message).join(', '))
  }
  return parsed.data
}

const toUserResponse = (sessao: UsuarioSessao) => ({
  id: sessao.id,
  username: sessao.apelido,
  apelido: sessao.apelido,
  permissoes: sessao.permissoes,
  usaCaixa: sessao.usaCaixa,
  caixaId: sessao.caixaId ?? null,
})

export const authController = {
  async login(req: Request, res: Response) {
    const { username, password } = parseBody(loginSchema, req.body)
    const usuario = await autenticarCredenciais(username, password)

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) {
      throw new AppError(500, 'JWT_SECRET não configurado')
    }

    const token = jwt.sign({ id: usuario.id, apelido: usuario.apelido }, jwtSecret, {
      expiresIn: '7d',
    })

    res.json({ token, user: toUserResponse(toUsuarioSessao(usuario)) })
  },

  async getMe(req: AuthRequest, res: Response) {
    if (!req.user) {
      throw new AppError(401, 'Usuário não autenticado')
    }
    res.json(toUserResponse(req.user))
  },

  async validarDesconto(req: AuthRequest, res: Response) {
    if (!req.user) {
      throw new AppError(401, 'Usuário não autenticado')
    }
    const { apelido, password, autorizar } = parseBody(validarDescontoSchema, req.body)
    const usuario = await autenticarCredenciais(apelido, password)

    if (!usuario.autorizarCancelamentosEDescontos) {
      throw new AppError(403, 'Este usuário não tem permissão para autorizar cancelamentos e descontos')
    }

    res.json({
      ok: true,
      ...(autorizar && {
        autorizacao: emitirAutorizacao({ ...autorizar, operadorId: req.user.id, supervisorId: usuario.id }),
      }),
    })
  },

  async validarAdmin(req: Request, res: Response) {
    const { apelido, password } = parseBody(validarSchema, req.body)
    const usuario = await autenticarCredenciais(apelido, password)

    if (!usuario.parametrosEmpresa) {
      throw new AppError(403, 'Este usuário não tem permissão de administrador')
    }

    res.json({ ok: true })
  },
}
