import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { AppError } from '../middleware/errorHandler'

/**
 * Comprovante de que um supervisor autorizou uma ação específica.
 * Vale poucos minutos, só para o operador que pediu e para os lançamentos informados.
 * Não contém `id`, por isso não é aceito como token de sessão.
 */
const autorizacaoSchema = z.object({
  tipo: z.literal('autorizacao-supervisor'),
  operadorId: z.string(),
  supervisorId: z.string(),
  acao: z.enum(['cancelar', 'desconto']),
  lancamentoIds: z.array(z.string()),
  valorMinimo: z.number().optional(),
})

type Autorizacao = z.infer<typeof autorizacaoSchema>

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new AppError(500, 'JWT_SECRET não configurado')
  return secret
}

export function emitirAutorizacao(dados: Omit<Autorizacao, 'tipo'>): string {
  return jwt.sign({ tipo: 'autorizacao-supervisor', ...dados }, getJwtSecret(), { expiresIn: '5m' })
}

export function exigirAutorizacao(
  autorizacao: unknown,
  esperado: { operadorId?: string; acao: Autorizacao['acao']; lancamentoId: string; valor?: number }
): void {
  const secret = getJwtSecret()
  let dados: Autorizacao | null = null
  if (typeof autorizacao === 'string') {
    try {
      dados = autorizacaoSchema.parse(jwt.verify(autorizacao, secret))
    } catch {
      dados = null
    }
  }

  const valida =
    dados !== null &&
    dados.operadorId === esperado.operadorId &&
    dados.acao === esperado.acao &&
    dados.lancamentoIds.includes(esperado.lancamentoId) &&
    (esperado.acao !== 'desconto' ||
      (dados.valorMinimo !== undefined &&
        esperado.valor !== undefined &&
        esperado.valor >= dados.valorMinimo - 0.01))

  if (!valida) {
    throw new AppError(
      403,
      esperado.acao === 'cancelar'
        ? 'O cancelamento precisa da autorização de um supervisor. Se o problema continuar, recarregue a página.'
        : 'Cobrar menos que o valor devido precisa da autorização de um supervisor. Se o problema continuar, recarregue a página.',
      true,
      'AUTORIZACAO_NECESSARIA'
    )
  }
}
