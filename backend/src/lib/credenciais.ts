import bcrypt from 'bcryptjs'
import { Usuario } from '@prisma/client'
import { prisma } from './prisma'
import { AppError } from '../middleware/errorHandler'

// O Prisma usa ILIKE em buscas "insensitive"; sem escape, % e _ virariam curingas.
const escapeLike = (valor: string) => valor.replace(/[\\%_]/g, '\\$&')

/**
 * Valida usuário e senha sem diferenciar maiúsculas no identificador.
 *
 * O nome completo não é único e pode coincidir com o apelido de outra pessoa,
 * por isso a senha é testada contra cada candidato, com prioridade para o apelido.
 */
export async function autenticarCredenciais(identificador: string, senha: string): Promise<Usuario> {
  const login = identificador.trim()
  const loginLike = escapeLike(login)

  const candidatos = await prisma.usuario.findMany({
    where: {
      OR: [
        { apelido: login },
        { nomeCompleto: login },
        { apelido: { equals: loginLike, mode: 'insensitive' } },
        { nomeCompleto: { equals: loginLike, mode: 'insensitive' } },
      ],
    },
    orderBy: { createdAt: 'asc' },
  })

  const prioridade = (u: Usuario) => {
    if (u.apelido === login) return 0
    if (u.apelido.toLowerCase() === login.toLowerCase()) return 1
    return u.nomeCompleto === login ? 2 : 3
  }
  candidatos.sort((a, b) => prioridade(a) - prioridade(b))

  for (const usuario of candidatos) {
    if (await bcrypt.compare(senha, usuario.senha)) {
      if (usuario.bloqueado) {
        throw new AppError(403, 'Usuário bloqueado. Contate o administrador.')
      }
      return usuario
    }
  }

  throw new AppError(401, 'Credenciais inválidas')
}
